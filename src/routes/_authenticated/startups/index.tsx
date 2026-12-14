import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { meQueryOptions } from "@/lib/attendance";
import { startupsQueryOptions } from "@/lib/startups";

export const Route = createFileRoute("/_authenticated/startups/")({
  head: () => ({
    meta: [
      { title: "סטארטאפים — נוכחות" },
      { name: "description", content: "רשימת הסטארטאפים שהוצגו במועדון ודירוגי החברים." },
      { property: "og:title", content: "סטארטאפים — נוכחות" },
      { property: "og:description", content: "רשימת הסטארטאפים שהוצגו במועדון ודירוגי החברים." },
    ],
  }),
  component: StartupsPage,
});

function StartupsPage() {
  const { data: me } = useQuery(meQueryOptions());
  const { data: startups = [], isLoading } = useQuery(startupsQueryOptions());
  const [filter, setFilter] = useState("");
  const canEdit = !!(me?.isAdmin || me?.isStartupManager);
  const f = filter.trim().toLocaleLowerCase("he");
  const shown = f ? startups.filter((s) => s.name.toLocaleLowerCase("he").startsWith(f)) : startups;

  return (
    <AppShell>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="me-auto text-2xl font-black text-foreground">סטארטאפים</h1>
        {canEdit ? (
          <Button asChild className="bg-startup text-startup-foreground hover:bg-startup/90">
            <Link to="/startups/$id" params={{ id: "new" }}>
              <Plus className="h-4 w-4" /> הוסף סטארטאפ
            </Link>
          </Button>
        ) : null}
      </div>

      <div className="mt-5 max-w-sm space-y-2">
        <Label htmlFor="startup-name">לפי שם</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="startup-name" list="startup-names" value={filter} onChange={(e) => setFilter(e.target.value)}
            placeholder="הקלדת תחילת השם" autoComplete="off" className="pe-9" />
          <datalist id="startup-names">
            {startups.map((s) => <option key={s.id} value={s.name} />)}
          </datalist>
        </div>
      </div>

      {isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">טוען…</p>
      ) : shown.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          {startups.length === 0 ? "עדיין לא נוספו סטארטאפים." : "לא נמצאו סטארטאפים בשם הזה."}
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {shown.map((s) => (
            <li key={s.id}>
              <Link to="/startups/$id" params={{ id: s.id }}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-startup">
                <span className="min-w-0">
                  <span className="block truncate font-bold text-card-foreground">{s.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{s.presenters || "—"}</span>
                </span>
                <span className="shrink-0 text-end">
                  <span className="block text-lg font-black text-startup">{s.avgOverall ?? "—"}</span>
                  <span className="block text-xs text-muted-foreground">{s.raters} מדרגים</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
