using System.Text.Json;
using System.Text.Json.Serialization;

namespace BuildTrack.Application.Procurement;

// Output contract of the "Extrator de materiais de obra" agent
// (extrator-de-materiais-de-obra/agents/extrator-de-materiais-de-obra.md).
public record MaterialReport
{
    [JsonPropertyName("documentos")] public List<ReportDocument> Documentos { get; init; } = [];
    [JsonPropertyName("itens")] public List<ReportItem> Itens { get; init; } = [];
    [JsonPropertyName("especificacoes")] public List<ReportSpecification> Especificacoes { get; init; } = [];
    [JsonPropertyName("divergencias")] public List<ReportDivergence> Divergencias { get; init; } = [];
    [JsonPropertyName("itens_nao_quantificados")] public List<ReportUnquantified> ItensNaoQuantificados { get; init; } = [];
}

public record ReportDocument
{
    [JsonPropertyName("arquivo")] public string? Arquivo { get; init; }
    [JsonPropertyName("disciplina")] public string? Disciplina { get; init; }
    [JsonPropertyName("prancha")] public string? Prancha { get; init; }
    [JsonPropertyName("revisao")] public string? Revisao { get; init; }
    [JsonPropertyName("data")] public string? Data { get; init; }
    [JsonPropertyName("responsavel_tecnico")] public string? ResponsavelTecnico { get; init; }
}

public record ReportItem
{
    [JsonPropertyName("descricao")] public string Descricao { get; init; } = string.Empty;
    [JsonPropertyName("descricao_normalizada")] public string? DescricaoNormalizada { get; init; }
    [JsonPropertyName("categoria")] public string? Categoria { get; init; }
    [JsonPropertyName("disciplina")] public string? Disciplina { get; init; }
    [JsonPropertyName("secao")] public string? Secao { get; init; }
    [JsonPropertyName("codigo")] public string? Codigo { get; init; }
    [JsonPropertyName("especificacao")] public Dictionary<string, JsonElement>? Especificacao { get; init; }
    [JsonPropertyName("quantidade")] public decimal? Quantidade { get; init; }
    [JsonPropertyName("quantidade_original")] public string? QuantidadeOriginal { get; init; }
    [JsonPropertyName("unidade")] public string? Unidade { get; init; }
    [JsonPropertyName("papel")] public string Papel { get; init; } = string.Empty;
    [JsonPropertyName("origem")] public string? Origem { get; init; }
    [JsonPropertyName("confianca")] public string? Confianca { get; init; }
    [JsonPropertyName("fontes")] public List<ReportSource>? Fontes { get; init; }
    [JsonPropertyName("observacao")] public string? Observacao { get; init; }
}

public record ReportSource
{
    [JsonPropertyName("arquivo")] public string? Arquivo { get; init; }
    [JsonPropertyName("pagina")] public string? Pagina { get; init; }
    [JsonPropertyName("quadro")] public string? Quadro { get; init; }
}

public record ReportSpecification
{
    [JsonPropertyName("descricao")] public string Descricao { get; init; } = string.Empty;
    [JsonPropertyName("valor")] public string? Valor { get; init; }
    [JsonPropertyName("arquivo")] public string? Arquivo { get; init; }
}

public record ReportDivergence
{
    [JsonPropertyName("descricao")] public string Descricao { get; init; } = string.Empty;
    [JsonPropertyName("arquivos")] public List<string>? Arquivos { get; init; }
    [JsonPropertyName("gravidade")] public string Gravidade { get; init; } = string.Empty;
}

public record ReportUnquantified
{
    [JsonPropertyName("item")] public string Item { get; init; } = string.Empty;
    [JsonPropertyName("motivo")] public string? Motivo { get; init; }
}

public static class MaterialReportParser
{
    private static readonly string[] RequiredSections = ["itens"];
    private static readonly string[] OptionalSections = ["documentos", "especificacoes", "divergencias", "itens_nao_quantificados"];
    private static readonly string[] Units = ["pç", "m", "m2", "m3", "kg", "un", "conj"];
    private static readonly string[] Roles = ["compra", "detalhamento"];
    private static readonly string[] Origins = ["tabela", "anotacao", "derivado"];
    private static readonly string[] Confidences = ["alta", "media", "baixa"];
    private static readonly string[] Severities = ["bloqueante", "atencao"];
    private static readonly JsonSerializerOptions Options = new() { Converters = { new TextOrNumberConverter() } };

