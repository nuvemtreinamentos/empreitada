using System.Globalization;
using System.IO.Compression;
using System.Text;
using ExcelDataReader;

namespace BuildTrack.Infrastructure.Services.Sinapi;

/// <summary>Insumo do SINAPI. UFs sem coleta no mês ficam fora de <see cref="PricesByUf"/>.</summary>
public record SinapiInput(
    string Code,
    string Classification,
    string Description,
    string Unit,
    string PriceOrigin,
    IReadOnlyDictionary<string, decimal> PricesByUf);

/// <param name="ReferenceMonth">AAAA-MM</param>
public record SinapiWorkbook(string ReferenceMonth, IReadOnlyList<SinapiInput> Inputs);

/// <summary>Lê o ZIP mensal oficial da Caixa (SINAPI-AAAA-MM-formato-xlsx.zip).</summary>
public static class SinapiWorkbookReader
{
    // Insumos sem desoneração. Para materiais, o preço não depende do regime.
    private const string Sheet = "ISD";

    static SinapiWorkbookReader() => Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);

    public static SinapiWorkbook ReadZip(Stream zip)
    {
        using var archive = new ZipArchive(zip, ZipArchiveMode.Read, leaveOpen: true);
        var entry = archive.Entries.FirstOrDefault(e =>
                e.Name.StartsWith("SINAPI_Refer", StringComparison.OrdinalIgnoreCase)
                && e.Name.EndsWith(".xlsx", StringComparison.OrdinalIgnoreCase))
            ?? throw new InvalidDataException("O ZIP não contém a planilha SINAPI_Referência.");

        using var workbook = new MemoryStream();
        using (var content = entry.Open()) content.CopyTo(workbook);
        workbook.Position = 0;
        return ReadWorkbook(workbook);
    }

    private static SinapiWorkbook ReadWorkbook(Stream workbook)
    {
        using var reader = ExcelReaderFactory.CreateOpenXmlReader(workbook);
        while (!string.Equals(reader.Name, Sheet, StringComparison.OrdinalIgnoreCase))
            if (!reader.NextResult()) throw new InvalidDataException($"A aba {Sheet} não foi encontrada.");

        string? month = null;
        List<(int Column, string Uf)>? states = null;
        var inputs = new List<SinapiInput>();
        var codes = new HashSet<string>();

        while (reader.Read())
        {
            if (states is null)
            {
                if (Text(reader, 0).StartsWith("Mês de Referência", StringComparison.OrdinalIgnoreCase))
                    month = ParseMonth(reader.GetValue(1));
                else if (Text(reader, 0).StartsWith("Classifica", StringComparison.OrdinalIgnoreCase))
                    states = Enumerable.Range(5, Math.Max(0, reader.FieldCount - 5))
                        .Select(column => (column, Text(reader, column)))
                        .Where(state => state.Item2.Length == 2)
                        .ToList();
                continue;
            }

            var code = Text(reader, 1);
            if (code.Length == 0) continue;
            if (!codes.Add(code)) throw new InvalidDataException($"Código de insumo repetido: {code}.");

            var prices = new Dictionary<string, decimal>();
            foreach (var (column, uf) in states)
                if (reader.GetValue(column) is double price && price > 0)
                    prices[uf] = Math.Round((decimal)price, 2);

            inputs.Add(new SinapiInput(code, Text(reader, 0), Text(reader, 2), Text(reader, 3), Text(reader, 4), prices));
        }

        if (month is null || states is not { Count: > 0 } || inputs.Count == 0)
            throw new InvalidDataException("Layout da planilha SINAPI não reconhecido; nada foi importado.");
        return new SinapiWorkbook(month, inputs);
    }

    private static string Text(IExcelDataReader reader, int column) =>
        column < reader.FieldCount
            ? Convert.ToString(reader.GetValue(column), CultureInfo.InvariantCulture)?.Trim() ?? ""
            : "";

    private static string ParseMonth(object? value) =>
        value is DateTime date ? date.ToString("yyyy-MM", CultureInfo.InvariantCulture)
        : DateTime.TryParseExact(Convert.ToString(value, CultureInfo.InvariantCulture)?.Trim(), "MM/yyyy",
            CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed)
            ? parsed.ToString("yyyy-MM", CultureInfo.InvariantCulture)
            : throw new InvalidDataException("Mês de referência inválido na planilha SINAPI.");
}
