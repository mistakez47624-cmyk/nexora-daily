import { describe, expect, it } from "vitest";
import { addDays, format } from "date-fns";

import {
  eventOccursOn,
  eventReminderState,
  monthGridDays,
  moveCalendarDate,
  rescheduleEvent,
  taskOccursOn,
  weekDays,
} from "./calendar";
import { parseAppData } from "./schema";
import { toDateKey } from "./dates";
import type { AllDayCalendarEvent, Task, TimedCalendarEvent } from "./types";

const allDay: AllDayCalendarEvent = {
  id: "event-all-day",
  allDay: true,
  startsOn: "2026-03-08",
  endsOn: "2026-03-09",
  title: "Two-day event",
  description: "",
  location: "",
  category: "personal",
  reminderMinutes: 60,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const task: Task = {
  id: "task-1",
  title: "Submit report",
  description: "",
  dueDate: "2026-03-08",
  priority: "high",
  completed: false,
  completedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("calendar date navigation", () => {
  it("moves monthly, weekly, and daily anchors by the selected view", () => {
    const anchor = new Date(2026, 0, 31, 12);
    expect(moveCalendarDate(anchor, "month", 1).getMonth()).toBe(1);
    expect(moveCalendarDate(anchor, "week", -1).getDate()).toBe(24);
    expect(moveCalendarDate(anchor, "day", 1).getDate()).toBe(1);
  });

  it("builds complete Sunday-to-Saturday month rows and weeks", () => {
    const days = monthGridDays(new Date(2026, 2, 15));
    expect(days.length % 7).toBe(0);
    expect(days[0]!.getDay()).toBe(0);
    expect(days.at(-1)!.getDay()).toBe(6);
    expect(weekDays(new Date(2026, 2, 11))).toHaveLength(7);
  });
});

describe("calendar entries and local dates", () => {
  it("keeps all-day dates as date keys and includes both selected days", () => {
    expect(eventOccursOn(allDay, "2026-03-08")).toBe(true);
    expect(eventOccursOn(allDay, "2026-03-09")).toBe(true);
    expect(eventOccursOn(allDay, "2026-03-10")).toBe(false);
  });

  it("shows timed events on each local day they overlap, excluding an exclusive midnight end", () => {
    const startsAt = new Date(2026, 2, 8, 23, 0);
    const endsAt = new Date(2026, 2, 9, 0, 0);
    const timed: TimedCalendarEvent = {
      id: "timed",
      allDay: false,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      title: "Late call",
      description: "",
      location: "",
      category: "work",
      reminderMinutes: null,
      createdAt: startsAt.toISOString(),
      updatedAt: startsAt.toISOString(),
    };
    expect(eventOccursOn(timed, "2026-03-08")).toBe(true);
    expect(eventOccursOn(timed, "2026-03-09")).toBe(false);
  });

  it("uses existing task due dates directly and calculates reminder states", () => {
    expect(taskOccursOn(task, "2026-03-08")).toBe(true);
    expect(taskOccursOn(task, "2026-03-09")).toBe(false);
    expect(eventReminderState(allDay, new Date(2026, 2, 7, 22, 30))).toBe("upcoming");
    expect(eventReminderState(allDay, new Date(2026, 2, 7, 23, 30))).toBe("due");
    expect(eventReminderState(allDay, new Date(2026, 2, 8, 0, 1))).toBe("overdue");
  });

  it("reschedules events without changing duration or local wall time", () => {
    const timed: TimedCalendarEvent = {
      id: "timed",
      allDay: false,
      startsAt: new Date(2026, 2, 7, 9, 0).toISOString(),
      endsAt: new Date(2026, 2, 7, 10, 0).toISOString(),
      timeZone: "Old/Zone",
      title: "Appointment",
      description: "",
      location: "",
      category: "general",
      reminderMinutes: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    const target = toDateKey(addDays(new Date(2026, 2, 7), 1));
    const moved = rescheduleEvent(timed, target, "New/Zone");
    expect(moved.allDay).toBe(false);
    if (moved.allDay) throw new Error("Expected a timed event");
    expect(format(new Date(moved.startsAt), "yyyy-MM-dd HH:mm")).toBe(`${target} 09:00`);
    expect(format(new Date(moved.endsAt), "HH:mm")).toBe("10:00");
    expect(moved.timeZone).toBe("New/Zone");

    const movedAllDay = rescheduleEvent(allDay, "2026-03-10");
    expect(movedAllDay.allDay && movedAllDay).toMatchObject({
      startsOn: "2026-03-10",
      endsOn: "2026-03-11",
    });
  });
});

describe("calendar backup and cloud payload compatibility", () => {
  it("adds an empty calendar to existing saved data without losing other fields", () => {
    const data = parseAppData({ version: 1, tasks: [{ ...task }], profile: { name: "Nora" } });
    expect(data.calendarEvents).toEqual([]);
    expect(data.tasks[0]).toMatchObject({ id: "task-1", dueDate: "2026-03-08" });
    expect(data.profile.name).toBe("Nora");
  });

  it("validates event time ranges and preserves explicit timezone data", () => {
    const event: TimedCalendarEvent = {
      id: "meeting",
      allDay: false,
      startsAt: "2026-11-01T09:00:00-04:00",
      endsAt: "2026-11-01T10:00:00-04:00",
      timeZone: "America/New_York",
      title: "Meeting",
      description: "",
      location: "",
      category: "work",
      reminderMinutes: 15,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    expect(parseAppData({ calendarEvents: [event] }).calendarEvents[0]).toMatchObject({
      timeZone: "America/New_York",
      reminderMinutes: 15,
    });
    expect(() =>
      parseAppData({ calendarEvents: [{ ...event, endsAt: event.startsAt }] }),
    ).toThrow();
    expect(() => parseAppData({ calendarEvents: [{ ...allDay, endsOn: "2026-03-07" }] })).toThrow();
  });
});
