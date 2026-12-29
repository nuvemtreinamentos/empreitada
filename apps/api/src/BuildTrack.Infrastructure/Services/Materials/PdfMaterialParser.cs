using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using BuildTrack.Application.Procurement;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Content;

namespace BuildTrack.Infrastructure.Services.Materials;

/// <summary>What the rules could read. <see cref="NeedsModel"/> means the items must not be trusted as complete.</summary>
public record LocalExtraction(List<ReportItem> Items, bool NeedsModel, string Text, string? Reason = null);

/// <summary>Reads quantity tables from the text layer of a PDF, checking each one against its own totals.</summary>
public static partial class PdfMaterialParser
{
    private sealed record Token(string Text, double X, double Y);
    private sealed record Line(int Page, double Y, List<Token> Tokens)
    {
        public string Text => string.Join(' ', Tokens.Select(token => token.Text));
    }

    // kg per metre of each reinforcement bar diameter (NBR 7480).
    private static readonly Dictionary<decimal, decimal> BarWeights = new()
    {
        [4.2m] = 0.109m, [5m] = 0.154m, [6.3m] = 0.245m, [8m] = 0.395m, [10m] = 0.617m,
        [12.5m] = 0.963m, [16m] = 1.578m, [20m] = 2.466m, [25m] = 3.853m, [32m] = 6.313m
    };

    public static LocalExtraction Read(byte[] content, string fileName)
    {
        var lines = new List<Line>();
        using (var pdf = PdfDocument.Open(content))
            foreach (var page in pdf.GetPages())
                lines.AddRange(Lines(page));

        var text = string.Join('\n', lines.Select(line => line.Text));
        if (text.Trim().Length == 0) return new([], true, text, "arquivo sem texto (digitalizado)");

        var items = new List<ReportItem>();
        var problems = new List<string>();
        if (text.Contains("Lista de Materiais", StringComparison.OrdinalIgnoreCase))
            ReadMaterialList(lines, fileName, items, problems);
        else if (lines.Any(line => line.Text.Contains("Resumo de Materiais", StringComparison.OrdinalIgnoreCase)))
            ReadStructuralSummary(lines, fileName, items, problems);
        else
        {
            ReadSteelSummaries(lines, fileName, items, problems);
            ReadPiles(text, fileName, items);
            ReadFinishLegend(lines, fileName, items, problems);
        }

        if (items.Count == 0 && problems.Count == 0 && QuantityHint().IsMatch(text))
            problems.Add("quadro de quantidades em formato não reconhecido");
        return new(items, problems.Count > 0, text, problems.Count > 0 ? string.Join("; ", problems.Distinct()) : null);
    }

    private static IEnumerable<Line> Lines(Page page)
    {
        var lines = new List<(double Y, List<Token> Tokens)>();
        foreach (var word in page.GetWords()
            .Where(word => word.TextOrientation == TextOrientation.Horizontal)
            .OrderByDescending(word => word.BoundingBox.Bottom))
        {
            var y = word.BoundingBox.Bottom;
            if (lines.Count == 0 || lines[^1].Y - y > 3) lines.Add((y, []));
            lines[^1].Tokens.Add(new Token(word.Text, word.BoundingBox.Left, y));
        }
        return lines.Select(line => new Line(page.Number, line.Y, line.Tokens.OrderBy(token => token.X).ToList()));
    }

