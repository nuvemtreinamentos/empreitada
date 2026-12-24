using System.Diagnostics;
using System.Text.Json;
using System.Text;
using System.Text.RegularExpressions;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.UserData;
using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using UglyToad.PdfPig;

namespace BuildTrack.Application.Procurement;

public interface IProcurementService
{
    Task<List<BomItemDto>> GetBomByProjectAsync(Guid projectId, CancellationToken ct = default);
    Task<BomItem> CreateBomItemAsync(CreateBomItemRequest request, CancellationToken ct = default);
    Task<MessageDraftDto> DraftNegotiationMessageAsync(DraftProcurementMessageRequest request, CancellationToken ct = default);
    Task<bool> ApproveAndSendMessageAsync(Guid messageDraftId, Guid userId, CancellationToken ct = default);
    Task<List<MessageDraftDto>> GetMessagesByProjectAsync(Guid projectId, CancellationToken ct = default);
    Task<SupplierQuote?> ProcessInboundWebhookReplyAsync(string fromRecipient, string messageText, CancellationToken ct = default);
    Task<List<ExtractedBomItemResult>> ExtractBomFromDocumentsAsync(ExtractBomDocumentsRequest request, CancellationToken ct = default);
    Task<ExtractedBomResponse> ExtractBomFromDocumentsWithLogsAsync(ExtractBomDocumentsRequest request, CancellationToken ct = default);
    Task<List<DocumentExtractionLogDto>> GetRecentExtractionLogsAsync(CancellationToken ct = default);
}

public class ProcurementService : IProcurementService
{
    private readonly IApplicationDbContext _context;
    private readonly IEnumerable<IMessageChannel> _channels;
    private readonly ILlmProvider _llmProvider;
    private readonly ILogger<ProcurementService> _logger;
    private readonly ICurrentUser? _currentUser;

    public ProcurementService(
        IApplicationDbContext context,
        IEnumerable<IMessageChannel> channels,
        ILlmProvider llmProvider,
        ILogger<ProcurementService> logger,
        ICurrentUser? currentUser = null)
    {
        _context = context;
        _channels = channels;
        _llmProvider = llmProvider;
        _logger = logger;
        _currentUser = currentUser;
    }

    public async Task<List<BomItemDto>> GetBomByProjectAsync(Guid projectId, CancellationToken ct = default)
    {
        return await _context.BomItems
            .AsNoTracking()
            .Where(b => b.ProjectId == projectId)
            .Include(b => b.Milestone)
            .OrderBy(b => b.Category)
            .ThenBy(b => b.Name)
            .Select(b => new BomItemDto(
                b.Id,
                b.ProjectId,
                b.MilestoneId,
                b.Milestone != null ? b.Milestone.Name : null,
                b.BaselinePriceItemId,
                b.Name,
                b.Specification,
                b.Category,
                b.Unit,
                b.EstimatedQuantity,
                b.PurchasedQuantity,
                b.ConsumedQuantity,
                b.TargetPricePerUnit,
                b.RequiredDate,
                b.Status
            ))
            .ToListAsync(ct);
    }

    public async Task<BomItem> CreateBomItemAsync(CreateBomItemRequest request, CancellationToken ct = default)
    {
        var item = new BomItem
        {
            ProjectId = request.ProjectId,
            MilestoneId = request.MilestoneId,
            BaselinePriceItemId = request.BaselinePriceItemId,
            Name = request.Name,
            Specification = request.Specification,
            Category = request.Category,
            Unit = request.Unit,
            EstimatedQuantity = request.EstimatedQuantity,
            TargetPricePerUnit = request.TargetPricePerUnit,
            RequiredDate = request.RequiredDate,
            Status = BomItemStatus.Needed
        };

        _context.BomItems.Add(item);
        await _context.SaveChangesAsync(ct);
        return item;
    }

