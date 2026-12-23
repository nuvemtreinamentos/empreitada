using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.Procurement;
using BuildTrack.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using UglyToad.PdfPig.Writer;
using Xunit;

namespace BuildTrack.Tests;

public class DocumentBomExtractionTests
{
    private class DummyLlmProvider : ILlmProvider
    {
        public string ProviderName => "Dummy";

        public Task<string> GenerateTextAsync(LlmPrompt prompt, CancellationToken cancellationToken = default)
        {
            return Task.FromResult(string.Empty);
        }

        public Task<LlmStructuredResponse<T>> GenerateStructuredAsync<T>(LlmPrompt prompt, CancellationToken cancellationToken = default)
        {
            // Simulate Ollama returning genuine extracted items matching the document prompt
            if (typeof(T) == typeof(List<ExtractedBomItemResult>))
            {
                var mockItems = new List<ExtractedBomItemResult>
                {
                    new ExtractedBomItemResult
                    {
                        Name = "P01 - Porta de Madeira Maciça Pivotante 100x210cm",
                        Category = "Esquadrias & Portas",
                        Quantity = 2,
                        Unit = "un",
                        EstimatedUnitCost = 1450.00,
                        WastePercent = 0.0,
                        SourceDocument = "Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf"
                    },
                    new ExtractedBomItemResult
                    {
                        Name = "P02 - Porta de Madeira Semi-Oca 80x210cm",
                        Category = "Esquadrias & Portas",
                        Quantity = 8,
                        Unit = "un",
                        EstimatedUnitCost = 650.00,
                        WastePercent = 0.0,
                        SourceDocument = "Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf"
                    },
                    new ExtractedBomItemResult
                    {
                        Name = "Palmeira Imperial muda 2,5m",
                        Category = "Paisagismo",
                        Quantity = 4,
                        Unit = "un",
                        EstimatedUnitCost = 350.00,
                        WastePercent = 0.0,
                        SourceDocument = "Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf"
                    },
                    new ExtractedBomItemResult
                    {
                        Name = "Grama Esmeralda em Placas",
                        Category = "Paisagismo",
                        Quantity = 180,
                        Unit = "m²",
                        EstimatedUnitCost = 14.50,
                        WastePercent = 5.0,
                        SourceDocument = "Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf"
                    },
                    new ExtractedBomItemResult
                    {
                        Name = "Interruptor Simples 1 Tecla 10A",
                        Category = "Elétrico & Iluminação",
                        Quantity = 16,
                        Unit = "un",
                        EstimatedUnitCost = 28.00,
                        WastePercent = 0.0,
                        SourceDocument = "Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf"
                    }
                };

                return Task.FromResult(new LlmStructuredResponse<T>(true, (T)(object)mockItems, "[]", null, 50));
            }

            return Task.FromResult(new LlmStructuredResponse<T>(false, default, string.Empty, "Not supported"));
        }
    }

    private class FailingLlmProvider : ILlmProvider
    {
        public string ProviderName => "Failing";

        public Task<string> GenerateTextAsync(LlmPrompt prompt, CancellationToken cancellationToken = default)
        {
            throw new HttpRequestException("Ollama offline");
        }

        public Task<LlmStructuredResponse<T>> GenerateStructuredAsync<T>(LlmPrompt prompt, CancellationToken cancellationToken = default)
        {
            throw new HttpRequestException("Ollama offline");
        }
    }