    private static void ReadSteelSummaries(List<Line> lines, string file, List<ReportItem> items, List<string> problems)
    {
        var rows = new List<(string Grade, decimal Bar, decimal Length, decimal Weight, int Page)>();
        var tables = 0;
        for (var index = 0; index < lines.Count; index++)
        {
            var header = lines[index];
            // Sheets may place two summaries side by side.
            foreach (var weight in header.Tokens.Where(token => token.Text == "PESO"))
            {
                var steel = header.Tokens.LastOrDefault(token => token.Text == "AÇO" && token.X < weight.X && weight.X - token.X < 400);
                if (steel == null || !header.Tokens.Any(token => token.Text == "COMPR" && token.X > steel.X && token.X < weight.X))
                    continue;

                var found = new List<(string Grade, decimal Bar, decimal Length, decimal Weight, int Page)>();
                var totals = new Dictionary<string, decimal>();
                var lastY = header.Y;
                foreach (var line in lines.Skip(index + 1))
                {
                    if (line.Page != header.Page || lastY - line.Y > 45) break;
                    var cells = line.Tokens.Where(token => token.X > steel.X - 50 && token.X < weight.X + 60).ToList();
                    var joined = string.Join(' ', cells.Select(token => token.Text));
                    var total = SteelTotal().Match(joined);
                    if (total.Success)
                    {
                        totals[total.Groups[1].Value] = Number(total.Groups[2].Value)!.Value;
                        lastY = line.Y;
                        continue;
                    }
                    var row = SteelRow().Match(joined);
                    if (!row.Success) continue;
                    found.Add((row.Groups[1].Value, Number(row.Groups[2].Value)!.Value, Number(row.Groups[3].Value)!.Value,
                        Number(row.Groups[4].Value)!.Value, line.Page));
                    lastY = line.Y;
                }

                tables++;
                var consistent = totals.Count > 0
                    && found.All(row => totals.ContainsKey(row.Grade) && BarWeights.TryGetValue(row.Bar, out var perMetre)
                        && Close(row.Length * perMetre, row.Weight, 0.05m))
                    && totals.All(total => Close(found.Where(row => row.Grade == total.Key).Sum(row => row.Weight), total.Value, 0.01m));
                if (consistent) rows.AddRange(found);
                else problems.Add("resumo de aço que não confere com os totais");
            }
        }

        if (lines.Sum(line => SteelTitle().Matches(line.Text).Count) > tables)
            problems.Add("resumo de aço em formato não reconhecido");

        // One entry per bar: the same name twice in a file would be discarded as a repeat when imported.
        foreach (var group in rows.Where(row => row.Weight > 0).GroupBy(row => (row.Grade, row.Bar)).OrderBy(group => group.Key.Grade).ThenBy(group => group.Key.Bar))
        {
            var grade = $"CA-{group.Key.Grade.TrimEnd('A')}";
            items.Add(Item(file, group.First().Page, "Resumo de aço",
                $"Aço {grade} ø{Text(group.Key.Bar)} mm", grade, "Estrutural", group.Sum(row => row.Weight), "kg",
                group.Count() > 1 ? "Soma dos quadros da prancha: " + string.Join(" + ", group.Select(row => Text(row.Weight))) : null,
                new() { ["bitola_mm"] = group.Key.Bar, ["comprimento_m"] = group.Sum(row => row.Length) }));
        }
    }

    private static void ReadPiles(string text, string file, List<ReportItem> items)
    {
        var piles = PileWithDepth().Matches(text)
            .Select(match => (Name: $"Estaca escavada ø{match.Groups[1].Value} cm x {match.Groups[2].Value} m", Count: match.Groups[3].Value))
            .Concat(PileCount().Matches(text)
                .Select(match => (Name: $"Estaca escavada ø{match.Groups[1].Value} cm", Count: match.Groups[2].Value)));
        foreach (var group in piles.Distinct().GroupBy(pile => pile.Name))
            items.Add(Item(file, 1, "Anotação de estacas", group.Key, "Fundação", "Estrutural",
                group.Sum(pile => Number(pile.Count)!.Value), "un", null, null, "anotacao"));
    }

    /// <summary>The consolidated sheet: concrete, formwork and EPS are only listed here; its steel repeats the other sheets.</summary>
    private static void ReadStructuralSummary(List<Line> lines, string file, List<ReportItem> items, List<string> problems)
    {
        var start = lines.FindIndex(line => line.Text.Contains("Resumo de Materiais", StringComparison.OrdinalIgnoreCase));
        var section = lines.Skip(start + 1).Where(line => line.Page == lines[start].Page).ToList();
        var end = section.FindIndex(line => line.Text.StartsWith("Totais", StringComparison.Ordinal));
        if (end < 0)
        {
            problems.Add("resumo de materiais sem totais");
            return;
        }

        static List<decimal> Values(Line line) => line.Tokens.Select(token => Number(token.Text)).OfType<decimal>().ToList();
        var floors = section.Take(end).Where(line => line.Text.StartsWith("Piso", StringComparison.Ordinal)).Select(Values).ToList();
        var total = Values(section[end]);
        // Columns end with: steel, concrete, formwork, area.
        if (total.Count < 4 || floors.Count == 0 || floors.Any(floor => floor.Count < 4)
            || Enumerable.Range(1, 4).Any(column => !Close(floors.Sum(floor => floor[^column]), total[^column], 0.01m)))
        {
            problems.Add("resumo de materiais que não confere com os totais");
            return;
        }

        var page = lines[start].Page;
        items.Add(Item(file, page, "Resumo de materiais", "Concreto estrutural", "Concreto", "Estrutural", total[^3], "m3",
            "Sem perdas. Conferir o fck de cada elemento na prancha.", null));
        items.Add(Item(file, page, "Resumo de materiais", "Forma para concreto", "Forma", "Estrutural", total[^2], "m2", null, null));
        items.Add(Item(file, page, "Resumo de materiais", "Aço (total consolidado)", "Aço", "Estrutural", total[^4], "kg",
            "Repete os resumos de aço das pranchas; não entra na compra.", null) with { Papel = "detalhamento" });

        var names = lines.Skip(start).SelectMany(line => line.Tokens).Where(token => EpsName().IsMatch(token.Text))
            .DistinctBy(token => token.Text).OrderBy(token => token.X).ToList();
        if (names.Count == 0) return;
        var counts = section.Skip(end + 1).Where(line => line.Text.StartsWith("Totais", StringComparison.Ordinal))
            .Select(Values).FirstOrDefault(values => values.Count == names.Count + 1);
        if (counts == null || counts.Take(names.Count).Sum() != counts[^1])
        {
            problems.Add("resumo de nervuras que não confere");
            return;
        }
        for (var index = 0; index < names.Count; index++)
            items.Add(Item(file, page, "Resumo de formas de nervuras", $"EPS {names[index].Text}", "EPS", "Estrutural",
                counts[index], "pç", null, null));
    }