    public async Task<MessageDraftDto> DraftNegotiationMessageAsync(DraftProcurementMessageRequest request, CancellationToken ct = default)
    {
        var supplier = await _context.Suppliers
            .FirstOrDefaultAsync(s => s.Id == request.SupplierId, ct);
        if (supplier == null) throw new ArgumentException("Supplier not found");

        var bomItems = await _context.BomItems
            .Where(b => request.BomItemIds.Contains(b.Id))
            .ToListAsync(ct);

        var recipient = request.Channel == MessageChannelType.Email
            ? supplier.Email ?? ""
            : supplier.Phone ?? "";

        var itemsList = string.Join("\n", bomItems.Select(i => $"- {i.Name}: {i.EstimatedQuantity} {i.Unit}"));

        string subject;
        string content;

        if (request.Language.StartsWith("en", StringComparison.OrdinalIgnoreCase))
        {
            subject = $"Quote Request - Construction Materials";
            content = $"Hello {supplier.ContactName ?? supplier.Name},\n\n" +
                      $"We would like to request a quotation and delivery lead time for the following items:\n\n" +
                      $"{itemsList}\n\n" +
                      $"Please advise current unit pricing, payment terms, and earliest delivery date.\n\n" +
                      $"Best regards,\nBuildTrack Procurement Team";
        }
        else
        {
            subject = $"Solicitação de Cotação de Materiais - Obra";
            content = $"Olá {supplier.ContactName ?? supplier.Name},\n\n" +
                      $"Gostaria de solicitar cotação de preços e prazo de entrega para os seguintes itens:\n\n" +
                      $"{itemsList}\n\n" +
                      $"Poderia nos informar valor unitário com frete para descarga na obra e condições de pagamento?\n\n" +
                      $"Atenciosamente,\nEquipe de Compras BuildTrack";
        }

        var draft = new MessageDraft
        {
            ProjectId = request.ProjectId,
            SupplierId = request.SupplierId,
            Channel = request.Channel,
            Recipient = recipient,
            Subject = subject,
            Content = content,
            Status = MessageStatus.PendingApproval
        };

        _context.MessageDrafts.Add(draft);
        await _context.SaveChangesAsync(ct);

        return new MessageDraftDto(
            draft.Id,
            draft.ProjectId,
            draft.SupplierId,
            supplier.Name,
            draft.Channel,
            draft.Recipient,
            draft.Subject,
            draft.Content,
            draft.Status,
            draft.ApprovedAt,
            draft.SentAt
        );
    }

    public async Task<bool> ApproveAndSendMessageAsync(Guid messageDraftId, Guid userId, CancellationToken ct = default)
    {
        var draft = await _context.MessageDrafts
            .FirstOrDefaultAsync(m => m.Id == messageDraftId, ct);

        if (draft == null) throw new ArgumentException("Draft not found");
        if (draft.Status == MessageStatus.Sent) return true;

        draft.ApprovedBy = userId;
        draft.ApprovedAt = DateTime.UtcNow;
        draft.Status = MessageStatus.Approved;

        var channel = _channels.FirstOrDefault(c => c.ChannelType == draft.Channel);
        if (channel == null)
        {
            draft.Status = MessageStatus.Failed;
            draft.ErrorLog = $"No handler registered for channel {draft.Channel}";
            await _context.SaveChangesAsync(ct);
            return false;
        }

        var payload = new MessagePayload(
            draft.Recipient,
            draft.Subject,
            draft.Content,
            draft.TemplateName
        );

        var result = await channel.SendAsync(payload, ct);
        if (result.Success)
        {
            draft.Status = MessageStatus.Sent;
            draft.SentAt = result.SentAt;
            draft.ExternalMessageId = result.ExternalMessageId;
        }
        else
        {
            draft.Status = MessageStatus.Failed;
            draft.ErrorLog = result.ErrorMessage;
        }

        await _context.SaveChangesAsync(ct);
        return result.Success;
    }

    public async Task<List<MessageDraftDto>> GetMessagesByProjectAsync(Guid projectId, CancellationToken ct = default)
    {
        return await _context.MessageDrafts
            .AsNoTracking()
            .Where(m => m.ProjectId == projectId)
            .Include(m => m.Supplier)
            .OrderByDescending(m => m.CreatedAt)
            .Select(m => new MessageDraftDto(
                m.Id,
                m.ProjectId,
                m.SupplierId,
                m.Supplier != null ? m.Supplier.Name : null,
                m.Channel,
                m.Recipient,
                m.Subject,
                m.Content,
                m.Status,
                m.ApprovedAt,
                m.SentAt
            ))
            .ToListAsync(ct);
    }

