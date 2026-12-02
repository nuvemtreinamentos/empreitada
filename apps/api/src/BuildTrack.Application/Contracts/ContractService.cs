using System.Collections.Concurrent;
using System.Text;

namespace BuildTrack.Application.Contracts;

public class ContractService : IContractService
{
    private static readonly ConcurrentDictionary<Guid, ContractDto> _contracts = new();

    public Task<ContractDto?> GetContractByProjectAsync(Guid projectId, CancellationToken ct = default)
    {
        if (_contracts.TryGetValue(projectId, out var contract))
        {
            return Task.FromResult<ContractDto?>(contract);
        }

        // Auto-generate initial draft if requested
        var initial = CreateDefaultContract(projectId);
        _contracts.TryAdd(projectId, initial);
        return Task.FromResult<ContractDto?>(initial);
    }

    public Task<ContractDto> GenerateContractAsync(GenerateContractRequest request, CancellationToken ct = default)
    {
        var contract = CreateContractFromRequest(request);
        _contracts[request.ProjectId] = contract;
        return Task.FromResult(contract);
    }

    public Task<ContractDto> UploadContractorSignedAsync(UploadContractorSignedRequest request, CancellationToken ct = default)
    {
        if (!_contracts.TryGetValue(request.ProjectId, out var current))
        {
            current = CreateDefaultContract(request.ProjectId);
        }

        var verificationCode = string.IsNullOrWhiteSpace(request.GovBrHash)
            ? $"GOVBR-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..8].ToUpper()}"
            : request.GovBrHash;

        var updated = current with
        {
            Status = nameof(ContractStatus.ContractorSigned),
            ContractorSignedPdfBase64 = request.PdfBase64,
            ContractorSignedAt = DateTime.UtcNow,
            ContractorGovBrVerification = verificationCode,
            UpdatedAt = DateTime.UtcNow
        };

        _contracts[request.ProjectId] = updated;
        return Task.FromResult(updated);
    }

    public Task<WhatsAppSimulationResponse> SendContractToClientWhatsAppAsync(SendClientWhatsAppRequest request, CancellationToken ct = default)
    {
        if (!_contracts.TryGetValue(request.ProjectId, out var current))
        {
            current = CreateDefaultContract(request.ProjectId);
        }

        var clientName = current.ClientName;
        var downloadUrl = $"https://buildtrack.app/contracts/view/{current.Id}";
        var govBrUrl = "https://assinador.iti.br";

        var msgText = request.CustomMessage ??
            $"Olá, {clientName}! O contrato de empreitada da sua obra ({current.ContractNumber}) já foi assinado pelo responsável técnico e está pronto para sua assinatura digital no Gov.BR.\n\n" +
            $"📄 1. Baixe o contrato aqui: {downloadUrl}\n" +
            $"✍️ 2. Assine gratuitamente pelo portal oficial Gov.BR: {govBrUrl}\n" +
            $"📲 3. Após assinar, basta responder a esta mensagem anexando o PDF assinado pelo Gov.BR para validação e início das obras!";

        var updated = current with
        {
            Status = nameof(ContractStatus.SentToClientWhatsApp),
            WhatsAppDispatchedAt = DateTime.UtcNow,
            WhatsAppMessagePreview = msgText,
            UpdatedAt = DateTime.UtcNow
        };

        _contracts[request.ProjectId] = updated;

        return Task.FromResult(new WhatsAppSimulationResponse(
            Success: true,
            MessageSid: $"WA-{Guid.NewGuid().ToString("N")[..12]}",
            ToPhone: current.ClientPhone,
            MessageText: msgText,
            DocumentDownloadUrl: downloadUrl,
            SentAt: DateTime.UtcNow
        ));
    }

