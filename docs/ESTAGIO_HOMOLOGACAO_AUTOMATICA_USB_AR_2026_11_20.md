# Homologação de casos regulares USB e AR — 20/11/2026

A Coordenação autorizou implementar e publicar a rotina permanente para os casos simples, mantendo exceções para análise humana, sem avisos adicionais e preservando escalas, pontos e créditos existentes. A migração foi aplicada e a autorização ativada no banco de produção em 20/11/2026, às 18h47 (America/Belem). O trabalho desta entrega está no banco; não houve nova compilação/publicação do frontend.

## Regra publicada

O agendador examina USB e AR a cada cinco minutos. Só cria uma ficha de execução integral homologada se o serviço estiver encerrado, o programa/participação/cadete estiverem ativos e todos os requisitos abaixo forem satisfeitos:

- Jornada de 12h ou 24h, modalidade e recurso compatíveis, em local GBM.
- Pontos de entrada e saída do próprio cadete, ambos dentro do local, cobrindo a presença prevista. Horário excessivamente afastado da escala (mais de quatro horas antes/depois) fica para conferência; tempo excedente não aumenta o crédito.
- Nos dias úteis, usa a chegada/saída da OBM do **padrão vinculado àquela escala**. Exemplo: escala curricular 18h–06h e presença na OBM 18h30–05h30, com deslocamento já previsto no padrão, resultam em **12h**, sem novo acréscimo. Nos serviços sem deslocamento no padrão, compara os pontos com o início/fim da própria escala. Não presume tolerância a atrasos ou saídas antecipadas.
- Última versão da ficha própria recebida ou liberada, contexto atual da participação, identificação do avaliador, respostas comuns e técnicas completas e prefixo da viatura compatível com USB/AR. Os validadores existentes de ficha v2/v3 são reutilizados.
- Ausência de incidente, comunicação de ocorrência à Coordenação, conceito R/I para conferência, relato de exceção, passagem de serviço, troca/cancelamento pendente ou conflito com QTS/instrução.
- Nenhuma ficha de execução anterior, nem mesmo pendente, parcial, falta ou dispensa. Qualquer decisão prévia continua pelo fluxo de revisão da Coordenação.

“N — não observado” não equivale a ausência e não impede, por si só, as horas comprovadas. A rotina não cria nota, não altera avaliação, não marca ficha como liberada e não confirma WhatsApp/identidade. Serviços futuros ou em andamento, ficha ausente, ponto ausente ou localização sem configuração permanecem pendentes.

Os créditos entram na fonte única já usada por relatórios e gerador. A ficha usa a referência correta da avaliação e sua versão, o nome do avaliador como supervisor e a justificativa normal: “Por determinação da Coordenação: carga integral do serviço de USB/AR encerrado, comprovada pelos pontos de entrada e saída e pela ficha própria do avaliador.” Não há selo, categoria ou aviso novo de processamento automático.

## Exceções anteriores preservadas

A primeira prévia da rotina encontrou **zero caso simples apto** e manteve **15 participações USB/AR** pendentes. Somadas às duas praias sem saída, continuam **17 participações**, 208h nominais, no painel:

| Grupo principal | Quantidade | Situações |
|---|---:|---|
| Ficha ainda não recebida | 9 | Sabrina e Cristine/16-11; Freire/17-11; V. Martins e Artur/18-11; Gleiton, Giovanna, Dias Junior e Serra Dias/19-11 |
| Ponto de saída ausente em USB | 1 | Dias Junior/17-11 |
| Localização divergente | 4 | Carolina/15-11 e 17-11; Giovanna/15-11; Rivaldo/17-11 |
| Viatura divergente na ficha | 1 | Sales/USB de 16-11 com AR 049 |
| Saída ausente em praia | 2 | Hamilton e J. Borges/15-11; rotina de praia preservada |

Há motivos cumulativos, inclusive horários excepcionais. A determinação específica de carga integral para 14–19/11 continua documentada e não precisa ser novamente perguntada. A rotina geral não a transforma em regra de tolerância para outros dias. Os casos desse período devem ser concluídos usando a confirmação já recebida, depois de resolver a pendência documental ou a divergência correspondente. [Lista nominal, links e atestos anteriores](ESTAGIO_HOMOLOGACOES_PENDENTES_2026_11_20.md).

