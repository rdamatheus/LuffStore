# LUFF · Acesso operacional do celular da loja

Versão inicial 20261214-23. Base anterior 7b8aaddd7d9043c3c46338975b533e5cacfc46e3 em stable-20261213-22. Entrega independente do Planner e do Labs.

## Correção 20261214-24 em 14/12/2026

Duas tentativas no Windows às 17h26 e 17h28 de Brasília registraram OPTIONS 200 sem POST visível na função. O contador de tentativas permaneceu zerado. A origem exata da interrupção não foi confirmada.

O módulo operacional envia POST simples por fetch para a mesma função, com JSON em texto ou FormData para fotos. A função já lê esse corpo e valida origem, vínculo, senha ou sessão. O navegador omite cookies e recusa redirecionamentos. Ações de gestão continuam no cliente autenticado do proprietário. Não repetir automaticamente gravações. Distinguir erro de rede, credenciais, limite e sessão inválida. Preservar sessão durante falha transitória de leitura.

Validação antes da publicação em Chromium com respostas simuladas nos dois perfis, incluindo login, rede, 401, 429, 503, sessão vencida, foto, confirmação, saída, Equipe e regressão do Planner. O teste de transporte com o módulo local e serviço real recebeu 401 para lista sem sessão válida e a consulta de gestão sem autorização recebeu 403. No teste Chromium isolado foi aceita a certificação do proxy de testes apenas no navegador temporário. Nenhuma alteração de TLS na aplicação. Falta homologar com as credenciais reais nos aparelhos dos usuários.

### Reverter somente a correção

Base verificada em stable-20261214-23, commit c6b63b7de1bc58b24552f724582b36696c4b8fa3. Localizar o commit pelo título “LUFF 20261214-24”, aplicar git revert ao commit da correção e publicar em master. Verificar Pages, versão exibida e login do proprietário. A falha do notebook pode retornar. Preservar banco, conta, senha, políticas e função. Não executar o roteiro de retirada completa abaixo para reverter apenas este ajuste.

## Ativação

1. Em aparelho de confiança, o proprietário entra no Admin → Equipe → Celular da loja. Confira o endereço selecionado. Use Criar acesso da loja, nunca Novo usuário para este fluxo.
2. A senha operacional é aleatória, exibida uma única vez ao proprietário autenticado. Transfira em particular. O painel não envia a senha por e-mail. Em caso de perda, use Gerar nova senha da loja. Não reutilize essa senha na conta proprietária ou em outros serviços.
3. No aparelho da loja use um navegador sem login, credenciais salvas ou acesso à caixa de e-mail dos proprietários. Entre pelo formulário usual com o endereço exibido e a senha completa da loja. Para retirar acesso use Equipe → Celular da loja → Status → Suspenso. A gestão de sessões não foi ampliada no painel.
4. A conta é compartilhada pelo aparelho. O histórico registra a identidade operacional, não distingue pessoas que conheçam a mesma senha.

## Limites

A senha da loja tem formato reservado com prefixo Loja-. O navegador encaminha este formato para luff-store-access e nunca tenta reutilizá-lo no login administrativo. O servidor valida o vínculo e a senha via Supabase Auth com um identificador interno aleatório. Não há busca por senha ou comparação de hashes de proprietários. O formato é reservado nas telas da LUFF, sem modificar o Auth global. Redefinições feitas fora da LUFF não têm essa reserva. Recuperação por email continua exclusiva da conta titular.

O backend faz validação própria em cada operação. A criação e rotação exigem JWT válido de owner ativo. A função precisa aceitar o primeiro login sem JWT. O celular recebe uma sessão opaca aleatória por aba, válida até 12 horas, com apenas o resumo criptográfico no banco. Um novo login substitui o anterior. O servidor limita tentativas no fluxo da loja a 10 por janela de 5 minutos. O endpoint usa a chave secreta somente no ambiente Supabase. A tabela store_access só é acessível pelo serviço. Contas staff da LUFF ficam sem acesso direto às tabelas e ao bucket de marketing. Não havia membros staff antes da migração. Não use o cadastro genérico Staff para provisionar outros aparelhos. Não foram alteradas configurações globais do Auth.

O aparelho consulta nomes, preços e disponibilidade, incluindo rascunhos identificados para conferência interna. A agenda omite ideias, arquivados, notas e estratégia. Legendas ficam disponíveis em prontos, agendados e publicados. Links de arte final expiram em 120 segundos. Fotos são associadas a um conteúdo em aberto e entram como referência JPEG, até 2560 px no lado maior e 8 MiB após conversão. Guarde o original. Confirmação manual de postagem só para prontos ou agendados. Nenhuma postagem é enviada às redes. Referências, usuário e confirmações geram registros de auditoria.

## Testes e conferência

