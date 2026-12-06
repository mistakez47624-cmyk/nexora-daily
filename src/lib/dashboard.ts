import { completionsByDay } from "./analytics";
import { eventOccursOn } from "./calendar";
import { shiftKey, toDateKey } from "./dates";
import { completionRate, currentStreak, isCompletedOn, routinesDueOn } from "./routines";
import { isOverdue, upcomingTasks } from "./tasks";
import type { AppData, CalendarEvent, InboxItem, Routine, Task } from "./types";

const priorityRank = { high: 0, medium: 1, low: 2 } as const;

export interface DashboardSnapshot {
  overdueTasks: Task[];
  tasksDueToday: Task[];
  focusTasks: Task[];
  upcomingDeadlines: Task[];
  completedToday: Task[];
  completedTodayCount: number;
  routinesToday: Routine[];
  routinesDone: Routine[];
  routineCheckIns: { done: number; scheduled: number };
  strongestStreak: { name: string; days: number } | null;
  upcomingEvents: CalendarEvent[];
  openInbox: InboxItem[];
  completionTrend: ReturnType<typeof completionsByDay>;
  nextWeekTaskCount: number;
  dailyProgress: { done: number; total: number; percent: number };
}

export interface DashboardRecommendation {
  id: string;
  title: string;
  reason: string;
  target: "/tasks" | "/routines" | "/inbox";
}

export function buildDashboardSnapshot(
  data: AppData,
  today: string,
  now: Date = new Date(),
): DashboardSnapshot {
  const overdueTasks = data.tasks.filter((task) => isOverdue(task, today));
  const tasksDueToday = data.tasks.filter((task) => task.dueDate === today);
  const focusTasks = [...data.tasks]
    .filter((task) => !task.completed && task.dueDate !== null && task.dueDate <= today)
    .sort((a, b) => {
      const overdueOrder = Number(isOverdue(b, today)) - Number(isOverdue(a, today));
      return (
        overdueOrder ||
        priorityRank[a.priority] - priorityRank[b.priority] ||
        (a.dueDate ?? "").localeCompare(b.dueDate ?? "")
      );
    })
    .slice(0, 5);
  const completedTodayAll = data.tasks
    .filter(
      (task) =>
        task.completed && task.completedAt && toDateKey(new Date(task.completedAt)) === today,
    )
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  const completedToday = completedTodayAll.slice(0, 4);
  const routinesToday = routinesDueOn(data.routines, today);
  const routinesDone = routinesToday.filter((routine) => isCompletedOn(routine, today));
  const routineCheckIns = { done: 0, scheduled: 0 };
  for (const routine of data.routines) {
    const rate = completionRate(routine, 7, today);
    routineCheckIns.done += rate.done;
    routineCheckIns.scheduled += rate.scheduled;
  }
  const streaks = data.routines
    .map((routine) => ({ name: routine.name, days: currentStreak(routine, today) }))
    .filter((item) => item.days > 0)
    .sort((a, b) => b.days - a.days);
  const nextWeekKeys = Array.from({ length: 7 }, (_, i) => shiftKey(today, i));
  const upcomingEvents = data.calendarEvents
    .filter((event) => {
      const stillRelevant = event.allDay
        ? event.endsOn >= today
        : new Date(event.endsAt).getTime() >= now.getTime();
      return stillRelevant && nextWeekKeys.some((key) => eventOccursOn(event, key));
    })
    .sort((a, b) => eventSortKey(a).localeCompare(eventSortKey(b)))
    .slice(0, 4);
  const openInbox = data.inbox
    .filter((item) => !item.processed)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);
  const done = tasksDueToday.filter((task) => task.completed).length + routinesDone.length;
  const total = tasksDueToday.length + routinesToday.length;

  return {
    overdueTasks,
    tasksDueToday,
    focusTasks,
    upcomingDeadlines: upcomingTasks(data.tasks, 7, today).slice(0, 4),
    completedToday,
    completedTodayCount: completedTodayAll.length,
    routinesToday,
    routinesDone,
    routineCheckIns,
    strongestStreak: streaks[0] ?? null,
    upcomingEvents,
    openInbox,
    completionTrend: completionsByDay(data.tasks, 7, today),
    nextWeekTaskCount: data.tasks.filter(
      (task) =>
        !task.completed &&
        task.dueDate !== null &&
        task.dueDate >= today &&
        task.dueDate < shiftKey(today, 7),
    ).length,
    dailyProgress: { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) },
  };
}

export function buildDashboardRecommendations(
  data: AppData,
  snapshot: DashboardSnapshot,
  today: string,
): DashboardRecommendation[] {
  const recommendations: DashboardRecommendation[] = [];
  if (snapshot.overdueTasks.length > 0) {
    recommendations.push({
      id: "overdue-tasks",
      title: "Review overdue tasks",
      reason: `${snapshot.overdueTasks.length} open ${snapshot.overdueTasks.length === 1 ? "task is" : "tasks are"} past its due date.`,
      target: "/tasks",
    });
  }
  const highPriorityToday = data.tasks.find(
    (task) => !task.completed && task.priority === "high" && task.dueDate === today,
  );
  if (highPriorityToday) {
    recommendations.push({
      id: `priority-${highPriorityToday.id}`,
      title: `Make time for ${highPriorityToday.title}`,
      reason: "It is marked high priority and due today.",
      target: "/tasks",
    });
  }
  const pendingRoutines = snapshot.routinesToday.length - snapshot.routinesDone.length;
  if (pendingRoutines > 0) {
    recommendations.push({
      id: "today-routines",
      title: "Check in on today’s routines",
      reason: `${pendingRoutines} scheduled ${pendingRoutines === 1 ? "routine is" : "routines are"} not checked off yet.`,
      target: "/routines",
    });
  }
  const inboxCount = data.inbox.filter((item) => !item.processed).length;
  if (inboxCount > 0) {
    recommendations.push({
      id: "open-inbox",
      title: "Review your captured items",
      reason: `${inboxCount} ${inboxCount === 1 ? "item is" : "items are"} waiting in your inbox.`,
      target: "/inbox",
    });
  }
  const nearTerm = data.tasks.filter(
    (task) =>
      !task.completed &&
      task.dueDate !== null &&
      task.dueDate >= today &&
      task.dueDate <= shiftKey(today, 2),
  ).length;
  if (nearTerm >= 3) {
    recommendations.push({
      id: "near-term-workload",
      title: "Plan around a busy few days",
      reason: `${nearTerm} open tasks are due within the next three days.`,
      target: "/tasks",
    });
  }
  return recommendations.slice(0, 3);
}

function eventSortKey(event: CalendarEvent) {
  return event.allDay ? `${event.startsOn}T00:00:00` : event.startsAt;
}
