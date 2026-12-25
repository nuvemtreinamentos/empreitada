using System.Text;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace BuildTrack.Application.UserData;

public record UserDataDto(string Key, string Value, Guid Revision);
public record PutUserDataRequest(string Key, string Value, Guid? ExpectedRevision);
public class DocumentConflictException() : Exception("Document revision changed; reload before saving.");

public class UserDataRepository(IApplicationDbContext context)
{
    public const int MaxValueBytes = 10 * 1024 * 1024;

    public static void Validate(string? key, string? value, bool frontend = false)
    {
        if (string.IsNullOrWhiteSpace(key) || key.Length > 256 || key.Any(char.IsControl))
            throw new ArgumentException("Key must contain 1–256 non-control characters.");
        if (frontend && key.StartsWith("server:", StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("The server: namespace is reserved.");
        if (value is null || Encoding.UTF8.GetByteCount(value) > MaxValueBytes)
            throw new ArgumentException("Value is required and must not exceed 10 MiB UTF-8.");
    }

    public async Task<List<UserDataDto>> ListAsync(string? prefix = null, CancellationToken ct = default)
    {
        var query = context.UserDataDocuments.AsNoTracking();
        if (prefix != null) query = query.Where(d => d.Key.StartsWith(prefix));
        return await query.OrderBy(d => d.Key).Select(d => new UserDataDto(d.Key, d.Value, d.Revision)).ToListAsync(ct);
    }

    public async Task<List<UserDataDto>> ListAsync(IReadOnlyCollection<string> keys, CancellationToken ct = default)
    {
        if (keys.Count == 0) return [];
        var uniqueKeys = keys.Distinct(StringComparer.Ordinal).ToArray();
        return await context.UserDataDocuments.AsNoTracking()
            .Where(d => uniqueKeys.Contains(d.Key))
            .OrderBy(d => d.Key)
            .Select(d => new UserDataDto(d.Key, d.Value, d.Revision))
            .ToListAsync(ct);
    }

    public async Task<UserDataDto?> GetAsync(string key, CancellationToken ct = default) =>
        await context.UserDataDocuments.AsNoTracking().Where(d => d.Key == key)
            .Select(d => new UserDataDto(d.Key, d.Value, d.Revision)).SingleOrDefaultAsync(ct);

    public async Task<UserDataDto> PutAsync(string key, string value, Guid? expectedRevision, CancellationToken ct = default)
    {
        Validate(key, value);
        var document = await context.UserDataDocuments.SingleOrDefaultAsync(d => d.Key == key, ct);
        if (document != null)
        {
            if (document.Value == value) return new(document.Key, document.Value, document.Revision);
            if (document.Revision != expectedRevision) throw new DocumentConflictException();
            document.Value = value;
            document.Revision = Guid.NewGuid();
            document.UpdatedAt = DateTime.UtcNow;
        }
        else
        {
            if (expectedRevision != null) throw new DocumentConflictException();
            document = new UserDataDocument { Key = key, Value = value };
            context.UserDataDocuments.Add(document);
        }
        try { await context.SaveChangesAsync(ct); }
        catch (DbUpdateException)
        {
            context.UserDataDocuments.Entry(document).State = EntityState.Detached;
            var current = await GetAsync(key, ct);
            if (current?.Value == value) return current;
            if (current != null) throw new DocumentConflictException();
            throw;
        }
        return new(document.Key, document.Value, document.Revision);
    }

    public async Task DeleteAsync(string key, Guid expectedRevision, CancellationToken ct = default)
    {
        Validate(key, "");
        var document = await context.UserDataDocuments.SingleOrDefaultAsync(d => d.Key == key, ct);
        if (document == null || document.Revision != expectedRevision) throw new DocumentConflictException();
        context.UserDataDocuments.Remove(document);
        try { await context.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException) { throw new DocumentConflictException(); }
    }
}
