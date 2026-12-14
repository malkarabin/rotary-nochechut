import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Eye, EyeOff, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { hasActiveSession } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import rotaryLogo from "@/assets/rotary-logo.png.asset.json";

export const Route = createFileRoute("/auth")({
  ssr: false,
  beforeLoad: async () => {
    if (await hasActiveSession()) throw redirect({ to: "/home", replace: true });
  },
  head: () => ({
    meta: [
      { title: "התחברות והרשמה — נוכחות" },
      { name: "description", content: "התחברות או הרשמה למערכת הנוכחות של הקבוצה." },
      { property: "og:title", content: "התחברות והרשמה — נוכחות" },
      { property: "og:description", content: "התחברות או הרשמה למערכת הנוכחות של הקבוצה." },
    ],
  }),
  component: AuthPage,
});

function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  minLength,
}: {
  id: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  minLength?: number;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? "text" : "password"}
        dir="ltr"
        required
        minLength={minLength}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="pr-10"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
        aria-label={show ? "הסתר סיסמה" : "הצג סיסמה"}
        tabIndex={-1}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [view, setView] = useState<"auth" | "forgot">("auth");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) navigate({ to: "/home", replace: true });
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      toast.error("ההתחברות נכשלה", { description: error.message });
      return;
    }
    navigate({ to: "/home", replace: true });
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      toast.error("נא להזין שם מלא");
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { full_name: fullName.trim() },
      },
    });
    setLoading(false);
    if (error) {
      toast.error("ההרשמה נכשלה", { description: error.message });
      return;
    }
    if (data.session) {
      navigate({ to: "/home", replace: true });
      return;
    }
    toast.success("נשלח אליך מייל אישור", {
      description: "יש לאשר את הכתובת ואז להתחבר.",
    });
  }

  async function handleGoogle() {
    const { lovable } = await import("@/integrations/lovable/index");
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      toast.error("ההתחברות עם Google נכשלה");
      return;
    }
    if (result.redirected) return;
    navigate({ to: "/home", replace: true });
  }

  async function handleExit() {
    const { hardSignOut } = await import("@/lib/sign-out");
    await hardSignOut("/");
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setForgotLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setForgotLoading(false);
    if (error) {
      toast.error("שליחת מייל האיפוס נכשלה", { description: error.message });
      return;
    }
    toast.success("נשלח מייל לאיפוס סיסמה", {
      description: "יש לבדוק את תיבת הדואר (כולל ספאם).",
    });
    setView("auth");
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-background px-5 py-12">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src={rotaryLogo.url} alt="Rotary Club of Afeq AvivTEK" className="h-12 w-12" />
            <h1 className="text-3xl font-black text-foreground">נוכחות / מעקב סטארטאפים</h1>
          </div>
          <button
            type="button"
            onClick={handleExit}
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label="צא"
          >
            צא
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          התחברות או הרשמה כדי לסמן הגעה
        </p>

        <div className="mt-8 rounded-2xl border border-border bg-card p-6 shadow-sm">
          {view === "forgot" ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-foreground">שכחתי סיסמה</h2>
                <p className="text-sm text-muted-foreground">
                  נשלח לך מייל עם קישור להגדרת סיסמה חדשה.
                </p>
              </div>
              <form onSubmit={handleForgot} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="forgot-email">אימייל</Label>
                  <Input
                    id="forgot-email"
                    type="email"
                    dir="ltr"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  className="h-12 w-full text-base"
                  disabled={forgotLoading}
                >
                  שלח מייל איפוס
                </Button>
              </form>
              <button
                type="button"
                onClick={() => setView("auth")}
                className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowRight className="h-4 w-4" />
                חזרה להתחברות
              </button>
            </div>
          ) : (
            <>
              <Tabs defaultValue="signin">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="signin">התחברות</TabsTrigger>
                  <TabsTrigger value="signup">הרשמה</TabsTrigger>
                </TabsList>

                <TabsContent value="signin">
                  <form onSubmit={handleSignIn} className="space-y-4 pt-4">
                    <div className="space-y-2">
                      <Label htmlFor="signin-email">אימייל</Label>
                      <Input
                        id="signin-email"
                        type="email"
                        dir="ltr"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="signin-password">סיסמה</Label>
                        <button
                          type="button"
                          onClick={() => {
                            setForgotEmail(email);
                            setView("forgot");
                          }}
                          className="text-xs font-medium text-primary transition-colors hover:text-primary/80"
                        >
                          שכחתי סיסמה
                        </button>
                      </div>
                      <PasswordInput
                        id="signin-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </div>
                    <Button
                      type="submit"
                      className="h-12 w-full text-base"
                      disabled={loading}
                    >
                      התחברות
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="signup">
                  <form onSubmit={handleSignUp} className="space-y-4 pt-4">
                    <div className="space-y-2">
                      <Label htmlFor="signup-name">שם מלא</Label>
                      <Input
                        id="signup-name"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="signup-email">אימייל</Label>
                      <Input
                        id="signup-email"
                        type="email"
                        dir="ltr"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="signup-password">סיסמה</Label>
                      <PasswordInput
                        id="signup-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </div>
                    <Button
                      type="submit"
                      className="h-12 w-full text-base"
                      disabled={loading}
                    >
                      הרשמה
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>

              <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-border" />
                <span className="text-xs text-muted-foreground">או</span>
                <span className="h-px flex-1 bg-border" />
              </div>

              <Button
                type="button"
                variant="outline"
                className="h-12 w-full text-base"
                onClick={handleGoogle}
              >
                המשך עם Google
              </Button>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
