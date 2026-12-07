import type { createSupabaseServerClient } from "@/lib/supabase/server";

/** The demonstration belongs only to Boris's existing test account. */
export async function isBorisDemoAccount(
  db: ReturnType<typeof createSupabaseServerClient>,
  studentId: string | null,
): Promise<boolean> {
  if (!studentId) return false;
  const { data, error } = await db
    .from("students")
    .select("is_test,war_name,course_status")
    .eq("id", studentId)
    .maybeSingle();
  return (
    !error && data?.is_test === true && data.war_name === "BORIS" && data.course_status === "outro"
  );
}
