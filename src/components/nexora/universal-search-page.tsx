import { useEffect, useMemo, useState, type FormEvent } from "react";
import { formatDistanceToNow, isValid } from "date-fns";
import { CalendarDays, Clock3, Search, SearchX, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/nexora/empty-state";
import { PageHeader } from "@/components/nexora/page-header";
import { useSearchableData } from "@/lib/store";
import {
  buildSearchIndex,
  clearRecentSearches,
  highlightSearchText,
  readRecentSearches,
  saveRecentSearch,
  searchIndexedData,
  searchTarget,
  type SearchTarget,
  type SearchType,
} from "@/lib/universal-search";
import { cn } from "@/lib/utils";

const TYPE_LABELS: Record<SearchType, string> = {
  task: "Task",
  note: "Note",
  routine: "Routine",
  mail: "Mail",
  inbox: "Inbox",
};

export function UniversalSearchPage({
  initialQuery = "",
  navigate,
}: {
  initialQuery?: string;
  navigate: (target: SearchTarget) => void;
}) {
  const data = useSearchableData();
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery.trim());
  const [type, setType] = useState<SearchType | "all">("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<"relevance" | "recent">("relevance");
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches());

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 140);
    return () => window.clearTimeout(timer);
  }, [query]);

  const index = useMemo(() => buildSearchIndex(data), [data]);
  const results = useMemo(
    () =>
      searchIndexedData(index, debouncedQuery, {
        type,
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
        sort,
        limit: 100,
      }),
    [debouncedQuery, from, index, sort, to, type],
  );
  const hasFilters = type !== "all" || from !== "" || to !== "" || sort !== "relevance";
  const isInitialEmpty = !debouncedQuery && !hasFilters;

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setDebouncedQuery(query.trim());
    const next = saveRecentSearch(query);
    setRecentSearches(next);
  };

  const clearFilters = () => {
    setType("all");
    setFrom("");
    setTo("");
    setSort("relevance");
  };

  const openResult = (target: SearchTarget) => {
    if (debouncedQuery) setRecentSearches(saveRecentSearch(debouncedQuery));
    navigate(target);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Search"
        description="Find tasks, notes, routines, mail and inbox entries in one place."
      />

      <Card className="overflow-hidden p-4 sm:p-5">
        <form onSubmit={submitSearch} role="search" className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search across your NEXORA data"
              aria-label="Search all NEXORA data"
              className="h-11 border-white/15 bg-background/35 pl-10 backdrop-blur-xl"
            />
          </div>
          <Button type="submit" className="h-11 shrink-0 px-4">
            Search
          </Button>
        </form>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(10rem,1fr)_minmax(9rem,1fr)_minmax(9rem,1fr)_minmax(10rem,1fr)_auto] lg:items-end">
          <div className="grid gap-1.5">
            <label htmlFor="search-type" className="text-xs font-medium text-muted-foreground">
              Content type
            </label>
            <Select value={type} onValueChange={(value) => setType(value as SearchType | "all")}>
              <SelectTrigger id="search-type" aria-label="Filter by content type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All content</SelectItem>
                <SelectItem value="task">Tasks</SelectItem>
                <SelectItem value="note">Notes</SelectItem>
                <SelectItem value="routine">Routines</SelectItem>
                <SelectItem value="mail">Mail</SelectItem>
                <SelectItem value="inbox">Inbox</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="search-date-from" className="text-xs font-medium text-muted-foreground">
              From
            </label>
            <Input
              id="search-date-from"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              aria-label="Filter from date"
            />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="search-date-to" className="text-xs font-medium text-muted-foreground">
              To
            </label>
            <Input
              id="search-date-to"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              aria-label="Filter to date"
            />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="search-sort" className="text-xs font-medium text-muted-foreground">
              Sort by
            </label>
            <Select
              value={sort}
              onValueChange={(value) => setSort(value as "relevance" | "recent")}
            >
              <SelectTrigger id="search-sort" aria-label="Sort search results">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="relevance">Relevance</SelectItem>
                <SelectItem value="recent">Most recently updated</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button
            type="button"
            variant="ghost"
            className="h-9 justify-start text-muted-foreground lg:justify-center"
            disabled={!hasFilters}
            onClick={clearFilters}
          >
            <X /> Clear filters
          </Button>
        </div>
      </Card>

      {isInitialEmpty && recentSearches.length > 0 && (
        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Recent searches</h2>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 text-xs text-muted-foreground"
              onClick={() => {
                clearRecentSearches();
                setRecentSearches([]);
              }}
            >
              Clear history
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {recentSearches.map((term) => (
              <button
                key={term}
                type="button"
                className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-white/[0.09] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => {
                  setQuery(term);
                  setDebouncedQuery(term);
                }}
              >
                <Clock3 className="size-3.5 shrink-0" />
                <span className="truncate">{term}</span>
              </button>
            ))}
          </div>
        </Card>
      )}

      {isInitialEmpty ? (
        <EmptyState
          icon={Search}
          title="Search your NEXORA data"
          description="Search titles, descriptions, note text, mailbox addresses, messages, routines and inbox captures."
          className="nexora-glass"
        />
      ) : results.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No matching results"
          description="Try different words or clear some filters."
          action={
            hasFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
          className="nexora-glass"
        />
      ) : (
        <section aria-label="Search results" aria-live="polite" className="space-y-3">
          <p className="px-1 text-xs text-muted-foreground">
            {results.length === 100
              ? "Top 100 results"
              : `${results.length} ${results.length === 1 ? "result" : "results"}`}
          </p>
          <ul className="space-y-2">
            {results.map((result) => (
              <li key={`${result.type}-${result.id}`}>
                <Card className="overflow-hidden p-0 transition-colors hover:border-primary/30">
                  <button
                    type="button"
                    className="block w-full rounded-xl p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-5"
                    onClick={() => openResult(searchTarget(result))}
                  >
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 font-medium text-primary">
                        {TYPE_LABELS[result.type]}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="size-3" />
                        {formatSearchDate(result.date)}
                      </span>
                      {result.metadata && <span className="truncate">{result.metadata}</span>}
                    </div>
                    <p className="mt-2 truncate text-sm font-semibold">
                      <HighlightedText text={result.title} query={debouncedQuery} />
                    </p>
                    {result.body && (
                      <p className="mt-1 line-clamp-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                        <HighlightedText text={result.body} query={debouncedQuery} />
                      </p>
                    )}
                  </button>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function formatSearchDate(date: string): string {
  const parsed = new Date(date);
  return isValid(parsed) ? formatDistanceToNow(parsed, { addSuffix: true }) : date.slice(0, 10);
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlightSearchText(text, query).map((part, index) =>
        part.matched ? (
          <mark key={index} className={cn("rounded-sm bg-primary/20 text-foreground")}>
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}
