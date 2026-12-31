using System.Text.Encodings.Web;
using System.Text.Json;

namespace BuildTrack.Infrastructure.Services.Catalog;

/// <summary>Executa no backend as ferramentas que o agente curador pede.</summary>
public class CuratorTools(CatalogService catalog)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping
    };

    public async Task<(string Content, bool IsError)> ExecuteAsync(string name, JsonElement input, CancellationToken ct)
    {
        try
        {
            object result = name switch
            {
                "buscar_catalogo" => await catalog.SearchProductsAsync(Text(input, "consulta"), Text(input, "categoria"),
                    input.TryGetProperty("incluir_inativos", out var inactive) && inactive.ValueKind == JsonValueKind.True,
                    Number(input, "limite", 20), ct),
                "consultar_sinapi" => await catalog.SearchSinapiAsync(Required(input, "uf"), Text(input, "consulta"),
                    Text(input, "codigo_sinapi"), Text(input, "mes_referencia"), ct),
                "listar_materiais_de_projetos" => await ListMaterialsAsync(input, ct),
                "vincular_material" => await LinkAsync(input, ct),
                "propor_alteracao_catalogo" => await ProposeAsync(input, ct),
                "registrar_pendencia" => await PendingAsync(input, ct),
                _ => throw new ArgumentException($"A ferramenta {name} não está disponível nesta versão.")
            };
            return (JsonSerializer.Serialize(result, Json), false);
        }
        catch (Exception ex) when (ex is ArgumentException or FormatException or InvalidOperationException)
        {
            return (ex.Message, true);
        }
    }

    private async Task<object> ListMaterialsAsync(JsonElement input, CancellationToken ct)
    {
        var onlyUnmatched = !input.TryGetProperty("apenas_sem_correspondencia", out var flag) || flag.ValueKind != JsonValueKind.False;
        var all = await catalog.ListProjectMaterialsAsync(onlyUnmatched, ct);
        var category = Text(input, "categoria");
        if (category is not null)
            all = all.Where(m => string.Equals(m.Categoria, category, StringComparison.OrdinalIgnoreCase)).ToList();
        // A fila encolhe conforme os materiais são tratados, então o cursor só serve para pular itens.
        var offset = int.TryParse(Text(input, "cursor"), out var cursor) ? Math.Max(0, cursor) : 0;
        var page = all.Skip(offset).Take(Math.Clamp(Number(input, "limite", 50), 1, 100)).ToList();
        return new { total = all.Count, itens = page, proximoCursor = offset + page.Count < all.Count ? $"{offset + page.Count}" : null };
    }

    private async Task<object> LinkAsync(JsonElement input, CancellationToken ct)
    {
        await catalog.LinkMaterialAsync(Required(input, "chave"), Guid.Parse(Required(input, "item_id")), ct);
        return new { vinculado = true };
    }

    private async Task<object> ProposeAsync(JsonElement input, CancellationToken ct)
    {
        var data = input.TryGetProperty("dados_item", out var item) && item.ValueKind == JsonValueKind.Object ? item : default;
        var payload = new ProposalPayload(
            List(input, "item_ids").Select(Guid.Parse).ToList(),
            Text(data, "descricao") ?? Text(data, "description"),
            Text(data, "unidade") ?? Text(data, "unit"),
            Text(data, "categoria") ?? Text(data, "category"),
            Required(input, "confianca"), Required(input, "justificativa"), List(input, "fontes"));
        var (id, existed) = await catalog.ProposeAsync(Required(input, "tipo"), payload, Text(input, "material_chave"), ct);
        return new { propostaId = id, jaExistia = existed };
    }

    private async Task<object> PendingAsync(JsonElement input, CancellationToken ct)
    {
        await catalog.RegisterPendingAsync(Required(input, "tipo"), Required(input, "descricao"),
            input.TryGetProperty("contexto", out var context) ? context.GetRawText() : null, ct);
        return new { registrada = true };
    }

    private static string? Text(JsonElement input, string name) =>
        input.ValueKind == JsonValueKind.Object && input.TryGetProperty(name, out var value)
            && value.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(value.GetString())
            ? value.GetString() : null;

    private static string Required(JsonElement input, string name) =>
        Text(input, name) ?? throw new ArgumentException($"{name} é obrigatório.");

    private static int Number(JsonElement input, string name, int fallback) =>
        input.TryGetProperty(name, out var value) && value.TryGetInt32(out var number) ? number : fallback;

    private static List<string> List(JsonElement input, string name) =>
        input.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.Array
            ? value.EnumerateArray().Select(v => v.GetString() ?? "").Where(v => v.Length > 0).ToList()
            : [];
}
