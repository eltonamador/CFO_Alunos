import { expect, it, vi } from "vitest";
import { ensurePlanningState, loadPlanningState, stalePlanningMessage } from "./planningState";
const state={fingerprint:"a".repeat(64),asOf:"2026-11-15T15:00:00-03:00",beachRule:null,modalityLimits:[]};
it("interrompe a leitura se o banco não fornece uma assinatura válida",async()=>{
  await expect(loadPlanningState({rpc:vi.fn().mockResolvedValue({data:null,error:{message:"missing"}})} as never,"p")).rejects.toThrow("conferir");
  await expect(loadPlanningState({rpc:vi.fn().mockResolvedValue({data:{...state,fingerprint:"invalida"},error:null})} as never,"p")).rejects.toThrow();
});
it("recusa um contexto que mudou durante o carregamento",async()=>{
  const db={rpc:vi.fn().mockResolvedValue({data:{...state,fingerprint:"b".repeat(64)},error:null})};
  await expect(ensurePlanningState(db as never,"p",state.fingerprint)).rejects.toThrow(stalePlanningMessage);
});
