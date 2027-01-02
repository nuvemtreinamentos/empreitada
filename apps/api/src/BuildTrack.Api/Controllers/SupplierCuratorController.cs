using BuildTrack.Application.Common.Interfaces;
using BuildTrack.SupplierCurator;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace BuildTrack.Api.Controllers;

/// <summary>Configuração, fila e aprovação do curador. A API nunca cria sessões do Claude.</summary>
[ApiController]
[Route("api/supplier-curator")]
public class SupplierCuratorController(
    CuratorOptions options, ICurrentUser currentUser, IServiceProvider services) : ControllerBase
{
    private bool IsAdmin => currentUser.UserId is Guid id && options.AdminUserIds.Contains(id);

    [HttpGet("status")]
    public ActionResult Status() => Ok(new { enabled = options.Enabled && IsAdmin });

    [HttpGet]
    public Task<ActionResult> Overview(CancellationToken ct) =>
        RunAsync(async service => Ok(await service.OverviewAsync(ct)));

    [HttpPut("cities")]
    public Task<ActionResult> SaveCity(CityInput city, CancellationToken ct) =>
        RunAsync(async service => { await service.SaveCityAsync(city, ct); return NoContent(); });

    [HttpPut("categories")]
    public Task<ActionResult> SaveCategory(CategoryInput category, CancellationToken ct) =>
        RunAsync(async service => { await service.SaveCategoryAsync(category, ct); return NoContent(); });

    [HttpPost("runs")]
    public Task<ActionResult> Enqueue(CancellationToken ct) =>
        RunAsync(async service => { await service.EnqueueAsync(DateTimeOffset.UtcNow, ct); return Accepted(); });

    [HttpPost("proposals/{id:guid}/{decision:regex(^(approve|reject)$)}")]
    public Task<ActionResult> Decide(Guid id, string decision, CancellationToken ct) =>
        RunAsync(async service => await service.DecideAsync(id, decision == "approve", currentUser.UserId!.Value, ct)
            ? NoContent() : Problem("Proposta inexistente ou já decidida.", statusCode: 409));

    [HttpPost("pendings/{id:guid}/resolve")]
    public Task<ActionResult> Resolve(Guid id, CancellationToken ct) =>
        RunAsync(async service => await service.ResolvePendingAsync(id, ct)
            ? NoContent() : Problem("Pendência inexistente ou já resolvida.", statusCode: 409));

    private async Task<ActionResult> RunAsync(Func<ApprovalService, Task<ActionResult>> action)
    {
        if (!options.Enabled) return Problem("O curador de fornecedores está desligado.", statusCode: 404);
        if (!IsAdmin) return Problem("Apenas o administrador do curador pode fazer isso.", statusCode: 403);
        if (options.Database.Length == 0)
            return Problem("Defina DB_PASSWORD e SUPABASE_URL.", statusCode: 503);
        try { return await action(services.GetRequiredService<ApprovalService>()); }
        catch (ArgumentException ex) { return Problem(ex.Message, statusCode: 400); }
        catch (PostgresException ex) when (ex.SqlState is PostgresErrorCodes.UndefinedTable or PostgresErrorCodes.InvalidSchemaName
            // SET ROLE falha assim quando o papel não existe ou não foi concedido.
            or PostgresErrorCodes.InvalidParameterValue or PostgresErrorCodes.InsufficientPrivilege)
        {
            return Problem("Execute supabase/curador_fornecedores.sql no SQL Editor do Supabase.", statusCode: 503);
        }
    }
}