- Chromium com sessão simulada em tests/store_access.py e regressão em tests/planner.py. Execute com Playwright para Python e variável CHROMIUM apontando para o navegador.
- Banco real em transação revertida com membro sintético. Acesso direto a clientes, vendas, membros, conteúdo, mídias e objetos do bucket retornou zero. Leitura do proprietário preservada. Endpoint sem sessão recusado.
- Depois da ativação conferir os dois logins em aparelhos distintos, busca de produto, ausência de dados internos, visualização de arte final e legenda. Usar uma ficha de teste para envio de referência, conferir no painel administrativo e confirmar somente publicações já feitas. Testar suspensão e reativação. Não houve login com senha real na implantação.

## Reversão completa do acesso operacional em ordem segura

1. Suspender o membro operacional pelo proprietário. Se a função falhar, desativar a sessão via SQL abaixo no projeto da LUFF. Preservar o histórico e as mídias.
2. Reverter o commit desta entrega por git revert, sem reset da branch. Preservar alterações posteriores e conferir a execução do Pages. O painel anterior continua usando o login Auth normal. Confirmar o acesso do proprietário.
3. Desativar a função luff-store-access se a retirada for permanente. Manter as políticas restritivas enquanto existir qualquer staff. Não alterar luff-admin-users nem o Auth compartilhado.
4. O script docs/rollback/store-access.sql é opcional para retirada definitiva após desprovisionamento autorizado e backup. Ele aborta com um vínculo operacional ou membro staff. Não excluir usuários, registros ou fotos como parte da reversão normal. Se já houver conta, preservar a migração e manter a suspensão.

```sql
begin;
update luff.members m set status='suspended' from luff.store_access a
where m.tenant_id=a.tenant_id and m.user_id=a.staff_id and m.role='staff';
update luff.store_access set session_digest=null,expires_at=null,revision=gen_random_uuid();
commit;
```

## Painel da Loja 2.0 · 20261214-25 · 14/12/2026

Objetivo — reduzir rolagem no celular e separar tarefas da equipe, referências, consulta de catálogo e publicações confirmadas.

- Proprietário → Marketing padrão → Loja · Tarefas e envios. Criar tarefa com prazo de Brasília, instruções e checklist. Produto, campanha e conteúdo são vínculos opcionais. Aprovar ou pedir ajustes após a entrega. Uma devolução reabre o checklist. A revisão de uma foto é independente da revisão da tarefa.
- Loja → Início ou Planner → salvar progresso, enviar fotos e concluir a tarefa. Uma tarefa pode ser concluída sem imagem, com todos os itens marcados. Aguardando fotos é uma estimativa com base em planejados sem final nem referência da loja. A marca vem do título. Lista inclui itens sem data.
- Loja → Produtos → abrir a grade de variações para confirmar o estoque. MODEL- é exemplo. Fotos do catálogo vêm de product_media. Enviar uma foto cria um material privado sem publicar no catálogo.
- Marketing → Enviar materiais para fotos avulsas ou vinculadas, com observação. JPEG convertido no aparelho até 2560 px e 8 MiB, 12 por fila. Duplicatas por hash, autor e destino. Uma referência vinculada diretamente a uma postagem permanece no fluxo existente de marketing_media, sem avaliação separada de foto. Conferir o histórico antes de repetir em caso de falha de rede.
- Marketing → Acervo para artes finais. Baixar por arquivo ou compartilhar o conjunto em aparelhos compatíveis. Já publiquei registra a publicação manual de pronto/agendado após confirmação. Nenhum envio às redes.
- Sem alteração no login, ERP, DNS, certificado, preços ou estoque. Conta operacional compartilhada identifica a loja, sem distinguir pessoas. Usar conexão HTTPS válida e substituir a credencial da loja exposta antes do uso.

### Validação e limites

Chromium com sessões e dados simulados nos dois perfis, larguras 390 e 1366, testes store_access.py e planner.py. Node 24 tests/store_work.mjs com cliente simulado. Banco real com gravações sintéticas revertidas, RLS habilitada, sem acesso direto de anon ou authenticated às duas novas tabelas. Função luff-store-access v2 conferida após publicação, mesma validação própria de sessão. Homologação pendente em aparelho real para câmera, compartilhamento, download e sessões autenticadas. As consultas usam o limite de linhas configurado na API. Verificar paginação quando o volume crescer.

### Reversão preservando dados

1. Base d1c97ed53ba6f51b33d3a37a8812511e9a2a23c6, branch stable-20261214-24. Reverter com git revert o commit da versão 20261214-25 na master e conferir Validate LUFF e Pages. Recarregar o painel. A função v2 aceita o cliente anterior.
2. Se necessário, após retornar a interface, reimplantar somente luff-store-access da branch estável, com validação própria e verify_jwt=false como na v1. Conferir login, lista e saída em ambos os perfis.
3. Preservar store_tasks, store_submissions, políticas, arquivos privados e histórico. A reversão de versão mantém os dados e as alterações operacionais feitas pelos usuários. Não executar o roteiro de desprovisionamento para voltar à versão 24.
