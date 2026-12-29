using BuildTrack.Application.Procurement;
using Microsoft.Extensions.Logging;

namespace BuildTrack.Infrastructure.Services.Materials;

/// <summary>Rules first; the model only reads what the rules cannot vouch for.</summary>
public class HybridMaterialReader(IMaterialModel model, ILogger<HybridMaterialReader> logger) : IMaterialReader
{
    public async Task<MaterialReport> ReadAsync(AgentInputFile file, CancellationToken ct)
    {
        if (file.ContentType != "application/pdf") return await model.ExtractAsync(file, null, ct);

        var local = PdfMaterialParser.Read(file.Content, file.FileName);
        if (local.NeedsModel)
        {
            logger.LogInformation("Material extraction of {FileName} uses Claude: {Reason}", file.FileName, local.Reason);
            return await model.ExtractAsync(file, local.Text.Trim().Length == 0 ? null : local.Text, ct);
        }

        logger.LogInformation("Material extraction of {FileName} done locally: {ItemCount} item(s)", file.FileName, local.Items.Count);
        return new MaterialReport
        {
            Itens = local.Items,
            ItensNaoQuantificados = local.Items.Count > 0
                ? []
                : [new ReportUnquantified { Item = file.FileName, Motivo = "Nenhum quadro de quantidades na prancha." }]
        };
    }
}
