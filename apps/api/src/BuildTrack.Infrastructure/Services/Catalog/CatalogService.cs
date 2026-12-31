using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using BuildTrack.Application.Security;
using BuildTrack.Domain.Entities;
using BuildTrack.Infrastructure.Persistence;
using BuildTrack.Infrastructure.Services.Sinapi;
using Microsoft.EntityFrameworkCore;

namespace BuildTrack.Infrastructure.Services.Catalog;

public record SinapiImportResult(string ReferenceMonth, int Inputs, int NewProducts, int UpdatedProducts);
public record ProductView(Guid Id, string Description, string Unit, string? Category, string? SinapiCode, bool Active);
public record ProductListItem(Guid Id, string Description, string Unit, string? Category, string? SinapiCode, decimal? Price);
public record ProductPage(List<ProductListItem> Items, int Total, int Page, int PageSize, string? ReferenceMonth);
public record SinapiView(string Code, string Classification, string Description, string Unit, string ReferenceMonth, string Uf, decimal? Price);
public record ProjectMaterialView(string Chave, string Descricao, string Unidade, string? Categoria, int Ocorrencias);
public record ProposalPayload(
    IReadOnlyList<Guid>? ItemIds, string? Description, string? Unit, string? Category,
    string Confidence, string Justification, IReadOnlyList<string>? Sources);

public class CatalogService(ApplicationDbContext db)
{
    private static readonly string[] ProposalTypes = ["inclusao", "mesclagem", "atualizacao", "inativacao"];

    public static string Normalize(string? text)
    {
        var builder = new StringBuilder();
        foreach (var c in (text ?? "").Normalize(NormalizationForm.FormD))
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                builder.Append(char.ToUpperInvariant(c));
        return Regex.Replace(builder.ToString(), @"\s+", " ").Trim();
    }

