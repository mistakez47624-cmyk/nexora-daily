import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ useSearchableData: vi.fn(), navigate: vi.fn() }));
vi.mock("@/lib/store", () => ({ useSearchableData: mocks.useSearchableData }));

import { UniversalSearchPage } from "./universal-search-page";
import type { AppData } from "@/lib/types";

const data: AppData = {
  version: 1,
  profile: { name: "" },
  tasks: [
    {
      id: "task-1",
      title: "Launch checklist",
      description: "Verify deployment",
      dueDate: "2026-02-01",
      priority: "high",
      completed: false,
      completedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
    },
  ],
  notes: [
    {
      id: "note-1",
      title: "Launch notes",
      content: "",
      tags: ["release"],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-03T00:00:00.000Z",
    },
  ],
  routines: [],
  inbox: [],
  mailAccounts: [],
  sentMail: [],
  calendarEvents: [],
};

describe("UniversalSearchPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    const values = new Map<string, string>();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
        clear: () => values.clear(),
      },
    });
    mocks.useSearchableData.mockReturnValue(data);
  });

  it("shows the initial search guidance and a no-results state", async () => {
    const { rerender } = render(<UniversalSearchPage navigate={mocks.navigate} />);
    expect(screen.getByText("Search your NEXORA data")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search all NEXORA data" }), {
      target: { value: "no matching item" },
    });
    await screen.findByText("No matching results");
    rerender(<UniversalSearchPage initialQuery="no matching item" navigate={mocks.navigate} />);
    expect(screen.getByText("No matching results")).toBeInTheDocument();
  });

  it("debounces search, highlights matches, and opens the matching existing item", async () => {
    render(<UniversalSearchPage navigate={mocks.navigate} />);
    const input = screen.getByRole("searchbox", { name: "Search all NEXORA data" });
    fireEvent.change(input, { target: { value: "launch notes" } });

    const result = await screen.findByRole("button", { name: /Launch notes/ });
    expect(result.querySelector("mark")).toHaveTextContent("Launch");
    fireEvent.click(result);
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/notes", search: { id: "note-1" } });
  });

  it("filters results by type and date and supports clearing filters", async () => {
    render(<UniversalSearchPage initialQuery="launch" navigate={mocks.navigate} />);
    expect(await screen.findByRole("button", { name: /Launch checklist/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("combobox", { name: "Filter by content type" }));
    fireEvent.click(await screen.findByRole("option", { name: "Notes" }));
    expect(screen.getByRole("button", { name: /Launch notes/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Launch checklist/ })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filter from date"), {
      target: { value: "2026-01-04" },
    });
    expect(await screen.findByText("No matching results")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /Clear filters/ })[0]!);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Launch notes/ })).toBeInTheDocument(),
    );
  });

  it("stores submitted searches locally and offers them as recent searches", async () => {
    const { unmount } = render(<UniversalSearchPage navigate={mocks.navigate} />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search all NEXORA data" }), {
      target: { value: "launch notes" },
    });
    fireEvent.submit(screen.getByRole("search"));
    expect(JSON.parse(window.localStorage.getItem("nexora:search-history:v1") ?? "[]")).toEqual([
      "launch notes",
    ]);
    unmount();

    render(<UniversalSearchPage navigate={mocks.navigate} />);
    fireEvent.click(screen.getByRole("button", { name: /launch notes/ }));
    await waitFor(() => expect(screen.getByRole("searchbox")).toHaveValue("launch notes"));
  });
});
