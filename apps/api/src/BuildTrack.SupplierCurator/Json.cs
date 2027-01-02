using System.Text.Json.Nodes;

namespace BuildTrack.SupplierCurator;

public static class Json
{
    public static string? Text(JsonObject value, string name) =>
        value[name] is JsonValue node && node.TryGetValue<string>(out var text) && !string.IsNullOrWhiteSpace(text)
            ? text.Trim() : null;

    public static string[] Strings(JsonObject value, string name) =>
        (value[name] as JsonArray ?? []).Select(node => node?.ToString().Trim() ?? "")
            .Where(text => text.Length > 0).ToArray();

    public static string Digits(string value) => new(value.Where(char.IsAsciiDigit).ToArray());

    /// <summary>Os dados novos prevalecem; categorias, cidades e fontes são unidas e nada é removido.</summary>
    public static JsonObject Merge(JsonObject current, JsonObject update)
    {
        var result = (JsonObject)current.DeepClone();
        foreach (var (name, value) in update)
        {
            if (value == null) continue;
            if (value is JsonObject child && result[name] is JsonObject old) result[name] = Merge(old, child);
            else if (value is JsonArray added && result[name] is JsonArray list)
            {
                var items = new Dictionary<string, JsonNode>();
                foreach (var item in list.Concat(added).OfType<JsonNode>())
                    items[item is JsonObject o && o["codigo_ibge"] != null ? o["codigo_ibge"]!.ToString() : item.ToJsonString()] = item.DeepClone();
                result[name] = new JsonArray(items.Values.ToArray());
            }
            else result[name] = value.DeepClone();
        }
        return result;
    }
}
