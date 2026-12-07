# Fotos no diário de ocorrências — plano de implantação

## Decisões de produto

- As fotos são anexos do relato pessoal e extraoficial. Não constituem prova oficial, avaliação, homologação de horas ou registro operacional do CBMAP.
- O autor pode anexar até três fotos a um relato já salvo. O texto do diário continua no Supabase; os bytes das imagens e sua organização ficam no Google Drive. Não é necessária uma tabela de fotos.
- A pasta raiz é configurada no servidor. Dentro dela, cada cadete tem uma pasta com nome de guerra e número; cada relato mantém uma subpasta com seu UUID. Os arquivos recebem nomes aleatórios. O aplicativo identifica cadetes e relatos por metadados estáveis do Drive, independentemente do nome visível.
- O acesso a cada foto segue o relato: autor sempre; Coordenação apenas depois de salvo; colegas da mesma turma apenas quando compartilhado e visível. Instrutor e Secretaria não têm acesso.
- Ao reabrir o relato no aplicativo, o autor vê as miniaturas e pode abrir suas fotos enquanto elas existirem. Cada visualização passa pela sessão e pela autorização do aplicativo; o navegador não recebe um link público permanente do Drive. Retirar o relato do mural não retira o acesso do autor às próprias fotos.
- No primeiro lançamento, fotos não são incluídas no PDF pessoal. O PDF continua apenas com o texto.

## Regra visível ao cadete

> Anexe apenas fotos feitas no contexto do seu plantão e cuja divulgação você esteja autorizado a fazer. Não envie imagens que identifiquem vítimas, pacientes ou terceiros, nem rostos, placas, documentos, endereços, dados de saúde ou cenas íntimas. Antes de compartilhar o relato com a turma, confira também as fotos: elas aparecerão no mural. Se houver dúvida sobre uma imagem, não a envie. O diário é pessoal e extraoficial; o upload não substitui os canais oficiais de registro de ocorrência.

Essa orientação deve aparecer junto ao seletor de fotos e novamente antes de compartilhar um relato com fotos. O cadete deve confirmar que leu a regra. A Coordenação pode ocultar do mural o relato e todas as fotos; exclusão do relato deve remover os anexos da pasta externa.

## Integração com Google Drive

1. Definir uma conta Google responsável e conferir sua permissão de edição na pasta raiz. Para uso permanente, preferir Drive compartilhado institucional. Uma pasta pessoal requer OAuth de uma conta humana; uma conta de serviço Google não possui cota própria para criar arquivos em `Meu Drive`.
2. Guardar credenciais e ID da pasta em variáveis protegidas do servidor, nunca no cliente ou no repositório. Ter uma configuração para habilitar/desabilitar o recurso, limites e estado da conexão.
3. Após autenticar o cadete e confirmar que ele é o autor, o navegador reduz a imagem e a envia ao servidor em uma requisição de até 1 MiB. O servidor valida o JPEG, remove metadados e envia ao Drive; a credencial não sai do servidor. O limite cabe no corpo de uma função Vercel.
4. Para listar ou entregar uma foto, o servidor consulta o relato sob a sessão do usuário e aplica a mesma regra de visibilidade do diário. Pastas e arquivos não recebem permissão pública nem links permanentes.
5. Na primeira versão, aceitar entrada de imagem pelo navegador, converter para JPEG, limitar a três fotos por relato e 1 MiB por foto após redução. Rejeitar conteúdo inválido no servidor e remover EXIF, inclusive localização. Mostrar erros e opção de tentar novamente.
6. Ao excluir uma foto ou relato, remover os arquivos no Drive. Registrar falhas de limpeza para reconciliação. Testar revogação após retirar do mural e após ocultação pela Coordenação.