    private static string Hash(params string?[] parts) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(string.Join('|', parts))));

    public static string MaterialKey(string name, string? unit) => Hash(Normalize(name), Normalize(unit))[..24];

    public async Task<SinapiImportResult> ImportSinapiAsync(Stream zip, CancellationToken ct)
    {
        var workbook = SinapiWorkbookReader.ReadZip(zip);
        var month = workbook.ReferenceMonth;
        // Reimportar um mês antigo não pode desfazer descrições mais novas.
        var isLatest = !await db.CatalogSinapiPrices.AnyAsync(p => string.Compare(p.ReferenceMonth, month) > 0, ct);
        var prices = await db.CatalogSinapiPrices.Where(p => p.ReferenceMonth == month).ToDictionaryAsync(p => p.Code, ct);
        var products = await db.CatalogProducts.Where(p => p.SinapiCode != null).ToDictionaryAsync(p => p.SinapiCode!, ct);
        int added = 0, updated = 0;

        foreach (var input in workbook.Inputs)
        {
            if (!prices.TryGetValue(input.Code, out var price))
                db.CatalogSinapiPrices.Add(price = new CatalogSinapiPrice { ReferenceMonth = month, Code = input.Code });
            price.Classification = input.Classification;
            price.Description = input.Description;
            price.SearchText = Normalize(input.Description);
            price.Unit = input.Unit;
            price.PriceOrigin = input.PriceOrigin;
            price.PricesByUfJson = JsonSerializer.Serialize(input.PricesByUf);

            if (input.Classification != "MATERIAL") continue;
            if (!products.TryGetValue(input.Code, out var product))
            {
                db.CatalogProducts.Add(new CatalogProduct
                {
                    SinapiCode = input.Code, Description = input.Description,
                    SearchText = price.SearchText, Unit = input.Unit
                });
                added++;
            }
            else if (isLatest && (product.Description != input.Description || product.Unit != input.Unit))
            {
                product.Description = input.Description;
                product.SearchText = price.SearchText;
                product.Unit = input.Unit;
                product.UpdatedAt = DateTime.UtcNow;
                updated++;
            }
        }

        await db.SaveChangesAsync(ct);
        return new SinapiImportResult(month, workbook.Inputs.Count, added, updated);
    }

    public async Task<List<ProductView>> SearchProductsAsync(
        string? query, string? category, bool includeInactive, int limit, CancellationToken ct)
    {
        var products = db.CatalogProducts.AsNoTracking();
        if (!includeInactive) products = products.Where(p => p.Active);
        if (!string.IsNullOrWhiteSpace(category)) products = products.Where(p => p.Category == category);
        foreach (var term in Normalize(query).Split(' ', StringSplitOptions.RemoveEmptyEntries))
            products = products.Where(p => p.SearchText.Contains(term) || p.SinapiCode == term);
        return await ByRelevance(products, Normalize(query)).ThenBy(p => p.Description)
            .Take(Math.Clamp(limit, 1, 50))
            .Select(p => new ProductView(p.Id, p.Description, p.Unit, p.Category, p.SinapiCode, p.Active))
            .ToListAsync(ct);
    }

    // Exata, começa com a palavra, contém a palavra inteira, começa com o trecho e, por fim, apenas contém.
    private static IOrderedQueryable<CatalogProduct> ByRelevance(IQueryable<CatalogProduct> products, string search) =>
        products.OrderBy(p =>
            p.SearchText == search || p.SinapiCode == search ? 0
            : p.SearchText.StartsWith(search + " ") ? 1
            : (" " + p.SearchText + " ").Contains(" " + search + " ") ? 2
            : p.SearchText.StartsWith(search) ? 3 : 4);

    /// <summary>Listagem paginada dos produtos ativos, com o preço SINAPI mais recente na UF.</summary>
    /// <param name="sort">relevancia (padrão), nome, nome_desc, preco ou preco_desc.</param>
    public async Task<ProductPage> ListProductsAsync(
        string? query, string uf, int page, int pageSize, CancellationToken ct, string? sort = null)
    {
        uf = uf.Trim().ToUpperInvariant();
        pageSize = Math.Clamp(pageSize, 1, 100);
        var products = db.CatalogProducts.AsNoTracking().Where(p => p.Active);
        foreach (var term in Normalize(query).Split(' ', StringSplitOptions.RemoveEmptyEntries))
            products = products.Where(p => p.SearchText.Contains(term) || p.SinapiCode == term);

        var total = await products.CountAsync(ct);
        page = Math.Clamp(page, 1, Math.Max(1, (int)Math.Ceiling(total / (double)pageSize)));
        var month = await db.CatalogSinapiPrices.MaxAsync(p => (string?)p.ReferenceMonth, ct);
        var byPrice = sort is "preco" or "preco_desc";
        var ordered = sort switch
        {
            "nome" => products.OrderBy(p => p.Description),
            "nome_desc" => products.OrderByDescending(p => p.Description),
            _ => ByRelevance(products, Normalize(query)).ThenBy(p => p.Description)
        };
        var sorted = ordered.ThenBy(p => p.Id);
        // O preço está no JSON de outra tabela: ordenar por ele exige carregar o resultado inteiro.
        var items = byPrice
            ? await sorted.ToListAsync(ct)
            : await sorted.Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);

        var codes = items.Where(p => p.SinapiCode != null).Select(p => p.SinapiCode!).ToList();
        var prices = await db.CatalogSinapiPrices.AsNoTracking()
            .Where(p => p.ReferenceMonth == month && codes.Contains(p.Code))
            .ToDictionaryAsync(p => p.Code, p => p.PricesByUfJson, ct);

        var rows = items.Select(p => new ProductListItem(
            p.Id, p.Description, p.Unit, p.Category, p.SinapiCode,
            p.SinapiCode != null && prices.TryGetValue(p.SinapiCode, out var json) ? PriceFor(json, uf) : null));
        if (byPrice)
        {
            var priced = rows.OrderBy(r => r.Price is null);
            rows = (sort == "preco" ? priced.ThenBy(r => r.Price) : priced.ThenByDescending(r => r.Price))
                .Skip((page - 1) * pageSize).Take(pageSize);
        }

        return new ProductPage(rows.ToList(), total, page, pageSize, month);
    }

    private static decimal? PriceFor(string pricesByUfJson, string uf) =>
        JsonSerializer.Deserialize<Dictionary<string, decimal>>(pricesByUfJson)!.TryGetValue(uf, out var value) ? value : null;

    public async Task<List<SinapiView>> SearchSinapiAsync(
        string uf, string? query, string? code, string? month, CancellationToken ct)
    {
        uf = uf.Trim().ToUpperInvariant();
        month ??= await db.CatalogSinapiPrices.MaxAsync(p => (string?)p.ReferenceMonth, ct);
        if (month is null) return [];
        var prices = db.CatalogSinapiPrices.AsNoTracking().Where(p => p.ReferenceMonth == month);
        if (!string.IsNullOrWhiteSpace(code)) prices = prices.Where(p => p.Code == code);
        foreach (var term in Normalize(query).Split(' ', StringSplitOptions.RemoveEmptyEntries))
            prices = prices.Where(p => p.SearchText.Contains(term));
        var search = Normalize(query);
        var rows = await prices.OrderBy(p =>
                p.SearchText == search ? 0
                : p.SearchText.StartsWith(search + " ") ? 1
                : (" " + p.SearchText + " ").Contains(" " + search + " ") ? 2
                : p.SearchText.StartsWith(search) ? 3 : 4)
            .ThenBy(p => p.Description).Take(30).ToListAsync(ct);
        return rows.Select(p => new SinapiView(p.Code, p.Classification, p.Description, p.Unit, month, uf,
            PriceFor(p.PricesByUfJson, uf))).ToList();
    }

    /// <summary>
    /// Materiais das obras de todos os usuários, sem identificar usuário nem obra. É uma lista
    /// separada do catálogo: nada entra nele sem proposta aprovada.
    /// </summary>
    public async Task<List<ProjectMaterialView>> ListProjectMaterialsAsync(bool onlyUnmatched, CancellationToken ct)
    {
        var documents = await db.UserDataDocuments.IgnoreQueryFilters().AsNoTracking()
            .Where(d => d.Key == "buildtrack_projects" && d.OwnerUserId != null)
            .Select(d => d.Value).ToListAsync(ct);
        var materials = new Dictionary<string, ProjectMaterialView>();
        foreach (var (name, unit, category) in documents.SelectMany(ReadMaterials))
        {
            var key = MaterialKey(name, unit);
            materials[key] = materials.TryGetValue(key, out var known)
                ? known with { Ocorrencias = known.Ocorrencias + 1 }
                : new ProjectMaterialView(key, PiiSanitizer.SanitizeTextForAiPrompt(name), unit, category, 1);
        }

        if (onlyUnmatched)
        {
            var handled = (await db.CatalogMaterialLinks.Select(l => l.MaterialKey).ToListAsync(ct))
                .Concat(await db.CatalogProposals.Where(p => p.MaterialKey != null).Select(p => p.MaterialKey!).ToListAsync(ct))
                .ToHashSet();
            var exact = (await db.CatalogProducts.Where(p => p.Active).Select(p => new { p.SearchText, p.Unit }).ToListAsync(ct))
                .Select(p => MaterialKey(p.SearchText, p.Unit));
            handled.UnionWith(exact);
            foreach (var key in handled) materials.Remove(key);
        }

        return materials.Values.OrderByDescending(m => m.Ocorrencias).ThenBy(m => m.Chave).ToList();
    }

    private static List<(string Name, string Unit, string? Category)> ReadMaterials(string json)
    {
        var result = new List<(string, string, string?)>();
        try
        {
            using var document = JsonDocument.Parse(json);
            if (document.RootElement.ValueKind != JsonValueKind.Array) return result;
            foreach (var project in document.RootElement.EnumerateArray())
            {
                if (project.ValueKind != JsonValueKind.Object
                    || !project.TryGetProperty("materials", out var list) || list.ValueKind != JsonValueKind.Array) continue;
                foreach (var material in list.EnumerateArray())
                {
                    if (material.ValueKind != JsonValueKind.Object) continue;
                    var name = Text(material, "name");
                    if (name is not null) result.Add((name, Text(material, "unit") ?? "", Text(material, "category")));
                }
            }
        }
        catch (JsonException) { }
        return result;
    }

    private static string? Text(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.String
            && !string.IsNullOrWhiteSpace(value.GetString()) ? value.GetString()!.Trim() : null;

    public async Task LinkMaterialAsync(string materialKey, Guid productId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(materialKey)) throw new ArgumentException("chave é obrigatória.");
        if (!await db.CatalogProducts.AnyAsync(p => p.Id == productId && p.Active, ct))
            throw new ArgumentException("Produto ativo não encontrado.");
        if (await db.CatalogMaterialLinks.AnyAsync(l => l.MaterialKey == materialKey, ct)) return;
        db.CatalogMaterialLinks.Add(new CatalogMaterialLink { MaterialKey = materialKey, ProductId = productId });
        await db.SaveChangesAsync(ct);
    }

    public async Task<(Guid Id, bool AlreadyExisted)> ProposeAsync(
        string type, ProposalPayload payload, string? materialKey, CancellationToken ct)
    {
        if (!ProposalTypes.Contains(type)) throw new ArgumentException("Tipo de proposta inválido.");
        if (string.IsNullOrWhiteSpace(payload.Justification)) throw new ArgumentException("justificativa é obrigatória.");
        var ids = payload.ItemIds?.Distinct().ToList() ?? [];
        if (type == "inclusao" && (string.IsNullOrWhiteSpace(payload.Description) || string.IsNullOrWhiteSpace(payload.Unit)))
            throw new ArgumentException("Inclusão exige descrição e unidade.");
        if (type != "inclusao" && ids.Count < (type == "mesclagem" ? 2 : 1))
            throw new ArgumentException("Informe os itens afetados.");
        if (await db.CatalogProducts.CountAsync(p => ids.Contains(p.Id), ct) != ids.Count)
            throw new ArgumentException("Há item_ids inexistentes.");

        var dedupe = Hash(type, string.Join(',', ids.Order()), Normalize(payload.Description), Normalize(payload.Unit), Normalize(payload.Category));
        var existing = await db.CatalogProposals.FirstOrDefaultAsync(p => p.DedupeKey == dedupe, ct);
        if (existing is not null) return (existing.Id, true);

        var proposal = new CatalogProposal
        {
            Type = type, PayloadJson = JsonSerializer.Serialize(payload with { ItemIds = ids }),
            MaterialKey = materialKey, DedupeKey = dedupe
        };
        db.CatalogProposals.Add(proposal);
        await db.SaveChangesAsync(ct);
        return (proposal.Id, false);
    }

    public Task<List<CatalogProposal>> ListProposalsAsync(string status, CancellationToken ct) =>
        db.CatalogProposals.AsNoTracking().Where(p => p.Status == status).OrderBy(p => p.CreatedAt).Take(200).ToListAsync(ct);

    public async Task<bool> DecideAsync(Guid id, bool approve, Guid decidedBy, CancellationToken ct)
    {
        var proposal = await db.CatalogProposals.FirstOrDefaultAsync(p => p.Id == id && p.Status == "pendente", ct);
        if (proposal is null) return false;
        if (approve) await ApplyAsync(proposal, ct);
        proposal.Status = approve ? "aprovada" : "rejeitada";
        proposal.DecidedBy = decidedBy;
        proposal.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return true;
    }

    private async Task ApplyAsync(CatalogProposal proposal, CancellationToken ct)
    {
        var payload = JsonSerializer.Deserialize<ProposalPayload>(proposal.PayloadJson)!;
        var ids = payload.ItemIds ?? [];
        var items = await db.CatalogProducts.Where(p => ids.Contains(p.Id)).ToListAsync(ct);

        if (proposal.Type == "inclusao")
        {
            var product = new CatalogProduct
            {
                Description = payload.Description!.Trim(), SearchText = Normalize(payload.Description),
                Unit = payload.Unit!.Trim(), Category = payload.Category
            };
            db.CatalogProducts.Add(product);
            if (proposal.MaterialKey is { } key && !await db.CatalogMaterialLinks.AnyAsync(l => l.MaterialKey == key, ct))
                db.CatalogMaterialLinks.Add(new CatalogMaterialLink { MaterialKey = key, ProductId = product.Id });
            return;
        }

        // Na mesclagem permanece o primeiro item informado; os demais são inativados, nunca apagados.
        var kept = items.Single(p => p.Id == ids[0]);
        if (proposal.Type is "atualizacao" or "mesclagem")
        {
            if (!string.IsNullOrWhiteSpace(payload.Description))
            {
                kept.Description = payload.Description.Trim();
                kept.SearchText = Normalize(payload.Description);
            }
            if (!string.IsNullOrWhiteSpace(payload.Unit)) kept.Unit = payload.Unit.Trim();
            if (!string.IsNullOrWhiteSpace(payload.Category)) kept.Category = payload.Category;
        }
        foreach (var item in items)
        {
            if (proposal.Type == "inativacao" || proposal.Type == "mesclagem" && item != kept) item.Active = false;
            item.UpdatedAt = DateTime.UtcNow;
        }
    }

    public async Task RegisterPendingAsync(string type, string description, string? contextJson, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(type) || string.IsNullOrWhiteSpace(description))
            throw new ArgumentException("tipo e descricao são obrigatórios.");
        var dedupe = Hash(type, Normalize(description));
        if (await db.CatalogPendings.AnyAsync(p => p.DedupeKey == dedupe, ct)) return;
        db.CatalogPendings.Add(new CatalogPending
        {
            Type = type, Description = description, ContextJson = contextJson, DedupeKey = dedupe
        });
        await db.SaveChangesAsync(ct);
    }

    public Task<List<CatalogPending>> ListPendingsAsync(CancellationToken ct) =>
        db.CatalogPendings.AsNoTracking().OrderByDescending(p => p.CreatedAt).Take(200).ToListAsync(ct);
}
