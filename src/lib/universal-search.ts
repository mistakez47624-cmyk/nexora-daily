import type { AppData } from "./types";

export type SearchType = "task" | "note" | "routine" | "mail" | "inbox";
export type SearchableAppData = Pick<
  AppData,
  "tasks" | "notes" | "routines" | "mailAccounts" | "sentMail" | "inbox"
>;

export interface SearchIndexEntry {
  id: string;
  type: SearchType;
  title: string;
  body: string;
  metadata: string;
  date: string;
  sortDate: string;
  searchable: string;
  titleSearch: string;
  bodySearch: string;
  metadataSearch: string;
}

export interface SearchFilters {
  type?: SearchType | "all";
  from?: string;
  to?: string;
  sort?: "relevance" | "recent";
  limit?: number;
}

export type SearchTarget =
  | { to: "/tasks"; search: { q: string } }
  | { to: "/notes"; search: { id: string } }
  | { to: "/routines"; search: { q: string } }
  | { to: "/inbox"; search: { q: string } }
  | { to: "/mail"; search: { q: string } };

export function buildSearchIndex(data: SearchableAppData): SearchIndexEntry[] {
  const entries: SearchIndexEntry[] = [];
  for (const task of data.tasks) {
    const metadata = [task.priority, task.completed ? "Completed" : "Open", task.dueDate]
      .filter(Boolean)
      .join(" · ");
    entries.push(
      entry({
        id: task.id,
        type: "task",
        title: task.title,
        body: task.description,
        metadata,
        date: task.dueDate ?? task.updatedAt,
        sortDate: task.updatedAt,
      }),
    );
  }
  for (const note of data.notes) {
    entries.push(
      entry({
        id: note.id,
        type: "note",
        title: note.title || "Untitled note",
        body: note.content,
        metadata: note.tags.map((tag) => `#${tag}`).join(" · "),
        date: note.updatedAt,
        sortDate: note.updatedAt,
      }),
    );
  }
  for (const routine of data.routines) {
    entries.push(
      entry({
        id: routine.id,
        type: "routine",
        title: routine.name,
        body: routine.description,
        metadata: routine.days.length ? `Scheduled ${routine.days.length} days a week` : "Routine",
        date: routine.createdAt,
        sortDate: routine.createdAt,
      }),
    );
  }
  const accounts = new Map(data.mailAccounts.map((account) => [account.id, account]));
  for (const account of data.mailAccounts) {
    entries.push(
      entry({
        id: `account:${account.id}`,
        type: "mail",
        title: account.email,
        body: `${account.provider} mailbox`,
        metadata: `Connected ${account.connectedAt.slice(0, 10)}`,
        date: account.connectedAt,
        sortDate: account.connectedAt,
      }),
    );
  }
  for (const message of data.sentMail) {
    const account = accounts.get(message.accountId);
    entries.push(
      entry({
        id: `sent:${message.id}`,
        type: "mail",
        title: message.subject,
        body: message.body,
        metadata: `To ${message.to}${account ? ` · ${account.email}` : ""}`,
        date: message.sentAt,
        sortDate: message.sentAt,
      }),
    );
  }
  for (const item of data.inbox) {
    entries.push(
      entry({
        id: item.id,
        type: "inbox",
        title: item.content,
        body: "",
        metadata: `${item.category}${item.processed ? " · Processed" : " · To process"}`,
        date: item.createdAt,
        sortDate: item.createdAt,
      }),
    );
  }
  return entries;
}

function entry(
  value: Omit<SearchIndexEntry, "searchable" | "titleSearch" | "bodySearch" | "metadataSearch">,
): SearchIndexEntry {
  return {
    ...value,
    titleSearch: value.title.toLocaleLowerCase(),
    bodySearch: value.body.toLocaleLowerCase(),
    metadataSearch: value.metadata.toLocaleLowerCase(),
    searchable: `${value.title} ${value.body} ${value.metadata}`.toLocaleLowerCase(),
  };
}

