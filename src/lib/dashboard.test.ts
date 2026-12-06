import { describe, expect, it } from "vitest";

import { buildDashboardRecommendations, buildDashboardSnapshot } from "./dashboard";
import type { AppData, CalendarEvent, Routine, Task } from "./types";

const TODAY = "2026-11-11";

function task(overrides: Partial<Task>): Task {
  return {
    id: "task",
    title: "Task",
    description: "",
    dueDate: null,
    priority: "medium",
    completed: false,
    completedAt: null,
    createdAt: `${TODAY}T08:00:00`,
    updatedAt: `${TODAY}T08:00:00`,
    ...overrides,
  };
}

function routine(overrides: Partial<Routine>): Routine {
  return {
    id: "routine",
    name: "Stretch",
    description: "",
    days: [0, 1, 2, 3, 4, 5, 6],
    completions: [],
    createdAt: "2026-11-01T08:00:00",
    ...overrides,
  };
}

function data(overrides: Partial<AppData> = {}): AppData {
  return {
    version: 1,
    tasks: [],
    notes: [],
    inbox: [],
    routines: [],
    profile: { name: "" },
    mailAccounts: [],
    sentMail: [],
    calendarEvents: [],
    ...overrides,
  };
}

describe("smart dashboard calculations", () => {
  it("summarizes real focus tasks, completed work, routines, events, inbox, and progress", () => {
    const late = task({
      id: "late",
      title: "Late report",
      dueDate: "2026-11-10",
      priority: "medium",
    });
    const urgent = task({
      id: "urgent",
      title: "Today's high priority",
      dueDate: TODAY,
      priority: "high",
    });
    const completed = task({
      id: "done",
      title: "Finished today",
      dueDate: TODAY,
      completed: true,
      completedAt: `${TODAY}T10:00:00`,
    });
    const tomorrow = task({ id: "tomorrow", dueDate: "2026-11-12" });
    const habit = routine({ completions: ["2026-11-10", TODAY] });
    const event: CalendarEvent = {
      id: "meeting",
      allDay: true,
      startsOn: "2026-11-12",
      endsOn: "2026-11-12",
      title: "Project review",
      description: "",
      location: "Room 2",
      category: "work",
      reminderMinutes: 60,
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-01T00:00:00.000Z",
    };
    const snapshot = buildDashboardSnapshot(
      data({
        tasks: [late, urgent, completed, tomorrow],
        routines: [habit],
        inbox: [
          {
            id: "capture",
            content: "Call the library",
            category: "task",
            processed: false,
            createdAt: "2026-11-11T11:00:00",
            processedAt: null,
          },
        ],
        calendarEvents: [event],
      }),
      TODAY,
      new Date(2026, 10, 11, 12),
    );

    expect(snapshot.overdueTasks.map((item) => item.id)).toEqual(["late"]);
    expect(snapshot.focusTasks.map((item) => item.id)).toEqual(["late", "urgent"]);
    expect(snapshot.completedTodayCount).toBe(1);
    expect(snapshot.completedToday[0]?.id).toBe("done");
    expect(snapshot.upcomingDeadlines.map((item) => item.id)).toEqual(["tomorrow"]);
    expect(snapshot.routinesDone.map((item) => item.id)).toEqual(["routine"]);
    expect(snapshot.strongestStreak).toEqual({ name: "Stretch", days: 2 });
    expect(snapshot.upcomingEvents.map((item) => item.id)).toEqual(["meeting"]);
    expect(snapshot.openInbox.map((item) => item.id)).toEqual(["capture"]);
    expect(snapshot.dailyProgress).toEqual({ done: 2, total: 3, percent: 67 });
    expect(snapshot.nextWeekTaskCount).toBe(2);
    expect(snapshot.completionTrend.at(-1)).toMatchObject({ key: TODAY, completed: 1 });
  });

  it("bases recommendations on actual records, explains them, and keeps the list short", () => {
    const snapshot = buildDashboardSnapshot(
      data({
        tasks: [
          task({ id: "late", dueDate: "2026-11-09" }),
          task({ id: "today-high", title: "Review notes", dueDate: TODAY, priority: "high" }),
          task({ id: "soon-a", dueDate: "2026-11-12" }),
          task({ id: "soon-b", dueDate: "2026-11-13" }),
        ],
        routines: [routine({ days: [3] })],
        inbox: [
          {
            id: "capture",
            content: "Real note",
            category: "idea",
            processed: false,
            createdAt: "2026-11-11T00:00:00",
            processedAt: null,
          },
        ],
      }),
      TODAY,
      new Date(2026, 10, 11, 12),
    );
    const result = buildDashboardRecommendations(
      data({
        tasks: [
          task({ id: "late", dueDate: "2026-11-09" }),
          task({ id: "today-high", title: "Review notes", dueDate: TODAY, priority: "high" }),
          task({ id: "soon-a", dueDate: "2026-11-12" }),
          task({ id: "soon-b", dueDate: "2026-11-13" }),
        ],
        routines: [routine({ days: [3] })],
        inbox: [
          {
            id: "capture",
            content: "Real note",
            category: "idea",
            processed: false,
            createdAt: "2026-11-11T00:00:00",
            processedAt: null,
          },
        ],
      }),
      snapshot,
      TODAY,
    );

    expect(result).toHaveLength(3);
    expect(result[0]).toMatchObject({
      id: "overdue-tasks",
      target: "/tasks",
      reason: expect.stringContaining("past its due date"),
    });
    expect(result[1]).toMatchObject({
      id: "priority-today-high",
      title: "Make time for Review notes",
      reason: "It is marked high priority and due today.",
    });
    expect(result[2]).toMatchObject({
      id: "today-routines",
      target: "/routines",
      reason: expect.stringContaining("not checked off"),
    });
  });

  it("does not invent recommendations or completion trends for an empty account", () => {
    const empty = data();
    const snapshot = buildDashboardSnapshot(empty, TODAY, new Date(2026, 10, 11, 12));
    expect(buildDashboardRecommendations(empty, snapshot, TODAY)).toEqual([]);
    expect(snapshot.focusTasks).toEqual([]);
    expect(snapshot.completionTrend.every((day) => day.completed === 0)).toBe(true);
    expect(snapshot.dailyProgress).toEqual({ done: 0, total: 0, percent: 0 });
  });
});
