import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowRight, ExternalLink, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { meQueryOptions } from "@/lib/attendance";
import {
  DESCRIPTION_FIELDS,
  INTEREST_LABEL,
  average,
  deleteStartup,
  emptyStartup,
  ratingsQueryOptions,
  safeUrl,
  saveRating,
  saveStartup,
  startupQueryOptions,
  type Interest,
  type RatingInput,
  type StartupInput,
} from "@/lib/startups";

export const Route = createFileRoute("/_authenticated/startups/$id")({
  head: () => ({
    meta: [
      { title: "סטארטאפ — נוכחות" },
      { name: "description", content: "תיאור הסטארטאפ ודירוגי החברים." },
      { property: "og:title", content: "סטארטאפ — נוכחות" },
      { property: "og:description", content: "תיאור הסטארטאפ ודירוגי החברים." },
    ],
  }),
  component: StartupPage,
});

function StartupPage() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const { data: me } = useQuery(meQueryOptions());
  const { data: startup, isLoading } = useQuery({ ...startupQueryOptions(id), enabled: !isNew });
  const canEdit = !!(me?.isAdmin || me?.isStartupManager);
  const [editing, setEditing] = useState(isNew);

  if (!isNew && isLoading)
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">טוען…</p>
      </AppShell>
    );
  if (!isNew && !startup)
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">הסטארטאפ לא נמצא.</p>
        <BackLink />
      </AppShell>
    );
  if (isNew && !canEdit)
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">אין הרשאה להוסיף סטארטאפ.</p>
        <BackLink />
      </AppShell>
    );

  return (
    <AppShell>
      <BackLink />
      {editing && canEdit ? (
        <StartupForm
          id={isNew ? null : id}
          initial={startup ?? emptyStartup()}
          onDone={() => setEditing(false)}
        />
      ) : startup ? (
        <>
          <StartupView
            startup={startup}
            id={id}
            canEdit={canEdit}
            onEdit={() => setEditing(true)}
          />
          <Ratings startupId={id} userId={me?.userId ?? ""} />
        </>
      ) : null}
    </AppShell>
  );
}

