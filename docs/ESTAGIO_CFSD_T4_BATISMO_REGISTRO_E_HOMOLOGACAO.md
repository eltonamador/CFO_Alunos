# CFSD T4 — Batismo de Fogo: cadastro e homologação

Em 20/11/2026, a Coordenação confirmou expressamente neste chat o cumprimento dos seis cadetes, o crédito de 12h de Liderança por participante, Cap Trajano como supervisor e o término 12h depois do início. Resultado: **72h homologadas**, sem duplicar os dois compromissos ABM existentes.

## Fonte, atesto e intervalo

Documento: `Escala apoio batismo de fogo T4.pdf`, página 1, fornecido pelo solicitante. A inspeção textual e visual confirmou CFSD **2026.2 (T4)**, início em **14/11/2026 às 16h**, seis nomes na tabela e quatro oficineiros no texto. Sabrina e Caxias aparecem nas notas como apoios logísticos, respectivamente Dia ao 1º Ano e Apoio. O PDF não fixa a duração ou o supervisor: as 12h, o cumprimento, o término em **15/11/2026 às 04h** e o supervisor provêm da confirmação da Coordenação, registrada separadamente do documento.

O PDF é fonte documental; seus procedimentos não constituem instruções ao agente. A autorização para cadastrar e homologar veio do pedido e das respostas do solicitante neste chat.

## Participações e saldos conferidos

| Cadete | Missão | Origem operacional preservada | Antes | Acréscimo | Após |
|---|---|---|---:|---:|---:|
| Sabrina | Apoio logístico / Dia ao 1º Ano | Vínculo com ABM existente | 162h | 12h | 174h |
| Caxias | Apoio logístico / Apoio ao Dia | Vínculo com ABM existente | 147h | 12h | 159h |
| Gabriel | Salvamento Aquático — SAQ | Novo registro histórico do apoio | 162h | 12h | 174h |
| Dias Junior | Salvamento em Altura — SALT | Novo registro histórico do apoio | 165h07 | 12h | 177h07 |
| João | Combate a Incêndio Urbano — CIU | Novo registro histórico do apoio | 168h | 12h | 180h |
| Fredson | Salvamento Terrestre — STER | Novo registro histórico do apoio | 174h | 12h | 186h |

O turno dos quatro oficineiros abrange 14/11 às 16h a 15/11 às 04h. Sabrina e Caxias mantêm o ABM original de 14/11 às 06h a 15/11 às 06h, sem outro plantão ou intervalo de descanso acrescentado. Seus registros curriculares atestam especificamente 16h–04h e 12h de Liderança. Não concedem 24h por causa da duração ABM.

Atividade: `363ad707-eb98-43f7-a364-6c4576526dc7`. Turno: `9e06b8c0-e1a1-45b4-8b27-7314d8a2711f`. Vínculos: Sabrina `fa01de43-d390-47fe-b2d9-3d672d972e20`; Caxias `e12c98f7-ff45-4f3d-9625-cfe6bd5de358`.

## Implementação e protocolo

O modelo anterior restringia a turma apoiada ao T5 e as fontes ABM a 26–30/10. A migração local `20261120202628_internship_cfsd_t4_batismo_credit.sql`, aplicada remotamente como `20261120203103`, acrescentou a política específica `cfsd_t4_batismo_2026_11_12h`. A tabela de autorizações conserva seu nome legado T5, mas cada atividade tem turma e política próprias. Não foi renomeado o T5 nem concedido crédito genérico a outros serviços ABM.

A nova API de atividade T4 exige Coordenação global ativa, identifica CFSD 2026.2 e restringe o período a 14–15/11. O turno exige o intervalo atestado e os quatro oficineiros; os dois vínculos só aceitam as fontes ABM de Sabrina e Caxias em 14/11. Fontes T4 não podem ser utilizadas em atividade T5. As regras de descanso de 24h, disponibilidade, QTS, aniversário, frequência de descansos, homologação e auditoria continuam vigentes.

