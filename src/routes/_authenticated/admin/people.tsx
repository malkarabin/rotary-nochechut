import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Rocket, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatDate,
  formatTime,
  meQueryOptions,
  peopleQueryOptions,
  personHistoryQueryOptions,
  setAdmin,
  setRole,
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
  const [nameFilter, setNameFilter] = useState("");
  const queryClient = useQueryClient();
  const normalizedFilter = nameFilter.trim().toLocaleLowerCase("he");
  const filteredPeople = normalizedFilter
    ? people.filter((person) =>
        (person.full_name || "").toLocaleLowerCase("he").startsWith(normalizedFilter),
      )
    : people;

  const roleMutation = useMutation({
    mutationFn: ({ userId, makeAdmin }: { userId: string; makeAdmin: boolean }) =>
      setAdmin(userId, makeAdmin),
    onSuccess: () => {
      toast.success("ההרשאה עודכנה");
      queryClient.invalidateQueries({ queryKey: ["people"] });
    },
    onError: (error: Error) => toast.error("עדכון ההרשאה נכשל", { description: error.message }),
  });

  const managerMutation = useMutation({
    mutationFn: ({ userId, grant }: { userId: string; grant: boolean }) =>
      setRole(userId, "startup_manager", grant),
    onSuccess: () => {
      toast.success("ההרשאה עודכנה");
      queryClient.invalidateQueries({ queryKey: ["people"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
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

      <div className="mt-5 max-w-sm space-y-2">
        <Label htmlFor="people-name">לפי שם</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="people-name"
            list="people-names"
            value={nameFilter}
            onChange={(event) => setNameFilter(event.target.value)}
            placeholder="הקלדת תחילת השם"
            autoComplete="off"
            className="pe-9"
          />
          <datalist id="people-names">
            {people.map((person) => (
              <option key={person.id} value={person.full_name || ""} />
            ))}
          </datalist>
        </div>
      </div>

      {isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">טוען…</p>
      ) : filteredPeople.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          לא נמצאו נרשמים בשם הזה.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {filteredPeople.map((person) => (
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
                    {person.isStartupManager ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-startup px-2 py-0.5 text-xs font-bold text-startup-foreground">
                        <Rocket className="h-3 w-3" /> אחראי סטארטאפים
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
                <Button
                  variant={person.isStartupManager ? "ghost" : "secondary"}
                  size="sm"
                  disabled={managerMutation.isPending}
                  onClick={() =>
                    managerMutation.mutate({ userId: person.id, grant: !person.isStartupManager })
                  }
                >
                  {person.isStartupManager ? "הסר אחראי סטארטאפים" : "הפוך לאחראי סטארטאפים"}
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
