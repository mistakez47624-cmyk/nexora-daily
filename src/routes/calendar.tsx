import { format, isSameDay, isSameMonth, startOfDay } from "date-fns";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Plus,
  RotateCcw,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { CalendarEventDialog } from "@/components/nexora/calendar-event-dialog";
import { TaskFormDialog } from "@/components/nexora/task-form-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAppData, updateCalendarEvent, updateTask } from "@/lib/store";
import {
  calendarDateLabel,
  entryDateKey,
  eventOccursOn,
  eventReminderState,
  monthGridDays,
  moveCalendarDate,
  rescheduleEvent,
  taskOccursOn,
  weekDays,
  type CalendarFilter,
  type CalendarView,
} from "@/lib/calendar";
import { fromDateKey, toDateKey } from "@/lib/dates";
import { isOverdue } from "@/lib/tasks";
import type { CalendarEvent, Task } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/calendar")({
  head: () => ({
    meta: [
      { title: "Calendar — NEXORA" },
      { name: "description", content: "Plan tasks and events in your NEXORA calendar." },
    ],
  }),
  component: CalendarPage,
});

export function CalendarPage() {
  const data = useAppData();
  const navigate = useNavigate();
  const [date, setDate] = useState(() => startOfDay(new Date()));
  const [view, setView] = useState<CalendarView>("month");
  const [filter, setFilter] = useState<CalendarFilter>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const [eventEditing, setEventEditing] = useState<CalendarEvent | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => startOfDay(new Date()));
  const [clockNow, setClockNow] = useState(() => new Date());
  const today = toDateKey(clockNow);

  useEffect(() => {
    const refreshClock = () => setClockNow(new Date());
    const timer = window.setInterval(refreshClock, 60_000);
    document.addEventListener("visibilitychange", refreshClock);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshClock);
    };
  }, []);

  const dates = useMemo(
    () =>
      view === "month"
        ? monthGridDays(date)
        : view === "week"
          ? weekDays(date)
          : [startOfDay(date)],
    [date, view],
  );
  const reminders = useMemo(
    () =>
      data.calendarEvents
        .filter((event) => event.reminderMinutes !== null)
        .map((event) => ({ event, state: eventReminderState(event, clockNow) }))
        .filter(({ state }) => state !== "none")
        .sort((a, b) => reminderSortKey(a.event).localeCompare(reminderSortKey(b.event)))
        .slice(0, 5),
    [data.calendarEvents, clockNow],
  );

  const openCreate = (day: Date) => {
    setSelectedDate(startOfDay(day));
    setCreateOpen(true);
  };
  const chooseTask = () => {
    setCreateOpen(false);
    setTaskOpen(true);
  };
  const chooseEvent = () => {
    setCreateOpen(false);
    setEventEditing(null);
    setEventOpen(true);
  };

  const handleDrop = (day: Date, transfer: DataTransfer | null) => {
    if (!transfer) return;
    const targetDate = toDateKey(day);
    const taskId = transfer.getData("application/x-nexora-task");
    const eventId = transfer.getData("application/x-nexora-event");
    if (taskId) {
      const task = data.tasks.find((item) => item.id === taskId);
      if (!task) return;
      updateTask(task.id, {
        title: task.title,
        description: task.description,
        priority: task.priority,
        dueDate: targetDate,
      });
      return;
    }
    if (eventId) {
      const event = data.calendarEvents.find((item) => item.id === eventId);
      if (!event) return;
      updateCalendarEvent(event.id, rescheduleEvent(event, targetDate));
    }
  };

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <main className="space-y-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <CalendarDays className="size-3.5" /> Plan your time
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Calendar</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tasks and events together, in your local time.
          </p>
        </div>
        <Button onClick={() => openCreate(date)}>
          <Plus /> New entry
        </Button>
      </header>

      <Card className="nexora-glass overflow-hidden p-3 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous date range"
              onClick={() => setDate((current) => moveCalendarDate(current, view, -1))}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Next date range"
              onClick={() => setDate((current) => moveCalendarDate(current, view, 1))}
            >
              <ChevronRight />
            </Button>
            <Button variant="outline" onClick={() => setDate(startOfDay(new Date()))}>
              <RotateCcw className="size-4" /> Today
            </Button>
            <h2
              aria-live="polite"
              className="ml-1 min-w-0 text-base font-semibold sm:ml-3 sm:text-lg"
            >
              {calendarDateLabel(date, view)}
            </h2>
            {toDateKey(date) === today && (
              <span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs font-medium text-primary">
                Today
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="flex rounded-xl border border-white/10 bg-background/20 p-1"
              aria-label="Calendar view"
            >
              {(["month", "week", "day"] as const).map((item) => (
                <Button
                  key={item}
                  size="sm"
                  variant={view === item ? "secondary" : "ghost"}
                  onClick={() => setView(item)}
                  aria-pressed={view === item}
                  className="capitalize"
                >
                  {item}
                </Button>
              ))}
            </div>
            <div
              className="flex rounded-xl border border-white/10 bg-background/20 p-1"
              aria-label="Filter calendar entries"
            >
              {(["all", "tasks", "events"] as const).map((item) => (
                <Button
                  key={item}
                  size="sm"
                  variant={filter === item ? "secondary" : "ghost"}
                  onClick={() => setFilter(item)}
                  aria-pressed={filter === item}
                  className="capitalize"
                >
                  {item}
                </Button>
              ))}
            </div>
          </div>
        </div>

        {view === "month" && (
          <div className="mt-5 grid grid-cols-7 border-b border-border/60 pb-2 text-center text-xs font-medium text-muted-foreground">
            {dayNames.map((name) => (
              <span key={name}>{name}</span>
            ))}
          </div>
        )}
        <div
          className={cn(
            "mt-2 grid gap-px overflow-hidden rounded-xl bg-border/50",
            view === "month"
              ? "grid-cols-7"
              : view === "week"
                ? "grid-cols-1 sm:grid-cols-7"
                : "grid-cols-1",
          )}
        >
          {dates.map((day) => {
            const key = toDateKey(day);
            const events =
              filter === "tasks"
                ? []
                : data.calendarEvents.filter((event) => eventOccursOn(event, key));
            const tasks =
              filter === "events" ? [] : data.tasks.filter((task) => taskOccursOn(task, key));
            const visibleEvents = view === "month" ? events.slice(0, 3) : events;
            const visibleTasks =
              view === "month" ? tasks.slice(0, Math.max(0, 3 - visibleEvents.length)) : tasks;
            return (
              <section
                key={key}
                aria-label={format(day, "EEEE, MMMM d, yyyy")}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDrop(day, e.dataTransfer);
                }}
                onClick={() => openCreate(day)}
                className={cn(
                  "group min-w-0 cursor-pointer bg-card/45 p-1.5 transition-colors hover:bg-accent/30 sm:p-2",
                  view === "month"
                    ? "min-h-24 sm:min-h-32"
                    : view === "week"
                      ? "min-h-32"
                      : "min-h-48",
                )}
              >
                <div className="mb-1 flex w-full items-center justify-between rounded-md px-1 py-1 text-left text-xs">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDate(startOfDay(day));
                      if (view === "month") setView("day");
                    }}
                    className={cn(
                      "flex items-center gap-1.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSameDay(day, new Date()) && "font-bold text-primary",
                      view === "month" && !isSameMonth(day, date) && "text-muted-foreground/50",
                    )}
                  >
                    {view !== "month" && (
                      <span className="text-muted-foreground">{format(day, "EEE")}</span>
                    )}
                    <span
                      className={cn(
                        "inline-flex size-6 items-center justify-center rounded-full",
                        key === today && "bg-primary text-primary-foreground",
                      )}
                    >
                      {format(day, "d")}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Create entry on ${format(day, "MMMM d")}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      openCreate(day);
                    }}
                    className="rounded p-1 text-muted-foreground opacity-0 hover:bg-accent group-hover:opacity-100 focus:opacity-100"
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>
                <div className="space-y-1">
                  {visibleEvents.map((event) => (
                    <EventChip
                      key={event.id}
                      event={event}
                      compact={view === "month"}
                      onEdit={() => {
                        setEventEditing(event);
                        setSelectedDate(day);
                        setEventOpen(true);
                      }}
                      onDragStart={(transfer) =>
                        transfer.setData("application/x-nexora-event", event.id)
                      }
                    />
                  ))}
                  {visibleTasks.map((task) => (
                    <TaskChip
                      key={task.id}
                      task={task}
                      compact={view === "month"}
                      onOpen={() => void navigate({ to: "/tasks", search: { edit: task.id } })}
                      onDragStart={(transfer) =>
                        transfer.setData("application/x-nexora-task", task.id)
                      }
                    />
                  ))}
                  {view === "month" &&
                    events.length + tasks.length > visibleEvents.length + visibleTasks.length && (
                      <p className="px-1 text-[10px] text-muted-foreground">
                        +{events.length + tasks.length - visibleEvents.length - visibleTasks.length}{" "}
                        more
                      </p>
                    )}
                </div>
                {(view !== "month" || events.length + tasks.length < 1) && (
                  <span className="sr-only">Click to create a task or event</span>
                )}
              </section>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Drag a task or event to another date to reschedule it. Timed events display in this
          device’s local time.
        </p>
      </Card>

      <Card className="nexora-glass p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Reminders</h2>
            <p className="text-sm text-muted-foreground">
              Shown in the calendar when you open NEXORA.
            </p>
          </div>
          <Clock3 className="size-4 text-muted-foreground" />
        </div>
        {reminders.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-border/70 p-4 text-sm text-muted-foreground">
            No event reminders set. Add one when creating an event.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {reminders.map(({ event, state }) => (
              <li key={event.id}>
                <button
                  className="w-full rounded-xl border border-white/10 bg-background/20 p-3 text-left transition-colors hover:bg-accent/30"
                  onClick={() => {
                    setEventEditing(event);
                    setSelectedDate(fromDateKey(entryDateKey(event)));
                    setEventOpen(true);
                  }}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">{event.title}</span>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium",
                        state === "overdue"
                          ? "bg-destructive/15 text-destructive"
                          : state === "due"
                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                            : "bg-primary/10 text-primary",
                      )}
                    >
                      {state === "overdue"
                        ? "Reminder overdue"
                        : state === "due"
                          ? "Reminder due"
                          : "Upcoming"}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {reminderWhen(event)}
                    {event.location && (
                      <span className="ml-2">
                        <MapPin className="mr-1 inline size-3" />
                        {event.location}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <QuickCreate
        open={createOpen}
        onOpenChange={setCreateOpen}
        onTask={chooseTask}
        onEvent={chooseEvent}
      />
      <TaskFormDialog
        open={taskOpen}
        onOpenChange={setTaskOpen}
        defaults={{ dueDate: toDateKey(selectedDate) }}
      />
      <CalendarEventDialog
        open={eventOpen}
        onOpenChange={setEventOpen}
        event={eventEditing}
        initialDate={selectedDate}
      />
    </main>
  );
}

function EventChip({
  event,
  compact,
  onEdit,
  onDragStart,
}: {
  event: CalendarEvent;
  compact: boolean;
  onEdit: () => void;
  onDragStart: (transfer: DataTransfer) => void;
}) {
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => onDragStart(e.dataTransfer)}
      onClick={(e) => {
        e.stopPropagation();
        onEdit();
      }}
      className="w-full truncate rounded-md border border-violet-400/20 bg-violet-500/10 px-1.5 py-1 text-left text-[10px] leading-tight text-foreground transition-colors hover:bg-violet-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-xs"
      title={`${event.allDay ? "All day" : format(new Date(event.startsAt), "p")} · ${event.title}`}
    >
      {!event.allDay && !compact && (
        <span className="mr-1 text-muted-foreground">{format(new Date(event.startsAt), "p")}</span>
      )}
      {event.title}
      {event.reminderMinutes !== null && <Clock3 className="ml-1 inline size-3 text-primary" />}
    </button>
  );
}

