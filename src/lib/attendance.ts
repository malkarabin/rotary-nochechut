import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
};

export type AttendanceRow = {
  id: string;
  user_id: string;
  attended_on: string;
  checked_in_at: string;
};

export type CheckInResult = {
  created: boolean;
  attended_on: string;
  checked_in_at: string;
  message: string;
};

export function todayInIsrael(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("he-IL", {
    timeZone: "Asia/Jerusalem",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatDate(value: string): string {
  const date = value.length <= 10 ? new Date(`${value}T12:00:00Z`) : new Date(value);
  return new Intl.DateTimeFormat("he-IL", {
    timeZone: "Asia/Jerusalem",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("לא מחובר");
  return data.user.id;
}

export const meQueryOptions = () =>
  queryOptions({
    queryKey: ["me"],
    queryFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) return null;

      const [{ data: profile }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", user.id),
      ]);

      return {
        userId: user.id,
        email: profile?.email ?? user.email ?? "",
        fullName: profile?.full_name || (user.email ?? "").split("@")[0] || "",
        isAdmin: (roles ?? []).some((r) => r.role === "admin"),
        isStartupManager: (roles ?? []).some((r) => r.role === "startup_manager"),
      };
    },
  });

export const myAttendanceQueryOptions = () =>
  queryOptions({
    queryKey: ["my-attendance"],
    queryFn: async (): Promise<AttendanceRow[]> => {
      const userId = await requireUserId();
      const { data, error } = await supabase
        .from("attendance")
        .select("*")
        .eq("user_id", userId)
        .order("attended_on", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

export async function checkIn(): Promise<CheckInResult> {
  const { data, error } = await supabase.rpc("check_in");
  if (error) throw error;
  return data as unknown as CheckInResult;
}

export const peopleQueryOptions = () =>
  queryOptions({
    queryKey: ["people"],
    queryFn: async () => {
      const [{ data: profiles, error }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("*").order("full_name"),
        supabase.from("user_roles").select("user_id, role"),
      ]);
      if (error) throw error;
      const adminIds = new Set(
        (roles ?? []).filter((r) => r.role === "admin").map((r) => r.user_id),
      );
      const managerIds = new Set(
        (roles ?? []).filter((r) => r.role === "startup_manager").map((r) => r.user_id),
      );
      return (profiles ?? []).map((p) => ({
        ...(p as Profile),
        isAdmin: adminIds.has(p.id),
        isStartupManager: managerIds.has(p.id),
      }));
    },
  });

export const dayAttendanceQueryOptions = (day: string) =>
  queryOptions({
    queryKey: ["day-attendance", day],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("attendance")
        .select("*")
        .eq("attended_on", day)
        .order("checked_in_at", { ascending: true });
      if (error) throw error;

      const ids = (rows ?? []).map((r) => r.user_id);
      const profileById = new Map<string, Profile>();
      if (ids.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("*")
          .in("id", ids);
        for (const p of profiles ?? []) profileById.set(p.id, p as Profile);
      }

      return (rows ?? []).map((row) => ({
        ...(row as AttendanceRow),
        fullName: profileById.get(row.user_id)?.full_name || "—",
        email: profileById.get(row.user_id)?.email || "",
      }));
    },
  });

export const allAttendanceQueryOptions = () =>
  queryOptions({
    queryKey: ["all-attendance"],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("attendance")
        .select("*")
        .order("checked_in_at", { ascending: false });
      if (error) throw error;

      const { data: profiles } = await supabase.from("profiles").select("*");
      const profileById = new Map<string, Profile>();
      for (const p of profiles ?? []) profileById.set(p.id, p as Profile);

      return (rows ?? []).map((row) => ({
        ...(row as AttendanceRow),
        fullName: profileById.get(row.user_id)?.full_name || "—",
        email: profileById.get(row.user_id)?.email || "",
      }));
    },
  });

export const personHistoryQueryOptions = (userId: string) =>

  queryOptions({
    queryKey: ["person-history", userId],
    queryFn: async (): Promise<AttendanceRow[]> => {
      const { data, error } = await supabase
        .from("attendance")
        .select("*")
        .eq("user_id", userId)
        .order("attended_on", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

export async function setAdmin(userId: string, makeAdmin: boolean) {
  return setRole(userId, "admin", makeAdmin);
}

export async function setRole(
  userId: string,
  role: "admin" | "startup_manager",
  grant: boolean,
) {
  if (grant) {
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role });
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("user_roles")
      .delete()
      .eq("user_id", userId)
      .eq("role", role);
    if (error) throw error;
  }
}

export function toCsv(
  rows: { fullName: string; email: string; attended_on: string; checked_in_at: string }[],
) {
  const header = ["שם", "אימייל", "תאריך", "שעת הגעה"];
  const body = rows.map((r) => [r.fullName, r.email, r.attended_on, formatTime(r.checked_in_at)]);
  return [header, ...body]
    .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");
}

