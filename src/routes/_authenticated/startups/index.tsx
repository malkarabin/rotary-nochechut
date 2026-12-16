import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { ArrowRight, ChevronDown, Download, FileDown, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { meQueryOptions } from "@/lib/attendance";
import { deliverFile } from "@/lib/download";
import { createStartupsCsvBlob, startupsQueryOptions } from "@/lib/startups";
import { syncStartupsFromDrive } from "@/lib/startups-import.functions";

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

type SortKey = "none" | "field" | "ratingDesc" | "ratingAsc";

const ROW_GRID =
  "grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_5rem] sm:items-center sm:gap-6";

const SELECT_CLASS =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

function compareByName(a: { name: string }, b: { name: string }) {
  return a.name.localeCompare(b.name, "he");
}

function splitNames(value: string | null | undefined) {
  return (value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

type FilterChoice = { value: string; label: string };

function HeadingFilter({
  label,
  active,
  align = "start",
  value,
  choices,
  onSelect,
}: {
  label: string;
  active?: string | null;
  align?: "start" | "end";
  value: string;
  choices: FilterChoice[];
  onSelect: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground transition-colors hover:text-foreground"
        >
          {label}
          {active ? (
            <span className="rounded-full bg-startup/15 px-1.5 py-0.5 text-[10px] font-bold text-startup">
              {active}
            </span>
          ) : null}
          <ChevronDown className="h-3 w-3" />
        </button>
      </PopoverTrigger>
      <PopoverContent align={align} className="w-56 p-1">
        {choices.map((choice) => (
          <button
            key={choice.value}
            type="button"
            onClick={() => {
              onSelect(choice.value);
              setOpen(false);
            }}
            className={cn(
              "w-full rounded-md px-2 py-1.5 text-start text-sm text-foreground transition-colors hover:bg-accent",
              choice.value === value && "bg-accent font-bold",
            )}
          >
            {choice.label}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

function StartupsPage() {
  const navigate = useNavigate();
  const { data: me } = useQuery(meQueryOptions());
  const { data: startups = [], isLoading } = useQuery(startupsQueryOptions());
  const [fieldFilter, setFieldFilter] = useState("");
  const [presenterFilter, setPresenterFilter] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("none");
  const [csvBlob, setCsvBlob] = useState<Blob | null>(null);
  const [isPreparingCsv, setIsPreparingCsv] = useState(false);
  const canEdit = !!(me?.isAdmin || me?.isStartupManager);
  const queryClient = useQueryClient();
  const syncFromDrive = useServerFn(syncStartupsFromDrive);
  const sync = useMutation({
    mutationFn: () => syncFromDrive(),
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error("הסנכרון נכשל", { description: result.error });
        return;
      }
      setCsvBlob(null);
      void queryClient.invalidateQueries({ queryKey: ["startups"] });
      void queryClient.invalidateQueries({ queryKey: ["startup"] });
      const lines = [
        `נוספו ${result.added.length}${result.added.length ? `: ${result.added.join(", ")}` : ""}`,
        `עודכנו ${result.updated.length}${result.updated.length ? `: ${result.updated.join(", ")}` : ""}`,
      ];
      toast.success("הסנכרון מהדרייב הסתיים", {
        description: lines.join("\n"),
        duration: 20000,
        closeButton: true,
        descriptionClassName: "whitespace-pre-line",
      });
    },
    onError: () => {
      toast.error("הסנכרון נכשל", { description: "נסי שוב בעוד כמה דקות." });
    },
  });

  const fields = useMemo(() => {
    const seen = new Set<string>();
    for (const s of startups) {
      const value = (s.field ?? "").trim();
      if (value) seen.add(value);
    }
    return [...seen].sort((a, b) => a.localeCompare(b, "he"));
  }, [startups]);

  const presenters = useMemo(() => {
    const seen = new Set<string>();
    for (const s of startups) {
      for (const name of splitNames(s.presenters)) seen.add(name);
    }
    return [...seen].sort((a, b) => a.localeCompare(b, "he"));
  }, [startups]);

  const shown = useMemo(() => {
    const list = startups.filter((s) => {
      if (fieldFilter && (s.field ?? "").trim() !== fieldFilter) return false;
      if (presenterFilter && !splitNames(s.presenters).includes(presenterFilter)) return false;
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
  }, [startups, fieldFilter, presenterFilter, sortBy]);

  const hasFilters = !!(fieldFilter || presenterFilter || sortBy !== "none");

  function clearFilters() {
    setFieldFilter("");
    setPresenterFilter("");
    setSortBy("none");
  }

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

  const fieldChoices: FilterChoice[] = [
    { value: "", label: "כל התחומים" },
    ...fields.map((field) => ({ value: field, label: field })),
  ];

  const presenterChoices: FilterChoice[] = [
    { value: "", label: "כל המציגים" },
    ...presenters.map((name) => ({ value: name, label: name })),
  ];

  const ratingChoices: FilterChoice[] = [
    { value: "none", label: "ללא מיון" },
    { value: "ratingDesc", label: "ציון מהגבוה" },
    { value: "ratingAsc", label: "ציון מהנמוך" },
  ];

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
          <Button variant="outline" onClick={() => sync.mutate()} disabled={sync.isPending}>
            <RefreshCw className={cn("h-4 w-4", sync.isPending && "animate-spin")} />
            {sync.isPending ? "מסנכרן…" : "סנכרון מהדרייב"}
          </Button>
        ) : null}
        {canEdit ? (
          <Button asChild className="bg-startup text-startup-foreground hover:bg-startup/90">
            <Link to="/startups/$id" params={{ id: "new" }}>
              <Plus className="h-4 w-4" /> הוסף סטארטאפ
            </Link>
          </Button>
        ) : null}
      </div>

      <div className="mt-5 max-w-[269px]">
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

      {hasFilters ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>
            {fieldFilter ? `תחום: ${fieldFilter}` : ""}
            {presenterFilter ? ` מציגים: ${presenterFilter}` : ""}
            {sortBy === "ratingDesc" ? " מיון: ציון מהגבוה" : ""}
            {sortBy === "ratingAsc" ? " מיון: ציון מהנמוך" : ""}
            {sortBy === "field" ? " מיון: לפי תחום" : ""}
          </span>
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-full border border-border px-2 py-0.5 font-bold text-foreground transition-colors hover:border-startup"
          >
            נקה סינון
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">טוען…</p>
      ) : shown.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          {startups.length === 0 ? "עדיין לא נוספו סטארטאפים." : "לא נמצאו סטארטאפים בסינון הזה."}
        </p>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-4 sm:hidden">
            <HeadingFilter
              label="תחום"
              active={fieldFilter}
              value={fieldFilter}
              choices={fieldChoices}
              onSelect={setFieldFilter}
            />
            <HeadingFilter
              label="מציגים"
              active={presenterFilter}
              value={presenterFilter}
              choices={presenterChoices}
              onSelect={setPresenterFilter}
            />
            <HeadingFilter
              label="דירוג"
              active={sortBy === "ratingDesc" ? "מהגבוה" : sortBy === "ratingAsc" ? "מהנמוך" : null}
              value={sortBy}
              choices={ratingChoices}
              onSelect={(value) => setSortBy(value as SortKey)}
            />
          </div>

          <div className={cn(ROW_GRID, "hidden px-4 pb-1 sm:grid")}>
            <span className="min-w-0" />
            <span className="min-w-0">
              <HeadingFilter
                label="תחום"
                active={fieldFilter}
                value={fieldFilter}
                choices={fieldChoices}
                onSelect={setFieldFilter}
              />
            </span>
            <span className="min-w-0">
              <HeadingFilter
                label="מציגים"
                active={presenterFilter}
                value={presenterFilter}
                choices={presenterChoices}
                onSelect={setPresenterFilter}
              />
            </span>
            <span className="text-end">
              <HeadingFilter
                label="דירוג"
                align="end"
                active={
                  sortBy === "ratingDesc" ? "מהגבוה" : sortBy === "ratingAsc" ? "מהנמוך" : null
                }
                value={sortBy}
                choices={ratingChoices}
                onSelect={(value) => setSortBy(value as SortKey)}
              />
            </span>
          </div>

          <ul className="mt-2 space-y-2 sm:space-y-3">
            {shown.map((s) => (
              <li key={s.id}>
                <Link
                  to="/startups/$id"
                  params={{ id: s.id }}
                  className={cn(
                    ROW_GRID,
                    "rounded-2xl border border-border bg-card px-4 py-2.5 transition-colors sm:p-4 hover:border-startup",
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-card-foreground">{s.name}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-foreground">
                      <span className="text-xs text-muted-foreground sm:hidden">תחום: </span>
                      {s.field || "—"}
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-foreground">
                      <span className="text-xs text-muted-foreground sm:hidden">מציגים: </span>
                      {s.presenters || "—"}
                    </span>
                  </span>
                  <span className="col-start-2 row-span-3 row-start-1 self-center text-end sm:col-start-auto sm:row-span-1 sm:row-start-auto">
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
