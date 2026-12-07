import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/modules/identity/presentation/session";
import { canManageInternship } from "@/modules/internship-management/domain/access";
import { loadInternshipMonitoring } from "@/modules/internship-management/infrastructure/monitoring";
import { buildMonitoringPDF, buildMonitoringWorkbook } from "@/lib/reports/internship-monitoring";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (!canManageInternship(session))
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  const format = request.nextUrl.searchParams.get("format") ?? "xlsx";
  if (format !== "pdf" && format !== "xlsx")
    return NextResponse.json({ error: "Formato inválido" }, { status: 400 });
  try {
    const snapshot = await loadInternshipMonitoring(createSupabaseServerClient());
    const body = format === "pdf" ? await buildMonitoringPDF(snapshot) : await buildMonitoringWorkbook(snapshot);
    return new NextResponse(body as BodyInit, {
      headers: {
        "Content-Type": format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Estagio_Monitoramento_CFO2026.1_${snapshot.asOf.slice(0, 10)}.${format}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Falha ao gerar monitoramento do estágio", error);
    return NextResponse.json({ error: "Não foi possível gerar o relatório." }, { status: 500 });
  }
}