    /// <summary>Parses the agent's final answer. Anything outside the contract is rejected, never repaired.</summary>
    /// <param name="requireItems">False for a single file of a batch, which may legitimately list no materials.</param>
    public static MaterialReport Parse(string output, bool requireItems = true)
    {
        var start = output.IndexOf('{');
        var end = output.LastIndexOf('}');
        if (start < 0 || end <= start) throw new FormatException("a resposta não contém um objeto JSON");

        MaterialReport report;
        try
        {
            var json = output[start..(end + 1)];
            using (var document = JsonDocument.Parse(json))
            {
                foreach (var section in RequiredSections)
                {
                    if (!document.RootElement.TryGetProperty(section, out var value) || value.ValueKind != JsonValueKind.Array)
                        throw new FormatException($"a seção \"{section}\" está ausente ou não é uma lista");
                    if (value.EnumerateArray().Any(entry => entry.ValueKind != JsonValueKind.Object))
                        throw new FormatException($"a seção \"{section}\" contém uma entrada inválida");
                }
                foreach (var section in OptionalSections)
                {
                    if (!document.RootElement.TryGetProperty(section, out var value))
                        continue;
                    if (value.ValueKind == JsonValueKind.Null)
                        continue;
                    if (value.ValueKind != JsonValueKind.Array)
                        throw new FormatException($"a seção \"{section}\" não é uma lista");
                    if (value.EnumerateArray().Any(entry => entry.ValueKind != JsonValueKind.Object))
                        throw new FormatException($"a seção \"{section}\" contém uma entrada inválida");
                }
            }
            report = JsonSerializer.Deserialize<MaterialReport>(json, Options)!;
            report = report with
            {
                Documentos = report.Documentos ?? [],
                Itens = report.Itens ?? [],
                Especificacoes = report.Especificacoes ?? [],
                Divergencias = report.Divergencias ?? [],
                ItensNaoQuantificados = report.ItensNaoQuantificados ?? []
            };
            if (requireItems && report.Itens.Count == 0)
                throw new FormatException("nenhum item quantificado foi encontrado");
        }
        catch (JsonException ex)
        {
            throw new FormatException($"JSON inválido em {ex.Path ?? "$"}", ex);
        }

        foreach (var item in report.Itens)
        {
            Require(item.Descricao, "item sem descrição");
            if (item.Quantidade < 0) throw new FormatException($"quantidade negativa em \"{item.Descricao}\"");
            OneOf(item.Papel, Roles, "papel", required: true);
            OneOf(item.Unidade, Units, "unidade");
            OneOf(item.Origem, Origins, "origem");
            OneOf(item.Confianca, Confidences, "confianca");
        }
        foreach (var specification in report.Especificacoes) Require(specification.Descricao, "especificação sem descrição");
        foreach (var divergence in report.Divergencias)
        {
            Require(divergence.Descricao, "divergência sem descrição");
            OneOf(divergence.Gravidade, Severities, "gravidade", required: true);
        }
        foreach (var missing in report.ItensNaoQuantificados) Require(missing.Item, "item não quantificado sem nome");
        return report;
    }

    private static void Require(string? value, string problem)
    {
        if (string.IsNullOrWhiteSpace(value)) throw new FormatException(problem);
    }

    private static void OneOf(string? value, string[] allowed, string field, bool required = false)
    {
        if (value == null && !required) return;
        if (value == null || !allowed.Contains(value))
            throw new FormatException($"valor inválido no campo \"{field}\": {value ?? "ausente"}");
    }

    // Page numbers, revisions and original quantities may arrive as JSON numbers.
    private sealed class TextOrNumberConverter : JsonConverter<string>
    {
        public override string? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
        {
            if (reader.TokenType == JsonTokenType.String) return reader.GetString();
            if (reader.TokenType != JsonTokenType.Number) throw new JsonException("Expected text.");
            using var number = JsonDocument.ParseValue(ref reader);
            return number.RootElement.GetRawText();
        }

        public override void Write(Utf8JsonWriter writer, string value, JsonSerializerOptions options) =>
            writer.WriteStringValue(value);
    }
}
