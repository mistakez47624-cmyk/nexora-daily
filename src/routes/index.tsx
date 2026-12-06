import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { format, formatDistanceToNow } from "date-fns";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Inbox as InboxIcon,
  Lightbulb,
  Mail,
  Repeat,
  Sparkles,
  StickyNote,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/nexora/empty-state";
import { QuickCapture } from "@/components/nexora/quick-capture";
import { SectionCard } from "@/components/nexora/section-card";
import { TaskRow } from "@/components/nexora/task-row";
import { eventReminderState } from "@/lib/calendar";
import { todayKey, formatDue, greeting, toDateKey } from "@/lib/dates";
import { buildDashboardRecommendations, buildDashboardSnapshot } from "@/lib/dashboard";
import { currentStreak, isCompletedOn } from "@/lib/routines";
import { setRoutineDone, useAppData } from "@/lib/store";
import type { CalendarEvent } from "@/lib/types";
import { cn, pluralize } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — NEXORA" },
      {
        name: "description",
        content: "Your day at a glance: focus, deadlines, routines, events and progress.",
      },
      { property: "og:title", content: "Dashboard — NEXORA" },
      {
        property: "og:description",
        content: "Your personal command center for today and the week ahead.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const data = useAppData();
  const navigate = useNavigate();
  const [clockNow, setClockNow] = useState(() => new Date());
  const [dismissed, setDismissed] = useState<string[]>([]);
  const today = todayKey(clockNow);

  useEffect(() => {
    const refreshClock = () => setClockNow(new Date());
    const timer = window.setInterval(refreshClock, 60_000);
    document.addEventListener("visibilitychange", refreshClock);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshClock);
    };
  }, []);

  const snapshot = useMemo(() => buildDashboardSnapshot(data, today), [data, today]);
  const recommendations = useMemo(
    () =>
      buildDashboardRecommendations(data, snapshot, today).filter(
        (item) => !dismissed.includes(item.id),
      ),
    [data, snapshot, today, dismissed],
  );
  const upcomingEvents = snapshot.upcomingEvents.filter((event) =>
    event.allDay ? event.endsOn >= today : new Date(event.endsAt).getTime() >= clockNow.getTime(),
  );
  const reminders = useMemo(() => {
    const active = data.calendarEvents
      .filter((event) => event.reminderMinutes !== null)
      .map((event) => ({ event, state: eventReminderState(event, clockNow) }))
      .filter(isActiveReminder);
    return active
      .sort(
        (a, b) =>
          Number(b.state === "overdue") - Number(a.state === "overdue") ||
          eventStartValue(a.event) - eventStartValue(b.event),
      )
      .slice(0, 3);
  }, [data.calendarEvents, clockNow]);
  const firstName = data.profile.name.trim().split(/\s+/)[0];
  const weekPeak = Math.max(1, ...snapshot.completionTrend.map((day) => day.completed));

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{format(clockNow, "EEEE, MMMM d")}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            {greeting(clockNow)}
            {firstName ? `, ${firstName}` : ""}
          </h1>
          <Link
            to="/mail"
            className="mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            <Mail className="size-4" />
            {data.mailAccounts.length === 0
              ? "Connect Gmail, Outlook, or another mailbox"
              : `${data.mailAccounts.length} ${data.mailAccounts.length === 1 ? "mailbox" : "mailboxes"} connected · send a message`}
          </Link>
        </div>
        <Card className="nexora-glass w-full p-3 sm:max-w-md sm:p-4">
          <QuickCapture showViewAction />
        </Card>
      </header>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(19rem,0.85fr)]">
        <SectionCard
          title="Today's Focus"
          className="animate-in fade-in-0 slide-in-from-bottom-1 duration-300"
          action={
            <Link to="/tasks" className="text-xs text-muted-foreground hover:text-foreground">
              All tasks <ArrowRight className="ml-1 inline size-3.5" />
            </Link>
          }
        >
          <div className="px-3 pt-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="eyebrow">Daily progress</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {snapshot.dailyProgress.percent}%
                </p>
              </div>
              <p className="pb-1 text-xs text-muted-foreground">
                {snapshot.dailyProgress.total === 0
                  ? "No tasks or routines scheduled today"
                  : `${snapshot.dailyProgress.done} of ${snapshot.dailyProgress.total} scheduled items done`}
              </p>
            </div>
            <Progress
              value={snapshot.dailyProgress.percent}
              className="mt-2 h-1.5"
              aria-label="Today's progress"
            />
            {snapshot.overdueTasks.length > 0 && (
              <p className="mt-3 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                {snapshot.overdueTasks.length} overdue{" "}
                {pluralize(snapshot.overdueTasks.length, "task")} included in your focus list.
              </p>
            )}
          </div>
          {snapshot.focusTasks.length ? (
            <div className="mt-2 divide-y divide-border/50">
              {snapshot.focusTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  compact
                  onEdit={(item) => void navigate({ to: "/tasks", search: { edit: item.id } })}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              compact
              icon={CheckCircle2}
              title={data.tasks.length === 0 ? "Start with one task" : "No overdue or due tasks"}
              description={
                data.tasks.length === 0
                  ? "Add a task with Quick Capture or create one from your task list."
                  : "Your focus list is clear for today."
              }
              action={
                <Button asChild size="sm" variant="outline">
                  <Link to="/tasks">Open tasks</Link>
                </Button>
              }
            />
          )}
          {snapshot.completedTodayCount > 0 && (
            <div className="mx-3 mb-3 mt-2 rounded-xl border border-emerald-500/15 bg-emerald-500/5 p-3">
              <p className="flex items-center gap-2 text-sm font-medium">
                <CheckCircle2 className="size-4 text-emerald-500" /> {snapshot.completedTodayCount}{" "}
                {pluralize(snapshot.completedTodayCount, "task")} completed today
              </p>
              {snapshot.completedToday.length > 0 && (
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {snapshot.completedToday.map((task) => task.title).join(" · ")}
                </p>
              )}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Coming up"
          action={
            <Link to="/calendar" className="text-xs text-muted-foreground hover:text-foreground">
              Calendar <ArrowRight className="ml-1 inline size-3.5" />
            </Link>
          }
          className="animate-in fade-in-0 slide-in-from-bottom-1 duration-500"
        >
          {reminders.length > 0 && (
            <ul className="space-y-2 px-2 pt-2">
              {reminders.map(({ event, state }) => (
                <li key={`reminder-${event.id}`}>
                  <ReminderRow event={event} state={state} now={clockNow} />
                </li>
              ))}
            </ul>
          )}
          {upcomingEvents.length > 0 ? (
            <ul className="divide-y divide-border/50">
              {upcomingEvents.map((event) => (
                <li key={event.id}>
                  <Link
                    to="/calendar"
                    className="flex items-start gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-accent/35"
                  >
                    <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{event.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {eventWhen(event, today)}
                        {event.location ? ` · ${event.location}` : ""}
                      </span>
                    </span>
                    {event.reminderMinutes !== null && (
                      <Clock3 className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          ) : reminders.length === 0 ? (
            <EmptyState
              compact
              icon={CalendarClock}
              title="Nothing coming up"
              description="Your next 7 days are clear of calendar events."
              action={
                <Button asChild size="sm" variant="outline">
                  <Link to="/calendar">Open calendar</Link>
                </Button>
              }
            />
          ) : null}
        </SectionCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="Routine momentum"
          action={
            <Link to="/routines" className="text-xs text-muted-foreground hover:text-foreground">
              All routines <ArrowRight className="ml-1 inline size-3.5" />
            </Link>
          }
        >
          {snapshot.routinesToday.length > 0 ? (
            <>
              <div className="mb-2 flex items-center justify-between px-3 pt-2 text-xs text-muted-foreground">
                <span>
                  {snapshot.routinesDone.length} of {snapshot.routinesToday.length} scheduled today
                </span>
                {snapshot.strongestStreak && (
                  <span className="font-medium text-primary">
                    {snapshot.strongestStreak.days}-day streak · {snapshot.strongestStreak.name}
                  </span>
                )}
              </div>
              <ul className="space-y-1">
                {snapshot.routinesToday.map((routine) => {
                  const done = isCompletedOn(routine, today);
                  const streak = currentStreak(routine, today);
                  return (
                    <li
                      key={routine.id}
                      className="flex items-center gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-accent/35"
                    >
                      <Checkbox
                        id={`dashboard-routine-${routine.id}`}
                        checked={done}
                        onCheckedChange={(checked) => {
                          if (setRoutineDone(routine.id, checked === true, today))
                            toast.success(
                              checked
                                ? `${routine.name} done for today`
                                : `${routine.name} unchecked`,
                            );
                        }}
                        aria-label={done ? `Uncheck ${routine.name}` : `Complete ${routine.name}`}
                      />
                      <label
                        htmlFor={`dashboard-routine-${routine.id}`}
                        className={cn(
                          "min-w-0 flex-1 cursor-pointer truncate text-sm",
                          done && "text-muted-foreground line-through",
                        )}
                      >
                        {routine.name}
                      </label>
                      {streak > 0 && (
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {streak}d
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <EmptyState
              compact
              icon={Repeat}
              title={
                data.routines.length === 0 ? "No routines set up yet" : "No routine check-ins today"
              }
              description={
                data.routines.length === 0
                  ? "Create a routine to track a habit over time."
                  : "Your next scheduled routine check-in is on another day."
              }
              action={
                <Button asChild size="sm" variant="outline">
                  <Link to="/routines">
                    {data.routines.length === 0 ? "Create a routine" : "View routines"}
                  </Link>
                </Button>
              }
            />
          )}
        </SectionCard>

        <SectionCard
          title="Your week"
          action={
            <Link to="/tasks" className="text-xs text-muted-foreground hover:text-foreground">
              Task details <ArrowRight className="ml-1 inline size-3.5" />
            </Link>
          }
        >
          <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(9rem,0.8fr)] gap-4 px-3 py-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Tasks completed · last 7 days
              </p>
              <div
                className="mt-4 flex h-20 items-end justify-between gap-2"
                role="img"
                aria-label={`Completions over the last 7 days: ${snapshot.completionTrend.map((day) => `${day.fullLabel}: ${day.completed}`).join(", ")}`}
              >
                {snapshot.completionTrend.map((day) => (
                  <div
                    key={day.key}
                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                  >
                    <span className="text-[10px] tabular-nums text-muted-foreground">
                      {day.completed || ""}
                    </span>
                    <span
                      className="w-full max-w-6 rounded-t bg-primary/75 transition-[height] duration-300"
                      style={{
                        height: `${Math.max(day.completed > 0 ? 10 : 3, (day.completed / weekPeak) * 44)}px`,
                      }}
                    />
                    <span className="text-[10px] text-muted-foreground">{day.label}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-3 border-l border-border/50 pl-4">
              <div>
                <p className="text-2xl font-semibold tabular-nums">{snapshot.nextWeekTaskCount}</p>
                <p className="text-xs text-muted-foreground">open tasks due in 7 days</p>
              </div>
              {snapshot.routineCheckIns.scheduled > 0 && (
                <div>
                  <p className="text-sm font-semibold tabular-nums">
                    {snapshot.routineCheckIns.done}/{snapshot.routineCheckIns.scheduled}
                  </p>
                  <p className="text-xs text-muted-foreground">routine check-ins this week</p>
                </div>
              )}
            </div>
          </div>
          {snapshot.completionTrend.every((day) => day.completed === 0) && (
            <p className="px-3 pb-3 text-xs text-muted-foreground">
              Complete a task to begin your weekly trend.
            </p>
          )}
          {snapshot.upcomingDeadlines.length > 0 && (
            <div className="border-t border-border/50 px-3 py-2">
              <p className="mb-1 text-xs font-medium text-muted-foreground">Next deadlines</p>
              {snapshot.upcomingDeadlines.slice(0, 2).map((task) => (
                <Link
                  key={task.id}
                  to="/tasks"
                  search={{ edit: task.id }}
                  className="flex justify-between gap-3 rounded-md py-1 text-sm hover:text-primary"
                >
                  <span className="truncate">{task.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDue(task.dueDate!, clockNow)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Next best moves" action={<Sparkles className="size-4 text-primary" />}>
          {recommendations.length > 0 ? (
            <ul className="space-y-2 p-2">
              {recommendations.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-3 rounded-xl border border-white/10 bg-background/15 p-3 transition-colors hover:bg-accent/25"
                >
                  <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <RecommendationLink
                      target={item.target}
                      className="text-sm font-medium hover:text-primary"
                    >
                      {item.title}
                    </RecommendationLink>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {item.reason}
                    </span>
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7 shrink-0"
                    aria-label={`Dismiss recommendation: ${item.title}`}
                    onClick={() => setDismissed((current) => [...current, item.id])}
                  >
                    <X className="size-3.5" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              compact
              icon={CheckCircle2}
              title="You're in good shape"
              description="No urgent next steps based on your tasks, routines, and inbox."
            />
          )}
        </SectionCard>

        <SectionCard
          title="Inbox to process"
          action={
            <Link to="/inbox" className="text-xs text-muted-foreground hover:text-foreground">
              Open inbox <ArrowRight className="ml-1 inline size-3.5" />
            </Link>
          }
        >
          {snapshot.openInbox.length > 0 ? (
            <ul className="divide-y divide-border/50">
              {snapshot.openInbox.map((item) => (
                <li key={item.id}>
                  <Link
                    to="/inbox"
                    className="block rounded-lg px-3 py-3 transition-colors hover:bg-accent/35"
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="line-clamp-2 text-sm">{item.content}</span>
                      <span className="shrink-0 rounded-full border border-border/60 px-2 py-0.5 text-[10px] text-muted-foreground">
                        {item.category}
                      </span>
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              compact
              icon={InboxIcon}
              title="Inbox is clear"
              description="New captures will show here until you process them."
              action={
                <Button asChild size="sm" variant="outline">
                  <Link to="/inbox">Go to inbox</Link>
                </Button>
              }
            />
          )}
        </SectionCard>
      </div>

      {data.notes.length > 0 && (
        <SectionCard
          title="Recently updated notes"
          action={
            <Link to="/notes" className="text-xs text-muted-foreground hover:text-foreground">
              All notes <ArrowRight className="ml-1 inline size-3.5" />
            </Link>
          }
        >
          <div className="grid gap-1 p-1 sm:grid-cols-2 lg:grid-cols-3">
            {[...data.notes]
              .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
              .slice(0, 3)
              .map((note) => (
                <Link
                  key={note.id}
                  to="/notes"
                  search={{ id: note.id }}
                  className="block min-w-0 rounded-lg px-3 py-2.5 transition-colors hover:bg-accent/35"
                >
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <StickyNote className="size-3.5 shrink-0 text-primary" />
                    <span className="truncate">{note.title || "Untitled note"}</span>
                  </span>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">
                    {note.content || "No content"} ·{" "}
                    {formatDistanceToNow(new Date(note.updatedAt), { addSuffix: true })}
                  </span>
                </Link>
              ))}
          </div>
        </SectionCard>
      )}
    </div>
  );
}

function ReminderRow({
  event,
  state,
  now,
}: {
  event: CalendarEvent;
  state: "due" | "overdue";
  now: Date;
}) {
  return (
    <Link
      to="/calendar"
      className={cn(
        "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs",
        state === "overdue"
          ? "border-destructive/20 bg-destructive/5 text-destructive"
          : "border-amber-500/20 bg-amber-500/5 text-amber-700 dark:text-amber-300",
      )}
    >
      <Clock3 className="size-3.5 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{event.title}</span>
      <span className="shrink-0">
        {state === "overdue" ? "Reminder overdue" : "Reminder due"} ·{" "}
        {eventWhen(event, todayKey(now))}
      </span>
    </Link>
  );
}

function eventWhen(event: CalendarEvent, today: string) {
  if (event.allDay)
    return event.startsOn === today ? "Today · All day" : `${formatDue(event.startsOn)} · All day`;
  const starts = new Date(event.startsAt);
  return toDateKey(starts) === today
    ? `Today · ${format(starts, "p")}`
    : format(starts, "EEE, MMM d · p");
}

function isActiveReminder(item: {
  event: CalendarEvent;
  state: ReturnType<typeof eventReminderState>;
}): item is { event: CalendarEvent; state: "due" | "overdue" } {
  return item.state === "due" || item.state === "overdue";
}

function eventStartValue(event: CalendarEvent) {
  return event.allDay
    ? new Date(`${event.startsOn}T00:00:00`).getTime()
    : new Date(event.startsAt).getTime();
}

function RecommendationLink({
  target,
  className,
  children,
}: {
  target: "/tasks" | "/routines" | "/inbox";
  className: string;
  children: ReactNode;
}) {
  if (target === "/tasks")
    return (
      <Link to="/tasks" className={className}>
        {children}
      </Link>
    );
  if (target === "/routines")
    return (
      <Link to="/routines" className={className}>
        {children}
      </Link>
    );
  return (
    <Link to="/inbox" className={className}>
      {children}
    </Link>
  );
}
