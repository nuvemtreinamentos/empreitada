using System.Text.Json;
using System.Text;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.UserData;

namespace BuildTrack.Application.Contracts;

public class ContractService : IContractService
{
    private readonly UserDataRepository _documents;
    private readonly ICurrentUser? _currentUser;

    public ContractService(UserDataRepository documents, ICurrentUser? currentUser = null)
    {
        _documents = documents;
        _currentUser = currentUser;
    }

    private Guid RequireUserId()
    {
        if (_currentUser?.UserId is not Guid userId || userId == Guid.Empty)
            throw new UnauthorizedAccessException("An authenticated user is required.");
        return userId;
    }

    public async Task<ContractDto?> GetContractByProjectAsync(Guid projectId, CancellationToken ct = default)
    {
        RequireUserId();
        var document = await _documents.GetAsync($"server:contract:{projectId}", ct);
        return document == null ? null : JsonSerializer.Deserialize<ContractDto>(document.Value);
    }

    public async Task<ContractDto> GenerateContractAsync(GenerateContractRequest request, CancellationToken ct = default)
    {
        RequireUserId();
        var contract = CreateContractFromRequest(request);
        var key = $"server:contract:{request.ProjectId}";
        var existing = await _documents.GetAsync(key, ct);
        await _documents.PutAsync(key, JsonSerializer.Serialize(contract), existing?.Revision, ct);
        return CopyContract(contract);
    }

    public Task<ContractDto> UploadContractorSignedAsync(UploadContractorSignedRequest request, CancellationToken ct = default)
    {
        RequireUserId();
        throw new NotSupportedException("Gov.BR signature verification is unavailable. No signature was verified or contract status changed.");
    }

    public Task<WhatsAppSimulationResponse> SendContractToClientWhatsAppAsync(SendClientWhatsAppRequest request, CancellationToken ct = default)
    {
        RequireUserId();
        throw new NotSupportedException("WhatsApp transport is unavailable. No contract was sent or contract status changed.");
    }

    public Task<ContractDto> ReceiveClientSignedContractAsync(ReceiveClientSignedRequest request, CancellationToken ct = default)
    {
        RequireUserId();
        throw new NotSupportedException("Gov.BR signature verification is unavailable. The contract was not marked signed or completed.");
    }

    private static ContractDto CopyContract(ContractDto contract) => contract with
    {
        PhysicalFinancialSchedule = contract.PhysicalFinancialSchedule.ToList()
    };

    private static ContractDto CreateContractFromRequest(GenerateContractRequest req)
    {
        if (req.ProjectId == Guid.Empty ||
            string.IsNullOrWhiteSpace(req.ContractorName) ||
            string.IsNullOrWhiteSpace(req.ContractorCnpjCpf) ||
            string.IsNullOrWhiteSpace(req.ContractorCreaCau) ||
            string.IsNullOrWhiteSpace(req.ClientName) ||
            string.IsNullOrWhiteSpace(req.ClientCpf) ||
            string.IsNullOrWhiteSpace(req.Address) ||
            string.IsNullOrWhiteSpace(req.Typology) ||
            req.TotalValue is null or <= 0 ||
            req.TotalAreaM2 is null or <= 0 ||
            req.FloorsCount is null or <= 0)
            throw new ArgumentException("Real contractor, client, project address, typology, price, area and floor count are required.");

        var totalValue = req.TotalValue.Value;
        // The request does not contain agreed stages or payment terms.
        var schedule = new List<ContractScheduleItemDto>();
        var contractNumber = $"CTR-{DateTime.UtcNow.Year}-{req.ProjectId.ToString()[..4].ToUpper()}";

        var html = BuildContractLegalText(
            contractNumber: contractNumber,
            contractor: req.ContractorName,
            contractorDoc: req.ContractorCnpjCpf,
            crea: req.ContractorCreaCau,
            client: req.ClientName,
            clientDoc: req.ClientCpf,
            address: req.Address,
            typology: req.Typology,
            areaM2: req.TotalAreaM2.Value,
            floors: req.FloorsCount.Value,
            totalValue: totalValue,
            schedule: schedule
        );

        return new ContractDto(
            Id: Guid.NewGuid(),
            ProjectId: req.ProjectId,
            ContractNumber: contractNumber,
            ContractorName: req.ContractorName,
            ContractorCnpjCpf: req.ContractorCnpjCpf,
            ContractorCreaCau: req.ContractorCreaCau,
            ContractorRepresentative: string.Empty,
            ClientName: req.ClientName,
            ClientCpf: req.ClientCpf,
            ClientPhone: req.ClientPhone ?? string.Empty,
            ClientEmail: req.ClientEmail ?? string.Empty,
            ProjectAddress: req.Address,
            Typology: req.Typology,
            TotalAreaM2: req.TotalAreaM2.Value,
            FloorsCount: req.FloorsCount.Value,
            TotalValue: totalValue,
            Status: nameof(ContractStatus.Draft),
            PhysicalFinancialSchedule: schedule,
            ContractHtml: html,
            ContractPdfBase64: null,
            ContractorSignedPdfBase64: null,
            ContractorSignedAt: null,
            ContractorGovBrVerification: null,
            WhatsAppDispatchedAt: null,
            WhatsAppMessagePreview: null,
            ClientSignedPdfBase64: null,
            ClientSignedAt: null,
            ClientGovBrVerification: null,
            CompletedAt: null,
            CreatedAt: DateTime.UtcNow,
            UpdatedAt: DateTime.UtcNow
        );
    }