function TaskChip({
  task,
  compact,
  onOpen,
  onDragStart,
}: {
  task: Task;
  compact: boolean;
  onOpen: () => void;
  onDragStart: (transfer: DataTransfer) => void;
}) {
  const priorityClass =
    task.priority === "high"
      ? "bg-rose-500"
      : task.priority === "medium"
        ? "bg-amber-500"
        : "bg-sky-500";
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => onDragStart(e.dataTransfer)}
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      className={cn(
        "flex w-full items-center gap-1.5 truncate rounded-md border px-1.5 py-1 text-left text-[10px] leading-tight transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-xs",
        task.completed
          ? "border-border/40 bg-muted/20 text-muted-foreground line-through"
          : "border-border/50 bg-background/25",
      )}
      title={`${task.priority} priority${task.completed ? " · completed" : ""} · ${task.title}`}
    >
      <span
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          task.completed ? "bg-muted-foreground" : priorityClass,
        )}
      />
      {!compact && task.dueDate && (
        <span className="shrink-0 text-muted-foreground">
          {isOverdue(task, todayKeyLocal()) ? "Overdue" : "Task"}
        </span>
      )}
      {task.title}
    </button>
  );
}

function QuickCreate({
  open,
  onOpenChange,
  onTask,
  onEvent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTask: () => void;
  onEvent: () => void;
}) {
  return <DialogShell open={open} onOpenChange={onOpenChange} onTask={onTask} onEvent={onEvent} />;
}

function DialogShell({
  open,
  onOpenChange,
  onTask,
  onEvent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTask: () => void;
  onEvent: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Create a calendar entry</DialogTitle>
          <DialogDescription>Choose an existing NEXORA item type.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Button onClick={onTask}>
            <Plus /> Task
          </Button>
          <Button variant="outline" onClick={onEvent}>
            <CalendarDays /> Event
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function reminderSortKey(event: CalendarEvent) {
  return event.allDay ? `${event.startsOn}T00:00` : event.startsAt;
}

function reminderWhen(event: CalendarEvent) {
  return event.allDay
    ? `All day · ${event.startsOn}`
    : format(new Date(event.startsAt), "EEE, MMM d · p");
}

function todayKeyLocal() {
  return toDateKey(new Date());
}