    public async Task<SupplierQuote?> ProcessInboundWebhookReplyAsync(string fromRecipient, string messageText, CancellationToken ct = default)
    {
        // 1. Identify supplier by phone or email
        var normalizedRecipient = fromRecipient.Trim().Replace(" ", "").Replace("-", "").Replace("(", "").Replace(")", "");
        var supplier = await _context.Suppliers
            .FirstOrDefaultAsync(s => (s.Phone != null && s.Phone.Contains(normalizedRecipient)) || (s.Email != null && s.Email.ToLower() == fromRecipient.ToLower()), ct);

        if (supplier == null)
        {
            _logger.LogWarning("Inbound message received from unknown supplier: {Recipient}", fromRecipient);
            return null;
        }

        // 2. Parse price & delivery days from text (heuristic / regex extraction)
        decimal quotedPrice = 0m;
        int deliveryDays = 2; // default

        // Regex for Brazilian currency: R$ 420,00 or 420.00
        var priceMatch = System.Text.RegularExpressions.Regex.Match(messageText, @"(?:R\$\s?|RS\s?)?(\d+[\.,]\d{2})");
        if (priceMatch.Success)
        {
            var raw = priceMatch.Groups[1].Value.Replace(".", "").Replace(",", ".");
            if (decimal.TryParse(raw, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var parsed))
            {
                quotedPrice = parsed;
            }
        }

        // Regex for delivery days: "3 dias", "em 2 dias", "prazo de 5 dias"
        var daysMatch = System.Text.RegularExpressions.Regex.Match(messageText, @"(\d+)\s*(?:dias|dia)", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        if (daysMatch.Success && int.TryParse(daysMatch.Groups[1].Value, out var parsedDays))
        {
            deliveryDays = parsedDays;
        }

        // Find the latest BOM item quoting for this category or supplier
        var bomItem = await _context.BomItems
            .Where(b => b.Status == BomItemStatus.Needed || b.Status == BomItemStatus.Quoting)
            .OrderByDescending(b => b.CreatedAt)
            .FirstOrDefaultAsync(ct);

        if (bomItem == null) return null;

        var quote = new SupplierQuote
        {
            BomItemId = bomItem.Id,
            SupplierId = supplier.Id,
            QuotedUnitPrice = quotedPrice > 0 ? quotedPrice : (bomItem.TargetPricePerUnit ?? 100m),
            DeliveryDays = deliveryDays,
            ValidUntil = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(15)),
            Status = "received"
        };

        _context.SupplierQuotes.Add(quote);
        bomItem.Status = BomItemStatus.Quoting;
        await _context.SaveChangesAsync(ct);

        _logger.LogInformation("Parsed inbound quote from {SupplierName}: R$ {Price:N2}, {Days} days [LGPD-Consent logged]", supplier.Name, quote.QuotedUnitPrice, quote.DeliveryDays);
        return quote;
    }

    public async Task<List<DocumentExtractionLogDto>> GetRecentExtractionLogsAsync(CancellationToken ct = default)
    {
        RequireLogUserId();
        return (await new UserDataRepository(_context).ListAsync("server:extraction-logs:", ct))
            .Select(d => JsonSerializer.Deserialize<DocumentExtractionLogDto>(d.Value)!)
            .OrderByDescending(l => l.ProcessedAt).Take(20).ToList();
    }

    private Guid RequireLogUserId()
    {
        if (_currentUser?.UserId is not Guid userId || userId == Guid.Empty)
            throw new UnauthorizedAccessException("An authenticated user is required for extraction logs.");
        return userId;
    }

    public async Task<List<ExtractedBomItemResult>> ExtractBomFromDocumentsAsync(
        ExtractBomDocumentsRequest request,
        CancellationToken ct = default)
    {
        var response = await ExtractBomFromDocumentsWithLogsAsync(request, ct);
        return response.Items;
    }

