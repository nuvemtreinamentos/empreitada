namespace BuildTrack.Application.Contracts;

public enum ContractStatus
{
    Draft,
    AwaitingContractorGovBr,
    ContractorSigned,
    SentToClientWhatsApp,
    ClientSignedGovBr,
    Completed
}

public record ContractScheduleItemDto(
    string Id,
    int Order,
    string StageName,
    decimal PhysicalProgressPercent,
    decimal DisbursementAmount,
    decimal AccumulatedPercentage,
    int ExpectedCompletionDays,
    string MeasurementCriteria
);

public record ContractDto(
    Guid Id,
    Guid ProjectId,
    string ContractNumber,
    string ContractorName,
    string ContractorCnpjCpf,
    string ContractorCreaCau,
    string ContractorRepresentative,
    string ClientName,
    string ClientCpf,
    string ClientPhone,
    string ClientEmail,
    string ProjectAddress,
    string Typology,
    decimal TotalAreaM2,
    int FloorsCount,
    decimal TotalValue,
    string Status,
    List<ContractScheduleItemDto> PhysicalFinancialSchedule,
    string ContractHtml,
    string? ContractPdfBase64,
    string? ContractorSignedPdfBase64,
    DateTime? ContractorSignedAt,
    string? ContractorGovBrVerification,
    DateTime? WhatsAppDispatchedAt,
    string? WhatsAppMessagePreview,
    string? ClientSignedPdfBase64,
    DateTime? ClientSignedAt,
    string? ClientGovBrVerification,
    DateTime? CompletedAt,
    DateTime CreatedAt,
    DateTime UpdatedAt
);

public record GenerateContractRequest(
    Guid ProjectId,
    string? ContractorName,
    string? ContractorCnpjCpf,
    string? ContractorCreaCau,
    string? ClientName,
    string? ClientCpf,
    string? ClientPhone,
    string? ClientEmail,
    decimal? TotalValue,
    decimal? TotalAreaM2,
    int? FloorsCount,
    string? Address,
    string? Typology
);

public record UploadContractorSignedRequest(
    Guid ProjectId,
    string PdfBase64,
    string? GovBrHash,
    string? Notes
);

public record SendClientWhatsAppRequest(
    Guid ProjectId,
    string? CustomMessage
);

public record ReceiveClientSignedRequest(
    Guid ProjectId,
    string PdfBase64,
    string? SenderPhone,
    string? GovBrHash,
    string? Notes
);

public record WhatsAppSimulationResponse(
    bool Success,
    string MessageSid,
    string ToPhone,
    string MessageText,
    string DocumentDownloadUrl,
    DateTime SentAt
);
