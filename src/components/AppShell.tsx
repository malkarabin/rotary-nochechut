import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { meQueryOptions } from "@/lib/attendance";
import { hardSignOut } from "@/lib/sign-out";
import rotaryLogo from "@/assets/rotary-logo.png.asset.json";
import { Button } from "@/components/ui/button";

export function AppShell({ children }: { children: ReactNode }) {
  const { data: me } = useQuery(meQueryOptions());
  const queryClient = useQueryClient();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await hardSignOut("/");
  }

  const linkClass =
    "rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground";
  const activeClass = "bg-primary text-primary-foreground hover:bg-primary";
  const groupClass =
    "flex items-center gap-1 rounded-xl border border-border bg-accent/50 px-1.5 py-1";

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 px-4 py-3">
          <Link to="/home" className="me-auto flex items-center gap-2">
            <img src={rotaryLogo.url} alt="Rotary Club of Afeq AvivTEK" className="h-9 w-9" />
            <span className="text-lg font-black text-foreground">נוכחות / מעקב סטארטאפים</span>
          </Link>
          <nav className="flex flex-wrap items-center justify-end gap-1">
            <span className={groupClass}>
              <span className="px-1 text-base font-black text-foreground">אישי:</span>
              <Link to="/home" className={linkClass} activeProps={{ className: activeClass }}>
                הגעתי
              </Link>
              <Link to="/history" className={linkClass} activeProps={{ className: activeClass }}>
                היסטוריה
              </Link>
            </span>
            <Link
              to="/startups"
              className={`${linkClass} rounded-full border-2 border-startup font-bold`}
              inactiveProps={{
                className: "bg-startup/15 text-foreground hover:bg-startup/25",
              }}
              activeProps={{
                className: "bg-startup text-startup-foreground hover:bg-startup hover:text-startup-foreground",
              }}
            >
              סטארטפים
            </Link>
            {me?.isAdmin ? (
              <span className={groupClass}>
                <span className="px-1 text-base font-black text-foreground">אדמין:</span>
                <Link to="/admin" className={linkClass} activeProps={{ className: activeClass }}>
                  נוכחים
                </Link>
                <Link
                  to="/admin/people"
                  className={linkClass}
                  activeProps={{ className: activeClass }}
                >
                  נרשמים
                </Link>
              </span>
            ) : null}
            <Button variant="ghost" size="icon" onClick={signOut} aria-label="התנתקות">
              <LogOut className="h-4 w-4" />
            </Button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  );
}