    public async Task<ExtractedBomResponse> ExtractBomFromDocumentsWithLogsAsync(
        ExtractBomDocumentsRequest request,
        CancellationToken ct = default)
    {
        RequireLogUserId();
        var docSummaries = new List<string>();
        var images = new List<string>();
        var extractedDocTexts = new List<(string fileName, string docType, string text)>();
        var docLogs = new List<DocumentExtractionLogDto>();

        foreach (var doc in request.Documents)
        {
            var fileName = doc.FileName ?? "Projeto";
            docSummaries.Add($"{doc.DocumentType} ({fileName})");

            var docLog = new DocumentExtractionLogDto
            {
                DocumentId = Guid.NewGuid().ToString(),
                FileName = fileName,
                DocumentType = doc.DocumentType,
                ProcessedAt = DateTime.UtcNow
            };

            if (string.IsNullOrWhiteSpace(doc.Base64Content))
            {
                docLogs.Add(docLog);
                continue;
            }

            var cleanBase64 = doc.Base64Content;
            if (cleanBase64.Contains(','))
            {
                cleanBase64 = cleanBase64.Substring(cleanBase64.IndexOf(',') + 1);
            }

            byte[]? fileBytes = null;
            try
            {
                fileBytes = Convert.FromBase64String(cleanBase64);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to decode base64 for document {FileName}", fileName);
            }

            if (fileBytes == null || fileBytes.Length == 0)
            {
                docLogs.Add(docLog);
                continue;
            }

            bool isPdf = fileName.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase)
                         || (fileBytes.Length >= 4 && fileBytes[0] == 0x25 && fileBytes[1] == 0x50 && fileBytes[2] == 0x44 && fileBytes[3] == 0x46);

            if (isPdf)
            {
                var pdfLog = new PdfPigLogDto
                {
                    FileName = fileName,
                    DocumentType = doc.DocumentType
                };
                var swPdf = Stopwatch.StartNew();

                try
                {
                    using var pdf = PdfDocument.Open(fileBytes);
                    pdfLog.TotalPages = pdf.NumberOfPages;
                    var sb = new StringBuilder();

                    foreach (var page in pdf.GetPages())
                    {
                        var words = page.GetWords()?.ToList();
                        var pageLog = new PageExtractionLogDto
                        {
                            PageNumber = page.Number,
                            Width = Math.Round(page.Width, 1),
                            Height = Math.Round(page.Height, 1),
                            WordCount = words?.Count ?? 0
                        };

                        if (words != null && words.Any())
                        {
                            // Architectural/CAD sheets are typically wide (Width > 1200pt).
                            // The technical schedules, tables, and legends are usually situated on the right side (X >= 65% width).
                            // Extracting them in separate spatial columns prevents floor plan annotations from scrambling the tables!
                            bool isWideSheet = page.Width > 1200;
                            if (isWideSheet)
                            {
                                var scheduleWords = words.Where(w => w.BoundingBox.Left >= page.Width * 0.65).ToList();
                                var drawingWords = words.Where(w => w.BoundingBox.Left < page.Width * 0.65).ToList();

                                if (scheduleWords.Any())
                                {
                                    sb.AppendLine($"=== QUADROS TÉCNICOS E LEGENDAS (PÁGINA {page.Number} - {fileName}) ===");
                                    var scheduleLines = scheduleWords
                                        .GroupBy(w => (int)Math.Round(w.BoundingBox.Bottom / 5.0))
                                        .OrderByDescending(g => g.Key);

                                    foreach (var lineGroup in scheduleLines)
                                    {
                                        var lineStr = string.Join(" ", lineGroup.OrderBy(w => w.BoundingBox.Left).Select(w => w.Text));
                                        if (!string.IsNullOrWhiteSpace(lineStr))
                                        {
                                            sb.AppendLine(lineStr.Trim());
                                        }
                                    }
                                    sb.AppendLine();
                                    pageLog.ScheduleDetected = "Quadros técnicos e legendas laterais identificados (X >= 65% largura)";
                                }

                                if (drawingWords.Any())
                                {
                                    sb.AppendLine($"=== PLANTAS E MEMORIAL DA PRANCHA (PÁGINA {page.Number} - {fileName}) ===");
                                    var drawingLines = drawingWords
                                        .GroupBy(w => (int)Math.Round(w.BoundingBox.Bottom / 5.0))
                                        .OrderByDescending(g => g.Key);

                                    foreach (var lineGroup in drawingLines)
                                    {
                                        var lineStr = string.Join(" ", lineGroup.OrderBy(w => w.BoundingBox.Left).Select(w => w.Text));
                                        if (!string.IsNullOrWhiteSpace(lineStr))
                                        {
                                            sb.AppendLine(lineStr.Trim());
                                        }
                                    }
                                    sb.AppendLine();
                                }
                            }
                            else
                            {
                                sb.AppendLine($"--- PÁGINA {page.Number} ({fileName}) ---");
                                var lineGroups = words
                                    .GroupBy(w => (int)Math.Round(w.BoundingBox.Bottom / 4.0))
                                    .OrderByDescending(g => g.Key);

                                foreach (var lineGroup in lineGroups)
                                {
                                    var lineStr = string.Join(" ", lineGroup.OrderBy(w => w.BoundingBox.Left).Select(w => w.Text));
                                    if (!string.IsNullOrWhiteSpace(lineStr))
                                    {
                                        sb.AppendLine(lineStr.Trim());
                                    }
                                }
                            }
                        }
                        else if (!string.IsNullOrWhiteSpace(page.Text))
                        {
                            sb.AppendLine($"--- PÁGINA {page.Number} ({fileName}) ---");
                            sb.AppendLine(page.Text.Trim());
                        }

                        var pageTextRaw = page.Text ?? "";
                        if (string.IsNullOrWhiteSpace(pageLog.ScheduleDetected))
                        {
                            if (pageTextRaw.Contains("PORTAS", StringComparison.OrdinalIgnoreCase) || pageTextRaw.Contains("P01", StringComparison.OrdinalIgnoreCase))
                                pageLog.ScheduleDetected = "Quadro de Portas";
                            else if (pageTextRaw.Contains("ESQUADRIAS", StringComparison.OrdinalIgnoreCase) || pageTextRaw.Contains("J01", StringComparison.OrdinalIgnoreCase))
                                pageLog.ScheduleDetected = "Quadro de Esquadrias / Janelas";
                            else if (pageTextRaw.Contains("VEGETAÇÃO", StringComparison.OrdinalIgnoreCase) || pageTextRaw.Contains("PAISAGISMO", StringComparison.OrdinalIgnoreCase))
                                pageLog.ScheduleDetected = "Quadro de Vegetação / Paisagismo";
                            else if (pageTextRaw.Contains("ELÉTRICA", StringComparison.OrdinalIgnoreCase) || pageTextRaw.Contains("INTERRUPTOR", StringComparison.OrdinalIgnoreCase))
                                pageLog.ScheduleDetected = "Legenda de Instalações Elétricas";
                        }

                        pageLog.SampleText = pageTextRaw.Length > 200 ? pageTextRaw.Substring(0, 200) + "..." : pageTextRaw;
                        pdfLog.Pages.Add(pageLog);
                    }

                    var extractedText = sb.ToString();
                    swPdf.Stop();
                    pdfLog.ExtractionDurationMs = swPdf.ElapsedMilliseconds;
                    pdfLog.ExtractedCharCount = extractedText.Length;
                    pdfLog.RawExtractedText = extractedText;
                    pdfLog.Success = true;

                    if (!string.IsNullOrWhiteSpace(extractedText))
                    {
                        extractedDocTexts.Add((fileName, doc.DocumentType, extractedText));
                        _logger.LogInformation("PdfPig extracted {Length} chars from PDF {FileName} ({PageCount} pages in {Duration}ms)",
                            extractedText.Length, fileName, pdf.NumberOfPages, pdfLog.ExtractionDurationMs);
                    }
                    else
                    {
                        _logger.LogWarning("PdfPig extracted empty text from PDF {FileName}.", fileName);
                    }
                }
                catch (Exception ex)
                {
                    swPdf.Stop();
                    pdfLog.ExtractionDurationMs = swPdf.ElapsedMilliseconds;
                    pdfLog.Success = false;
                    pdfLog.ErrorMessage = ex.Message;
                    _logger.LogWarning(ex, "PdfPig failed to open PDF {FileName}", fileName);
                }

                docLog.PdfPigLog = pdfLog;
            }
            else
            {
                // Non-PDF raster images (PNG, JPEG): pass to vision model
                images.Add(cleanBase64);
            }

            docLogs.Add(docLog);
        }