    public Task<ContractDto> ReceiveClientSignedContractAsync(ReceiveClientSignedRequest request, CancellationToken ct = default)
    {
        if (!_contracts.TryGetValue(request.ProjectId, out var current))
        {
            current = CreateDefaultContract(request.ProjectId);
        }

        var clientVerification = string.IsNullOrWhiteSpace(request.GovBrHash)
            ? $"GOVBR-CLIENT-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..8].ToUpper()}"
            : request.GovBrHash;

        var updated = current with
        {
            Status = nameof(ContractStatus.Completed),
            ClientSignedPdfBase64 = request.PdfBase64,
            ClientSignedAt = DateTime.UtcNow,
            ClientGovBrVerification = clientVerification,
            CompletedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _contracts[request.ProjectId] = updated;
        return Task.FromResult(updated);
    }

    private static ContractDto CreateDefaultContract(Guid projectId)
    {
        var req = new GenerateContractRequest(
            ProjectId: projectId,
            ContractorName: "Alcantara Engenharia & Construções Ltda.",
            ContractorCnpjCpf: "44.912.834/0001-90",
            ContractorCreaCau: "CREA-SP 5069871234/D",
            ClientName: "Carlos Eduardo Mendes",
            ClientCpf: "284.910.428-11",
            ClientPhone: "+55 19 99821-4321",
            ClientEmail: "carlos.mendes@email.com",
            TotalValue: 720000m,
            TotalAreaM2: 240m,
            FloorsCount: 2,
            Address: "Jardim das Palmeiras, Rua das Acácias, 140 - Campinas/SP",
            Typology: "Residencial Unifamiliar Sobrado Alto Padrão"
        );

        return CreateContractFromRequest(req);
    }

    private static ContractDto CreateContractFromRequest(GenerateContractRequest req)
    {
        var totalValue = req.TotalValue ?? 720000m;
        var schedule = GeneratePhysicalFinancialSchedule(totalValue);
        var contractNumber = $"CTR-{DateTime.UtcNow.Year}-{req.ProjectId.ToString()[..4].ToUpper()}";

        var html = BuildContractLegalText(
            contractNumber: contractNumber,
            contractor: req.ContractorName ?? "Alcantara Engenharia & Construções Ltda.",
            contractorDoc: req.ContractorCnpjCpf ?? "44.912.834/0001-90",
            crea: req.ContractorCreaCau ?? "CREA-SP 5069871234/D",
            client: req.ClientName ?? "Carlos Eduardo Mendes",
            clientDoc: req.ClientCpf ?? "284.910.428-11",
            address: req.Address ?? "Jardim das Palmeiras, Rua das Acácias, 140 - Campinas/SP",
            typology: req.Typology ?? "Residencial Unifamiliar Sobrado Alto Padrão",
            areaM2: req.TotalAreaM2 ?? 240m,
            floors: req.FloorsCount ?? 2,
            totalValue: totalValue,
            schedule: schedule
        );

        return new ContractDto(
            Id: Guid.NewGuid(),
            ProjectId: req.ProjectId,
            ContractNumber: contractNumber,
            ContractorName: req.ContractorName ?? "Alcantara Engenharia & Construções Ltda.",
            ContractorCnpjCpf: req.ContractorCnpjCpf ?? "44.912.834/0001-90",
            ContractorCreaCau: req.ContractorCreaCau ?? "CREA-SP 5069871234/D",
            ContractorRepresentative: "Eng. Thiago Alcantara",
            ClientName: req.ClientName ?? "Carlos Eduardo Mendes",
            ClientCpf: req.ClientCpf ?? "284.910.428-11",
            ClientPhone: req.ClientPhone ?? "+55 19 99821-4321",
            ClientEmail: req.ClientEmail ?? "carlos.mendes@email.com",
            ProjectAddress: req.Address ?? "Jardim das Palmeiras, Rua das Acácias, 140 - Campinas/SP",
            Typology: req.Typology ?? "Residencial Unifamiliar Sobrado Alto Padrão",
            TotalAreaM2: req.TotalAreaM2 ?? 240m,
            FloorsCount: req.FloorsCount ?? 2,
            TotalValue: totalValue,
            Status: nameof(ContractStatus.AwaitingContractorGovBr),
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

    private static List<ContractScheduleItemDto> GeneratePhysicalFinancialSchedule(decimal totalValue)
    {
        var stages = new (string Name, decimal Pct, int Days, string Criteria)[]
        {
            ("1. Mobilização, Canteiro & Terraplenagem", 5.0m, 20, "Canteiro aprovado, terraplenagem e locação topográfica"),
            ("2. Fundações Profundas & Baldrames", 15.0m, 35, "Estacas e vigas baldrames concretadas com impermeabilização"),
            ("3. Estrutura de Concreto Armado (Pilares, Vigas & Lajes)", 25.0m, 60, "Desforma da última laje com ensaios de rompimento fck >= 30MPa"),
            ("4. Alvenarias de Vedação & Vergas/Contravergas", 15.0m, 40, "Paredes levantadas e prontas para tubulações"),
            ("5. Cobertura, Calhas & Impermeabilizações", 10.0m, 30, "Telhado estanque e impermeabilização com teste de lâmina d'água 72h"),
            ("6. Instalações Elétricas & Hidrossanitárias (Passagem)", 10.0m, 35, "Tubulações passadas, quadros instalados e teste de pressão estanque"),
            ("7. Revestimentos, Contrapisos & Esquadrias", 12.0m, 45, "Porcelanatos assentados e caixilhos/portas instalados"),
            ("8. Pintura Geral, Louças & Limpeza Final / Entrega", 8.0m, 30, "Vistoria final do cliente aprovada e emissão de Habite-se")
        };

        var list = new List<ContractScheduleItemDto>();
        decimal acc = 0;
        int order = 1;

        foreach (var s in stages)
        {
            acc += s.Pct;
            var amount = Math.Round(totalValue * (s.Pct / 100m), 2);
            list.Add(new ContractScheduleItemDto(
                Id: $"sched-{order}",
                Order: order,
                StageName: s.Name,
                PhysicalProgressPercent: s.Pct,
                DisbursementAmount: amount,
                AccumulatedPercentage: acc,
                ExpectedCompletionDays: s.Days,
                MeasurementCriteria: s.Criteria
            ));
            order++;
        }

        return list;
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
        sb.AppendLine("<p style='font-size: 11px; color: #64748b;'>Documento pronto para tramitação digital e conferência de hashes Gov.BR.</p>");
        sb.AppendLine("</div></div>");

        return sb.ToString();
    }
}
