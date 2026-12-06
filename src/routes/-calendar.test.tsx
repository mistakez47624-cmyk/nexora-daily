import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  data: vi.fn(),
  navigate: vi.fn(),
  updateTask: vi.fn(),
  updateCalendarEvent: vi.fn(),
}));

vi.mock("@/lib/store", () => ({
  useAppData: () => mocks.data(),
  updateTask: mocks.updateTask,
  updateCalendarEvent: mocks.updateCalendarEvent,
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => options,
  useNavigate: () => mocks.navigate,
}));

import { CalendarPage } from "./calendar";
import type { AppData } from "@/lib/types";

const task = {
  id: "task-a",
  title: "Finish assignment",
  description: "Read pages 1–5",
  dueDate: "2026-03-03",
  priority: "high" as const,
  completed: false,
  completedAt: null,
  createdAt: "2026-03-01T10:00:00.000Z",
  updatedAt: "2026-03-01T10:00:00.000Z",
};

describe("CalendarPage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 1, 12));
    vi.clearAllMocks();
    mocks.data.mockReturnValue({
      version: 1,
      profile: { name: "" },
      tasks: [task],
      notes: [],
      inbox: [],
      routines: [],
      mailAccounts: [],
      sentMail: [],
      calendarEvents: [],
    } satisfies AppData);
  });

  afterEach(() => vi.useRealTimers());

  it("navigates month, week, and day views and returns to today", () => {
    render(<CalendarPage />);
    expect(screen.getByRole("heading", { name: "March 2026" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next date range" }));
    expect(screen.getByRole("heading", { name: "April 2026" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "week", pressed: false }));
    expect(screen.getByRole("heading", { name: /Mar 29/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "day", pressed: false }));
    expect(screen.getByRole("heading", { name: /Wednesday, April 1/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(screen.getByRole("heading", { name: /Sunday, March 1/ })).toBeInTheDocument();
  });

  it("shows an existing due task and opens its original task editor", () => {
    render(<CalendarPage />);
    const taskEntry = screen.getByRole("button", { name: /Finish assignment/i });
    fireEvent.click(taskEntry);
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/tasks", search: { edit: "task-a" } });
  });

  it("reschedules an existing task by updating its due date instead of creating a duplicate", () => {
    render(<CalendarPage />);
    const taskEntry = screen.getByRole("button", { name: /Finish assignment/i });
    const values = new Map<string, string>();
    const transfer = {
      setData: (key: string, value: string) => values.set(key, value),
      getData: (key: string) => values.get(key) ?? "",
    } as unknown as DataTransfer;
    fireEvent.dragStart(taskEntry, { dataTransfer: transfer });
    fireEvent.drop(screen.getByRole("region", { name: "Wednesday, March 4, 2026" }), {
      dataTransfer: transfer,
    });
    expect(mocks.updateTask).toHaveBeenCalledWith("task-a", {
      title: task.title,
      description: task.description,
      priority: task.priority,
      dueDate: "2026-03-04",
    });
  });

  it("renders a narrow-screen-friendly single-column week layout and empty state", () => {
    mocks.data.mockReturnValue({ ...mocks.data(), tasks: [] });
    const { container } = render(<CalendarPage />);
    fireEvent.click(screen.getByRole("button", { name: "week", pressed: false }));
    expect(container.querySelector(".grid-cols-1.sm\\:grid-cols-7")).toBeInTheDocument();
    expect(screen.getByText("Tasks and events together, in your local time.")).toBeInTheDocument();
  });
});
