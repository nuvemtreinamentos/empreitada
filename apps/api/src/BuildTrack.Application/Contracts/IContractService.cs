namespace BuildTrack.Application.Contracts;

public interface IContractService
{
    Task<ContractDto?> GetContractByProjectAsync(Guid projectId, CancellationToken ct = default);
    Task<ContractDto> GenerateContractAsync(GenerateContractRequest request, CancellationToken ct = default);
    Task<ContractDto> UploadContractorSignedAsync(UploadContractorSignedRequest request, CancellationToken ct = default);
    Task<WhatsAppSimulationResponse> SendContractToClientWhatsAppAsync(SendClientWhatsAppRequest request, CancellationToken ct = default);
    Task<ContractDto> ReceiveClientSignedContractAsync(ReceiveClientSignedRequest request, CancellationToken ct = default);
}
