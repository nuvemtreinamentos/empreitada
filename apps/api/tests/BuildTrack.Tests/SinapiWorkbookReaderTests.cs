using System.IO.Compression;
using System.Security;
using System.Text;
using BuildTrack.Infrastructure.Persistence;
using BuildTrack.Infrastructure.Services.Catalog;
using BuildTrack.Infrastructure.Services.Sinapi;
using Microsoft.EntityFrameworkCore;
using Xunit;
using Xunit.Abstractions;

namespace BuildTrack.Tests;

public class SinapiWorkbookReaderTests(ITestOutputHelper output)
{
    private static readonly object?[][] Rows =
    [
        ["Mês de Referência:", "11/2026"],
        ["Classificação", "Código do\nInsumo", "Descrição do Insumo", "Unidade", "Origem de\nPreço", "SP", "AC"],
        ["MATERIAL", 1379, "CIMENTO PORTLAND COMPOSTO CP II-32", "KG", "C", 0.75, null]
    ];

    [Fact]
    public void ReadsMonthAndPricesAndLeavesUncollectedStatesOut()
    {
        var workbook = SinapiWorkbookReader.ReadZip(Zip("SINAPI_Referência_2026_11.xlsx", Rows));

        Assert.Equal("2026-11", workbook.ReferenceMonth);
        var input = Assert.Single(workbook.Inputs);
        Assert.Equal(("1379", "MATERIAL", "KG"), (input.Code, input.Classification, input.Unit));
        Assert.Equal(new Dictionary<string, decimal> { ["SP"] = 0.75m }, input.PricesByUf);
    }

    [Fact]
    public async Task SearchingCimentoRanksDescriptionsStartingWithTheTermFirst()
    {
        // Mais de uma página de descrições que só contêm o termo e vêm antes na ordem alfabética.
        var others = Enumerable.Range(1, 40).Select(i =>
            new object?[] { "MATERIAL", 9000 + i, $"ADITIVO {i:00} PARA CIMENTO", "L", "C", 1.0, null });
        using var db = new ApplicationDbContext(
            new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        var catalog = new CatalogService(db);
        await catalog.ImportSinapiAsync(Zip("SINAPI_Referência_2026_11.xlsx", [.. Rows, .. others]), default);

        var listed = await catalog.ListProductsAsync("Címento", "SP", 1, 20, default);
        var found = await catalog.SearchProductsAsync("cimento", null, false, 10, default);
        var sinapi = await catalog.SearchSinapiAsync("SP", "cimento", null, null, default);

        Assert.Equal("1379", listed.Items[0].SinapiCode);
        Assert.Equal("1379", found[0].SinapiCode);
        Assert.Equal("1379", sinapi[0].Code);
    }

    [Fact]
    public void RejectsZipWithoutReferenceWorkbook() =>
        Assert.Throws<InvalidDataException>(() => SinapiWorkbookReader.ReadZip(Zip("outro.xlsx", Rows)));

    [Fact]
    public void RejectsUnknownLayout() =>
        Assert.Throws<InvalidDataException>(() =>
            SinapiWorkbookReader.ReadZip(Zip("SINAPI_Referência_2026_11.xlsx", [Rows[0]])));

    // Confere o arquivo real quando SINAPI_ZIP aponta para o ZIP baixado da Caixa.
    [Fact]
    public async Task ImportingTwiceDoesNotDuplicate()
    {
        using var db = new ApplicationDbContext(
            new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        var catalog = new CatalogService(db);

        var first = await catalog.ImportSinapiAsync(Zip("SINAPI_Referência_2026_11.xlsx", Rows), default);
        var second = await catalog.ImportSinapiAsync(Zip("SINAPI_Referência_2026_11.xlsx", Rows), default);

        Assert.Equal((1, 0), (first.NewProducts, second.NewProducts));
        Assert.Equal(1, await db.CatalogSinapiPrices.CountAsync());
        Assert.Equal(0.75m, Assert.Single(await catalog.SearchSinapiAsync("sp", "cimento", null, null, default)).Price);
        Assert.Null(Assert.Single(await catalog.SearchSinapiAsync("AC", null, "1379", null, default)).Price);
    }

    // Confere o arquivo real quando SINAPI_ZIP aponta para o ZIP baixado da Caixa.
    [Fact]
    public async Task ReadsOfficialFileWhenProvided()
    {
        var path = Environment.GetEnvironmentVariable("SINAPI_ZIP");
        if (string.IsNullOrEmpty(path)) return;

        using var file = File.OpenRead(path);
        var workbook = SinapiWorkbookReader.ReadZip(file);
        var materials = workbook.Inputs.Where(input => input.Classification == "MATERIAL").ToList();

        output.WriteLine($"mes={workbook.ReferenceMonth} insumos={workbook.Inputs.Count} materiais={materials.Count} "
            + $"materiaisSP={materials.Count(m => m.PricesByUf.ContainsKey("SP"))} "
            + $"ufs={workbook.Inputs.SelectMany(i => i.PricesByUf.Keys).Distinct().Count()}");
        foreach (var group in workbook.Inputs.GroupBy(i => i.Classification))
            output.WriteLine($"{group.Key}: {group.Count()}");
        Assert.True(materials.Count > 3000);
        Assert.Equal(27, workbook.Inputs.SelectMany(i => i.PricesByUf.Keys).Distinct().Count());

        using var db = new ApplicationDbContext(
            new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        var catalog = new CatalogService(db);
        file.Position = 0;
        await catalog.ImportSinapiAsync(file, default);
        var page = await catalog.ListProductsAsync("cimento", "SP", 1, 10, default);
        Assert.Contains(page.Items, item => item.SinapiCode == "1379");
    }

    private static MemoryStream Zip(string name, object?[][] rows)
    {
        var sheet = new StringBuilder("<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetData>");
        for (var row = 0; row < rows.Length; row++)
        {
            sheet.Append($"<row r=\"{row + 1}\">");
            for (var column = 0; column < rows[row].Length; column++)
            {
                var cell = $"{(char)('A' + column)}{row + 1}";
                if (rows[row][column] is string text)
                    sheet.Append($"<c r=\"{cell}\" t=\"inlineStr\"><is><t>{SecurityElement.Escape(text)}</t></is></c>");
                else if (rows[row][column] is { } number)
                    sheet.Append(FormattableString.Invariant($"<c r=\"{cell}\"><v>{number}</v></c>"));
            }
            sheet.Append("</row>");
        }
        sheet.Append("</sheetData></worksheet>");

        const string relationships = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
        using var xlsx = new MemoryStream();
        using (var archive = new ZipArchive(xlsx, ZipArchiveMode.Create, leaveOpen: true))
        {
            Add(archive, "xl/workbook.xml", "<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" "
                + $"xmlns:r=\"{relationships}\"><sheets><sheet name=\"ISD\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>");
            Add(archive, "xl/_rels/workbook.xml.rels", "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
                + $"<Relationship Id=\"rId1\" Type=\"{relationships}/worksheet\" Target=\"worksheets/sheet1.xml\"/></Relationships>");
            Add(archive, "xl/worksheets/sheet1.xml", sheet.ToString());
        }

        var zip = new MemoryStream();
        using (var archive = new ZipArchive(zip, ZipArchiveMode.Create, leaveOpen: true))
        {
            using var content = archive.CreateEntry(name).Open();
            content.Write(xlsx.ToArray());
        }
        zip.Position = 0;
        return zip;
    }

    private static void Add(ZipArchive archive, string name, string xml)
    {
        using var writer = new StreamWriter(archive.CreateEntry(name).Open());
        writer.Write(xml);
    }
}