    private static void ReadMaterialList(List<Line> lines, string file, List<ReportItem> items, List<string> problems)
    {
        var rows = lines.Select((line, index) => (line, index)).Where(entry => ListRow().IsMatch(entry.line.Text)).ToList();
        var wrapped = rows.ToDictionary(row => row.index, row => new List<Line> { row.line });
        // Long descriptions wrap above and below the line that holds the number and quantity.
        for (var index = 0; index < lines.Count; index++)
        {
            if (wrapped.ContainsKey(index) || lines[index].Text.StartsWith("Nº ", StringComparison.Ordinal)) continue;
            var nearest = rows
                .Where(row => row.line.Page == lines[index].Page && Math.Abs(row.line.Y - lines[index].Y) <= 8)
                .OrderBy(row => Math.Abs(row.line.Y - lines[index].Y))
                .FirstOrDefault();
            if (nearest.line != null) wrapped[nearest.index].Add(lines[index]);
        }

        var parsed = new List<(string Description, string Unit, decimal Quantity, int Page)>();
        var previous = 0;
        foreach (var (line, index) in rows)
        {
            var match = ListRow().Match(line.Text);
            var number = int.Parse(match.Groups[1].Value, CultureInfo.InvariantCulture);
            if (number != 1 && number != previous + 1) problems.Add("lista com itens fora de sequência");
            previous = number;

            var description = string.Join(' ', wrapped[index].OrderByDescending(part => part.Y)
                .Select(part => part == line ? match.Groups[2].Value : part.Text).Where(part => part.Length > 0)).Trim();
            // In these lists the dot is the decimal mark and the comma separates thousands.
            var quantity = Number(match.Groups[3].Value.Replace(",", ""));
            if (description.Length == 0 || quantity == null) problems.Add("linha de lista incompleta");
            else parsed.Add((description, match.Groups[4].Value, quantity.Value, line.Page));
        }
        if (parsed.Count == 0) problems.Add("lista de materiais em formato não reconhecido");

        var discipline = file.Contains("hidr", StringComparison.OrdinalIgnoreCase) ? "Hidrossanitário" : "Elétrico";
        foreach (var group in parsed.GroupBy(row => (row.Description, row.Unit)))
            items.Add(Item(file, group.First().Page, "Lista de Materiais", group.Key.Description, discipline, discipline,
                group.Sum(row => row.Quantity), group.Key.Unit,
                group.Count() > 1 ? "Soma das linhas: " + string.Join(" + ", group.Select(row => Text(row.Quantity))) : null, null));
    }