function DeleteStartupButton({ id, className }: { id: string; className?: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const del = useMutation({
    mutationFn: () => deleteStartup(id),
    onSuccess: () => {
      toast.success("נמחק");
      qc.invalidateQueries({ queryKey: ["startups"] });
      navigate({ to: "/startups" });
    },
    onError: (e: Error) => toast.error("המחיקה נכשלה", { description: e.message }),
  });

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={className}
          disabled={del.isPending}
        >
          <Trash2 className="size-4" /> מחיקת סטארטאפ
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent dir="rtl">
        <AlertDialogHeader>
          <AlertDialogTitle>למחוק את הסטארטאפ?</AlertDialogTitle>
          <AlertDialogDescription>
            הסטארטאפ וכל הדירוגים וההערות שלו יימחקו לצמיתות. אי אפשר לבטל את הפעולה.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel>ביטול</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={() => del.mutate()}
          >
            כן, למחוק
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function BackLink() {
  return (
    <Link
      to="/startups"
      className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowRight className="h-4 w-4" /> לכל הסטארטאפים
    </Link>
  );
}

function ExtLink({ url, label }: { url: string; label: string }) {
  const href = safeUrl(url);
  if (!href) return <span className="text-muted-foreground">—</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 font-medium text-primary underline"
    >
      {label} <ExternalLink className="h-3.5 w-3.5" />
    </a>
  );
}

function StartupView({
  startup,
  id,
  canEdit,
  onEdit,
}: {
  startup: StartupInput;
  id: string;
  canEdit: boolean;
  onEdit: () => void;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="me-auto text-2xl font-black text-card-foreground">{startup.name}</h1>
        {canEdit ? (
          <>
            <Button variant="outline" size="sm" onClick={onEdit}>
              עריכה
            </Button>
            <DeleteStartupButton id={id} />
          </>
        ) : null}
      </div>
      <dl className="mt-4 space-y-3 text-sm">
        {DESCRIPTION_FIELDS.slice(1).map((f) => (
          <div key={f.key}>
            <dt className="font-bold text-foreground">{f.label}</dt>
            <dd className="whitespace-pre-wrap text-muted-foreground">
              {String(startup[f.key] ?? "") || "—"}
            </dd>
          </div>
        ))}
        <div>
          <dt className="font-bold text-foreground">אתר החברה</dt>
          <dd>
            <ExtLink url={startup.website_url} label="לאתר" />
          </dd>
        </div>
        <div>
          <dt className="font-bold text-foreground">האם יש כבר לקוחות</dt>
          <dd className="whitespace-pre-wrap text-muted-foreground">
            {startup.has_customers === null ? "—" : startup.has_customers ? "כן" : "לא"}
            {startup.customers_details ? ` — ${startup.customers_details}` : ""}
          </dd>
        </div>
        <div>
          <dt className="font-bold text-foreground">מצגת (דרייב רוטרי)</dt>
          <dd>
            <ExtLink url={startup.presentation_url} label="פתיחת המצגת" />
          </dd>
        </div>
      </dl>
    </section>
  );
}

function StartupForm({
  id,
  initial,
  onDone,
}: {
  id: string | null;
  initial: StartupInput;
  onDone: () => void;
}) {
  const [form, setForm] = useState<StartupInput>(() => {
    const { ...rest } = { ...emptyStartup() };
    for (const k of Object.keys(rest) as (keyof StartupInput)[])
      (rest as Record<string, unknown>)[k] = initial[k];
    return rest;
  });
  const qc = useQueryClient();
  const navigate = useNavigate();
  const set = <K extends keyof StartupInput>(k: K, v: StartupInput[K]) =>
    setForm((p) => ({ ...p, [k]: v }));

  const save = useMutation({
    mutationFn: () => saveStartup(id, { ...form, name: form.name.trim() }),
    onSuccess: (newId) => {
      toast.success("נשמר");
      qc.invalidateQueries({ queryKey: ["startups"] });
      qc.invalidateQueries({ queryKey: ["startup", newId] });
      if (!id) navigate({ to: "/startups/$id", params: { id: newId }, replace: true });
      onDone();
    },
    onError: (e: Error) => toast.error("השמירה נכשלה", { description: e.message }),
  });
  return (
    <form
      className="space-y-4 rounded-2xl border border-border bg-card p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!form.name.trim()) {
          toast.error("יש להזין שם סטארטאפ");
          return;
        }
        save.mutate();
      }}
    >
      <h1 className="text-2xl font-black text-card-foreground">
        {id ? "עריכת סטארטאפ" : "סטארטאפ חדש"}
      </h1>
      <p className="text-xs text-muted-foreground">למילוי ע"י הסטארטאפ / נציגו ברוטרי</p>
      {DESCRIPTION_FIELDS.map((f) => (
        <div key={f.key} className="space-y-1.5">
          <Label htmlFor={f.key}>{f.label}</Label>
          {f.long ? (
            <Textarea
              id={f.key}
              rows={3}
              value={String(form[f.key] ?? "")}
              onChange={(e) => set(f.key, e.target.value as never)}
            />
          ) : (
            <Input
              id={f.key}
              value={String(form[f.key] ?? "")}
              onChange={(e) => set(f.key, e.target.value as never)}
            />
          )}
        </div>
      ))}
      <div className="space-y-1.5">
        <Label htmlFor="website_url">אתר החברה</Label>
        <Input
          id="website_url"
          dir="ltr"
          value={form.website_url}
          onChange={(e) => set("website_url", e.target.value)}
          placeholder="https://"
        />
      </div>
      <div className="space-y-1.5">
        <span className="text-sm font-medium">האם יש כבר לקוחות</span>
        <div className="flex gap-2">
          {(
            [
              ["כן", true],
              ["לא", false],
            ] as const
          ).map(([label, v]) => (
            <Button
              key={label}
              type="button"
              size="sm"
              variant={form.has_customers === v ? "default" : "outline"}
              onClick={() => set("has_customers", form.has_customers === v ? null : v)}
            >
              {label}
            </Button>
          ))}
        </div>
        <Textarea
          aria-label="פירוט לקוחות"
          rows={2}
          placeholder="פירוט (לא חובה)"
          value={form.customers_details}
          onChange={(e) => set("customers_details", e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="presentation_url">קישור למצגת בדרייב של מועדון רוטרי</Label>
        <Input
          id="presentation_url"
          dir="ltr"
          value={form.presentation_url}
          onChange={(e) => set("presentation_url", e.target.value)}
          placeholder="https://drive.google.com/..."
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={save.isPending}>
          שמירה
        </Button>
        {id ? (
          <Button type="button" variant="ghost" onClick={onDone}>
            ביטול
          </Button>
        ) : null}
        {id ? <DeleteStartupButton id={id} className="ms-auto" /> : null}
      </div>
    </form>
  );
}

