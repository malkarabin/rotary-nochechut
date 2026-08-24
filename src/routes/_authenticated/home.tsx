import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import {
  checkIn,
  formatDate,
  formatTime,
  meQueryOptions,
  myAttendanceQueryOptions,
  todayInIsrael,
} from "@/lib/attendance";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "הגעתי — נוכחות" },
      { name: "description", content: "סימון הגעה יומי וסיכום הנוכחות האישי שלך." },
      { property: "og:title", content: "הגעתי — נוכחות" },
      { property: "og:description", content: "סימון הגעה יומי וסיכום הנוכחות האישי שלך." },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const queryClient = useQueryClient();
  const { data: me } = useQuery(meQueryOptions());
  const { data: rows = [] } = useQuery(myAttendanceQueryOptions());

  const today = todayInIsrael();
  const todayRow = rows.find((r) => r.attended_on === today);
  const thisMonth = rows.filter((r) => r.attended_on.slice(0, 7) === today.slice(0, 7)).length;

  const mutation = useMutation({
    mutationFn: checkIn,
    onSuccess: (result) => {
      toast.success(result.message, { description: `שעה ${formatTime(result.checked_in_at)}` });
      queryClient.invalidateQueries({ queryKey: ["my-attendance"] });
    },
    onError: (error: Error) => {
      toast.error("הרישום נכשל", { description: error.message });
    },
  });

  return (
    <AppShell>
      <h1 className="text-2xl font-black text-foreground">
        שלום{me?.fullName ? ` ${me.fullName}` : ""} 👋
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">{formatDate(today)}</p>

      <section className="mt-6 rounded-3xl border border-border bg-card p-6 text-center shadow-sm">
        {todayRow ? (
          <div className="space-y-3">
            <CheckCircle2 className="mx-auto h-12 w-12 text-primary" aria-hidden="true" />
            <p className="text-xl font-bold text-card-foreground">הגעתך להיום רשומה</p>
            <p className="text-sm text-muted-foreground">
              נרשמת בשעה {formatTime(todayRow.checked_in_at)}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-base text-muted-foreground">עוד לא סימנת הגעה היום</p>
            <Button
              className="h-16 w-full text-xl font-black"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate()}
            >
              {mutation.isPending ? "רושם…" : "הגעתי"}
            </Button>
          </div>
        )}
      </section>

      <section className="mt-6">
        <Link
          to="/history"
          className="flex items-center justify-between rounded-2xl border border-border bg-card p-5 transition-colors hover:bg-secondary"
        >
          <span>
            <span className="block text-sm text-muted-foreground">סך כל ההגעות</span>
            <span className="mt-1 block text-3xl font-black text-card-foreground">
              {rows.length}
            </span>
          </span>
          <span className="text-sm font-bold text-primary">לצפייה בהיסטוריה ←</span>
        </Link>
      </section>

    </AppShell>
  );
}
