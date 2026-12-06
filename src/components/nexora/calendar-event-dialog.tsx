import { format } from "date-fns";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  addCalendarEvent,
  deleteCalendarEvent,
  updateCalendarEvent,
  type CalendarEventInput,
} from "@/lib/store";
import type { CalendarEvent } from "@/lib/types";
import { ConfirmDialog } from "./confirm-dialog";

function dateInputValue(date: Date) {
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

export function CalendarEventDialog({
  open,
  onOpenChange,
  event,
  initialDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event?: CalendarEvent | null;
  initialDate: Date;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState<CalendarEvent["category"]>("general");
  const [allDay, setAllDay] = useState(false);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [reminder, setReminder] = useState("none");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setTitle(event?.title ?? "");
    setDescription(event?.description ?? "");
    setLocation(event?.location ?? "");
    setCategory(event?.category ?? "general");
    setAllDay(event?.allDay ?? false);
    if (event?.allDay) {
      setStartsOn(event.startsOn);
      setEndsOn(event.endsOn);
      setStartsAt(`${event.startsOn}T09:00`);
      setEndsAt(`${event.startsOn}T10:00`);
    } else if (event) {
      setStartsAt(dateInputValue(new Date(event.startsAt)));
      setEndsAt(dateInputValue(new Date(event.endsAt)));
      setStartsOn(format(new Date(event.startsAt), "yyyy-MM-dd"));
      setEndsOn(format(new Date(event.endsAt), "yyyy-MM-dd"));
    } else {
      setStartsOn(format(initialDate, "yyyy-MM-dd"));
      setEndsOn(format(initialDate, "yyyy-MM-dd"));
      setStartsAt(
        dateInputValue(
          new Date(initialDate.getFullYear(), initialDate.getMonth(), initialDate.getDate(), 9),
        ),
      );
      setEndsAt(
        dateInputValue(
          new Date(initialDate.getFullYear(), initialDate.getMonth(), initialDate.getDate(), 10),
        ),
      );
    }
    setReminder(event?.reminderMinutes == null ? "none" : String(event.reminderMinutes));
    setError("");
  }, [open, event, initialDate]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError("Add an event title.");
    let input: CalendarEventInput;
    const reminderMinutes = reminder === "none" ? null : Number(reminder);
    if (allDay) {
      if (!startsOn || !endsOn || endsOn < startsOn) return setError("Choose a valid date range.");
      input = {
        allDay: true,
        startsOn,
        endsOn,
        title: title.trim(),
        description,
        location: location.trim(),
        category,
        reminderMinutes,
      };
    } else {
      const start = new Date(startsAt);
      const end = new Date(endsAt);
      if (!startsAt || !endsAt || !Number.isFinite(start.getTime()) || end <= start) {
        return setError("Choose an end time after the start time.");
      }
      input = {
        allDay: false,
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        title: title.trim(),
        description,
        location: location.trim(),
        category,
        reminderMinutes,
      };
    }
    const saved = event ? updateCalendarEvent(event.id, input) : addCalendarEvent(input);
    if (saved) {
      toast.success(event ? "Event updated" : "Event created");
      onOpenChange(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-xl">
          <form onSubmit={submit} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{event ? "Edit calendar event" : "Create calendar event"}</DialogTitle>
              <DialogDescription>
                Saved with your NEXORA data and uses the same sync as your tasks.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor="calendar-event-title">Title</Label>
              <Input
                id="calendar-event-title"
                autoFocus
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="calendar-event-category">Category</Label>
                <Select
                  value={category}
                  onValueChange={(value) => setCategory(value as CalendarEvent["category"])}
                >
                  <SelectTrigger id="calendar-event-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(["general", "work", "personal", "health", "other"] as const).map((item) => (
                      <SelectItem key={item} value={item}>
                        {item[0]!.toUpperCase() + item.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="calendar-event-reminder">Reminder</Label>
                <Select value={reminder} onValueChange={setReminder}>
                  <SelectTrigger id="calendar-event-reminder">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No reminder</SelectItem>
                    <SelectItem value="0">At start time</SelectItem>
                    <SelectItem value="5">5 minutes before</SelectItem>
                    <SelectItem value="15">15 minutes before</SelectItem>
                    <SelectItem value="60">1 hour before</SelectItem>
                    <SelectItem value="1440">1 day before</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="calendar-event-allday"
                checked={allDay}
                onCheckedChange={(value) => setAllDay(value === true)}
              />
              <Label htmlFor="calendar-event-allday">All day</Label>
            </div>
            {allDay ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="calendar-start-date">Starts</Label>
                  <Input
                    id="calendar-start-date"
                    type="date"
                    value={startsOn}
                    onChange={(e) => setStartsOn(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="calendar-end-date">Ends</Label>
                  <Input
                    id="calendar-end-date"
                    type="date"
                    value={endsOn}
                    onChange={(e) => setEndsOn(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="calendar-start-time">Starts</Label>
                  <Input
                    id="calendar-start-time"
                    type="datetime-local"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="calendar-end-time">Ends</Label>
                  <Input
                    id="calendar-end-time"
                    type="datetime-local"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                  />
                </div>
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="calendar-event-location">
                Location <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="calendar-event-location"
                maxLength={200}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="calendar-event-description">
                Description <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id="calendar-event-description"
                rows={3}
                maxLength={5000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <p role="status" className="min-h-5 text-sm text-destructive">
              {error}
            </p>
            <DialogFooter className="gap-2 sm:justify-between">
              {event ? (
                <Button type="button" variant="destructive" onClick={() => setDeleteOpen(true)}>
                  Delete event
                </Button>
              ) : (
                <span />
              )}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit">{event ? "Save changes" : "Create event"}</Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this event?"
        description={`“${event?.title ?? "Event"}” will be removed from your calendar.`}
        onConfirm={() => {
          if (event && deleteCalendarEvent(event.id)) {
            toast.success("Event deleted");
            onOpenChange(false);
          }
        }}
      />
    </>
  );
}
