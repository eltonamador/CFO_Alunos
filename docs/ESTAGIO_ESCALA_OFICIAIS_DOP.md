# Consulta de oficiais previstos no estágio

A escala DOP **0121/2026**, ofício **360101.0077.6720.0255/2026**, publicada em 06/10/2026, cobre **07 a 13/10/2026**. Foram transcritas a tabela de Superior de Dia (página 3) e as tabelas do 1º GBM (Macapá/Centro), 2º GBM (Macapá/Norte) e 5º GBM (Santana), nas páginas 4 e 5 do PDF recebido.

Os dados ficam em `src/modules/internship-management/domain/officerDutyRoster.ts`. As páginas iniciais do cadete e da Coordenação e as respectivas páginas de estágio mostram Superior de Dia e os três GBMs para o dia corrente em `America/Belem`. Antes de 07/10, destacam o primeiro dia disponível; depois de 13/10, indicam que não há previsão vigente. A tabela completa fica disponível nas quatro telas. No formulário de avaliação, os nomes e telefones previstos para o **GBM e o Superior de Dia na data daquele plantão** entram como sugestões; a agenda anterior de contatos confirmados pela Coordenação continua disponível. A escolha não altera a escala do estágio, a avaliação ou o registro de contatos confirmados.

No 2º GBM, em **07 e 13/10**, a DOP escalou **SUBTEN DAMASCENO**. Ele aparece na consulta com identificação de subtenente e não é oferecido na lista de oficiais. Em todos os casos, a escala da DOP é uma previsão: o cadete deve confirmar quem acompanhou o serviço e o telefone antes de enviar o link. A confirmação posterior da identidade e do remetente pela Coordenação continua sendo exigida no fluxo existente.

## Novas escalas pelo sistema

Em **Coordenação → Escalas PDF → Publicar nova escala**, a opção **Superior e Comando do Socorro** lê o PDF DOP no aparelho e apresenta os quatro responsáveis de cada dia, com telefones, para conferência e correção antes da publicação. O mesmo PDF já publicado pode ser reconhecido pelo checksum e vinculado sem novo upload. A opção de envio simples de PDF também processa automaticamente as quatro tabelas e cria a consulta, se a extração estiver completa e a vigência coincidir com o documento. Se faltar uma posição, registra processamento parcial e exige conferência; não gera serviços de cadetes.

Em **Coordenação → Estágio → Superior e Comando do Socorro**, a Coordenação ainda pode cadastrar ou corrigir manualmente a referência, o período e os responsáveis pelos 1º, 2º e 5º GBMs. O PDF é opcional nesse formulário.

A publicação é integral e exige quatro responsáveis por dia. Uma correção pode ser publicada para um período sobreposto; a consulta usa a publicação mais recente na data e preserva as anteriores no histórico. Os dados cadastrados alimentam a consulta no início e no estágio e as sugestões de contatos no envio das avaliações. Períodos sem escala nova permanecem sem previsão vigente.

O tipo anterior **Escala de Oficial de Dia** passa a se chamar **Superior/Oficial de Dia · Academia**. Ele continua sendo a escala da Academia, distinta da escala DOP de socorro. Nenhuma dessas publicações altera a escala de estágio dos cadetes.

## Publicação em 06/10/2026

Publicado em `https://cfo-alunos.vercel.app` no deploy de produção `dpl_CAanjw3rnU6GreXRRXdyugcKMWsz`. O pacote partiu do deploy anterior `dpl_HKw58BBeUFT8MCvh7dEHqiDG38cu`, reconstruído e conferido por hash, recebendo somente os arquivos desta consulta e a regra local de exclusão de artefatos no upload. TypeScript, sete testes direcionados e build local e remoto passaram. Os 820 arquivos enviados corresponderam ao manifesto auditado; login e rotas protegidas responderam sem erro após a publicação. A consulta inicial aos logs de erro não retornou registros. Não houve mudança de esquema ou de dados no Supabase.

Uma correção de visibilidade foi publicada no deploy `dpl_Gvctm3wGGMxD5MoXXjrGgKQbcQiD`: Superior de Dia e os três GBMs aparecem no início e no estágio, para Coordenação e cadete. Antes de 07/10, a consulta destaca a primeira data disponível. O pacote foi montado sobre a versão anterior de produção, com somente 11 arquivos alterados em comparação por hash; o build local e remoto, os oito testes direcionados e a conferência no navegador das telas de Coordenação passaram.