export function searchIndexedData(
  index: SearchIndexEntry[],
  query: string,
  filters: SearchFilters = {},
): SearchIndexEntry[] {
  const normalized = query.trim().toLocaleLowerCase();
  const terms = normalized.split(/\s+/).filter(Boolean);
  const limit = Math.max(1, filters.limit ?? 100);
  const matches: { entry: SearchIndexEntry; score: number }[] = [];

  for (const item of index) {
    if (filters.type && filters.type !== "all" && item.type !== filters.type) continue;
    const dateKey = item.date.slice(0, 10);
    if (filters.from && dateKey < filters.from) continue;
    if (filters.to && dateKey > filters.to) continue;
    if (!terms.every((term) => item.searchable.includes(term))) continue;

    let score = 0;
    for (const term of terms) {
      score += item.titleSearch.includes(term) ? (item.titleSearch.startsWith(term) ? 8 : 5) : 0;
      if (item.bodySearch.includes(term)) score += 2;
      if (item.metadataSearch.includes(term)) score += 1;
    }
    if (normalized && item.searchable === normalized) score += 12;
    const candidate = { entry: item, score };
    const compare = (a: typeof candidate, b: typeof candidate) => {
      if (normalized && filters.sort !== "recent" && a.score !== b.score) return b.score - a.score;
      return b.entry.sortDate.localeCompare(a.entry.sortDate);
    };
    let low = 0;
    let high = matches.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (compare(candidate, matches[middle]!) < 0) high = middle;
      else low = middle + 1;
    }
    if (low >= limit) continue;
    matches.splice(low, 0, candidate);
    if (matches.length > limit) matches.pop();
  }
  return matches.map(({ entry: item }) => item);
}

export function searchTarget(result: SearchIndexEntry): SearchTarget {
  switch (result.type) {
    case "task":
      return { to: "/tasks", search: { q: result.title } };
    case "note":
      return { to: "/notes", search: { id: result.id } };
    case "routine":
      return { to: "/routines", search: { q: result.title } };
    case "inbox":
      return { to: "/inbox", search: { q: result.title } };
    case "mail":
      return { to: "/mail", search: { q: result.title } };
  }
}

export function highlightSearchText(
  text: string,
  query: string,
): { text: string; matched: boolean }[] {
  const terms = [...new Set(query.toLocaleLowerCase().split(/\s+/).filter(Boolean))];
  if (!terms.length || !text) return [{ text, matched: false }];
  const lower = text.toLocaleLowerCase();
  const ranges: [number, number][] = [];
  for (const term of terms) {
    let start = 0;
    while ((start = lower.indexOf(term, start)) !== -1) {
      ranges.push([start, start + term.length]);
      start += term.length;
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }
  const segments: { text: string; matched: boolean }[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (cursor < start) segments.push({ text: text.slice(cursor, start), matched: false });
    segments.push({ text: text.slice(start, end), matched: true });
    cursor = end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), matched: false });
  return segments;
}

const RECENT_SEARCHES_KEY = "nexora:search-history:v1";
const RECENT_SEARCH_LIMIT = 8;

export function readRecentSearches(): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(RECENT_SEARCHES_KEY) ?? "[]");
    return Array.isArray(value)
      ? value
          .filter((item): item is string => typeof item === "string")
          .slice(0, RECENT_SEARCH_LIMIT)
      : [];
  } catch {
    return [];
  }
}

export function saveRecentSearch(query: string): string[] {
  const normalized = query.trim();
  if (!normalized) return readRecentSearches();
  const next = [normalized, ...readRecentSearches().filter((item) => item !== normalized)].slice(
    0,
    RECENT_SEARCH_LIMIT,
  );
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // The search itself remains usable when browser storage is unavailable.
  }
  return next;
}

export function clearRecentSearches(): void {
  try {
    window.localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // Recent searches are a convenience and can be ignored when storage is unavailable.
  }
}
