import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({
  addCalendarEvent: vi.fn(),
  updateCalendarEvent: vi.fn(),
  deleteCalendarEvent: vi.fn(),
}));
vi.mock("@/lib/store", () => store);

import { CalendarEventDialog } from "./calendar-event-dialog";
import type { TimedCalendarEvent } from "@/lib/types";

class ResizeObserverMock implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

Object.defineProperty(globalThis, "ResizeObserver", {
  configurable: true,
  value: ResizeObserverMock,
});
Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, value: () => {} });

const event: TimedCalendarEvent = {
  id: "meeting",
  allDay: false,
  startsAt: "2026-01-05T09:00:00.000Z",
  endsAt: "2026-01-05T10:00:00.000Z",
  timeZone: "UTC",
  title: "Planning",
  description: "Draft timeline",
  location: "Studio",
  category: "work",
  reminderMinutes: 15,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("CalendarEventDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.addCalendarEvent.mockReturnValue({ id: "created" });
    store.updateCalendarEvent.mockReturnValue(true);
    store.deleteCalendarEvent.mockReturnValue(true);
  });

  it("creates a timed calendar event with local timezone and a configurable reminder", async () => {
    const onOpenChange = vi.fn();
    render(
      <CalendarEventDialog open onOpenChange={onOpenChange} initialDate={new Date(2026, 0, 5)} />,
    );
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Study session" } });
    fireEvent.change(screen.getByLabelText("Starts"), { target: { value: "2026-01-05T09:00" } });
    fireEvent.change(screen.getByLabelText("Ends"), { target: { value: "2026-01-05T10:30" } });
    fireEvent.click(screen.getByRole("combobox", { name: "Reminder" }));
    fireEvent.click(await screen.findByRole("option", { name: "15 minutes before" }));
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    await waitFor(() =>
      expect(store.addCalendarEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          allDay: false,
          title: "Study session",
          reminderMinutes: 15,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        }),
      ),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("edits the existing event record and can delete it", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <CalendarEventDialog
        open
        onOpenChange={onOpenChange}
        event={event}
        initialDate={new Date(2026, 0, 5)}
      />,
    );
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Planning revised" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(store.updateCalendarEvent).toHaveBeenCalledWith(
        "meeting",
        expect.objectContaining({ title: "Planning revised" }),
      ),
    );

    rerender(
      <CalendarEventDialog
        open
        onOpenChange={onOpenChange}
        event={event}
        initialDate={new Date(2026, 0, 5)}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete event" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(store.deleteCalendarEvent).toHaveBeenCalledWith("meeting"));
  });

  it("rejects an invalid time range before writing", async () => {
    render(<CalendarEventDialog open onOpenChange={vi.fn()} initialDate={new Date(2026, 0, 5)} />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Invalid time" } });
    fireEvent.change(screen.getByLabelText("Starts"), { target: { value: "2026-01-05T11:00" } });
    fireEvent.change(screen.getByLabelText("Ends"), { target: { value: "2026-01-05T10:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Choose an end time after the start time.",
    );
    expect(store.addCalendarEvent).not.toHaveBeenCalled();
  });
});
