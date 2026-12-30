using System.Globalization;
using System.Text;
using BuildTrack.Application.Procurement;
using BuildTrack.Infrastructure.Services.Materials;
using Microsoft.Extensions.Logging.Abstractions;

namespace BuildTrack.Tests;

public class PdfMaterialParserTests
{
    // Each entry is (x, y, text) on a single page. Written by hand because PdfPig's builder cannot encode "ç".
    private static byte[] Pdf(params (double X, double Y, string Text)[] texts)
    {
        var content = string.Concat(texts.Select(entry => string.Create(CultureInfo.InvariantCulture,
            $"BT /F1 8 Tf {entry.X} {entry.Y} Td ({entry.Text.Replace("(", "\\(").Replace(")", "\\)")}) Tj ET\n")));
        string[] objects =
        [
            "<< /Type /Catalog /Pages 2 0 R >>",
            "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            $"<< /Length {content.Length} >>\nstream\n{content}endstream"
        ];

        var pdf = new StringBuilder("%PDF-1.4\n");
        var offsets = new List<int>();
        for (var index = 0; index < objects.Length; index++)
        {
            offsets.Add(pdf.Length);
            pdf.Append($"{index + 1} 0 obj\n{objects[index]}\nendobj\n");
        }
        var table = pdf.Length;
        pdf.Append($"xref\n0 {objects.Length + 1}\n0000000000 65535 f \n");
        foreach (var offset in offsets) pdf.Append($"{offset:D10} 00000 n \n");
        pdf.Append($"trailer\n<< /Size {objects.Length + 1} /Root 1 0 R >>\nstartxref\n{table}\n%%EOF");
        return Encoding.Latin1.GetBytes(pdf.ToString());
    }

    private static byte[] Steel(string total) => Pdf(
        (400, 500, "RESUMO DE AÇO"), (400, 480, "AÇO"), (440, 480, "BIT"), (480, 480, "COMPR"), (530, 480, "PESO"),
        (20, 470, "P1 corte"), (400, 470, "50A"), (440, 470, "6.3"), (480, 470, "400"), (530, 470, "98"),
        (400, 460, "50A"), (440, 460, "10"), (480, 460, "100"), (530, 460, "62"),
        (400, 450, $"Peso Total 50A = {total} kgf"));

    [Fact]
    public void ReadsSteelSummaryThatMatchesItsTotal()
    {
        var result = PdfMaterialParser.Read(Steel("160"), "F02.pdf");

        Assert.False(result.NeedsModel);
        Assert.Equal([98m, 62m], result.Items.Select(item => item.Quantidade!.Value));
        Assert.All(result.Items, item => Assert.Equal(("kg", "compra"), (item.Unidade, item.Papel)));
    }

    [Fact]
    public void DoesNotTrustSteelSummaryThatDisagreesWithItsTotal()
    {
        var result = PdfMaterialParser.Read(Steel("900"), "F02.pdf");

        Assert.True(result.NeedsModel);
        Assert.Empty(result.Items);
    }

    [Fact]
    public void ReadsMaterialListWithWrappedDescriptionsAndSumsRepeatedOnes()
    {
        var result = PdfMaterialParser.Read(Pdf(
            (350, 560, "Lista de Materiais"), (80, 540, "Nº Descrição"), (600, 540, "Quantidade"),
            (80, 520, "1.0"), (110, 520, "Tubo 25 mm"), (600, 520, "2.5"), (640, 520, "m"),
            (110, 505, "Interruptor bipolar"), (80, 500, "2.0"), (600, 500, "3.0"), (640, 500, "pç"), (110, 495, "30mA"),
            (80, 470, "1.0"), (110, 470, "Tubo 25 mm"), (600, 470, "4.0"),             (640, 470, "m"),
                        (80, 455, "2.0"), (110, 455, "Cabo"), (600, 455, "1,002.6"), (640, 455, "m")),
            "Lista hidraulico.pdf");

        Assert.False(result.NeedsModel);
                    Assert.Equal(["Tubo 25 mm", "Interruptor bipolar 30mA", "Cabo"], result.Items.Select(item => item.Descricao));
                    Assert.Equal([6.5m, 3m, 1002.6m], result.Items.Select(item => item.Quantidade!.Value));
    }

    private static byte[] FinishLegend(string lastCode) => Pdf(
        (300, 504, "CÓD."), (400, 504, "DESCRIÇÃO"), (560, 504, "ÁREA m2"),
        (310, 484, "I"), (335, 484, "Porcelanato Azul"), (570, 484, "42,78"), (40, 484, "1,80 SOFÁ"),
        (335, 468, "Revestimento Gouache OU"), (310, 464, lastCode), (570, 464, "22,90"), (335, 460, "Quantum Onix"),
        (290, 444, "NOTAS:"), (335, 434, "Considerar perda"));

    [Fact]
    public void ReadsFinishLegendIgnoringTheDrawingAroundIt()
    {
        var result = PdfMaterialParser.Read(FinishLegend("J"), "Interiores.pdf");

        Assert.False(result.NeedsModel);
        Assert.Equal(["Porcelanato Azul", "Revestimento Gouache OU Quantum Onix"], result.Items.Select(item => item.Descricao));
        Assert.Equal([42.78m, 22.9m], result.Items.Select(item => item.Quantidade!.Value));
        Assert.All(result.Items, item => Assert.Equal("m2", item.Unidade));
    }

    [Fact]
    public void DoesNotTrustFinishLegendWithMissingCodes()
    {
        Assert.True(PdfMaterialParser.Read(FinishLegend("L"), "Interiores.pdf").NeedsModel);
    }

    [Fact]
    public async Task CallsTheModelOnlyForWhatRulesCannotRead()
    {
        var model = new RecordingModel();
        var reader = new HybridMaterialReader(model, NullLogger<HybridMaterialReader>.Instance);

        await reader.ReadAsync(new AgentInputFile("F02.pdf", "Estrutural", "application/pdf", Steel("160")), default);
        Assert.Empty(model.Texts);

        await reader.ReadAsync(new AgentInputFile("q.pdf", "Executivo", "application/pdf",
            Pdf((100, 500, "QUADRO DE ESQUADRIAS"))), default);
        await reader.ReadAsync(new AgentInputFile("scan.pdf", "Executivo", "application/pdf", Pdf()), default);
        Assert.Equal(["QUADRO DE ESQUADRIAS", null], model.Texts);
    }

    // The worker stores each file's report and parses them again to consolidate the batch.
    [Fact]
    public async Task FileWithoutMaterialsSurvivesConsolidation()
    {
        var reader = new HybridMaterialReader(new RecordingModel(), NullLogger<HybridMaterialReader>.Instance);
        var report = await reader.ReadAsync(
            new AgentInputFile("F03_FOR.pdf", "Estrutural", "application/pdf", Steel("160")), default);
        var stored = System.Text.Json.JsonSerializer.Serialize(report with { Itens = [] });

        Assert.Empty(MaterialReportParser.Parse(stored, requireItems: false).Itens);
        Assert.Throws<FormatException>(() => MaterialReportParser.Parse(stored));
    }

    private sealed class RecordingModel : IMaterialModel
    {
        public List<string?> Texts { get; } = [];

        public Task<MaterialReport> ExtractAsync(AgentInputFile file, string? text, CancellationToken ct)
        {
            Texts.Add(text);
            return Task.FromResult(new MaterialReport());
        }
    }
}
