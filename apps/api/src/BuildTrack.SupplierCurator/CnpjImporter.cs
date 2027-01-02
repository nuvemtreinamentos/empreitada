using System.Globalization;
using System.IO.Compression;
using System.Text;

namespace BuildTrack.SupplierCurator;

public record ImportResult(int Cnaes, int Establishments, IReadOnlyList<string> CitiesNotFound);

/// <summary>
/// Importa os dados abertos de CNPJ da Receita (arquivos .zip ou já extraídos) somente para as cidades
/// ativas, além da tabela oficial de CNAEs. Usa o papel curador_aprovacao.
/// </summary>
public class CnpjImporter(Db db)
{
    public async Task<ImportResult> ImportAsync(string folder, CancellationToken ct)
    {
        var cnaes = 0;
        foreach (var row in Rows(folder, "Cnaes", "CNAECSV"))
        {
            if (row.Length < 2 || Json.Digits(row[0]).Length != 7) continue;
            cnaes += await db.ExecuteAsync(
                """
                INSERT INTO curador_fornecedores.cnaes (codigo, descricao) VALUES (@c, @d)
                ON CONFLICT (codigo) DO UPDATE SET descricao = @d
                """, ct, ("c", Json.Digits(row[0])), ("d", row[1]));
        }

        var cities = await db.QueryAsync("SELECT codigo_ibge, nome, uf FROM curador_fornecedores.cidades WHERE ativa", ct);
        var municipalities = Rows(folder, "Municipios", "MUNICCSV").Where(r => r.Length >= 2)
            .ToLookup(r => Normalize(r[1]), r => r[0]);
        var notFound = cities.Where(c => !municipalities.Contains(Normalize((string)c["nome"]!)))
            .Select(c => $"{(string?)c["nome"]}/{(string?)c["uf"]}").ToList();
        // Nomes se repetem entre estados, por isso a chave inclui a UF.
        var wanted = new Dictionary<(string Code, string Uf), string>();
        foreach (var city in cities)
            foreach (var code in municipalities[Normalize((string)city["nome"]!)])
                wanted[(code, (string)city["uf"]!)] = (string)city["codigo_ibge"]!;
        if (wanted.Count == 0) return new ImportResult(cnaes, 0, notFound);

        var found = new Dictionary<string, (string[] Row, string City)>();
        foreach (var row in Rows(folder, "Estabelecimentos", "ESTABELE"))
        {
            if (row.Length >= 28 && row[5] == "02" && wanted.TryGetValue((row[20], row[19]), out var city))
                found[row[0] + row[1] + row[2]] = (row, city);
        }
        var bases = found.Values.Select(item => item.Row[0]).ToHashSet();
        var names = new Dictionary<string, string>();
        foreach (var row in Rows(folder, "Empresas", "EMPRECSV"))
            if (row.Length > 1 && bases.Contains(row[0])) names[row[0]] = row[1];
        var mei = new HashSet<string>();
        foreach (var row in Rows(folder, "Simples", "SIMPLES"))
            if (row.Length > 4 && row[4] == "S" && bases.Contains(row[0])) mei.Add(row[0]);

        foreach (var (cnpj, (row, city)) in found)
        {
            var address = string.Join(" ", new[] { row[13], row[14], row[15], row[17], row[18] }.Where(v => v.Length > 0));
            await db.ExecuteAsync(
                """
                INSERT INTO curador_fornecedores.estabelecimentos (cnpj, razao_social, nome_fantasia, codigo_ibge,
                    cnae_principal, cnaes_secundarios, mei, telefone, email, endereco)
                VALUES (@cnpj, @razao, @fantasia, @cidade, @cnae, @sec, @mei, @tel, @email, @end)
                ON CONFLICT (cnpj) DO UPDATE SET razao_social = @razao, nome_fantasia = @fantasia, codigo_ibge = @cidade,
                    cnae_principal = @cnae, cnaes_secundarios = @sec, mei = @mei, telefone = @tel, email = @email,
                    endereco = @end, atualizado_em = now()
                """, ct, ("cnpj", cnpj), ("razao", names.GetValueOrDefault(row[0], "")), ("fantasia", row[4]),
                ("cidade", city), ("cnae", row[11]),
                ("sec", row[12].Split(',', StringSplitOptions.RemoveEmptyEntries)), ("mei", mei.Contains(row[0])),
                ("tel", row[22].Length > 0 ? row[21] + row[22] : ""), ("email", row[27].ToLowerInvariant()), ("end", address));
        }
        return new ImportResult(cnaes, found.Count, notFound);
    }

    private static IEnumerable<string[]> Rows(string folder, string zipPrefix, string fileMarker)
    {
        foreach (var path in Directory.EnumerateFiles(folder).Order())
        {
            var name = Path.GetFileName(path);
            if (name.StartsWith(zipPrefix, StringComparison.OrdinalIgnoreCase) && name.EndsWith(".zip", StringComparison.OrdinalIgnoreCase))
            {
                using var zip = ZipFile.OpenRead(path);
                foreach (var entry in zip.Entries)
                {
                    using var stream = entry.Open();
                    foreach (var row in Read(stream)) yield return row;
                }
            }
            else if (name.Contains(fileMarker, StringComparison.OrdinalIgnoreCase) && !name.EndsWith(".zip", StringComparison.OrdinalIgnoreCase))
            {
                using var stream = File.OpenRead(path);
                foreach (var row in Read(stream)) yield return row;
            }
        }
    }

    private static IEnumerable<string[]> Read(Stream stream)
    {
        using var reader = new StreamReader(stream, Encoding.Latin1);
        while (reader.ReadLine() is { } line) yield return Parse(line);
    }

    /// <summary>Linha separada por ';' com campos entre aspas.</summary>
    public static string[] Parse(string line)
    {
        var fields = new List<string>();
        var field = new StringBuilder();
        var quoted = false;
        for (var i = 0; i < line.Length; i++)
        {
            var c = line[i];
            if (c == '"')
            {
                if (quoted && i + 1 < line.Length && line[i + 1] == '"') { field.Append('"'); i++; }
                else quoted = !quoted;
            }
            else if (c == ';' && !quoted) { fields.Add(field.ToString().Trim()); field.Clear(); }
            else if (c != '\0') field.Append(c);
        }
        fields.Add(field.ToString().Trim());
        return fields.ToArray();
    }

    private static string Normalize(string value) => new(value.Normalize(NormalizationForm.FormD)
        .Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark && char.IsLetterOrDigit(c))
        .Select(char.ToUpperInvariant).ToArray());
}