    private static string BuildContractLegalText(
        string contractNumber,
        string contractor,
        string contractorDoc,
        string crea,
        string client,
        string clientDoc,
        string address,
        string typology,
        decimal areaM2,
        int floors,
        decimal totalValue,
        List<ContractScheduleItemDto> schedule)
    {
        var sb = new StringBuilder();
        sb.AppendLine($"<div class='contract-document' style='font-family: serif; line-height: 1.6; color: #1e293b;'>");
        sb.AppendLine($"<h2 style='text-align: center; margin-bottom: 4px; text-transform: uppercase;'>CONTRATO DE EMPREITADA GLOBAL DE CONSTRUÇÃO CIVIL</h2>");
        sb.AppendLine($"<p style='text-align: center; font-size: 13px; font-weight: bold; margin-top: 0;'>Instrumento Particular sob as Normas do Código Civil Brasileiro (Arts. 610 a 626)</p>");
        sb.AppendLine($"<p style='text-align: right; font-size: 12px; font-family: monospace;'>Contrato nº: <strong>{contractNumber}</strong></p>");
        sb.AppendLine("<p><strong>MINUTA NÃO ASSINADA:</strong> texto-base sujeito à revisão e aprovação das partes. Nenhuma assinatura, notificação ou aprovação foi verificada.</p>");
        sb.AppendLine("<hr style='border: 0; border-top: 1px solid #cbd5e1; margin: 16px 0;' />");

        sb.AppendLine("<h3>CLÁUSULA PRIMEIRA – DAS PARTES</h3>");
        sb.AppendLine($"<p><strong>CONTRATADA (EMPREITEIRA):</strong> <strong>{contractor}</strong>, inscrita sob o CNPJ/CPF nº {contractorDoc}, responsável técnico registrado no {crea}, com sede/domicílio profissional estabelecido para fins de notificação.</p>");
        sb.AppendLine($"<p><strong>CONTRATANTE (PROPRIETÁRIO):</strong> <strong>{client}</strong>, inscrito sob o CPF nº {clientDoc}, proprietário e legítimo possuidor do imóvel objeto deste instrumento.</p>");

        sb.AppendLine("<h3>CLÁUSULA SEGUNDA – DO OBJETO E CARACTERÍSTICAS TÉCNICAS</h3>");
        sb.AppendLine($"<p>2.1. O presente contrato tem por objeto a execução, em regime de empreitada global (materiais e mão de obra), da edificação <strong>{typology}</strong>, com área construída de <strong>{areaM2:F2} m²</strong> em <strong>{floors} pavimentos</strong>, localizada no endereço: <strong>{address}</strong>.</p>");
        sb.AppendLine("<p>2.2. A CONTRATADA compromete-se a executar os serviços em estrita conformidade com os projetos arquitetônico, estrutural, elétrico e hidrossanitário aprovados, observando rigorosamente as normas técnicas da ABNT, especialmente a NBR 12.721 e a NR-18 (Segurança e Saúde no Trabalho na Construção).</p>");
        sb.AppendLine("<p>2.3. É de responsabilidade exclusiva da CONTRATADA o recolhimento da Anotação de Responsabilidade Técnica (ART/CREA) ou Registro de Responsabilidade Técnica (RRT/CAU) de execução de obra antes do início efetivo dos trabalhos.</p>");

        sb.AppendLine("<h3>CLÁUSULA TERCEIRA – DO PREÇO E DO CRONOGRAMA FÍSICO-FINANCEIRO</h3>");
        sb.AppendLine($"<p>3.1. O valor total ajustado para a execução do objeto é de <strong>{totalValue:C2}</strong> (moeda corrente nacional), fixo e irreajustável pelo período regular de execução previsto.</p>");
        sb.AppendLine("<p>3.2. As liberações financeiras serão efetuadas estritamente vinculadas às <strong>Medições Visuais e Físicas</strong> efetuadas no canteiro de obras e registradas na plataforma BuildTrack, obedecendo ao seguinte Cronograma Físico-Financeiro:</p>");
        if (schedule.Count == 0)
            sb.AppendLine("<p>Cronograma pendente: etapas, prazos e parcelas devem ser definidos e aprovados pelas partes; nenhum valor de parcela foi gerado.</p>");

        sb.AppendLine("<table style='width: 100%; border-collapse: collapse; font-size: 11px; margin: 12px 0;'>");
        sb.AppendLine("<thead><tr style='background: #f1f5f9; border-bottom: 2px solid #cbd5e1;'>");
        sb.AppendLine("<th style='padding: 6px; text-align: left;'>Etapa / Marco Construtivo</th>");
        sb.AppendLine("<th style='padding: 6px; text-align: center;'>Físico %</th>");
        sb.AppendLine("<th style='padding: 6px; text-align: right;'>Desembolso (R$)</th>");
        sb.AppendLine("<th style='padding: 6px; text-align: left;'>Critério de Medição para Liberação</th>");
        sb.AppendLine("</tr></thead><tbody>");

        foreach (var item in schedule)
        {
            sb.AppendLine("<tr style='border-bottom: 1px solid #e2e8f0;'>");
            sb.AppendLine($"<td style='padding: 6px;'><strong>{item.StageName}</strong></td>");
            sb.AppendLine($"<td style='padding: 6px; text-align: center;'>{item.PhysicalProgressPercent:F1}%</td>");
            sb.AppendLine($"<td style='padding: 6px; text-align: right; font-family: monospace;'><strong>{item.DisbursementAmount:C2}</strong></td>");
            sb.AppendLine($"<td style='padding: 6px; color: #475569;'>{item.MeasurementCriteria}</td>");
            sb.AppendLine("</tr>");
        }
        sb.AppendLine("</tbody></table>");

        sb.AppendLine("<h3>CLÁUSULA QUARTA – DAS OBRIGAÇÕES DAS PARTES</h3>");
        sb.AppendLine("<p>4.1. <strong>Da Empreiteira:</strong> Fornecer materiais de primeira qualidade com laudos e ensaios, manter equipe registrada e com EPIs completos (NR-6 e NR-18), fornecer seguro contra terceiros e despesas trabalhistas, manter diário de obra e atualizações fotográficas na plataforma.</p>");
        sb.AppendLine("<p>4.2. <strong>Do Contratante:</strong> Garantir livre acesso ao terreno, efetuar os pagamentos das parcelas em até 3 (três) dias úteis após a aprovação da medição correspondente, abster-se de dar ordens diretas aos operários sem consentimento do responsável técnico.</p>");

        sb.AppendLine("<h3>CLÁUSULA QUINTA – DA ASSINATURA ELETRÔNICA QUALIFICADA (GOV.BR)</h3>");
        sb.AppendLine("<p>5.1. Em observância à Lei Federal nº 14.063/2020, as partes concordam expressamente que a validade jurídica deste contrato dá-se mediante <strong>Assinatura Eletrônica Avançada/Qualificada através da plataforma oficial Gov.BR</strong> (assinador.iti.br), dispensando reconhecimento de firma físico em cartório.</p>");
        sb.AppendLine("<p>5.2. As notificações, links para assinatura e comprovantes de recebimento tramitados pelo canal oficial de WhatsApp cadastrado possuem eficácia probatória plena entre as partes.</p>");

        sb.AppendLine("<h3>CLÁUSULA SEXTA – DO FORO</h3>");
        sb.AppendLine("<p>Para dirimir quaisquer controvérsias oriundas deste instrumento, as partes elegem o foro da Comarca onde se localiza o imóvel, com renúncia a qualquer outro, por mais privilegiado que seja.</p>");

        sb.AppendLine("<br/><div style='margin-top: 30px; border-top: 1px dashed #cbd5e1; padding-top: 15px;'>");
        sb.AppendLine("<p style='font-size: 11px; color: #64748b;'>Minuta sem validação de assinatura Gov.BR. Integração de assinatura e envio indisponível.</p>");
        sb.AppendLine("</div></div>");

        return sb.ToString();
    }
}
