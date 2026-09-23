import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Download, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import {
  allAttendanceQueryOptions,
  dayAttendanceQueryOptions,
  formatDate,
  formatTime,
  meQueryOptions,
  toCsv,
  todayInIsrael,
} from "@/lib/attendance";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({
    meta: [
      { title: "רשימת נוכחים — ניהול" },
      { name: "description", content: "מי הגיע, באיזו שעה, וייצוא הרשימה לקובץ." },
      { property: "og:title", content: "רשימת נוכחים — ניהול" },
      { property: "og:description", content: "מי הגיע, באיזו שעה, וייצוא הרשימה לקובץ." },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const [mode, setMode] = useState<"day" | "all">("day");
  const [day, setDay] = useState(todayInIsrael());
  const [nameFilter, setNameFilter] = useState("");
  const { data: me, isLoading: meLoading } = useQuery(meQueryOptions());
  const isAdmin = !!me?.isAdmin;

  const dayQuery = useQuery({
    ...dayAttendanceQueryOptions(day),
    enabled: isAdmin && mode === "day",
  });
  const allQuery = useQuery({
    ...allAttendanceQueryOptions(),
    enabled: isAdmin && mode === "all",
  });

  const rows = (mode === "day" ? dayQuery.data : allQuery.data) ?? [];
  const normalizedFilter = nameFilter.trim().toLocaleLowerCase("he");
  const filteredRows = normalizedFilter
    ? rows.filter((row) => row.fullName.toLocaleLowerCase("he").startsWith(normalizedFilter))
    : rows;
  const nameOptions = Array.from(new Set(rows.map((row) => row.fullName))).sort((a, b) =>
    a.localeCompare(b, "he"),
  );
  const isLoading = mode === "day" ? dayQuery.isLoading : allQuery.isLoading;
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isAdmin) return;
    const channel = supabase
      .channel("attendance-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "attendance" }, () => {
        queryClient.invalidateQueries({ queryKey: ["day-attendance"] });
        queryClient.invalidateQueries({ queryKey: ["all-attendance"] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [isAdmin, queryClient]);

  function downloadCsv() {
    const csv = toCsv(filteredRows);
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = mode === "day" ? `attendance-${day}.csv` : "attendance-all.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  if (meLoading) {
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">טוען…</p>
      </AppShell>
    );
  }

  if (!isAdmin) {
    return (
      <AppShell>
        <h1 className="text-2xl font-black text-foreground">אין הרשאה</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          האזור הזה פתוח למנהלים בלבד. פנה למנהל המערכת כדי לקבל הרשאה.
        </p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <h1 className="text-2xl font-black text-foreground">רשימת נוכחים</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {mode === "day" ? formatDate(day) : "כל ההגעות, מהחדשה לישנה"}
      </p>

      <div className="mt-5 flex flex-wrap items-end gap-3">
        <div className="inline-flex overflow-hidden rounded-xl border border-border">
          <button
            type="button"
            onClick={() => setMode("day")}
            className={`px-4 py-2 text-sm font-bold ${
              mode === "day" ? "bg-primary text-primary-foreground" : "bg-card text-foreground"
            }`}
          >
            לפי תאריך
          </button>
          <button
            type="button"
            onClick={() => setMode("all")}
            className={`px-4 py-2 text-sm font-bold ${
              mode === "all" ? "bg-primary text-primary-foreground" : "bg-card text-foreground"
            }`}
          >
            כל ההגעות
          </button>
        </div>

        {mode === "day" ? (
          <div className="space-y-2">
            <Label htmlFor="day">תאריך</Label>
            <Input
              id="day"
              type="date"
              dir="ltr"
              value={day}
              onChange={(e) => setDay(e.target.value || todayInIsrael())}
              className="w-44"
            />
          </div>
        ) : null}

        <div className="min-w-52 flex-1 space-y-2">
          <Label htmlFor="attendance-name">לפי שם</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="attendance-name"
              list="attendance-names"
              value={nameFilter}
              onChange={(event) => setNameFilter(event.target.value)}
              placeholder="הקלדת תחילת השם"
              autoComplete="off"
              className="pe-9"
            />
            <datalist id="attendance-names">
              {nameOptions.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
        </div>

        <Button variant="outline" onClick={downloadCsv} disabled={filteredRows.length === 0}>
          <Download className="me-2 h-4 w-4" />
          ייצוא CSV
        </Button>
        <span className="ms-auto rounded-full bg-accent px-4 py-2 text-sm font-bold text-accent-foreground">
          {filteredRows.length} {mode === "day" ? "נוכחים" : "הגעות"}
        </span>
      </div>

      {isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">טוען…</p>
      ) : filteredRows.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          {nameFilter.trim()
            ? "לא נמצאו תוצאות לשם הזה."
            : mode === "day"
              ? "אף אחד לא סימן הגעה בתאריך הזה."
              : "עוד אין הגעות רשומות."}
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {filteredRows.map((row, index) => (
            <li key={row.id} className="flex items-center gap-3 px-4 py-3">
              <span className="w-6 text-sm text-muted-foreground">{index + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-card-foreground">
                  {row.fullName}
                </span>
                <span className="block truncate text-xs text-muted-foreground" dir="ltr">
                  {row.email}
                </span>
              </span>
              <span className="text-end">
                <span className="block text-sm font-medium text-card-foreground">
                  {formatDate(row.attended_on)}
                </span>
                <span className="block text-xs text-muted-foreground" dir="ltr">
                  {formatTime(row.checked_in_at)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