Nenhuma nova hora foi lançada na ativação. Total preservado: **5.091h48, 67,89% de 7.500h**, faltando **2.408h12**; **428 participações distintas no livro oficial**, zero duplicidade. As **312h de Liderança** de T5/T4, as parciais de 18/10, dispensas e a regra de praia continuam intactas. Painel autenticado conferido às 18h48, com 5.091h48, 67,9% e 208h pendentes.

## Implantação e proteção

- Migração local: `20261120213759_internship_gbm_automatic_credit.sql`; remota: **20261120214704**.
- SHA-256 do SQL publicado: `8ed8c17364a713cdbaf6b3d1a49b61b828e10926a4f1f6967ef83e0e2fdeee48`.
- Autorização: `0a9a47d5-05fc-4501-970e-5f1097e0f6ed`; requisição: `cd5bc9b1-5f21-45b7-9b60-e502c408758c`; autor: FRANCIELTON ARAÚJO AMADOR, perfil global ativo de Coordenação. Abrange casos regulares do programa iniciado em 26/09; não refaz decisões históricas.
- Job: `internship-gbm-auto-credit`, ID 2, `*/5 * * * *`, chama `internship_private.process_gbm_credits(true)`.
- A função privada é `SECURITY INVOKER`, inacessível a anon, authenticated e service_role. Não simula JWT de usuário. Revalida a autorização e seu autor global ativo; a administração delegada de aluno não pode autorizar/desativar a regra.
- A tabela de autorização tem RLS e histórico auditado; somente `active` pode mudar. Para interromper a rotina, a Coordenação pode desativar essa autorização específica, sem apagar registros ou mexer nas horas existentes.
- O processamento bloqueia a participação e as fontes consultadas, concilia a última avaliação, evita alterações concorrentes pendentes e insere execução/recibo/auditoria na mesma transação. A unicidade da execução original por participação e do recibo impede repetição. Não modifica guardas de homologação, pontuação ou publicação de escalas.
- A prévia interna usa `process_gbm_credits(false)` e não lança horas. A repetição pelo agendador reavalia as evidências atuais; não reserva nem publica compromissos.

## Verificação

**185 verificações em PostgreSQL descartável**, com 44 casos de bloqueio, aprovadas. Incluem USB/AR 12h/24h, deslocamento de dias úteis, ficha v2/v3, “N”, ficha recebida posteriormente, repetição, fonte divergente, disputa pelo crédito, falha de recibo com rollback integral, preservação de dispensa/falta/parcial/pendente, QTS e controle de acesso da administração delegada.

Em produção, os hashes das **26 tabelas/visões anteriores** e das **nove funções existentes verificadas** permaneceram iguais. O analisador de segurança manteve os mesmos avisos preexistentes, sem novo apontamento desta migração. Não foram criados registros fictícios em produção.

O agendador executou às **18h50 de 20/11**, run ID **1510**, status **succeeded**, em aproximadamente 117ms. Zero novo crédito, conforme a prévia: os 15 casos USB/AR exigem conferência. Depois da execução real, os 26 hashes continuaram iguais e os saldos dos 30 cadetes foram comparados individualmente ao retrato anterior: todos preservados. Livro oficial 428/428 participações únicas, 305.508 minutos.

Evidências: [ativação e prévia](evidencias/usb-ar-automatico-publicacao-2026-11-20.json), [preservação anterior](evidencias/usb-ar-automatico-preservacao-antes-2026-11-20.json), [preservação posterior e segurança](evidencias/usb-ar-automatico-preservacao-depois-2026-11-20.json), [execução real, saldos e verificação final](evidencias/usb-ar-automatico-verificacao-final-2026-11-20.json).

O mecanismo usa o agendador já instalado e a execução SQL documentada em [Supabase Cron](https://supabase.com/docs/guides/cron). Nenhum serviço externo recebe dados ou notificações.