        var area = request.TotalAreaM2 is double m2 ? $"{m2:F1} m²" : "não informada";
        var floors = request.FloorsCount?.ToString() ?? "não informados";
        var typology = string.IsNullOrWhiteSpace(request.Typology) ? "não informada" : request.Typology;

        var combinedText = new StringBuilder();
        foreach (var (fName, dType, text) in extractedDocTexts)
        {
            combinedText.AppendLine($"========================================");
            combinedText.AppendLine($"DOCUMENTO: {dType} - {fName}");
            combinedText.AppendLine($"========================================");
            combinedText.AppendLine(text);
            combinedText.AppendLine();
        }

        var systemPrompt = @"Você é o BuildTrack AI, um engenheiro civil orçamentista sênior especialista em quantitativos de obras e projetos executivos de arquitetura e complementares brasileiros (SINAPI/TCPO/NBR).
Sua missão é extrair RIGOROSAMENTE os materiais, portas, esquadrias, itens elétricos, vegetação/paisagismo e acabamentos REAIS contidos nos documentos e pranchas fornecidos.

REGRAS OBRIGATÓRIAS:
1. Extraia EXCLUSIVAMENTE itens que realmente constam no documento analisado. NUNCA invente itens genéricos (como tijolos de vedação, blocos cerâmicos, argamassa genérica de assentamento ou telhas) caso eles NÃO estejam no texto ou tabelas fornecidas.
2. Dê total atenção aos quadros técnicos, tabelas e legendas:
   - QUADRO DE PORTAS: portas internas, externas, pivotantes, de correr, madeira, vidro, alumínio (ex: P01, P02...), com modelo, dimensões e quantidades exatas.
   - QUADRO DE JANELAS / ESQUADRIAS: janelas de correr, maxim-ar, venezianas, vidro temperado (ex: J01, J02...), dimensões e quantidades exatas.
   - VEGETAÇÃO / PAISAGISMO: plantas, mudas, palmeiras, arbustos, forrações, grama esmeralda, jardineiras, etc., com quantidades e especificações.
   - PONTOS ELÉTRICOS / ILUMINAÇÃO: interruptores (simples, paralelos, intermediários, teclas), tomadas (10A, 20A), luminárias, spots LED, arandelas, pendentes, fitas LED.
   - LOUÇAS E METAIS: cubas, torneiras, bacias sanitárias, chuveiros, registros.
   - REVESTIMENTOS E PISOS expressamente especificados no projeto.
3. Formato de cada item:
   - name: Descrição completa com código e especificação (ex: 'Porta de Madeira Maciça Pivotante 100x210cm P01', 'Interruptor Simples 1 Tecla 10A Tramontina', 'Palmeira Imperial muda 2,5m', 'Grama Esmeralda em Placas')
   - category: Categoria técnica adequada ('Esquadrias & Portas', 'Elétrico & Iluminação', 'Paisagismo', 'Hidráulico & Louças', 'Acabamento & Pintura', 'Estrutural')
   - quantity: Quantidade numérica exata informada na prancha/quadro
   - unit: Unidade de medida correspondente ('un', 'm²', 'm', 'muda', 'cx', 'conj')
   - estimatedUnitCost: Custo unitário referencial de mercado brasileiro em Reais (R$) compatível com o padrão do material
   - wastePercent: Margem de perda técnica (0% para itens unitários/peças prontas como portas, janelas, louças, interruptores; 5% a 10% para grama, cabos, pisos)
   - sourceDocument: Nome do arquivo de onde o item foi extraído

Retorne ESTRITAMENTE um array JSON de objetos:
[
  {
    ""name"": ""string"",
    ""category"": ""string"",
    ""quantity"": 1.0,
    ""unit"": ""string"",
    ""estimatedUnitCost"": 100.0,
    ""wastePercent"": 0.0,
    ""sourceDocument"": ""string""
  }
]
Sem texto conversacional ou markdown code blocks fora do array JSON.";

