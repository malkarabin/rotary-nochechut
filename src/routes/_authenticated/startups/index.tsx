import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowRight, Download, FileDown, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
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

type SortKey = "name" | "field" | "ratingDesc" | "ratingAsc";

const ROW_GRID =
  "grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_5rem] sm:items-center sm:gap-6";

const SELECT_CLASS =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

function compareByName(a: { name: string }, b: { name: string }) {
  return a.name.localeCompare(b.name, "he");
}

function StartupsPage() {
  const navigate = useNavigate();
  const { data: me } = useQuery(meQueryOptions());
  const { data: startups = [], isLoading } = useQuery(startupsQueryOptions());
  const [filter, setFilter] = useState("");
  const [fieldFilter, setFieldFilter] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("name");
  const [csvBlob, setCsvBlob] = useState<Blob | null>(null);
  const [isPreparingCsv, setIsPreparingCsv] = useState(false);
  const canEdit = !!(me?.isAdmin || me?.isStartupManager);
  const f = filter.trim().toLocaleLowerCase("he");

  const fields = useMemo(() => {
    const seen = new Set<string>();
    for (const s of startups) {
      const value = (s.field ?? "").trim();
      if (value) seen.add(value);
    }
    return [...seen].sort((a, b) => a.localeCompare(b, "he"));
  }, [startups]);

  const shown = useMemo(() => {
    const list = startups.filter((s) => {
      if (f && !s.name.toLocaleLowerCase("he").startsWith(f)) return false;
      if (fieldFilter && (s.field ?? "").trim() !== fieldFilter) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "field") {
        const af = (a.field ?? "").trim();
        const bf = (b.field ?? "").trim();
        if (!af && !bf) return compareByName(a, b);
        if (!af) return 1;
        if (!bf) return -1;
        return af.localeCompare(bf, "he") || compareByName(a, b);
      }
      if (sortBy === "ratingDesc" || sortBy === "ratingAsc") {
        const av = a.avgOverall;
        const bv = b.avgOverall;
        if (av === null || av === undefined) return 1;
        if (bv === null || bv === undefined) return -1;
        return sortBy === "ratingDesc" ? bv - av : av - bv;
      }
      return compareByName(a, b);
    });
  }, [startups, f, fieldFilter, sortBy]);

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

      <div className="mt-5 grid max-w-3xl gap-4 sm:grid-cols-2">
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
            className={SELECT_CLASS}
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

        <div className="space-y-2">
          <Label htmlFor="startup-field">סינון לפי תחום</Label>
          <select
            id="startup-field"
            value={fieldFilter}
            disabled={isLoading || fields.length === 0}
            onChange={(event) => setFieldFilter(event.target.value)}
            className={SELECT_CLASS}
          >
            <option value="">כל התחומים</option>
            {fields.map((field) => (
              <option key={field} value={field}>
                {field}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="startup-sort">מיון לפי</Label>
          <select
            id="startup-sort"
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value as SortKey)}
            className={SELECT_CLASS}
          >
            <option value="name">שם א-ת</option>
            <option value="field">תחום א-ת</option>
            <option value="ratingDesc">ציון מהגבוה</option>
            <option value="ratingAsc">ציון מהנמוך</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">טוען…</p>
      ) : shown.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          {startups.length === 0 ? "עדיין לא נוספו סטארטאפים." : "לא נמצאו סטארטאפים בסינון הזה."}
        </p>
      ) : (
        <>
          <div
            className={cn(ROW_GRID, "mt-6 hidden px-4 pb-1 text-xs text-muted-foreground sm:grid")}
          >
            <span className="min-w-0" />
            <span className="min-w-0">תחום</span>
            <span className="min-w-0">מציגים</span>
            <span className="text-end">דירוג</span>
          </div>

          <ul className="mt-2 space-y-3 sm:mt-1">
            {shown.map((s) => (
              <li key={s.id}>
                <Link
                  to="/startups/$id"
                  params={{ id: s.id }}
                  className={cn(
                    ROW_GRID,
                    "rounded-2xl border border-border bg-card p-4 transition-colors hover:border-startup",
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-card-foreground">{s.name}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs text-muted-foreground sm:hidden">תחום</span>
                    <span className="block truncate text-sm text-foreground">{s.field || "—"}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs text-muted-foreground sm:hidden">מציגים</span>
                    <span className="block truncate text-sm text-foreground">
                      {s.presenters || "—"}
                    </span>
                  </span>
                  <span className="text-end">
                    <span className="block text-lg font-black text-startup">
                      {s.avgOverall ?? "—"}
                    </span>
                    <span className="block text-xs text-muted-foreground">{s.raters} מדרגים</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </AppShell>
  );
}
