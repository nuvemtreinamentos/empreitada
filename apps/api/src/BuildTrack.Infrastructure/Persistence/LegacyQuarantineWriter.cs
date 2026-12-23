using System.Security.Cryptography;
using System.Text;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace BuildTrack.Infrastructure.Persistence;

public record QuarantineLegacyDataRequest(string SourceKey, string Value);
public record QuarantineLegacyDataResult(string SourceKey, bool Confirmed);

public class LegacyQuarantineWriter(ApplicationDbContext context, ICurrentUser user)
{
    public const int MaxValueBytes = 20 * 1024 * 1024;

    public async Task<QuarantineLegacyDataResult> WriteAsync(QuarantineLegacyDataRequest request, CancellationToken ct = default)
    {
        var submitter = user.UserId is Guid id && id != Guid.Empty
            ? id : throw new UnauthorizedAccessException("An authenticated audit submitter is required.");
        if (string.IsNullOrWhiteSpace(request.SourceKey) || request.SourceKey.Length > 512 || request.SourceKey.Any(char.IsControl))
            throw new ArgumentException("sourceKey must contain 1–512 non-control characters.");
        if (request.Value == null || Encoding.UTF8.GetByteCount(request.Value) > MaxValueBytes)
            throw new ArgumentException("value must be an original raw string of at most 20 MiB UTF-8.");
        var contentHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(request.SourceKey + "\0" + request.Value))).ToLowerInvariant();
        var archiveId = new Guid(SHA256.HashData(Encoding.UTF8.GetBytes(submitter.ToString("D") + ":" + contentHash)).AsSpan(0, 16));
        // A deterministic insert is also the idempotency check: no user-scoped archive read is performed.
        var archive = new LegacyQuarantine
        {
            Id = archiveId, SubmitterUserId = submitter, SourceKey = request.SourceKey,
            Value = request.Value, ContentHash = contentHash, OwnerUserId = null
        };
        context.LegacyQuarantines.Add(archive);
        try { await context.SaveChangesAsync(ct); }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "PK_legacy_quarantines" or "IX_legacy_quarantines_submitter_user_id_content_hash" })
        {
            context.Entry(archive).State = EntityState.Detached;
        }
        context.Entry(archive).State = EntityState.Detached;
        return new(request.SourceKey, true);
    }
}
