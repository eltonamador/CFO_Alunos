import type { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ChangeProposal } from "../domain/changeImpact";
import { changeReviewFailure, reviewChangeFromDatabase } from "./changeImpact";

export async function validateChangeBeforeWrite(
  db: ReturnType<typeof createSupabaseServerClient>,
  proposal: ChangeProposal,
  form: FormData,
  options: { requestId?: string; allowStartedHealth?: boolean; justification?: string } = {},
) {
  try {
    const justification = options.justification ?? String(form.get("analysisNote") ?? "");
    if (justification.length > 500) return "analise_justificativa";
    const impact = await reviewChangeFromDatabase(db, proposal, options);
    return changeReviewFailure(impact, form.get("impactFingerprint"), justification);
  } catch {
    return "analise_incompleta";
  }
}

export function reasonWithAnalysis(reason: string, form: FormData) {
  const note = String(form.get("analysisNote") ?? "").trim();
  return note
    ? `${reason.trim() ? `${reason.trim()} | ` : ""}Justificativa dos alertas: ${note}`
    : reason;
}
