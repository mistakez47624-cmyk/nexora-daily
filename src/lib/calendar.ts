import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  endOfMonth,
  endOfWeek,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";

import { fromDateKey, toDateKey } from "./dates";
import type { CalendarEvent, Task } from "./types";

export type CalendarView = "month" | "week" | "day";
export type CalendarFilter = "all" | "tasks" | "events";

export function moveCalendarDate(date: Date, view: CalendarView, amount: number): Date {
  if (view === "month") return addMonths(date, amount);
  if (view === "week") return addWeeks(date, amount);
  return addDays(date, amount);
}

export function monthGridDays(date: Date): Date[] {
  const first = startOfWeek(startOfMonth(date), { weekStartsOn: 0 });
  const last = endOfWeek(endOfMonth(date), { weekStartsOn: 0 });
  const days: Date[] = [];
  for (let cursor = first; cursor <= last; cursor = addDays(cursor, 1)) days.push(cursor);
  return days;
}

export function weekDays(date: Date): Date[] {
  const first = startOfWeek(date, { weekStartsOn: 0 });
  return Array.from({ length: 7 }, (_, index) => addDays(first, index));
}

export function entryDateKey(event: CalendarEvent): string {
  return event.allDay ? event.startsOn : toDateKey(new Date(event.startsAt));
}

export function eventOccursOn(event: CalendarEvent, dateKey: string): boolean {
  if (event.allDay) return event.startsOn <= dateKey && event.endsOn >= dateKey;
  const dayStart = startOfDay(fromDateKey(dateKey));
  const nextDayStart = startOfDay(addDays(dayStart, 1));
  return new Date(event.startsAt) < nextDayStart && new Date(event.endsAt) > dayStart;
}

export function taskOccursOn(task: Task, dateKey: string): boolean {
  return task.dueDate === dateKey;
}

export function rescheduleEvent(
  event: CalendarEvent,
  targetDateKey: string,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
): CalendarEvent {
  const targetDate = fromDateKey(targetDateKey);
  if (event.allDay) {
    const durationDays = differenceInCalendarDays(
      fromDateKey(event.endsOn),
      fromDateKey(event.startsOn),
    );
    return {
      ...event,
      startsOn: targetDateKey,
      endsOn: toDateKey(addDays(targetDate, durationDays)),
    };
  }
  const offset = differenceInCalendarDays(targetDate, new Date(event.startsAt));
  return {
    ...event,
    startsAt: addDays(new Date(event.startsAt), offset).toISOString(),
    endsAt: addDays(new Date(event.endsAt), offset).toISOString(),
    timeZone,
  };
}

export function eventReminderState(
  event: CalendarEvent,
  now: Date,
): "none" | "upcoming" | "due" | "overdue" {
  if (event.reminderMinutes === null) return "none";
  const startsAt = event.allDay
    ? startOfDay(fromDateKey(event.startsOn)).getTime()
    : new Date(event.startsAt).getTime();
  const reminderAt = startsAt - event.reminderMinutes * 60_000;
  if (now.getTime() < reminderAt) return "upcoming";
  if (now.getTime() < startsAt) return "due";
  return "overdue";
}

export function calendarDateLabel(date: Date, view: CalendarView): string {
  if (view === "month")
    return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  if (view === "week") {
    const days = weekDays(date);
    const first = days[0]!.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const last = days[6]!.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    return `${first} – ${last}`;
  }
  return date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
