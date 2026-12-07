"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/modules/identity/presentation/session";
import { canManageInternship } from "../domain/access";
import { incompleteChangeImpact, type ChangeProposal } from "../domain/changeImpact";
import { reviewChangeFromDatabase } from "../infrastructure/changeImpact";

const proposalSchema = z
  .object({
    assignmentId: z.string().uuid(),
    newStudentId: z.string().uuid().optional(),
    otherAssignmentId: z.string().uuid().optional(),
    impedimentUntil: z.string().date().optional(),
  })
  .refine((p) => Boolean(p.newStudentId) !== Boolean(p.otherAssignmentId));

/** Preview only: this action performs no writes and never calls a mutation RPC. */
export async function previewChangeImpactAction(input: ChangeProposal) {
  if (!canManageInternship(await getSession()))
    throw new Error("Acesso restrito à administração do estágio.");
  const parsed = proposalSchema.safeParse(input);
  if (!parsed.success) return incompleteChangeImpact();
  try {
    return await reviewChangeFromDatabase(createSupabaseServerClient(), parsed.data);
  } catch {
    return incompleteChangeImpact();
  }
}