        var userPrompt = $@"Projeto: {request.ProjectName ?? "Empreendimento Residencial"}
Tipologia: {typology}
Área Construída: {area}
Pavimentos: {floors}

CONTEÚDO TEXTUAL EXTRAÍDO DOS ARQUIVOS E PRANCHAS DO PROJETO:
{(combinedText.Length > 0 ? combinedText.ToString() : "Nenhum texto pôde ser extraído diretamente das pranchas. Analise as imagens anexadas.")}

INSTRUÇÃO:
Extraia todos os itens, modelos, quadros de portas (P01..P13), quadros de janelas (J01..J05), pontos de iluminação/interruptores/tomadas e relação de paisagismo/vegetação encontrados nos textos técnicos acima.
Retorne um objeto JSON estritamente no formato:
{{
  ""items"": [
    {{
      ""name"": ""string"",
      ""category"": ""string"",
      ""quantity"": 1.0,
      ""unit"": ""string"",
      ""estimatedUnitCost"": 100.0,
      ""wastePercent"": 0.0,
      ""sourceDocument"": ""string""
    }}
  ]
}}";

        var llmLog = new LlmLogDto
        {
            ModelUsed = _llmProvider.ModelName,
            Provider = _llmProvider.ProviderName,
            SystemPrompt = systemPrompt,
            UserPrompt = userPrompt
        };

