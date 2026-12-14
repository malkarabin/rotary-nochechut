import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight, Download, FileDown, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { meQueryOptions } from "@/lib/attendance";
import { deliverFile } from "@/lib/download";
import { createStartupsCsvBlob, startupsQueryOptions } from "@/lib/startups";

export const Route = createFileRoute("/_authenticated/startups/")({
  head: () => ({
    meta: [
      { title: "סטארטאפים — נוכחות" },
      { name: "description", content: "רשימת הסטארטאפים שהוצגו במועדון ודירוגי החברים." },
      { property: "og:title", content: "סטארטאפים — נוכחות" },
      { property: "og:description", content: "רשימת הסטארטאפים שהוצגו במועדון ודירוגי החברים." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StartupsPage,
});

function StartupsPage() {
  const navigate = useNavigate();
  const { data: me } = useQuery(meQueryOptions());
  const { data: startups = [], isLoading } = useQuery(startupsQueryOptions());
  const [filter, setFilter] = useState("");
  const [csvBlob, setCsvBlob] = useState<Blob | null>(null);
  const [isPreparingCsv, setIsPreparingCsv] = useState(false);
  const canEdit = !!(me?.isAdmin || me?.isStartupManager);
  const f = filter.trim().toLocaleLowerCase("he");
  const shown = f ? startups.filter((s) => s.name.toLocaleLowerCase("he").startsWith(f)) : startups;

  async function prepareCsv() {
    setIsPreparingCsv(true);
    try {
      setCsvBlob(await createStartupsCsvBlob());
      toast.success("קובץ ה-CSV מוכן", {
        description: 'לחצי על "הורד CSV" כדי לשמור או לשתף אותו.',
      });
    } catch (error) {
      toast.error("הייצוא נכשל", {
        description: error instanceof Error ? error.message : "נסי שוב.",
      });
    } finally {
      setIsPreparingCsv(false);
    }
  }

  function handleCsvClick() {
    if (csvBlob) {
      void deliverFile(csvBlob, `startups-${new Date().toISOString().slice(0, 10)}.csv`);
    } else {
      void prepareCsv();
    }
  }

  return (
    <AppShell>
      <Link
        to="/home"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowRight className="h-4 w-4" /> חזרה
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="me-auto text-2xl font-black text-foreground">סטארטאפים</h1>
        <Button variant="outline" onClick={handleCsvClick} disabled={isPreparingCsv}>
          {csvBlob ? <Download className="h-4 w-4" /> : <FileDown className="h-4 w-4" />}
          {isPreparingCsv ? "מכין CSV…" : csvBlob ? "הורד CSV" : "ייצוא CSV"}
        </Button>
        {canEdit ? (
          <Button asChild className="bg-startup text-startup-foreground hover:bg-startup/90">
            <Link to="/startups/$id" params={{ id: "new" }}>
              <Plus className="h-4 w-4" /> הוסף סטארטאפ
            </Link>
          </Button>
        ) : null}
      </div>

      <div className="mt-5 grid max-w-2xl gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="startup-picker">פתיחת כרטיס סטארטאפ</Label>
          <select
            id="startup-picker"
            value=""
            disabled={isLoading || startups.length === 0}
            onChange={(event) => {
              if (event.target.value) {
                void navigate({ to: "/startups/$id", params: { id: event.target.value } });
              }
            }}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">בחירת סטארטאפ…</option>
            {startups.map((startup) => (
              <option key={startup.id} value={startup.id}>
                {startup.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="startup-name">סינון הרשימה לפי שם</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="startup-name"
              list="startup-names"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="הקלדת תחילת השם"
              autoComplete="off"
              className="pe-9"
            />
            <datalist id="startup-names">
              {startups.map((s) => (
                <option key={s.id} value={s.name} />
              ))}
            </datalist>
          </div>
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
              <Link
                to="/startups/$id"
                params={{ id: s.id }}
                className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-startup sm:flex-row sm:items-center sm:gap-6"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-card-foreground">{s.name}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-muted-foreground">תחום</span>
                  <span className="block truncate text-sm text-foreground">{s.field || "—"}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-muted-foreground">מציגים</span>
                  <span className="block truncate text-sm text-foreground">
                    {s.presenters || "—"}
                  </span>
                </span>
                <span className="shrink-0 text-end">
                  <span className="block text-lg font-black text-startup">
                    {s.avgOverall ?? "—"}
                  </span>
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