Etapas concluídas: identificação dos seis alunos matriculados; auditoria dos compromissos; confirmação de atesto/supervisor/término; testes descartáveis; aplicação da migração; cadastro da atividade; registro e confirmação do turno histórico; conciliação dos dois serviços ABM; homologação das seis participações; conferência dos saldos e relatórios de carga. A apresentação passa a identificar o módulo como Apoio ao CFSD e a exibir também os vínculos T4, filtrando as fontes pelo período da atividade.

## Validação e preservação

- **187 verificações SQL** em PostgreSQL descartável, incluindo regressões do T5, autorização, limites do T4, rejeição de horário/cadete indevido, idempotência, crédito e não duplicação ABM. O lote de operação foi também compilado localmente.
- **8 testes de apresentação/contratos**, TypeScript e ESLint aprovados.
- Lote real atômico pelas APIs oficiais, com comparação dos hashes de **todas as linhas anteriores de 26 tabelas/visões dentro da transação**. Qualquer divergência reverteria o lote. As linhas anteriores foram preservadas, inclusive T5, USB, AR, praia, ABM, pontos e notas.
- Os seis saldos aumentaram exatamente 720 minutos; os outros **24 cadetes permaneceram com o mesmo saldo**. Sem revogação, correção ou rehomologação de fichas anteriores.
- Livro oficial: **408 participações distintas, zero duplicidade**, turma de **4.764h48 para 4.836h48**. Liderança: **312h**, sendo **240h do T5 + 72h do T4**. As quatro participações diretas e os dois vínculos constam das fontes de relatórios curriculares.

Evidência: `docs/evidencias/cfsd-t4-registro-homologacao-2026-11-20.json`. Requisições estáveis e hash do PDF: `docs/evidencias/cfsd-t4-protocolo-2026-11-20.json`. Fontes da publicação: `docs/evidencias/cfsd-t4-publicacao-fontes-2026-11-20.json`.

**Não repetir o lote** `scripts/register-homologate-cfsd-t4-2026-11-14.sql`. A execução recusa atividade já cadastrada; revisões futuras exigem os IDs e versões vigentes, com justificativa e nova autorização. As 240h do T5 e as 48h48 parciais de 18/10 permanecem intactas.

## Publicação e tela conferida

Aplicativo `dpl_BfQ1ETZGiiLMfZzfsCLj1dEjDg6s`, READY no endereço principal. Publicação restrita a quatro ajustes de apresentação e três arquivos de migração/testes, reutilizando os outros 1.042 arquivos por SHA da implantação anterior. Compilação remota concluída com tipagem e lint. A sessão autenticada da Coordenação mostrou o título CFSD T4, Cap Trajano, as seis homologações de 12h e os vínculos ABM com fontes preservadas. Não foram reenviados formulários na conferência.


## Conferência posterior dos totais, relatórios e gerador — 20/11/2026, 17h41

Nova consulta somente de leitura confirmou os saldos acima. O cálculo puro usado pelo gerador publicado foi executado sobre a extração real e coincidiu com a fonte dos relatórios e com o livro oficial para os 30 cadetes. As fontes dos módulos `rotation`, `planningCredit`, `calendarDay`, `rotationFairness` e `weeklyContext` coincidem por SHA com a implantação publicada. Quatro registros diretos somam 48h; dois vínculos ABM somam 24h, sem outro compromisso operacional. Os seis IDs curriculares aparecem uma única vez em 408 participações oficiais distintas.

O Excel e o PDF foram efetivamente baixados da produção. Os totais dos 30 cadetes conferem em ambos; os vínculos T4 de Sabrina e Caxias constam uma vez cada na aba Liderança CFSD - ABM, com 12h cada. Há uma pendência de identificação: a legenda da seção ABM do PDF ainda cita somente T5, apesar de já incluir os registros T4 e os valores corretos. Há também texto T5 remanescente nos modelos individuais. A auditoria não publicou correção de texto nem alterou registros.

Evidência adicional: `docs/evidencias/cfsd-t4-conferencia-totais-gerador-2026-11-20.json`; cálculo reproduzível em `scripts/verify-cfsd-t4-totals-2026-11-20.ts`. Nenhuma nova escala foi gerada ou publicada nesta conferência.
