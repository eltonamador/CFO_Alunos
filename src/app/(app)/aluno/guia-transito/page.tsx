import { requireRole } from "@/components/app/RoleGuard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchStudent, fetchStudentContact } from "@/lib/supabase/queries/students";
import { GuiaTransitoForm } from "./GuiaTransitoForm";

export const metadata = { title: "Guia de Trânsito — CFO Alunos" };

export default async function AlunoGuiaTransitoPage() {
  const session = await requireRole("aluno");

  if (!session.studentId) {
    return (
      <div className="rounded-lg border bg-card p-6">
        <h1 className="text-lg font-semibold">Conta não vinculada</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Procure a Coordenação para vincular sua conta a um aluno.
        </p>
      </div>
    );
  }

  const supabase = createSupabaseServerClient();
  const [student, contact] = await Promise.all([
    fetchStudent(supabase, session.studentId),
    fetchStudentContact(supabase, session.studentId),
  ]);

  return (
    <div className="space-y-6">
      <header className="print:hidden">
        <p className="section-eyebrow">Recesso</p>
        <h1 className="font-display text-2xl font-bold">Guia de Trânsito</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Vai sair de Macapá no recesso ou numa dispensa? Leve esta guia e apresente-se a uma
          unidade militar no destino.
        </p>
      </header>

      <section className="space-y-3 rounded-lg border bg-card p-4 text-sm print:hidden">
        <h2 className="font-semibold">Como fazer</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            <strong>Antes de viajar:</strong> preencha os dados abaixo e imprima a guia. Ela ocupa
            meia folha A4. Se não conseguir imprimir, copie à mão os mesmos campos.
          </li>
          <li>
            <strong>Em até 48 horas depois de chegar:</strong> apresente-se a uma unidade militar
            da cidade. Vale quartel do Corpo de Bombeiros, batalhão ou companhia da Polícia
            Militar, ou organização militar das Forças Armadas.
          </li>
          <li>
            <strong>Na apresentação:</strong> pode ser na guarita, com o sentinela, o cabo da
            guarda ou o oficial de dia. Identifique-se como cadete do CFO do CBMAP, mostre um
            documento com foto e peça que ele preencha a parte de baixo: a unidade, a data e a
            hora, o posto ou a graduação e o nome de guerra, e a assinatura.
          </li>
          <li>
            <strong>Se mudar de cidade:</strong> apresente-se de novo na nova cidade, com outra guia
            ou no verso da mesma.
          </li>
          <li>
            <strong>Na volta:</strong> entregue a guia assinada à Coordenação do CFO.
          </li>
          <li>
            <strong>Viagem ao exterior:</strong> avise a Coordenação antes de comprar a passagem.
            Saída do país depende de autorização prévia do Comando.
          </li>
        </ol>
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4 text-sm print:hidden">
        <h2 className="font-semibold">Por que existe a guia</h2>
        <p>
          Todo militar que se afasta da sede informa onde pode ser encontrado e se apresenta à
          autoridade militar do lugar onde está. A guia registra isso: a Coordenação sabe onde cada
          cadete está, e uma unidade militar no destino sabe que você está ali caso precise de
          apoio em acidente, doença ou emergência.
        </p>
        <details className="text-muted-foreground">
          <summary className="cursor-pointer font-medium text-foreground">Base normativa</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              RISG (Portaria do Comandante do Exército nº 816/2003), aplicado subsidiariamente:
              art. 434, § 2º (antes de se ausentar, apresentar-se e declarar endereço e telefone no
              destino) e art. 443, § 1º (férias no exterior dependem de autorização).
            </li>
            <li>
              Estatuto dos Militares do Amapá (LC nº 84/2014), art. 68, § 1º, com a redação da LC
              nº 179/2026: o afastamento segue o plano regulamentado pelo Comando.
            </li>
            <li>
              Precedente: o Manual do Aluno da Academia de Polícia Militar do Espírito Santo adota a
              Guia de Trânsito apresentada à unidade do destino.
            </li>
          </ul>
        </details>
      </section>

      <GuiaTransitoForm
        fullName={student?.full_name ?? ""}
        warName={student?.war_name ?? session.warName ?? ""}
        studentNumber={student?.student_number ?? session.studentNumber ?? null}
        phone={contact?.whatsapp ?? ""}
      />
    </div>
  );
}
