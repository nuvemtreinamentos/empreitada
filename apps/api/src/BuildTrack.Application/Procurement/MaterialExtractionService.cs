using System.Text;
using System.Text.Json;
using System.Diagnostics;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.UserData;
using Microsoft.Extensions.Logging;

namespace BuildTrack.Application.Procurement;

public record AgentInputFile(string FileName, string Category, string ContentType, byte[] Content);
public record AgentSession(string SessionId, List<string> FileIds);
public enum AgentRunState { Running, Completed, Failed }
public record AgentRunStatus(AgentRunState State, string? Output = null, string? Error = null);

public interface IMaterialAgent
{
    TimeSpan Timeout { get; }
    Task<AgentSession> StartAsync(IReadOnlyList<AgentInputFile> files, string instruction, CancellationToken ct);
    Task<AgentRunStatus> GetStatusAsync(string sessionId, CancellationToken ct);
    /// <summary>Removes the session and uploaded files. Returns false when something must be retried later.</summary>
    Task<bool> CleanupAsync(string sessionId, IReadOnlyList<string> fileIds, bool interrupt, CancellationToken ct);
}

/// <summary>Turns one uploaded file into a material report.</summary>
public interface IMaterialReader
{
    Task<MaterialReport> ReadAsync(AgentInputFile file, CancellationToken ct);
}

/// <summary>Language model used for what rules cannot read. <paramref name="text"/> is null when the file itself must be sent.</summary>
public interface IMaterialModel
{
    Task<MaterialReport> ExtractAsync(AgentInputFile file, string? text, CancellationToken ct);
}

public record ExtractionProjectContext(string? ProjectName, string? Typology, double? TotalAreaM2, int? FloorsCount);
public record ExtractionFile(string Name, string Category);
public record MaterialExtractionDto(
    Guid Id, string Status, DateTime CreatedAt, List<ExtractionFile> Files, MaterialReport? Report, string? Error);