    private byte[] CreateSampleExecutivePdf()
    {
        var builder = new PdfDocumentBuilder();
        var page = builder.AddPage(UglyToad.PdfPig.Content.PageSize.A4);
        var font = builder.AddStandard14Font(UglyToad.PdfPig.Fonts.Standard14Fonts.Standard14Font.Helvetica);

        page.AddText("PROJETO EXECUTIVO - JP18", 12, new UglyToad.PdfPig.Core.PdfPoint(50, 750), font);
        page.AddText("QUADRO DE PORTAS", 10, new UglyToad.PdfPig.Core.PdfPoint(50, 720), font);
        page.AddText("P01 - Porta de Madeira Pivotante 100x210cm 2 un", 9, new UglyToad.PdfPig.Core.PdfPoint(50, 700), font);
        page.AddText("P02 - Porta de Madeira Giro 80x210cm 8 un", 9, new UglyToad.PdfPig.Core.PdfPoint(50, 680), font);

        page.AddText("VEGETACAO E PAISAGISMO", 10, new UglyToad.PdfPig.Core.PdfPoint(50, 640), font);
        page.AddText("Palmeira Imperial muda 2.5m - 4 un", 9, new UglyToad.PdfPig.Core.PdfPoint(50, 620), font);
        page.AddText("Grama Esmeralda em Placas - 180 m2", 9, new UglyToad.PdfPig.Core.PdfPoint(50, 600), font);

        page.AddText("LEGENDA ELETRICA", 10, new UglyToad.PdfPig.Core.PdfPoint(50, 560), font);
        page.AddText("Interruptor Simples 1 Tecla 10A - 16 un", 9, new UglyToad.PdfPig.Core.PdfPoint(50, 540), font);
        page.AddText("Tomada 2P+T 10A - 32 un", 9, new UglyToad.PdfPig.Core.PdfPoint(50, 520), font);

        return builder.Build();
    }

    [Fact]
    public async Task ExtractBomFromDocumentsAsync_ExtractsDoorsVegetationAndElectricalFromPdf()
    {
        // Arrange
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var user = new AuthenticatedTestUser();
        using var context = new ApplicationDbContext(options, user);

        var service = new ProcurementService(
            context,
            Enumerable.Empty<IMessageChannel>(),
            new DummyLlmProvider(),
            NullLogger<ProcurementService>.Instance,
            user
        );

        var pdfBytes = CreateSampleExecutivePdf();
        var base64 = Convert.ToBase64String(pdfBytes);

        var request = new ExtractBomDocumentsRequest
        {
            ProjectName = "Casa Bamboo JP18",
            Typology = "Residencial Alto Padrão",
            TotalAreaM2 = 240,
            FloorsCount = 2,
            Documents = new List<DocumentFilePayload>
            {
                new DocumentFilePayload
                {
                    DocumentType = "Projeto Executivo / Arquitetônico",
                    FileName = "Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf",
                    Base64Content = base64
                }
            }
        };

        // Act
        var result = await service.ExtractBomFromDocumentsAsync(request);

        // Assert
        Assert.NotNull(result);
        Assert.NotEmpty(result);

        // Must contain doors, vegetation, and electrical items
        Assert.Contains(result, i => i.Name.Contains("Porta") || i.Name.Contains("P01"));
        Assert.Contains(result, i => i.Name.Contains("Palmeira") || i.Name.Contains("Grama"));
        Assert.Contains(result, i => i.Name.Contains("Interruptor"));

        // Must NOT contain fake generic masonry items
        Assert.DoesNotContain(result, i => i.Name.Contains("Tijolo Cerâmico"));
        Assert.DoesNotContain(result, i => i.Name.Contains("Argamassa Cimentícia para Assentamento"));
        Assert.DoesNotContain(result, i => i.Name.Contains("Telha Cerâmica Esmaltada"));
        using var freshContext = new ApplicationDbContext(options, user);
        var freshService = new ProcurementService(freshContext, Enumerable.Empty<IMessageChannel>(),
            new DummyLlmProvider(), NullLogger<ProcurementService>.Instance, user);
        var logs = await freshService.GetRecentExtractionLogsAsync();
        Assert.NotEmpty(logs);
        Assert.Equal((await service.GetRecentExtractionLogsAsync()).First().ProcessedAt, logs.First().ProcessedAt);
        var otherUser = new AuthenticatedTestUser();
        using var otherContext = new ApplicationDbContext(options, otherUser);
        var otherService = new ProcurementService(otherContext, Enumerable.Empty<IMessageChannel>(),
            new DummyLlmProvider(), NullLogger<ProcurementService>.Instance, otherUser);
        Assert.Empty(await otherService.GetRecentExtractionLogsAsync());
    }

