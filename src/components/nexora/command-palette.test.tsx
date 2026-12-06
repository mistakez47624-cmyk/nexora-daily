import { createEvent, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  addNote: vi.fn(),
  useSearchableData: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("@/lib/store", () => ({
  addNote: mocks.addNote,
  useSearchableData: mocks.useSearchableData,
}));

import { CommandPalette } from "./command-palette";
import type { AppData } from "@/lib/types";

const data: AppData = {
  version: 1,
  profile: { name: "" },
  tasks: [
    {
      id: "task-1",
      title: "Finish quarterly report",
      description: "Send the final figures",
      dueDate: null,
      priority: "medium",
      completed: false,
      completedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "task-2",
      title: "Quarterly planning",
      description: "",
      dueDate: null,
      priority: "low",
      completed: false,
      completedAt: null,
      createdAt: "2026-01-02T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
    },
  ],
  notes: [],
  routines: [],
  inbox: [],
  mailAccounts: [],
  sentMail: [],
  calendarEvents: [],
};

describe("CommandPalette", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useSearchableData.mockReturnValue(data);
    mocks.addNote.mockReturnValue({ id: "note-new" });
  });

  it.each([
    ["Windows/Linux", { ctrlKey: true }],
    ["macOS", { metaKey: true }],
  ])(
    "opens with the platform shortcut for %s and restores focus on Escape",
    async (_label, keys) => {
      render(<CommandPalette onCreateTask={vi.fn()} />);
      const trigger = screen.getByRole("button", { name: "Open command palette" });
      trigger.focus();

      const shortcut = createEvent.keyDown(window, { key: "k", ...keys });
      fireEvent(window, shortcut);
      expect(shortcut.defaultPrevented).toBe(true);

      const input = await screen.findByRole("combobox", { name: "Search NEXORA" });
      await waitFor(() => expect(input).toHaveFocus());
      fireEvent.keyDown(input, { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      await waitFor(() => expect(trigger).toHaveFocus());
    },
  );

  it("does not open when the user types an unmodified K", () => {
    render(<CommandPalette onCreateTask={vi.fn()} />);
    fireEvent.keyDown(window, { key: "k" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("searches tasks and opens the selected result with arrow keys and Enter", async () => {
    render(<CommandPalette onCreateTask={vi.fn()} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const input = await screen.findByRole("combobox", { name: "Search NEXORA" });
    fireEvent.change(input, { target: { value: "quarterly" } });

    const result = await screen.findByRole("option", { name: /Finish quarterly report/ });
    expect(result).toBeInTheDocument();
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input).toHaveAttribute("aria-activedescendant", "nexora-command-option-1");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input).toHaveAttribute("aria-activedescendant", "nexora-command-option-0");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/tasks",
      search: { q: "Finish quarterly report" },
    });
  });

  it("searches notes, routines, mail, and inbox entries", async () => {
    mocks.useSearchableData.mockReturnValue({
      ...data,
      notes: [
        {
          id: "note-1",
          title: "Orbital notes",
          content: "Research",
          tags: [],
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      routines: [
        {
          id: "routine-1",
          name: "Orbital stretch",
          description: "",
          days: [1],
          completions: [],
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      mailAccounts: [
        {
          id: "mail-1",
          provider: "gmail",
          email: "orbital@example.com",
          connectedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      inbox: [
        {
          id: "inbox-1",
          content: "Orbital idea",
          category: "idea",
          processed: false,
          createdAt: "2026-01-01T00:00:00.000Z",
          processedAt: null,
        },
      ],
    } satisfies AppData);
    render(<CommandPalette onCreateTask={vi.fn()} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    fireEvent.change(await screen.findByRole("combobox", { name: "Search NEXORA" }), {
      target: { value: "orbital" },
    });

    expect(await screen.findByRole("option", { name: /Orbital notes/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Orbital stretch/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /orbital@example.com/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Orbital idea/ })).toBeInTheDocument();
  });

  it("runs the create-task quick action", async () => {
    const onCreateTask = vi.fn();
    render(<CommandPalette onCreateTask={onCreateTask} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    fireEvent.click(await screen.findByRole("option", { name: /Create a task/ }));
    expect(onCreateTask).toHaveBeenCalledOnce();
  });

  it("creates a note and opens it in the existing notes editor", async () => {
    render(<CommandPalette onCreateTask={vi.fn()} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    fireEvent.click(await screen.findByRole("option", { name: /Create a note/ }));
    expect(mocks.addNote).toHaveBeenCalledOnce();
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/notes", search: { id: "note-new" } });
  });

  it("navigates to an existing route quick action", async () => {
    render(<CommandPalette onCreateTask={vi.fn()} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    fireEvent.click(await screen.findByRole("option", { name: /Open settings/ }));
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/settings" });
  });

  it("opens the dedicated universal search page", async () => {
    render(<CommandPalette onCreateTask={vi.fn()} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    fireEvent.click(await screen.findByRole("option", { name: /Open universal search/ }));
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/search" });
  });
});