public class MaterialExtractionService(
    UserDataRepository documents,
    IMaterialAgent agent,
    ILogger<MaterialExtractionService> logger)
{
    public const int MaxFiles = 20;
    public const long MaxTotalBytes = 100 * 1024 * 1024;
    private const string Prefix = "server:material-extractions:";
    private const string Running = "running", Completed = "completed", Failed = "failed";

    private record Record(
        Guid Id, string Status, DateTime CreatedAt, List<ExtractionFile> Files,
        string SessionId, List<string> FileIds, bool CleanedUp, MaterialReport? Report = null, string? Error = null)
    {
        public MaterialExtractionDto ToDto() => new(Id, Status, CreatedAt, Files, Report, Error);
    }

    public async Task<MaterialExtractionDto> StartAsync(
        IReadOnlyList<AgentInputFile> files, ExtractionProjectContext context, CancellationToken ct)
    {
        var start = Stopwatch.StartNew();
        var totalBytes = files.Sum(file => (long)file.Content.Length);
        var prepared = Prepare(files);
        logger.LogInformation("Material extraction started: {FileCount} file(s), {ByteCount} bytes", prepared.Count, totalBytes);
        var sweepStarted = Stopwatch.StartNew();
        await SweepAsync(ct);
        logger.LogInformation("Material extraction sweep completed in {ElapsedMs} ms", sweepStarted.ElapsedMilliseconds);

        var session = await agent.StartAsync(prepared, BuildInstruction(prepared, context), ct);
        logger.LogInformation("Material extraction session {SessionId} created in {ElapsedMs} ms", session.SessionId, start.ElapsedMilliseconds);
        var record = new Record(
            Guid.NewGuid(), Running, DateTime.UtcNow,
            prepared.Select(f => new ExtractionFile(f.FileName, f.Category)).ToList(),
            session.SessionId, session.FileIds, CleanedUp: false);
        try
        {
            // Not cancellable: the remote session already exists and must be tracked.
            await documents.PutAsync(Prefix + record.Id, JsonSerializer.Serialize(record), null, CancellationToken.None);
        }
        catch
        {
            await agent.CleanupAsync(session.SessionId, session.FileIds, interrupt: true, CancellationToken.None);
            throw;
        }
        return record.ToDto();
    }

    /// <summary>Current state of one of the signed-in user's extractions, or null when it does not exist.</summary>
    public async Task<MaterialExtractionDto?> GetAsync(Guid id, CancellationToken ct)
    {
        var document = await documents.GetAsync(Prefix + id, ct);
        return document == null ? null : (await AdvanceAsync(document, ct)).ToDto();
    }

    private async Task<Record> AdvanceAsync(UserDataDto document, CancellationToken ct)
    {
        var record = JsonSerializer.Deserialize<Record>(document.Value)!;
        if (record.Status != Running && record.CleanedUp) return record;

        var interrupt = false;
        if (record.Status == Running)
        {
            var pollStarted = Stopwatch.StartNew();
            var status = await agent.GetStatusAsync(record.SessionId, ct);
            logger.LogInformation(
                "Material extraction poll session={SessionId} state={State} elapsedMs={ElapsedMs}",
                record.SessionId, status.State, pollStarted.ElapsedMilliseconds);
            if (status.State == AgentRunState.Completed)
                record = Finish(record, status.Output!);
            else if (status.State == AgentRunState.Failed)
                record = record with { Status = Failed, Error = status.Error };
            else if (DateTime.UtcNow - record.CreatedAt > agent.Timeout)
            {
                record = record with { Status = Failed, Error = "O agente excedeu o tempo limite. Envie menos arquivos por vez." };
                interrupt = true;
            }
            else return record;

            // The result is saved before anything is removed from the Claude platform.
            var saveStarted = Stopwatch.StartNew();
            var saved = await SaveAsync(document.Key, record, document.Revision, ct);
            logger.LogInformation(
                "Material extraction session {SessionId} record persisted in {ElapsedMs} ms",
                record.SessionId, saveStarted.ElapsedMilliseconds);
            if (saved == null) return await ReloadAsync(document.Key, ct);
            document = saved;
        }

        if (!await agent.CleanupAsync(record.SessionId, record.FileIds, interrupt, ct)) return record;
        record = record with { CleanedUp = true };
        return await SaveAsync(document.Key, record, document.Revision, ct) == null
            ? await ReloadAsync(document.Key, ct)
            : record;
    }

    private async Task<UserDataDto?> SaveAsync(string key, Record record, Guid revision, CancellationToken ct)
    {
        try { return await documents.PutAsync(key, JsonSerializer.Serialize(record), revision, ct); }
        catch (DocumentConflictException) { return null; }
    }

    private async Task<Record> ReloadAsync(string key, CancellationToken ct) =>
        JsonSerializer.Deserialize<Record>((await documents.GetAsync(key, ct))!.Value)!;

    private Record Finish(Record record, string output)
    {
        var elapsedMs = (DateTime.UtcNow - record.CreatedAt).TotalMilliseconds;
        var parseStarted = Stopwatch.StartNew();
        try
        {
            var report = MaterialReportParser.Parse(output);
            logger.LogInformation(
                "Material extraction session {SessionId} completed in {ElapsedMs} ms; parse took {ParseElapsedMs} ms; answer chars={AnswerChars}; item count={ItemCount}",
                record.SessionId, elapsedMs, parseStarted.ElapsedMilliseconds, output.Length, report.Itens.Count);
            return record with { Status = Completed, Report = report };
        }
        catch (FormatException ex)
        {
            logger.LogWarning("Agent session {SessionId} broke the output contract: {Problem}", record.SessionId, ex.Message);
            return record with
            {
                Status = Failed,
                Error = $"O agente respondeu fora do contrato esperado ({ex.Message}). Nenhum dado foi importado."
            };
        }
    }

    // Jobs the browser stopped polling are finished (and their remote files removed) on the next upload.
    private async Task SweepAsync(CancellationToken ct)
    {
        foreach (var document in await documents.ListAsync(Prefix, ct))
        {
            try { await AdvanceAsync(document, ct); }
            catch (LlmException ex) { logger.LogWarning(ex, "Could not finish a previous extraction"); }
        }
    }

    private static List<AgentInputFile> Prepare(IReadOnlyList<AgentInputFile> files)
    {
        if (files.Count == 0) throw new ArgumentException("Envie ao menos um arquivo.");
        if (files.Count > MaxFiles) throw new ArgumentException($"Envie no máximo {MaxFiles} arquivos por vez.");
        if (files.Sum(f => (long)f.Content.Length) > MaxTotalBytes)
            throw new ArgumentException("Os arquivos somam mais de 100 MB. Envie menos arquivos por vez.");

        var used = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        return files.Select(file =>
        {
            var original = file.FileName.Split('/', '\\')[^1];
            var clean = new string(original.Select(c => char.IsControl(c) || "<>:\"|?*".Contains(c) ? '_' : c).ToArray()).Trim();
            if (clean.Length == 0) clean = "arquivo";
            if (clean.Length > 200) clean = clean[^200..];
            var contentType = DetectContentType(file.Content)
                ?? throw new ArgumentException($"\"{original}\" não é um PDF, PNG, JPEG ou WebP válido.");

            var name = clean;
            for (var copy = 2; !used.Add(name); copy++)
                name = $"{Path.GetFileNameWithoutExtension(clean)} ({copy}){Path.GetExtension(clean)}";
            return file with { FileName = name, ContentType = contentType };
        }).ToList();
    }

    private static string? DetectContentType(byte[] content)
    {
        var bytes = content.AsSpan();
        if (bytes.StartsWith("%PDF-"u8)) return "application/pdf";
        if (bytes.StartsWith(new byte[] { 0x89, 0x50, 0x4E, 0x47 })) return "image/png";
        if (bytes.StartsWith(new byte[] { 0xFF, 0xD8, 0xFF })) return "image/jpeg";
        if (bytes.Length >= 12 && bytes.StartsWith("RIFF"u8) && bytes[8..12].SequenceEqual("WEBP"u8)) return "image/webp";
        return null;
    }

    private static string BuildInstruction(IReadOnlyList<AgentInputFile> files, ExtractionProjectContext context)
    {
        var text = new StringBuilder("Extraia os materiais dos arquivos abaixo, disponíveis em /mnt/session/uploads/:\n");
        foreach (var file in files) text.AppendLine($"- {file.FileName} ({file.Category})");
        text.AppendLine("\nDados cadastrais da obra (apenas contexto, nunca fonte de quantidades):");
        text.AppendLine($"Nome: {context.ProjectName ?? "não informado"}");
        text.AppendLine($"Tipologia: {context.Typology ?? "não informada"}");
        text.AppendLine($"Área construída: {(context.TotalAreaM2 is double area ? $"{area:F1} m²" : "não informada")}");
        text.AppendLine($"Pavimentos: {context.FloorsCount?.ToString() ?? "não informados"}");
        text.Append("\nResponda somente com o JSON do contrato de saída.");
        return text.ToString();
    }
}
