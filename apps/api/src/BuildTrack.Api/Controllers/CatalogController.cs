using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Infrastructure.Services.Catalog;
using BuildTrack.Infrastructure.Services.Sinapi;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/catalog")]
public class CatalogController(
    CatalogService catalog, CuratorRunner curator, SinapiSyncService sinapiSync, ICurrentUser currentUser,
    IConfiguration configuration) : ControllerBase
{
    // Sem administrador configurado, ninguém altera o catálogo.
    private bool IsAdmin => currentUser.UserId is Guid id
        && (configuration["Catalog:AdminUserIds"] ?? "")
            .Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Any(value => Guid.TryParse(value, out var admin) && admin == id);

    private ObjectResult AdminOnly() =>
        Problem("Apenas o administrador do catálogo pode fazer isso.", statusCode: 403);

    [HttpGet("products")]
    public async Task<ActionResult<ProductPage>> Products(
        [FromQuery] string? query, [FromQuery] string uf = "SP", [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25, [FromQuery] string? sort = null, CancellationToken ct = default) =>
        await catalog.ListProductsAsync(query, uf, page, pageSize, ct, sort);

    [HttpGet("sinapi")]
    public async Task<ActionResult<List<SinapiView>>> Sinapi(
        [FromQuery] string uf, [FromQuery] string? query, [FromQuery] string? code, [FromQuery] string? month,
        CancellationToken ct) =>
        await catalog.SearchSinapiAsync(uf, query, code, month, ct);

    [HttpGet("sinapi/sync")]
    public ActionResult SinapiSync() => IsAdmin ? Ok(sinapiSync.Status) : AdminOnly();

    [HttpPost("sinapi/import")]
    [RequestSizeLimit(100_000_000)]
    public async Task<ActionResult<SinapiImportResult>> ImportSinapi(IFormFile file, CancellationToken ct)
    {
        if (!IsAdmin) return AdminOnly();
        try
        {
            await using var stream = file.OpenReadStream();
            return await catalog.ImportSinapiAsync(stream, ct);
        }
        catch (InvalidDataException ex)
        {
            return Problem(ex.Message, statusCode: 400);
        }
    }

    [HttpGet("proposals")]
    public async Task<ActionResult> Proposals([FromQuery] string status = "pendente", CancellationToken ct = default) =>
        IsAdmin ? Ok(await catalog.ListProposalsAsync(status, ct)) : AdminOnly();

    [HttpPost("proposals/{id:guid}/approve")]
    public Task<ActionResult> Approve(Guid id, CancellationToken ct) => Decide(id, true, ct);

    [HttpPost("proposals/{id:guid}/reject")]
    public Task<ActionResult> Reject(Guid id, CancellationToken ct) => Decide(id, false, ct);

    private async Task<ActionResult> Decide(Guid id, bool approve, CancellationToken ct)
    {
        if (!IsAdmin) return AdminOnly();
        return await catalog.DecideAsync(id, approve, currentUser.UserId!.Value, ct) ? NoContent() : NotFound();
    }

    [HttpGet("pendings")]
    public async Task<ActionResult> Pendings(CancellationToken ct) =>
        IsAdmin ? Ok(await catalog.ListPendingsAsync(ct)) : AdminOnly();

    [HttpPost("curator/runs")]
    public ActionResult StartCurator()
    {
        if (!IsAdmin) return AdminOnly();
        return curator.TryStart()
            ? Accepted(curator.Current)
            : Problem("Já existe uma execução em andamento.", statusCode: 409);
    }

    [HttpGet("curator/runs/current")]
    public ActionResult CurrentRun() =>
        !IsAdmin ? AdminOnly() : curator.Current is { } run ? Ok(run) : NotFound();
}
