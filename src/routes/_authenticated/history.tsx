import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { formatDate, formatTime, myAttendanceQueryOptions } from "@/lib/attendance";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({
    meta: [
      { title: "היסטוריית ההגעות שלי — נוכחות" },
      { name: "description", content: "כל התאריכים והשעות שבהם סימנת הגעה." },
      { property: "og:title", content: "היסטוריית ההגעות שלי — נוכחות" },
      { property: "og:description", content: "כל התאריכים והשעות שבהם סימנת הגעה." },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const { data: rows = [], isLoading } = useQuery(myAttendanceQueryOptions());

  return (
    <AppShell>
      <h1 className="text-2xl font-black text-foreground">היסטוריית ההגעות שלי</h1>
      <p className="mt-1 text-sm text-muted-foreground">{rows.length} הגעות רשומות</p>

      {isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">טוען…</p>
      ) : rows.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          עוד אין הגעות רשומות. הלחיצה הראשונה על "הגעתי" תופיע כאן.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-sm font-medium text-card-foreground">
                {formatDate(row.attended_on)}
              </span>
              <span className="text-sm text-muted-foreground" dir="ltr">
                {formatTime(row.checked_in_at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