    /// <summary>Finish legends (code, description, area) of interior sheets, usually repeated on every page.</summary>
    private static void ReadFinishLegend(List<Line> lines, string file, List<ReportItem> items, List<string> problems)
    {
        var found = new List<(string Code, string Description, decimal Area, int Page)>();
        foreach (var page in lines.GroupBy(line => line.Page))
        {
            var tokens = page.SelectMany(line => line.Tokens).ToList();
            foreach (var area in tokens.Where(token => token.Text == "ÁREA"))
            {
                var code = tokens.FirstOrDefault(token => token.Text == "CÓD." && token.X < area.X && Math.Abs(token.Y - area.Y) <= 3);
                if (code == null || !tokens.Any(token => token.Text == "DESCRIÇÃO" && token.X > code.X && token.X < area.X && Math.Abs(token.Y - area.Y) <= 3))
                    continue;

                // Only the table's own columns: the drawing shares the same lines.
                var table = new List<List<Token>>();
                var lastY = code.Y;
                foreach (var token in tokens
                    .Where(token => token.X > code.X - 5 && token.X < area.X + 45 && token.Y < code.Y - 5)
                    .OrderByDescending(token => token.Y))
                {
                    if (lastY - token.Y > 30 || token.Text.StartsWith("NOTAS", StringComparison.Ordinal)) break;
                    if (table.Count == 0 || table[^1][0].Y - token.Y > 2) table.Add([]);
                    table[^1].Add(token);
                    lastY = token.Y;
                }

                bool IsCode(Token token) => token.X < code.X + 25 && FinishCode().IsMatch(token.Text);
                var rows = table.Where(cells => cells.Any(IsCode)).ToList();
                var previous = '\0';
                foreach (var row in rows)
                {
                    var key = row.First(IsCode);
                    if (previous != '\0' && key.Text[0] != previous + 1) problems.Add("quadro de revestimentos com códigos fora de sequência");
                    previous = key.Text[0];

                    // Long descriptions wrap above and below the line that holds the code and area.
                    var description = string.Join(' ', table
                        .Where(cells => cells == row || (!rows.Contains(cells) && rows.MinBy(other => Math.Abs(other[0].Y - cells[0].Y)) == row
                            && Math.Abs(row[0].Y - cells[0].Y) <= 8))
                        .SelectMany(cells => cells.OrderBy(token => token.X))
                        .Where(token => token.X > code.X + 25 && token.X < area.X - 10)
                        .Select(token => token.Text));
                    var value = row.Where(token => token.X >= area.X - 10).Select(token => Number(token.Text)).LastOrDefault(number => number != null);
                    if (description.Length == 0 || value is not > 0) problems.Add("linha de revestimento incompleta");
                    else found.Add((key.Text, description, value.Value, page.Key));
                }
                if (rows.Count == 0) problems.Add("quadro de revestimentos em formato não reconhecido");
            }
        }

        foreach (var group in found.GroupBy(row => row.Code).OrderBy(group => group.Key))
        {
            var first = group.First();
            if (group.Any(row => row.Area != first.Area || row.Description != first.Description))
            {
                problems.Add("quadro de revestimentos diferente entre as pranchas");
                continue;
            }
            items.Add(Item(file, first.Page, "Legenda de revestimentos", first.Description, "Revestimento", "Revestimentos",
                first.Area, "m2", $"Código {first.Code}. Área do quadro, sem perda de material.", null));
        }
    }

    private static ReportItem Item(
        string file, int page, string table, string description, string category, string discipline,
        decimal quantity, string unit, string? note, Dictionary<string, decimal>? specification, string origin = "tabela") => new()
        {
            Descricao = description,
            Categoria = category,
            Disciplina = discipline,
            Quantidade = quantity,
            Unidade = unit,
            Papel = "compra",
            Origem = origin,
            Confianca = "alta",
            Observacao = note,
            Especificacao = specification?.ToDictionary(pair => pair.Key, pair => JsonSerializer.SerializeToElement(pair.Value)),
            Fontes = [new ReportSource { Arquivo = file, Pagina = page.ToString(CultureInfo.InvariantCulture), Quadro = table }]
        };

    private static bool Close(decimal actual, decimal expected, decimal tolerance) =>
        Math.Abs(actual - expected) <= Math.Max(2m, expected * tolerance);

    private static decimal? Number(string text) =>
        decimal.TryParse(text.Replace(',', '.'), NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var value)
            ? value : null;

    private static string Text(decimal value) => value.ToString(CultureInfo.InvariantCulture);

    [GeneratedRegex(@"RESUMO|QUADRO|LISTA DE|QUANTIDADE|\bQUANT\b|TABELA", RegexOptions.IgnoreCase)]
    private static partial Regex QuantityHint();

    [GeneratedRegex(@"^[A-Z]$")]
    private static partial Regex FinishCode();

    [GeneratedRegex(@"RESUMO DE AÇO")]
    private static partial Regex SteelTitle();

    [GeneratedRegex(@"^(\d{2}A) (\d+(?:\.\d+)?) (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)$")]
    private static partial Regex SteelRow();

    [GeneratedRegex(@"Peso Total (\d{2}A) = (\d+(?:\.\d+)?) kgf")]
    private static partial Regex SteelTotal();

    [GeneratedRegex(@"ESTACAS ø(\d+) - P/ (\d+)m DE PROF\. \(X(\d+)\)")]
    private static partial Regex PileWithDepth();

    [GeneratedRegex(@"ESTACA ESCAVADA ø(\d+)cm \((\d+)x\)", RegexOptions.IgnoreCase)]
    private static partial Regex PileCount();

    [GeneratedRegex(@"^H\d+/\d+/\d+$")]
    private static partial Regex EpsName();

    [GeneratedRegex(@"^(\d+)\.0 (?:(.*?) )?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?) (pç|m|m2|m3|kg|un|conj)$")]
    private static partial Regex ListRow();
}
