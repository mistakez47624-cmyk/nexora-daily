import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  CalendarCheck2,
  CheckSquare,
  X,
  Command,
  FilePlus2,
  Inbox,
  LayoutDashboard,
  Mail,
  Repeat,
  Search,
  Settings,
  StickyNote,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { addNote, useSearchableData } from "@/lib/store";
import { buildSearchIndex, searchIndexedData, searchTarget } from "@/lib/universal-search";
import { cn } from "@/lib/utils";

type PaletteItem = {
  id: string;
  group: string;
  label: string;
  detail?: string;
  icon: LucideIcon;
  run: () => void;
};

export function CommandPalette({ onCreateTask }: { onCreateTask: () => void }) {
  const [open, setOpen] = useState(false);
  const [shortcutLabel, setShortcutLabel] = useState("Ctrl K");
  const lastFocused = useRef<HTMLElement | null>(null);
  const skipFocusRestore = useRef(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey) && !event.altKey) {
        event.preventDefault();
        if (open) {
          setOpen(false);
        } else {
          lastFocused.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
          setOpen(true);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcutLabel("⌘ K");
  }, []);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        className="h-9 gap-2 rounded-xl px-2.5 text-muted-foreground hover:bg-white/10 hover:text-foreground sm:px-3"
        aria-label="Open command palette"
        onClick={(event) => {
          lastFocused.current = event.currentTarget;
          setOpen(true);
        }}
      >
        <Search className="size-4" />
        <span className="hidden text-sm sm:inline">Search</span>
        <kbd className="hidden rounded border border-border/70 bg-background/35 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-flex">
          {shortcutLabel}
        </kbd>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-w-2xl gap-0 overflow-hidden p-0 sm:rounded-2xl [&>button]:hidden"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (!skipFocusRestore.current) {
              window.requestAnimationFrame(() => lastFocused.current?.focus());
            }
            skipFocusRestore.current = false;
          }}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            document.getElementById("nexora-command-search")?.focus();
          }}
        >
          <DialogHeader className="sr-only">
            <DialogTitle>Command palette</DialogTitle>
            <DialogDescription>Search NEXORA or choose an action.</DialogDescription>
          </DialogHeader>
          {open && (
            <CommandPaletteContent
              onCreateTask={onCreateTask}
              onClose={() => setOpen(false)}
              onSelect={() => {
                skipFocusRestore.current = true;
                setOpen(false);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function CommandPaletteContent({
  onCreateTask,
  onClose,
  onSelect,
}: {
  onCreateTask: () => void;
  onClose: () => void;
  onSelect: () => void;
}) {
  const data = useSearchableData();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const optionId = (index: number) => `nexora-command-option-${index}`;

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(query.trim().toLocaleLowerCase()), 100);
    return () => window.clearTimeout(timer);
  }, [query]);

  const searchIndex = useMemo(() => buildSearchIndex(data), [data]);
  const indexedResults = useMemo(
    () => (searchTerm ? searchIndexedData(searchIndex, searchTerm, { limit: 50 }) : []),
    [searchIndex, searchTerm],
  );

  const groups = useMemo(() => {
    const go =
      (
        to:
          | "/"
          | "/inbox"
          | "/tasks"
          | "/mail"
          | "/notes"
          | "/routines"
          | "/analytics"
          | "/settings"
          | "/search",
      ) =>
      () =>
        void navigate({ to });
    const actions: PaletteItem[] = [
      {
        id: "create-task",
        group: "Quick actions",
        label: "Create a task",
        detail: "Add a task to your list",
        icon: CheckSquare,
        run: onCreateTask,
      },
      {
        id: "create-note",
        group: "Quick actions",
        label: "Create a note",
        detail: "Start a new note",
        icon: FilePlus2,
        run: () => {
          const note = addNote();
          if (!note) return;
          void navigate({ to: "/notes", search: { id: note.id } });
        },
      },
      {
        id: "open-dashboard",
        group: "Quick actions",
        label: "Open dashboard",
        icon: LayoutDashboard,
        run: go("/"),
      },
      {
        id: "open-inbox",
        group: "Quick actions",
        label: "Open inbox",
        icon: Inbox,
        run: go("/inbox"),
      },
      {
        id: "open-tasks",
        group: "Quick actions",
        label: "Open tasks",
        icon: CheckSquare,
        run: go("/tasks"),
      },
      {
        id: "open-notes",
        group: "Quick actions",
        label: "Open notes",
        icon: StickyNote,
        run: go("/notes"),
      },
      {
        id: "open-routines",
        group: "Quick actions",
        label: "Open routines",
        icon: Repeat,
        run: go("/routines"),
      },
      {
        id: "open-analytics",
        group: "Quick actions",
        label: "Open analytics",
        detail: "View task analytics",
        icon: CalendarCheck2,
        run: go("/analytics"),
      },
      {
        id: "open-settings",
        group: "Quick actions",
        label: "Open settings",
        icon: Settings,
        run: go("/settings"),
      },
      {
        id: "open-full-search",
        group: "Quick actions",
        label: "Open universal search",
        detail: "Filter and sort across all your data",
        icon: Search,
        run: () =>
          void navigate(
            searchTerm ? { to: "/search", search: { q: searchTerm } } : { to: "/search" },
          ),
      },
    ];
    const contains = (value: string | undefined) =>
      value?.toLocaleLowerCase().includes(searchTerm) ?? false;
    const matches = (item: PaletteItem) =>
      !searchTerm || contains(item.label) || contains(item.detail);
    const resultGroups: { title: string; items: PaletteItem[] }[] = [];
    const addGroup = (title: string, items: PaletteItem[], limit = 6) => {
      if (items.length) resultGroups.push({ title, items: items.slice(0, limit) });
    };

    addGroup("Quick actions", actions.filter(matches), actions.length);
    const groupsByType: { type: string; title: string; icon: LucideIcon }[] = [
      { type: "task", title: "Tasks", icon: CheckSquare },
      { type: "note", title: "Notes", icon: StickyNote },
      { type: "routine", title: "Routines", icon: Repeat },
      { type: "mail", title: "Mail", icon: Mail },
      { type: "inbox", title: "Inbox", icon: Inbox },
    ];
    for (const group of groupsByType) {
      addGroup(
        group.title,
        indexedResults
          .filter((result) => result.type === group.type)
          .map((result) => ({
            id: `${result.type}-${result.id}`,
            group: group.title,
            label: result.title,
            detail: result.metadata || result.body,
            icon: group.icon,
            run: () => void navigate(searchTarget(result)),
          })),
      );
    }
    return resultGroups;
  }, [indexedResults, navigate, onCreateTask, searchTerm]);

  const items = groups.flatMap((group) => group.items);
  const activeId = items[activeIndex] ? optionId(activeIndex) : undefined;

  const activate = (item: PaletteItem) => {
    onSelect();
    item.run();
  };

  const onInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % Math.max(items.length, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(
        (index) => (index - 1 + Math.max(items.length, 1)) % Math.max(items.length, 1),
      );
    } else if (event.key === "Enter" && items[activeIndex]) {
      event.preventDefault();
      activate(items[activeIndex]);
    }
  };

  useEffect(() => setActiveIndex(0), [searchTerm]);

  let itemIndex = 0;
  return (
    <div className="overflow-hidden">
      <div className="flex items-center gap-3 border-b border-border/50 px-4 py-4 sm:px-5">
        <Search className="size-5 shrink-0 text-primary" aria-hidden="true" />
        <Input
          id="nexora-command-search"
          role="combobox"
          aria-label="Search NEXORA"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls="nexora-command-results"
          aria-activedescendant={activeId}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onInputKeyDown}
          placeholder="Search tasks, notes, routines, mail…"
          className="h-10 border-0 bg-transparent px-0 text-base shadow-none focus-visible:ring-0"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close command palette"
          onClick={onClose}
          className="size-8 shrink-0 rounded-lg text-muted-foreground"
        >
          <X className="size-4" />
        </Button>
      </div>

      <div
        id="nexora-command-results"
        role="listbox"
        aria-label="Command palette results"
        className="max-h-[min(60dvh,32rem)] overflow-y-auto p-2 sm:p-3"
      >
        {groups.length ? (
          groups.map((group) => (
            <div key={group.title} role="group" aria-label={group.title} className="mb-2 last:mb-0">
              <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/80">
                {group.title}
              </p>
              {group.items.map((item) => {
                const index = itemIndex++;
                const Icon = item.icon;
                return (
                  <button
                    id={optionId(index)}
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={activeIndex === index}
                    onMouseMove={() => setActiveIndex(index)}
                    onClick={() => activate(item)}
                    className={cn(
                      "flex w-full min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                      activeIndex === index
                        ? "bg-primary/12 text-foreground"
                        : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                    )}
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] text-primary shadow-inner dark:bg-white/[0.04]">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{item.label}</span>
                      {item.detail && (
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {item.detail}
                        </span>
                      )}
                    </span>
                    {activeIndex === index && (
                      <Command
                        className="size-3.5 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ))
        ) : (
          <div role="status" className="px-4 py-10 text-center">
            <p className="text-sm font-medium">No results found</p>
            <p className="mt-1 text-xs text-muted-foreground">Try another search term.</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 px-4 py-3 text-[11px] text-muted-foreground sm:px-5">
        <span>Search across your NEXORA data</span>
        <span className="flex items-center gap-2">
          <kbd className="rounded border border-border/60 px-1.5 py-0.5">↑</kbd>
          <kbd className="rounded border border-border/60 px-1.5 py-0.5">↓</kbd> to navigate{" "}
          <kbd className="rounded border border-border/60 px-1.5 py-0.5">↵</kbd> to open
        </span>
      </div>
    </div>
  );
}
