import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";

import { UniversalSearchPage } from "@/components/nexora/universal-search-page";

const searchSchema = z.object({ q: z.string().optional() });

export const Route = createFileRoute("/search")({
  validateSearch: zodValidator(searchSchema),
  head: () => ({
    meta: [
      { title: "Search — NEXORA" },
      { name: "description", content: "Search tasks, notes, routines, mail and inbox entries." },
    ],
  }),
  component: SearchRoute,
});

function SearchRoute() {
  const { q } = Route.useSearch();
  const navigate = useNavigate();
  return (
    <UniversalSearchPage
      key={q ?? ""}
      initialQuery={q ?? ""}
      navigate={(target) => void navigate(target)}
    />
  );
}
