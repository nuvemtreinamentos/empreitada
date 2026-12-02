using BuildTrack.Application.Contracts;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ContractsController : ControllerBase
{
    private readonly IContractService _contractService;

    public ContractsController(IContractService contractService)
    {
        _contractService = contractService;
    }

    [HttpGet("project/{projectId:guid}")]
    public async Task<ActionResult<ContractDto>> GetContract(Guid projectId, CancellationToken ct)
    {
        var contract = await _contractService.GetContractByProjectAsync(projectId, ct);
        if (contract == null) return NotFound();
        return Ok(contract);
    }

    [HttpPost("generate")]
    public async Task<ActionResult<ContractDto>> GenerateContract([FromBody] GenerateContractRequest request, CancellationToken ct)
    {
        var contract = await _contractService.GenerateContractAsync(request, ct);
        return Ok(contract);
    }

    [HttpPost("contractor-sign")]
    public async Task<ActionResult<ContractDto>> UploadContractorSigned([FromBody] UploadContractorSignedRequest request, CancellationToken ct)
    {
        var contract = await _contractService.UploadContractorSignedAsync(request, ct);
        return Ok(contract);
    }

    [HttpPost("send-client-whatsapp")]
    public async Task<ActionResult<WhatsAppSimulationResponse>> SendClientWhatsApp([FromBody] SendClientWhatsAppRequest request, CancellationToken ct)
    {
        var response = await _contractService.SendContractToClientWhatsAppAsync(request, ct);
        return Ok(response);
    }

    [HttpPost("client-sign")]
    public async Task<ActionResult<ContractDto>> ReceiveClientSigned([FromBody] ReceiveClientSignedRequest request, CancellationToken ct)
    {
        var contract = await _contractService.ReceiveClientSignedContractAsync(request, ct);
        return Ok(contract);
    }
}
