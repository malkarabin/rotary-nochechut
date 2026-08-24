import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { meQueryOptions } from "@/lib/attendance";
import { Button } from "@/components/ui/button";

export function AppShell({ children }: { children: ReactNode }) {
  const { data: me } = useQuery(meQueryOptions());
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const linkClass =
    "rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground";
  const activeClass = "bg-primary text-primary-foreground hover:bg-primary";

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 px-4 py-3">
          <Link to="/home" className="me-auto text-lg font-black text-foreground">
            נוכחות
          </Link>
          <nav className="flex items-center gap-1">
            <Link to="/home" className={linkClass} activeProps={{ className: activeClass }}>
              הגעתי
            </Link>
            <Link to="/history" className={linkClass} activeProps={{ className: activeClass }}>
              היסטוריה
            </Link>
            {me?.isAdmin ? (
              <>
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
              </>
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
