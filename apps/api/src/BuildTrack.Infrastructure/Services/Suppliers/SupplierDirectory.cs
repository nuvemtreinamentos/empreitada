using System.Text.Json;
using System.Text.Json.Nodes;
using BuildTrack.Domain.Entities;
using BuildTrack.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace BuildTrack.Infrastructure.Services.Suppliers;

public record SupplierList(IReadOnlyList<JsonObject> Platform, IReadOnlyList<JsonObject> Own);

/// <summary>Fornecedores do usuário (<c>suppliers</c>) e da plataforma (<c>platform_suppliers</c>, somente leitura).</summary>
public class SupplierDirectory(ApplicationDbContext db)
{
    public async Task<SupplierList> ListAsync(CancellationToken ct)
    {
        var own = await db.Suppliers.AsNoTracking().OrderByDescending(s => s.CreatedAt).ToListAsync(ct);
        return new SupplierList(await PlatformAsync(ct), own.Select(View).ToList());
    }

    public async Task<JsonObject> SaveAsync(string key, JsonObject input, CancellationToken ct)
    {
        var supplier = await FindAsync(key, ct);
        if (supplier == null) db.Suppliers.Add(supplier = new Supplier { ClientKey = Key(key) });
        Apply(supplier, input);
        await db.SaveChangesAsync(ct);
        return View(supplier);
    }

    /// <summary>Copia o antigo documento da tela; registros já existentes não são alterados.</summary>
    public async Task<int> ImportAsync(IReadOnlyList<JsonObject> items, CancellationToken ct)
    {
        var added = 0;
        foreach (var item in items)
        {
            var key = Text(item, "id");
            if (key == null || Text(item, "name") == null || await FindAsync(key, ct) != null) continue;
            var supplier = new Supplier { ClientKey = Key(key) };
            Apply(supplier, item);
            db.Suppliers.Add(supplier);
            await db.SaveChangesAsync(ct);
            added++;
        }
        return added;
    }

    /// <returns>Falso quando o fornecedor tem cotações registradas e não pode ser excluído.</returns>
    public async Task<bool> DeleteAsync(string key, CancellationToken ct)
    {
        var supplier = await FindAsync(key, ct);
        if (supplier == null) return true;
        if (await db.SupplierQuotes.AnyAsync(q => q.SupplierId == supplier.Id, ct)) return false;
        db.Suppliers.Remove(supplier);
        await db.SaveChangesAsync(ct);
        return true;
    }

    private Task<Supplier?> FindAsync(string key, CancellationToken ct)
    {
        var isId = Guid.TryParse(key, out var id);
        return db.Suppliers.FirstOrDefaultAsync(s => s.ClientKey == key || isId && s.Id == id, ct);
    }

    private static string Key(string key) =>
        key.Length is > 0 and <= 100 ? key : throw new ArgumentException("Identificador de fornecedor inválido.");

    private static void Apply(Supplier supplier, JsonObject input)
    {
        supplier.Name = Text(input, "name") ?? throw new ArgumentException("Informe o nome do fornecedor.");
        var category = Text(input, "category") ?? "Geral";
        supplier.Category = category.Length > 50 ? category[..50] : category;
        supplier.DocumentCnpj = Text(input, "cnpj") is { Length: <= 20 } cnpj ? cnpj : null;
        supplier.ContactName = Text(input, "contactPerson");
        supplier.Email = Text(input, "email");
        supplier.Phone = Text(input, "phone");
        supplier.City = Text(input, "city");
        supplier.State = Text(input, "state");
        supplier.Notes = Text(input, "notes");
        supplier.Rating = input["rating"] is JsonValue value && value.TryGetValue<decimal>(out var rating)
            ? Math.Clamp(rating, 0, 5) : 0;
        supplier.DetailsJson = input.ToJsonString();
        supplier.UpdatedAt = DateTime.UtcNow;
    }

    private static string? Text(JsonObject input, string name) =>
        input[name] is JsonValue value && value.TryGetValue<string>(out var text) && !string.IsNullOrWhiteSpace(text)
            ? text.Trim() : null;

    private static JsonObject View(Supplier supplier)
    {
        var view = supplier.DetailsJson == null ? new JsonObject
        {
            ["name"] = supplier.Name, ["category"] = supplier.Category, ["cnpj"] = supplier.DocumentCnpj,
            ["contactPerson"] = supplier.ContactName, ["email"] = supplier.Email, ["phone"] = supplier.Phone,
            ["contact"] = supplier.Phone ?? supplier.Email ?? "", ["contactChannel"] = supplier.Phone != null ? "Telefone" : "Email",
            ["city"] = supplier.City, ["state"] = supplier.State, ["notes"] = supplier.Notes,
            ["rating"] = supplier.Rating, ["leadTimeDays"] = 0, ["paymentTerms"] = ""
        } : JsonNode.Parse(supplier.DetailsJson)!.AsObject();
        view["id"] = supplier.ClientKey ?? supplier.Id.ToString();
        view["origin"] = "user";
        return view;
    }

    private async Task<List<JsonObject>> PlatformAsync(CancellationToken ct)
    {
        var result = new List<JsonObject>();
        if (!db.Database.IsNpgsql()) return result;
        try
        {
            var json = await db.Database.SqlQueryRaw<string>(
                """
                SELECT jsonb_build_object(
                    'id', 'plat-' || id, 'name', name, 'cnpj', CASE WHEN identifier_type = 'cnpj' THEN identifier END,
                    'category', COALESCE(NULLIF(array_to_string(categories, ', '), ''), 'Geral'),
                    'phone', phone, 'email', email, 'address', address,
                    'contact', COALESCE(phone, email, site, ''),
                    'contactChannel', CASE WHEN phone IS NULL AND email IS NOT NULL THEN 'Email' ELSE 'Telefone' END,
                    'city', headquarters_city, 'state', state,
                    'leadTimeDays', 0, 'paymentTerms', '', 'origin', 'platform')::text AS "Value"
                FROM public.platform_suppliers ORDER BY name
                """).ToListAsync(ct);
            result.AddRange(json.Select(item => JsonNode.Parse(item)!.AsObject()));
        }
        // A tabela só existe depois de supabase/curador_fornecedores.sql.
        catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UndefinedTable) { }
        return result;
    }
}
