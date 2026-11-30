using System;
using System.Collections.Generic;
using System.Linq;
using BuildTrack.Application.Scheduling;
using Xunit;

namespace BuildTrack.Tests;

public class CriticalPathServiceTests
{
    private readonly CriticalPathService _cpmService = new();

    [Fact]
    public void CalculateCriticalPath_LinearTasks_CalculatesCorrectDatesAndFloat()
    {
        var task1Id = Guid.NewGuid();
        var task2Id = Guid.NewGuid();
        var task3Id = Guid.NewGuid();

        var tasks = new List<ScheduleTaskInput>
        {
            new ScheduleTaskInput(task1Id, "Locação e Canteiro", 10, new List<Guid>()),
            new ScheduleTaskInput(task2Id, "Fundações", 20, new List<Guid> { task1Id }),
            new ScheduleTaskInput(task3Id, "Estrutura", 30, new List<Guid> { task2Id })
        };

        var startDate = new DateOnly(2026, 12, 1);
        var targetEndDate = startDate.AddDays(60);

        var result = _cpmService.CalculateCriticalPath(startDate, targetEndDate, tasks);

        Assert.Equal(60, result.TotalProjectDurationDays);
        Assert.Equal(3, result.CriticalPathTaskIds.Count);

        var task1 = result.Nodes.First(n => n.Id == task1Id);
        Assert.Equal(0, task1.EarlyStartDay);
        Assert.Equal(10, task1.EarlyFinishDay);
        Assert.Equal(0, task1.TotalFloatDays);
        Assert.True(task1.IsCritical);

        var task2 = result.Nodes.First(n => n.Id == task2Id);
        Assert.Equal(10, task2.EarlyStartDay);
        Assert.Equal(30, task2.EarlyFinishDay);
        Assert.Equal(0, task2.TotalFloatDays);
        Assert.True(task2.IsCritical);

        var task3 = result.Nodes.First(n => n.Id == task3Id);
        Assert.Equal(30, task3.EarlyStartDay);
        Assert.Equal(60, task3.EarlyFinishDay);
        Assert.Equal(0, task3.TotalFloatDays);
        Assert.True(task3.IsCritical);
    }

    [Fact]
    public void CalculateCriticalPath_ParallelPaths_IdentifiesFloatAndCriticalPath()
    {
        var startId = Guid.NewGuid();
        var branchLongId = Guid.NewGuid();
        var branchShortId = Guid.NewGuid();
        var endId = Guid.NewGuid();

        var tasks = new List<ScheduleTaskInput>
        {
            new ScheduleTaskInput(startId, "Início", 5, new List<Guid>()),
            // Long branch = 25 days
            new ScheduleTaskInput(branchLongId, "Alvenaria", 25, new List<Guid> { startId }),
            // Short branch = 10 days (should have 15 days of float)
            new ScheduleTaskInput(branchShortId, "Instalação Elétrica Secundária", 10, new List<Guid> { startId }),
            // End task depends on both
            new ScheduleTaskInput(endId, "Pintura Final", 15, new List<Guid> { branchLongId, branchShortId })
        };

        var startDate = new DateOnly(2026, 12, 1);
        var targetEndDate = startDate.AddDays(45);

        var result = _cpmService.CalculateCriticalPath(startDate, targetEndDate, tasks);

        Assert.Equal(45, result.TotalProjectDurationDays); // 5 + 25 + 15

        var shortBranch = result.Nodes.First(n => n.Id == branchShortId);
        Assert.False(shortBranch.IsCritical);
        Assert.Equal(15, shortBranch.TotalFloatDays);

        var longBranch = result.Nodes.First(n => n.Id == branchLongId);
        Assert.True(longBranch.IsCritical);
        Assert.Equal(0, longBranch.TotalFloatDays);
    }

    [Fact]
    public void CalculateCriticalPath_WithSlippingTask_PropagatesProjectDelay()
    {
        var task1Id = Guid.NewGuid();
        var task2Id = Guid.NewGuid();

        var tasks = new List<ScheduleTaskInput>
        {
            new ScheduleTaskInput(task1Id, "Fundações", 20, new List<Guid>()),
            new ScheduleTaskInput(task2Id, "Estrutura", 30, new List<Guid> { task1Id })
        };

        var startDate = new DateOnly(2026, 12, 1);
        var targetEndDate = startDate.AddDays(50);

        var baseline = _cpmService.CalculateCriticalPath(startDate, targetEndDate, tasks);
        Assert.Equal(50, baseline.TotalProjectDurationDays);
        Assert.False(baseline.HasSlipped);

        var slipForecast = _cpmService.CalculateCriticalPath(
            startDate,
            targetEndDate,
            tasks,
            additionalSlipDaysOnTask: 8,
            slippingTaskId: task1Id
        );

        Assert.Equal(58, slipForecast.TotalProjectDurationDays);
        Assert.True(slipForecast.HasSlipped);
        Assert.Equal(8, slipForecast.ScheduleVarianceDays);
    }
}
