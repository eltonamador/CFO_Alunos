import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/modules/identity/presentation/session";

/** O autor usado para localizar a pasta vem do relato autorizado por RLS. */
export async function getDiaryPhotoAccess(id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const session = await getSession();
  if (!session?.active || !["aluno", "coordenacao"].includes(session.role)) return null;
  const { data } = await createSupabaseServerClient()
    .from("internship_diary_entries")
    .select("id,student_id")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const owner = session.role === "aluno" && data.student_id === session.studentId;
  return {
    owner,
    entry: { id: data.id, studentId: data.student_id },
    cadet: owner
      ? { id: data.student_id, warName: session.warName, studentNumber: session.studentNumber }
      : null,
  };
}
