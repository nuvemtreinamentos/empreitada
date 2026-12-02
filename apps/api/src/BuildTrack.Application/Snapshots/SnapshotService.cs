using System.Collections.Concurrent;

namespace BuildTrack.Application.Snapshots;

public class SnapshotService : ISnapshotService
{
    private static readonly ConcurrentDictionary<Guid, List<ProjectSnapshotDto>> _store = new();

    public Task<List<ProjectSnapshotDto>> GetSnapshotsByProjectAsync(Guid projectId, CancellationToken ct = default)
    {
        if (!_store.TryGetValue(projectId, out var list))
        {
            list = GenerateInitialSnapshots(projectId);
            _store.TryAdd(projectId, list);
        }

        var ordered = list.OrderBy(s => s.Date).ToList();
        return Task.FromResult(ordered);
    }

    public Task<ProjectSnapshotDto?> GetSnapshotByIdAsync(Guid snapshotId, CancellationToken ct = default)
    {
        foreach (var list in _store.Values)
        {
            var match = list.FirstOrDefault(s => s.Id == snapshotId);
            if (match != null) return Task.FromResult<ProjectSnapshotDto?>(match);
        }

        return Task.FromResult<ProjectSnapshotDto?>(null);
    }

    public Task<ProjectSnapshotDto> CreateSnapshotAsync(CreateSnapshotRequest request, CancellationToken ct = default)
    {
        var snapshot = new ProjectSnapshotDto(
            Id: Guid.NewGuid(),
            ProjectId: request.ProjectId,
            Title: request.Title,
            Date: request.Date ?? DateTime.UtcNow,
            MilestoneName: request.MilestoneName,
            OverallProgressPercent: request.OverallProgressPercent,
            ProgressDelta: request.ProgressDelta,
            PhotoUrl: request.PhotoUrl,
            Observations: request.Observations ?? "Medição e registro fotográfico de acompanhamento de obra.",
            DetectedElements: request.DetectedElements ?? new List<string> { "Alvenaria", "Estrutura", "EPI" },
            SafetyItems: request.SafetyItems ?? new List<string> { "Capacete", "Bota", "Linha de Vida" },
            ContractorNotes: request.ContractorNotes,
            ClientApproved: true,
            CreatedAt: DateTime.UtcNow
        );

        _store.AddOrUpdate(
            request.ProjectId,
            _ => new List<ProjectSnapshotDto> { snapshot },
            (_, existing) =>
            {
                lock (existing)
                {
                    existing.Add(snapshot);
                    return existing;
                }
            }
        );

        return Task.FromResult(snapshot);
    }

    public Task<bool> DeleteSnapshotAsync(Guid snapshotId, CancellationToken ct = default)
    {
        foreach (var key in _store.Keys)
        {
            if (_store.TryGetValue(key, out var list))
            {
                lock (list)
                {
                    var count = list.RemoveAll(s => s.Id == snapshotId);
                    if (count > 0) return Task.FromResult(true);
                }
            }
        }

        return Task.FromResult(false);
    }

    public async Task<SnapshotComparisonDto?> CompareSnapshotsAsync(Guid baselineId, Guid comparisonId, CancellationToken ct = default)
    {
        var baseline = await GetSnapshotByIdAsync(baselineId, ct);
        var comparison = await GetSnapshotByIdAsync(comparisonId, ct);

        if (baseline == null || comparison == null) return null;

        // Ensure chronological order
        if (baseline.Date > comparison.Date)
        {
            (baseline, comparison) = (comparison, baseline);
        }

        var progressDiff = comparison.OverallProgressPercent - baseline.OverallProgressPercent;
        var days = Math.Max(1, (int)(comparison.Date - baseline.Date).TotalDays);

        var advancedMilestones = new List<string>();
        if (baseline.MilestoneName != comparison.MilestoneName)
        {
            advancedMilestones.Add($"{baseline.MilestoneName} → {comparison.MilestoneName}");
        }
        else
        {
            advancedMilestones.Add(comparison.MilestoneName);
        }

        var summary = $"Evolução física de +{progressDiff:F1}% em {days} dias ({baseline.Date:dd/MM/yyyy} a {comparison.Date:dd/MM/yyyy}). Avanço observado em {comparison.MilestoneName}.";

        return new SnapshotComparisonDto(
            BaselineSnapshot: baseline,
            ComparisonSnapshot: comparison,
            ProgressDifference: progressDiff,
            DaysBetween: days,
            AdvancedMilestones: advancedMilestones,
            SummaryNotes: summary
        );
    }

    private static List<ProjectSnapshotDto> GenerateInitialSnapshots(Guid projectId)
    {
        var now = DateTime.UtcNow;
        return new List<ProjectSnapshotDto>
        {
            new(
                Id: Guid.NewGuid(),
                ProjectId: projectId,
                Title: "Medição Inicial - Canteiro e Terraplenagem",
                Date: now.AddDays(-60),
                MilestoneName: "1. Canteiro & Terraplenagem",
                OverallProgressPercent: 5.0m,
                ProgressDelta: 5.0m,
                PhotoUrl: "https://images.unsplash.com/photo-1541888946425-d0fbb18086f6?auto=format&fit=crop&w=1200&q=80",
                Observations: "Canteiro de obras montado, ligação de água e energia provisórias instaladas, terraplenagem concluída com rampa de acesso.",
                DetectedElements: new List<string> { "Terraplenagem", "Tapume", "Container" },
                SafetyItems: new List<string> { "Placas de Sinalização", "Extintor PQS" },
                ContractorNotes: "Serviços preliminares aprovados pela fiscalização municipal.",
                ClientApproved: true,
                CreatedAt: now.AddDays(-60)
            ),
            new(
                Id: Guid.NewGuid(),
                ProjectId: projectId,
                Title: "Medição 02 - Conclusão de Fundações e Baldrame",
                Date: now.AddDays(-40),
                MilestoneName: "2. Fundações & Baldrame",
                OverallProgressPercent: 20.0m,
                ProgressDelta: 15.0m,
                PhotoUrl: "https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=1200&q=80",
                Observations: "Estacas perfuradas e concretadas, blocos de coroamento e vigas baldrame desformadas com impermeabilização asfáltica.",
                DetectedElements: new List<string> { "Vigas Baldrame", "Armaduras de Aço CA-50", "Concreto Fck 30MPa" },
                SafetyItems: new List<string> { "Uso de Botina e Luvas", "Proteção de Pontas de Vergalhão" },
                ContractorNotes: "Ensaio de corpos de prova atingiu 32.4 MPa aos 28 dias.",
                ClientApproved: true,
                CreatedAt: now.AddDays(-40)
            ),
            new(
                Id: Guid.NewGuid(),
                ProjectId: projectId,
                Title: "Medição 03 - Pilares e Primeira Laje",
                Date: now.AddDays(-15),
                MilestoneName: "3. Estrutura de Concreto Armado",
                OverallProgressPercent: 42.0m,
                ProgressDelta: 22.0m,
                PhotoUrl: "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=80",
                Observations: "Pilares do térreo concretados, escoramento metálico montado, armação da laje nervurada e tubulações elétricas embutidas.",
                DetectedElements: new List<string> { "Pilares Concretados", "Escoramento Metálico", "Laje com Malha de Aço" },
                SafetyItems: new List<string> { "Guarda-corpo Provisório", "Linha de Vida NR-35", "Capacete" },
                ContractorNotes: "Concretagem da laje realizada com bomba lança sem intercorrências.",
                ClientApproved: true,
                CreatedAt: now.AddDays(-15)
            )
        };
    }
}
