import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "איפוס סיסמה — נוכחות" },
      {
        name: "description",
        content: "הגדרת סיסמה חדשה לחשבון במערכת הנוכחות.",
      },
      { property: "og:title", content: "איפוס סיסמה — נוכחות" },
      {
        property: "og:description",
        content: "הגדרת סיסמה חדשה לחשבון במערכת הנוכחות.",
      },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, "?"));
    const type = params.get("type");
    if (type !== "recovery") {
      toast.error("הקישור אינו תקין", {
        description: "יש להשתמש בקישור שהתקבל במייל.",
      });
      navigate({ to: "/auth", replace: true });
      return;
    }
    setReady(true);
  }, [navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      toast.error("הסיסמה חייבת להכיל לפחות 6 תווים");
      return;
    }
    if (password !== confirm) {
      toast.error("הסיסמאות אינן תואמות");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      toast.error("עדכון הסיסמה נכשל", { description: error.message });
      return;
    }
    toast.success("הסיסמה עודכנה בהצלחה");
    navigate({ to: "/home", replace: true });
  }

  if (!ready) return null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5 py-12">
      <div className="w-full max-w-md">
        <h1 className="text-center text-3xl font-black text-foreground">נוכחות</h1>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          הגדרת סיסמה חדשה
        </p>

        <div className="mt-8 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reset-password">סיסמה חדשה</Label>
              <Input
                id="reset-password"
                type="password"
                dir="ltr"
                minLength={6}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reset-confirm">אישור סיסמה</Label>
              <Input
                id="reset-confirm"
                type="password"
                dir="ltr"
                minLength={6}
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
            <Button type="submit" className="h-12 w-full text-base" disabled={loading}>
              עדכן סיסמה
            </Button>
          </form>
        </div>
      </div>
    </main>
  );
}
