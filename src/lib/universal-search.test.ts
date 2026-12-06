import { describe, expect, it } from "vitest";

import type { AppData } from "./types";
import {
  buildSearchIndex,
  highlightSearchText,
  searchIndexedData,
  searchTarget,
} from "./universal-search";

const data: AppData = {
  version: 1,
  profile: { name: "" },
  tasks: [
    {
      id: "task-old",
      title: "Quarterly report",
      description: "Review launch results",
      dueDate: "2026-02-01",
      priority: "high",
      completed: false,
      completedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
    },
    {
      id: "task-new",
      title: "Launch review",
      description: "",
      dueDate: null,
      priority: "low",
      completed: true,
      completedAt: "2026-03-01T00:00:00.000Z",
      createdAt: "2026-02-20T00:00:00.000Z",
      updatedAt: "2026-03-01T00:00:00.000Z",
    },
  ],
  notes: [
    {
      id: "note-1",
      title: "Launch notes",
      content: "Quarterly launch findings",
      tags: ["planning"],
      createdAt: "2026-02-01T00:00:00.000Z",
      updatedAt: "2026-02-02T00:00:00.000Z",
    },
  ],
  routines: [
    {
      id: "routine-1",
      name: "Launch walk",
      description: "",
      days: [1, 3],
      completions: [],
      createdAt: "2026-02-03T00:00:00.000Z",
    },
  ],
  inbox: [
    {
      id: "inbox-1",
      content: "Launch idea",
      category: "idea",
      processed: false,
      createdAt: "2026-02-04T00:00:00.000Z",
      processedAt: null,
    },
  ],
  mailAccounts: [
    {
      id: "mail-1",
      provider: "gmail",
      email: "launch@example.com",
      connectedAt: "2026-02-05T00:00:00.000Z",
    },
  ],
  sentMail: [
    {
      id: "sent-1",
      accountId: "mail-1",
      to: "team@example.com",
      subject: "Launch follow-up",
      body: "Quarterly launch findings",
      sentAt: "2026-02-06T00:00:00.000Z",
    },
  ],
  calendarEvents: [],
};

describe("universal search", () => {
  const index = buildSearchIndex(data);

  it("indexes every supported content type, including connected and sent mail", () => {
    const matches = searchIndexedData(index, "launch");
    expect(new Set(matches.map((item) => item.type))).toEqual(
      new Set(["task", "note", "routine", "mail", "inbox"]),
    );
    expect(matches.filter((item) => item.type === "mail")).toHaveLength(2);
  });

  it("filters by content type and inclusive date range", () => {
    const matches = searchIndexedData(index, "launch", {
      type: "mail",
      from: "2026-02-06",
      to: "2026-02-06",
    });
    expect(matches.map((item) => item.id)).toEqual(["sent:sent-1"]);
  });

  it("sorts by relevance or most recently updated and caps large result lists", () => {
    const relevance = searchIndexedData(index, "launch", { sort: "relevance" });
    const recent = searchIndexedData(index, "launch", { sort: "recent" });
    expect(relevance[0]?.id).toBe("sent:sent-1");
    expect(recent[0]?.id).toBe("task-new");
    expect(searchIndexedData(index, "launch", { limit: 2 })).toHaveLength(2);
  });

  it("returns no fabricated matches for an empty index or unmatched query", () => {
    expect(searchIndexedData([], "anything")).toEqual([]);
    expect(searchIndexedData(index, "no-such-item")).toEqual([]);
  });

  it("highlights matched words without changing their original casing", () => {
    expect(highlightSearchText("Launch a launch", "LAUNCH")).toEqual([
      { text: "Launch", matched: true },
      { text: " a ", matched: false },
      { text: "launch", matched: true },
    ]);
  });

  it.each([
    ["task", "task-old", { to: "/tasks", search: { q: "Quarterly report" } }],
    ["note", "note-1", { to: "/notes", search: { id: "note-1" } }],
    ["routine", "routine-1", { to: "/routines", search: { q: "Launch walk" } }],
    ["inbox", "inbox-1", { to: "/inbox", search: { q: "Launch idea" } }],
    ["mail", "sent:sent-1", { to: "/mail", search: { q: "Launch follow-up" } }],
  ] as const)("opens the matching %s item in its existing screen", (type, id, target) => {
    const result = index.find((item) => item.type === type && item.id === id);
    expect(result).toBeDefined();
    expect(searchTarget(result!)).toEqual(target);
  });
});
