import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/_authenticated/startups")({
  head: () => ({
    meta: [
      { title: "סטארטפים — נוכחות" },
      { name: "description", content: "מסך סטארטפים — יוגדר בקרוב." },
      { property: "og:title", content: "סטארטפים — נוכחות" },
      { property: "og:description", content: "מסך סטארטפים — יוגדר בקרוב." },
    ],
  }),
  component: StartupsPage,
});

function StartupsPage() {
  return (
    <AppShell>
      <h1 className="text-2xl font-black text-foreground">סטארטפים</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        המסך הזה יוגדר בקרוב.
      </p>
    </AppShell>
  );
}