A primeira versão usa upload multipart pequeno pelo servidor. Para evitar o escopo amplo `drive`, o script `scripts/authorize-diary-drive.mjs` solicita `drive.file`, cria uma pasta própria do aplicativo na conta responsável e grava as credenciais em arquivo local ignorado pelo Git. O responsável move essa pasta para dentro da pasta de teste restrita. O cliente OAuth deve estar em produção para que o refresh token não expire após sete dias de modo de testes. Fontes: [upload de arquivos](https://developers.google.com/workspace/drive/api/guides/manage-uploads), [escopos do Drive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth), [OAuth e validade do token](https://developers.google.com/identity/protocols/oauth2) e [permissões de compartilhamento](https://developers.google.com/workspace/drive/api/guides/manage-sharing).

## Verificação da pasta recebida

- O ID da pasta foi fornecido pelo responsável e deve ficar apenas na configuração protegida do servidor.
- Em 30/09/2026, a pasta abriu no navegador e apareceu vazia. A janela de compartilhamento indicou **“Qualquer pessoa na Internet com o link pode ver”** e ofereceu **“Pedir para compartilhar”**. Portanto, o link permite leitura, mas a conta conectada não tem escrita confirmada. A consulta de metadados pelo conector não retornou proprietário nem capacidades de escrita.
- É preciso conectar a conta Google indicada pelo responsável, restringir o acesso geral da pasta e confirmar a permissão de escrita antes de enviar fotos. A pasta com acesso por link não deve receber imagens de ocorrências.

## Conta Boris

- Um usuário de teste precisa de identidade separada dos 30 cadetes e não pode entrar nas listas, contagens, escalas, relatórios nem no quadro oficial.
- O usuário solicitou acesso no aplicativo publicado. A proposta implementada marca Boris como teste e usa situação administrativa `outro`, fora do efetivo operacional. Ele permanece vinculado à turma oficial para poder inspecionar o mural e a experiência do aluno. Políticas RLS e views ocultam a ficha de teste das consultas oficiais; o diário impede que relatos e reações de teste afetem o mural dos cadetes reais. O provisionamento exige e-mail de login próprio e validação no ambiente publicado.
- Em 30/09/2026, o login de Boris foi provisionado no Supabase de produção após a migration `0130`. O login por senha e a leitura da própria ficha foram verificados por API. O e-mail e a senha temporária são entregues diretamente ao responsável e não constam neste repositório.
- Não incluir senha fixa em seed versionado nem adicionar Boris ao seed dos 30 alunos oficiais.

## Critérios de aceite

- Dois tipos e duas viaturas aparecem no formulário, no relato, nos filtros, nas insígnias e no PDF; registros antigos conservam a única etiqueta anterior.
- Foto de rascunho não aparece para a Coordenação; foto de relato pessoal não aparece para colegas; foto de relato compartilhado aparece só para colegas da turma. Ocultação e retirada do mural revogam acesso às fotos em nova requisição.
- O banco principal não recebe bytes da imagem; o deploy não contém credenciais. Upload de celular não passa pelo limite de corpo da função Vercel.
- Boris consegue autenticar e testar seu portal, sem alterar indicadores oficiais.

## Estado da implantação em 30/09/2026

- Etiquetas múltiplas e isolamento de Boris: publicados no aplicativo; migrations `0129` e `0130` aplicadas. Os 47 testes SQL específicos do diário passaram no banco local, bem como 501 testes Vitest e a build de produção.
- Fotos: código de upload, listagem, visualização e exclusão implementado localmente com `DIARY_PHOTOS_ENABLED` desligado na produção. Nenhuma foto foi enviada. O responsável informou que restringiu a pasta; a conta conectada a este ambiente é outra e já não consegue ler a pasta, compatível com a restrição. Ainda faltam cliente OAuth próprio, autorização da conta responsável, pasta criada pelo aplicativo, configuração segura das variáveis na Vercel e teste real antes da ativação.


## Organização por cadete — 01/10/2026

```text
CFO Alunos - fotos do diário/
  SILVA — 01/
    <UUID do relato>/
      <UUID da foto>.jpg
  COSTA — 02/
    <UUID de outro relato>/
      <UUID da foto>.jpg
```

- O servidor resolve o autor no relato autorizado por RLS. O navegador não escolhe o cadete, o nome ou a pasta de destino.
- A pasta do cadete recebe `appProperties.cfo_diary_student`; a do relato mantém `cfo_diary_entry`. O aplicativo reutiliza as pastas ao trocar o nome de guerra ou o número, atualizando somente o nome visível no próximo envio/provisionamento.
- Listagem, visualização e exclusão aceitam relatos diretamente na raiz e dentro da pasta do cadete. Consultas não movem arquivos. Excluir um relato remove apenas suas subpastas; a pasta do cadete e os outros relatos permanecem.
- A reorganização move pastas existentes sem copiar fotos nem alterar seus IDs. Somente o pai raiz conferido é removido; a operação verifica o novo pai e recusa pastas que tenham sido movidas para outro local.
- O provisionamento cria previamente as pastas da turma. As contas de teste têm sua própria pasta, sem misturar anexos com cadetes reais. Criações simultâneas na mesma instância reutilizam a operação em andamento; o script administrativo deve ser executado por um operador de cada vez.

O script local `scripts/organize-diary-drive.ts` confere o projeto Supabase vinculado e lê, pelo CLI autenticado, somente nome de guerra, número e IDs dos relatos. Usa a credencial do Drive no arquivo ignorado `.env.diary-photos.local`; não grava credenciais no repositório.

```bash
# Apenas apresenta o plano.
pnpm exec tsx scripts/organize-diary-drive.ts
# Cria/reutiliza as pastas dos cadetes, sem mover relatos antigos.
pnpm exec tsx scripts/organize-diary-drive.ts --apply
# Executar somente depois de publicar o leitor compatível com as duas estruturas.
pnpm exec tsx scripts/organize-diary-drive.ts --apply --move-existing
```

O último comando compara os IDs das fotos antes e depois de cada relato. Uma divergência interrompe a execução para conferência. As permissões de compartilhamento não são alteradas. Referências: [pastas e movimentação no Drive](https://developers.google.com/workspace/drive/api/guides/folder) e [propriedades privadas do aplicativo](https://developers.google.com/workspace/drive/api/guides/properties).
