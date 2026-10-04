import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ClipboardList, History } from "lucide-react";
import { useEffect } from "react";
import { meQueryOptions } from "@/lib/attendance";
import { hasActiveSession } from "@/lib/session";
import { Button } from "@/components/ui/button";
import rotaryLogo from "@/assets/rotary-logo.png.asset.json";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    if (await hasActiveSession()) throw redirect({ to: "/home", replace: true });
  },
  head: () => ({
    meta: [
      { title: "נוכחות — רישום הגעה בלחיצה אחת" },
      {
        name: "description",
        content:
          "נרשמים מסמנים הגעתי, האדמין רואה את רשימת הנוכחים בזמן אמת, וכל אחד רואה את היסטוריית ההגעות שלו.",
      },
      { property: "og:title", content: "נוכחות — רישום הגעה בלחיצה אחת" },
      {
        property: "og:description",
        content: "רישום נוכחות פשוט לקבוצות: הגעתי בלחיצה, רשימה לאדמין והיסטוריה אישית.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { data: me, isLoading } = useQuery(meQueryOptions());
  const navigate = useNavigate({ from: "/" });

  useEffect(() => {
    if (me) navigate({ to: "/home", replace: true });
  }, [me, navigate]);

  if (isLoading || me) {
    return <main className="min-h-screen bg-background" aria-busy="true" />;
  }

  return (
    <main className="min-h-screen bg-background">
      <section className="mx-auto flex max-w-3xl flex-col gap-10 px-5 pt-16 pb-20">
        <div className="space-y-5">
          <img src={rotaryLogo.url} alt="Rotary Club of Afeq AvivTEK" className="h-24 w-24" />
          <h1 className="text-4xl leading-tight font-black tracking-tight text-foreground sm:text-5xl">
            נוכחות בלחיצה אחת.
            <br />
            <span className="text-primary">בלי טפסים, בלי רשימות בנייר.</span>
          </h1>
          <p className="max-w-xl text-lg text-muted-foreground">
            כל מי שנרשם לוחץ על <strong className="text-foreground">הגעתי</strong> ומצטרף
            לרשימת הנוכחות של היום. שעת ההגעה נקבעת לפי שעון השרת, וההיסטוריה האישית זמינה
            תמיד.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg" className="h-14 px-8 text-base">
              <Link to="/auth">הרשמה / התחברות</Link>
            </Button>
          </div>
        </div>

        <ul className="grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: CheckCircle2,
              title: "הגעתי",
              text: "כפתור אחד גדול, רישום אחד ליום, חתימת זמן מהשרת.",
            },
            {
              icon: ClipboardList,
              title: "רשימה לאדמין",
              text: "מי הגיע היום, באיזו שעה, וייצוא ל-CSV.",
            },
            {
              icon: History,
              title: "היסטוריה אישית",
              text: "כל נרשם רואה את ההגעות שלו וסיכום חודשי.",
            },
          ].map((item) => (
            <li key={item.title} className="rounded-2xl border border-border bg-card p-5">
              <item.icon className="h-6 w-6 text-primary" aria-hidden="true" />
              <h2 className="mt-3 font-bold text-card-foreground">{item.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{item.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
