namespace BuildTrack.Application.Procurement;

/// <summary>Keeps the files waiting for extraction outside the database.</summary>
public interface IExtractionFileStore
{
    /// <summary>Stores the file as the signed-in user and returns a temporary reference readable without a session.</summary>
    Task<string> StoreAsync(byte[] content, string contentType, CancellationToken ct);

    Task<byte[]> ReadAsync(string reference, CancellationToken ct);
}