const SCORE_FIELDS = [
  { key: "presentation_quality", label: "איכות המצגת" },
  { key: "pitch_quality", label: "איכות ההצגה" },
  { key: "overall_impression", label: "ציון רושם כללי" },
] as const;

function ScorePicker({
  value,
  onChange,
  label,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  label: string;
}) {
  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex flex-wrap gap-1" role="group" aria-label={label}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(value === n ? null : n)}
            className={`h-9 w-9 rounded-lg border text-sm font-bold transition-colors ${value === n ? "border-startup bg-startup text-startup-foreground" : "border-border bg-background hover:bg-accent"}`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

function Ratings({ startupId, userId }: { startupId: string; userId: string }) {
  const { data: ratings = [] } = useQuery(ratingsQueryOptions(startupId));
  const mine = ratings.find((r) => r.user_id === userId);
  const [form, setForm] = useState<RatingInput>({
    presentation_quality: null,
    pitch_quality: null,
    overall_impression: null,
    interest: null,
    notes: "",
  });
  useEffect(() => {
    if (mine)
      setForm({
        presentation_quality: mine.presentation_quality,
        pitch_quality: mine.pitch_quality,
        overall_impression: mine.overall_impression,
        interest: mine.interest,
        notes: mine.notes,
      });
  }, [mine?.id, mine?.updated_at]);
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: () => saveRating(startupId, form),
    onSuccess: () => {
      toast.success("הדירוג נשמר");
      qc.invalidateQueries({ queryKey: ["startup-ratings", startupId] });
      qc.invalidateQueries({ queryKey: ["startups"] });
    },
    onError: (e: Error) => toast.error("שמירת הדירוג נכשלה", { description: e.message }),
  });
  const count = (i: Interest) => ratings.filter((r) => r.interest === i).length;

  return (
    <>
      <section className="mt-6 space-y-4 rounded-2xl border border-startup/40 bg-card p-5">
        <h2 className="text-xl font-black text-card-foreground">הדירוג שלי</h2>
        <p className="text-xs text-muted-foreground">למילוי ע"י החברים</p>
        {SCORE_FIELDS.map((f) => (
          <ScorePicker
            key={f.key}
            label={f.label}
            value={form[f.key]}
            onChange={(v) => setForm((p) => ({ ...p, [f.key]: v }))}
          />
        ))}
        <div className="space-y-1.5">
          <span className="text-sm font-medium">האם מעניין באופן אישי</span>
          <div className="flex gap-2">
            {(Object.keys(INTEREST_LABEL) as Interest[]).map((i) => (
              <Button
                key={i}
                type="button"
                size="sm"
                variant={form.interest === i ? "default" : "outline"}
                onClick={() => setForm((p) => ({ ...p, interest: p.interest === i ? null : i }))}
              >
                {INTEREST_LABEL[i]}
              </Button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rating-notes">הערות</Label>
          <Textarea
            id="rating-notes"
            rows={3}
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
          />
        </div>
        <Button
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="bg-startup text-startup-foreground hover:bg-startup/90"
        >
          {mine ? "עדכון הדירוג" : "שמירת הדירוג"}
        </Button>
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-xl font-black text-card-foreground">
          דירוגי החברים ({ratings.length})
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {SCORE_FIELDS.map((f) => (
            <div key={f.key} className="rounded-xl bg-accent/50 p-3">
              <div className="text-xs text-muted-foreground">{f.label}</div>
              <div className="text-lg font-black">
                {average(ratings.map((r) => r[f.key])) ?? "—"}
              </div>
            </div>
          ))}
          <div className="rounded-xl bg-accent/50 p-3">
            <div className="text-xs text-muted-foreground">מעניין</div>
            <div className="text-sm font-bold">
              כן {count("yes")} · אולי {count("maybe")} · לא {count("no")}
            </div>
          </div>
        </div>
        {ratings.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">עדיין אין דירוגים.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {ratings.map((r) => (
              <li key={r.id} className="py-3 text-sm">
                <div className="font-bold">{r.raterName}</div>
                <div className="text-xs text-muted-foreground">
                  מצגת {r.presentation_quality ?? "—"} · הצגה {r.pitch_quality ?? "—"} · רושם{" "}
                  {r.overall_impression ?? "—"} · מעניין{" "}
                  {r.interest ? INTEREST_LABEL[r.interest] : "—"}
                </div>
                {r.notes ? <p className="mt-1 whitespace-pre-wrap">{r.notes}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
