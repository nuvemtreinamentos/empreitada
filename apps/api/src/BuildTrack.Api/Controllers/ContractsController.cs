using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ContractsController : ControllerBase
{
    private ObjectResult Unavailable() =>
        StatusCode(503, "Fluxo de contratos indisponível: assinatura e envio ainda não estão configurados.");

    [HttpGet("project/{projectId:guid}")]
    public IActionResult GetContract(Guid projectId) => Unavailable();

    [HttpPost("generate")]
    public IActionResult GenerateContract() => Unavailable();

    [HttpPost("contractor-sign")]
    public IActionResult UploadContractorSigned() => Unavailable();

    [HttpPost("send-client-whatsapp")]
    public IActionResult SendClientWhatsApp() => Unavailable();

    [HttpPost("client-sign")]
    public IActionResult ReceiveClientSigned() => Unavailable();
}
