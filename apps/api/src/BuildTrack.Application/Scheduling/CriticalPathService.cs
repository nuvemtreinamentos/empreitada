namespace BuildTrack.Application.Scheduling;

public record ScheduleTaskInput(
    Guid Id,
    string Name,
    int DurationDays,
    List<Guid> PredecessorIds,
    DateOnly? ActualStartDate = null,
    int CompletedPercent = 0
);

public record CalculatedScheduleNode(
    Guid Id,
    string Name,
    int DurationDays,
    int EarlyStartDay,
    int EarlyFinishDay,
    int LateStartDay,
    int LateFinishDay,
    int TotalFloatDays,
    bool IsCritical,
    DateOnly ProjectedStartDate,
    DateOnly ProjectedFinishDate
);

public record ScheduleReforecastResult(
    int TotalProjectDurationDays,
    DateOnly OriginalPlannedEndDate,
    DateOnly ProjectedEndDate,
    int ScheduleVarianceDays, // Positive = delayed, Negative = ahead
    bool HasSlipped,
    List<CalculatedScheduleNode> Nodes,
    List<Guid> CriticalPathTaskIds
);

public interface ICriticalPathService
{
    ScheduleReforecastResult CalculateCriticalPath(
        DateOnly projectStartDate,
        DateOnly originalTargetEndDate,
        List<ScheduleTaskInput> tasks,
        int additionalSlipDaysOnTask = 0,
        Guid? slippingTaskId = null
    );
}

public class CriticalPathService : ICriticalPathService
{
    public ScheduleReforecastResult CalculateCriticalPath(
        DateOnly projectStartDate,
        DateOnly originalTargetEndDate,
        List<ScheduleTaskInput> tasks,
        int additionalSlipDaysOnTask = 0,
        Guid? slippingTaskId = null)
    {
        if (tasks == null || tasks.Count == 0)
        {
            return new ScheduleReforecastResult(
                0, originalTargetEndDate, projectStartDate, 0, false, new List<CalculatedScheduleNode>(), new List<Guid>()
            );
        }

        // Build adjacency map
        var taskMap = tasks.ToDictionary(t => t.Id);
        var durations = tasks.ToDictionary(
            t => t.Id,
            t => (t.Id == slippingTaskId ? t.DurationDays + additionalSlipDaysOnTask : t.DurationDays)
        );

        var predecessors = tasks.ToDictionary(t => t.Id, t => t.PredecessorIds ?? new List<Guid>());
        var successors = tasks.ToDictionary(t => t.Id, _ => new List<Guid>());

        foreach (var task in tasks)
        {
            foreach (var predId in task.PredecessorIds ?? Enumerable.Empty<Guid>())
            {
                if (successors.ContainsKey(predId))
                {
                    successors[predId].Add(task.Id);
                }
            }
        }

        // Topological Sort (Kahn's algorithm)
        var inDegree = tasks.ToDictionary(t => t.Id, t => t.PredecessorIds?.Count ?? 0);
        var queue = new Queue<Guid>(tasks.Where(t => (t.PredecessorIds?.Count ?? 0) == 0).Select(t => t.Id));
        var topoOrder = new List<Guid>();

        while (queue.Count > 0)
        {
            var u = queue.Dequeue();
            topoOrder.Add(u);

            foreach (var v in successors[u])
            {
                inDegree[v]--;
                if (inDegree[v] == 0)
                {
                    queue.Enqueue(v);
                }
            }
        }

        // If cycle exists, fallback to input order
        if (topoOrder.Count < tasks.Count)
        {
            topoOrder = tasks.Select(t => t.Id).ToList();
        }

        // 1. Forward Pass (Early Start & Early Finish)
        var earlyStart = new Dictionary<Guid, int>();
        var earlyFinish = new Dictionary<Guid, int>();

        foreach (var id in topoOrder)
        {
            var maxPredEF = 0;
            if (predecessors.TryGetValue(id, out var preds) && preds.Count > 0)
            {
                foreach (var p in preds)
                {
                    if (earlyFinish.TryGetValue(p, out var ef) && ef > maxPredEF)
                    {
                        maxPredEF = ef;
                    }
                }
            }

            earlyStart[id] = maxPredEF;
            earlyFinish[id] = maxPredEF + Math.Max(1, durations[id]);
        }

        var totalDurationDays = earlyFinish.Values.DefaultIfEmpty(0).Max();

        // 2. Backward Pass (Late Start & Late Finish)
        var lateStart = new Dictionary<Guid, int>();
        var lateFinish = new Dictionary<Guid, int>();

        var reverseOrder = topoOrder.AsEnumerable().Reverse().ToList();
        foreach (var id in reverseOrder)
        {
            int minSuccLS = totalDurationDays;
            if (successors.TryGetValue(id, out var succs) && succs.Count > 0)
            {
                minSuccLS = int.MaxValue;
                foreach (var s in succs)
                {
                    if (lateStart.TryGetValue(s, out var ls) && ls < minSuccLS)
                    {
                        minSuccLS = ls;
                    }
                }
            }

            lateFinish[id] = minSuccLS;
            lateStart[id] = minSuccLS - Math.Max(1, durations[id]);
        }

        // 3. Float & Critical Path Identification
        var nodes = new List<CalculatedScheduleNode>();
        var criticalPathIds = new List<Guid>();

        foreach (var task in tasks)
        {
            var id = task.Id;
            var es = earlyStart[id];
            var ef = earlyFinish[id];
            var ls = lateStart[id];
            var lf = lateFinish[id];
            var totalFloat = ls - es;
            var isCritical = totalFloat <= 0;

            if (isCritical)
            {
                criticalPathIds.Add(id);
            }

            var projStart = projectStartDate.AddDays(es);
            var projFinish = projectStartDate.AddDays(ef);

            nodes.Add(new CalculatedScheduleNode(
                id,
                task.Name,
                durations[id],
                es,
                ef,
                ls,
                lf,
                Math.Max(0, totalFloat),
                isCritical,
                projStart,
                projFinish
            ));
        }

        var projectedEndDate = projectStartDate.AddDays(totalDurationDays);
        var varianceDays = projectedEndDate.DayNumber - originalTargetEndDate.DayNumber;
        var hasSlipped = varianceDays > 0;

        return new ScheduleReforecastResult(
            totalDurationDays,
            originalTargetEndDate,
            projectedEndDate,
            varianceDays,
            hasSlipped,
            nodes,
            criticalPathIds
        );
    }
}