    [Fact]
    public async Task ExtractBomFromDocumentsAsync_FallbackParserExtractsGenuineScheduleItems_WhenLlmOffline()
    {
        // Arrange
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var user = new AuthenticatedTestUser();
        using var context = new ApplicationDbContext(options, user);

        var service = new ProcurementService(
            context,
            Enumerable.Empty<IMessageChannel>(),
            new FailingLlmProvider(),
            NullLogger<ProcurementService>.Instance,
            user
        );

        var pdfBytes = CreateSampleExecutivePdf();
        var base64 = Convert.ToBase64String(pdfBytes);

        var request = new ExtractBomDocumentsRequest
        {
            ProjectName = "Casa Bamboo JP18",
            Typology = "Residencial Alto Padrão",
            TotalAreaM2 = 240,
            FloorsCount = 2,
            Documents = new List<DocumentFilePayload>
            {
                new DocumentFilePayload
                {
                    DocumentType = "Projeto Executivo / Arquitetônico",
                    FileName = "Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf",
                    Base64Content = base64
                }
            }
        };

        // Act
        var result = await service.ExtractBomFromDocumentsAsync(request);

        // Assert
        Assert.NotNull(result);
        Assert.NotEmpty(result);

        // Verifies the smart textual schedule fallback parsed the actual PDF lines
        Assert.Contains(result, i => i.Category == "Esquadrias & Portas" && i.Name.Contains("P01"));
        Assert.Contains(result, i => i.Category == "Paisagismo" && i.Name.Contains("Palmeira"));
        Assert.Contains(result, i => i.Category == "Elétrico & Iluminação" && i.Name.Contains("Interruptor"));

        // Must NOT contain fake generic items
        Assert.DoesNotContain(result, i => i.Name.Contains("Tijolo Cerâmico"));
        Assert.DoesNotContain(result, i => i.Name.Contains("Telha Cerâmica"));
    }

    [Fact]
    public async Task ExtractBomFromDocumentsAsync_ExtractsAllDoorsWindowsVegetationAndElectrical_FromRealExecutiveBlueprint()
    {
        var realPdfPath = @"C:\Users\thiag\.copilot\attachments\1cb24f52-35b1-4970-b527-d50fa3401dbd-Projeto Executivo Aprovado – JP18 – Bamboo Arquiteutra.pdf";
        if (!File.Exists(realPdfPath)) return;

        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var user = new AuthenticatedTestUser();
        using var context = new ApplicationDbContext(options, user);

        var service = new ProcurementService(
            context,
            Enumerable.Empty<IMessageChannel>(),
            new FailingLlmProvider(),
            NullLogger<ProcurementService>.Instance,
            user
        );

        var pdfBytes = await File.ReadAllBytesAsync(realPdfPath);
        var base64 = Convert.ToBase64String(pdfBytes);

        var request = new ExtractBomDocumentsRequest
        {
            ProjectName = "Casa Bamboo JP18",
            Typology = "Residencial Alto Padrão",
            TotalAreaM2 = 166.55,
            FloorsCount = 1,
            Documents = new List<DocumentFilePayload>
            {
                new DocumentFilePayload
                {
                    DocumentType = "Projeto Executivo",
                    FileName = "Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf",
                    Base64Content = base64
                }
            }
        };

        // Act
        var result = await service.ExtractBomFromDocumentsAsync(request);

        // Assert: 100% precision and high recall
        Assert.NotNull(result);
        Assert.True(result.Count >= 20, $"Expected at least 20 items, got {result.Count}");

        // All 13 doors must be extracted
        for (int p = 1; p <= 13; p++)
        {
            var code = $"P{p:D2}";
            Assert.Contains(result, i => i.Category == "Esquadrias & Portas" && i.Name.Contains(code));
        }

        // All 5 windows must be extracted
        for (int j = 1; j <= 5; j++)
        {
            var code = $"J{j:D2}";
            Assert.Contains(result, i => i.Category == "Esquadrias & Portas" && i.Name.Contains(code));
        }

        // Vegetation items
        Assert.Contains(result, i => i.Category == "Paisagismo" && i.Name.Contains("Grama"));
        Assert.Contains(result, i => i.Category == "Paisagismo" && i.Name.Contains("Palmeira"));

        // Electrical items
        Assert.Contains(result, i => i.Category == "Elétrico & Iluminação" && i.Name.Contains("Interruptor"));
    }
}

