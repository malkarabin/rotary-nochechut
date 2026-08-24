import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import {
  formatDate,
  formatTime,
  meQueryOptions,
  peopleQueryOptions,
  personHistoryQueryOptions,
  setAdmin,
} from "@/lib/attendance";

export const Route = createFileRoute("/_authenticated/admin/people")({
  head: () => ({
    meta: [
      { title: "נרשמים — ניהול" },
      { name: "description", content: "רשימת כל הנרשמים, היסטוריית ההגעות והרשאות ניהול." },
      { property: "og:title", content: "נרשמים — ניהול" },
      {
        property: "og:description",
        content: "רשימת כל הנרשמים, היסטוריית ההגעות והרשאות ניהול.",
      },
    ],
  }),
  component: PeoplePage,
});

function PeoplePage() {
  const { data: me, isLoading: meLoading } = useQuery(meQueryOptions());
  const { data: people = [], isLoading } = useQuery({
    ...peopleQueryOptions(),
    enabled: !!me?.isAdmin,
  });
  const [openId, setOpenId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const roleMutation = useMutation({
    mutationFn: ({ userId, makeAdmin }: { userId: string; makeAdmin: boolean }) =>
      setAdmin(userId, makeAdmin),
    onSuccess: () => {
      toast.success("ההרשאה עודכנה");
      queryClient.invalidateQueries({ queryKey: ["people"] });
    },
    onError: (error: Error) => toast.error("עדכון ההרשאה נכשל", { description: error.message }),
  });

  if (meLoading) {
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">טוען…</p>
      </AppShell>
    );
  }

  if (!me?.isAdmin) {
    return (
      <AppShell>
        <h1 className="text-2xl font-black text-foreground">אין הרשאה</h1>
        <p className="mt-2 text-sm text-muted-foreground">האזור הזה פתוח למנהלים בלבד.</p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <h1 className="text-2xl font-black text-foreground">נרשמים</h1>
      <p className="mt-1 text-sm text-muted-foreground">{people.length} נרשמים במערכת</p>

      {isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">טוען…</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {people.map((person) => (
            <li key={person.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-bold text-card-foreground">
                    {person.full_name || "—"}
                    {person.isAdmin ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground">
                        <ShieldCheck className="h-3 w-3" /> אדמין
                      </span>
                    ) : null}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground" dir="ltr">
                    {person.email}
                  </span>
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setOpenId(openId === person.id ? null : person.id)}
                >
                  {openId === person.id ? "סגור" : "היסטוריה"}
                </Button>
                {person.id === me.userId ? null : (
                  <Button
                    variant={person.isAdmin ? "ghost" : "secondary"}
                    size="sm"
                    disabled={roleMutation.isPending}
                    onClick={() =>
                      roleMutation.mutate({ userId: person.id, makeAdmin: !person.isAdmin })
                    }
                  >
                    {person.isAdmin ? "בטל אדמין" : "הפוך לאדמין"}
                  </Button>
                )}
              </div>
              {openId === person.id ? <PersonHistory userId={person.id} /> : null}
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}

function PersonHistory({ userId }: { userId: string }) {
  const { data: rows = [], isLoading } = useQuery(personHistoryQueryOptions(userId));

  if (isLoading) return <p className="mt-3 text-xs text-muted-foreground">טוען…</p>;
  if (rows.length === 0)
    return <p className="mt-3 text-xs text-muted-foreground">אין הגעות רשומות.</p>;

  return (
    <ul className="mt-3 divide-y divide-border border-t border-border pt-2">
      {rows.map((row) => (
        <li key={row.id} className="flex items-center justify-between py-2 text-xs">
          <span className="text-card-foreground">{formatDate(row.attended_on)}</span>
          <span className="text-muted-foreground" dir="ltr">
            {formatTime(row.checked_in_at)}
          </span>
        </li>
      ))}
    </ul>
  );
}