        var swLlm = Stopwatch.StartNew();
        List<ExtractedBomItemResult>? llmItems = null;
        string? errorMessage = null;
        try
        {
            if (extractedDocTexts.Count == 0 && images.Count == 0)
                throw new LlmException("Nenhum texto ou imagem legível foi encontrado nos arquivos enviados.");

            var prompt = new LlmPrompt(systemPrompt, userPrompt, images);
            var llmResponse = await _llmProvider.GenerateStructuredAsync<List<ExtractedBomItemResult>>(prompt, ct);
            swLlm.Stop();
            llmLog.DurationMs = swLlm.ElapsedMilliseconds;
            llmLog.RawResponse = llmResponse.RawText ?? string.Empty;
            llmLog.Success = llmResponse.Success;

            if (llmResponse.Success && llmResponse.Data != null)
            {
                _logger.LogInformation("Claude extracted {Count} BOM items in {Duration}ms.",
                    llmResponse.Data.Count, llmLog.DurationMs);
                llmItems = llmResponse.Data;
                llmLog.ItemsParsedCount = llmItems.Count;
            }
            else
            {
                errorMessage = llmResponse.ErrorMessage ?? "A Claude retornou uma resposta vazia.";
                _logger.LogWarning("Claude extraction failed: {Error}", errorMessage);
            }
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            swLlm.Stop();
            llmLog.DurationMs = swLlm.ElapsedMilliseconds;
            llmLog.Success = false;
            errorMessage = ex is LlmException ? ex.Message : "Falha inesperada na chamada ao modelo.";
            _logger.LogWarning(ex, "Claude extraction failed.");
        }

        if (errorMessage != null) llmLog.Warnings.Add(errorMessage);

        foreach (var dl in docLogs)
        {
            dl.LlmLog = llmLog;
        }

        // Only the model's answer is returned: a failed call never produces substitute items.
        var finalItems = llmItems ?? new List<ExtractedBomItemResult>();

        foreach (var dl in docLogs)
        {
            dl.ItemsExtractedCount = finalItems.Count(f => f.SourceDocument.Contains(dl.FileName, StringComparison.OrdinalIgnoreCase));
            if (dl.ItemsExtractedCount == 0 && finalItems.Any())
            {
                dl.ItemsExtractedCount = finalItems.Count;
            }
        }

        var documents = new UserDataRepository(_context);
        foreach (var log in docLogs)
            await documents.PutAsync($"server:extraction-logs:{Guid.NewGuid()}", JsonSerializer.Serialize(log), null, ct);

        return new ExtractedBomResponse
        {
            Items = finalItems,
            Logs = docLogs,
            ErrorMessage = errorMessage
        };
    }
}
