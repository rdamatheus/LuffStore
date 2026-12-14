# Changelog

## 2026-12-14 — Login do celular da loja (20261214-24)

- POST direto para operações da loja sem credenciais administrativas. Gestão autenticada preservada. Mensagens distintas para rede, autenticação, limite e sessão vencida.
- Testes dos dois perfis e instruções de reversão em docs/ACESSO-LOJA.md. Base stable-20261214-23. Sem alteração de dados ou função.

## 2026-12-14 — Acesso operacional da loja (20261214-23)

- Login pelo mesmo e-mail visível com senha operacional gerada em Equipe, autenticação interna separada e sessão limitada ao celular. Vínculo inicial sem senha e sem usuário até a ativação por um proprietário.
- Produtos, agenda, conteúdo autorizado, legendas, download de artes finais, envio de referências e confirmação de postagem. Restrições de acesso no banco e no acervo. Nenhuma alteração de vitrine ou do Auth global.
- Migração luff_store_access e função luff-store-access. Reversão da interface para stable-20261213-22 mantendo proteção dos dados. [Instruções, testes e reversão](ACESSO-LOJA.md).

## 2026-12-13 — LUFF Labs 4.3 · Planner avançado (20261213-22)

- Etapa 4.2 homologada no iPhone pelo responsável, 20/20. Referência stable-20261213-21 preservada.
- 4.3.1 e 4.3.2 integraram a Central opcional com Agenda, Dia, Semana, Mês e Produção entre campanhas.
- 4.3.3 e 4.3.4 acrescentaram filtros combináveis, favoritos locais por usuário e loja, cartões, prévias privadas, indicadores editoriais e alertas.
- 4.3.5 ajustou cabeçalho, ações, navegação, retorno à seleção e reversão. Testes locais em Chromium com dados simulados passaram. Homologação do iPhone pendente.
- [Manual, limites e 30 testes](PLANNER-4.3.md). Ativação independente pelo LUFF Labs, desligada por padrão. Sem alteração de banco, permissões ou automações.

## 2026-12-13 — LUFF Labs 4.2 · Central de trabalho (20261213-21)

- Ativação local em LUFF Labs → Permitir experimentos → Central de trabalho → Salvar e aplicar. Abra Visão geral. Para voltar, desmarque o recurso ou restaure o modo estável. Emergência em /admin/?labs=off#dashboard. Demais experimentos indisponíveis.
- Resumo acima dos indicadores existentes. Hoje e os sete dias seguintes usam datas editoriais de Brasília. Pendências incluem datas anteriores a hoje e posts, stories e reels em produção, prontos ou agendados sem arte final vinculada nem URL. Um item pode aparecer em mais de uma seção. Publicados e arquivados ficam de fora.
- Aguardando aprovação é uma sugestão de revisão dos itens prontos. Não cria etapa nem registra decisão. Retomada usa os três últimos acessos da sessão, sem persistência adicional. Ações rápidas abrem os módulos existentes.
- Duas leituras restritas à loja e às permissões da sessão. Resultados incompletos ou indisponíveis geram aviso. Sem alterações de banco, políticas, integrações ou vitrine.
- Validação local em Chromium com dados simulados, larguras de 320, 390 e 1360 px, ativação, contagens, escape de títulos, atalhos, histórico, mídia incompleta, modo de segurança e restauração. Validação autenticada em produção e no iPhone pendente.

## 2026-12-13 — Admin UX: etapa 4.1, LUFF Labs e reversão

- Autorização: iniciar a evolução avançada pelo LUFF Labs, preservando a versão 20261213-19, homologada (12/12 melhorias, 20/20 testes). Base técnica exata: 5c9770ebff8d33b833f14a9a690ff59f45efd627.
- Painel LUFF Labs no menu administrativo, versão visível e status do modo. Preferência local `luff-admin-labs-v1` (somente booleano e IDs de recursos disponibilizados). Padrão: experimentos desativados. Salvar e aplicar recarrega a rota atual; restaurar modo estável desativa todos os experimentos sem alterar tema, favoritos, menu ou as funções homologadas.
- Registro central `adminLabsRegistry` e verificação `adminLabIsEnabled(id)`: flags desconhecidas ou não disponibilizadas nunca ativam; exigir opt-in global e individual. Cada nova etapa deve implementar o recurso, adicionar suas proteções e só então marcar `available:true`. Flags não são autorização; sempre respeitar RLS e permissões existentes. Nesta versão, os quatro grupos futuros estão em planejamento; nenhum código experimental desses grupos é executado.
- Modo de emergência `/admin/?labs=off#marketing`: força todos os gates desligados, independentemente da preferência armazenada. Painel sinaliza modo de segurança; não modifica preferências salvas. Pode voltar à URL normal após diagnóstico. Os fallbacks `menu=classic`, `ux=classic`, `media=classic` e `polish=classic` permanecem independentes.
- Reversão técnica: manter a branch de referência `stable-20261213-19` no commit 5c9770ebff8d33b833f14a9a690ff59f45efd627; reverter somente commits da etapa 4.1 ou dos experimentos afetados, revisar alterações posteriores e atualizar versão de assets. Não fazer reset destrutivo nem alterar dados. Versão 20261213-20.
- Etapas seguintes (ainda não implementadas): 4.2 central de trabalho; 4.3 Planner avançado; 4.4 estúdio de conteúdo para consulta; 4.5 experiência de aplicativo. Alterações de banco, permissões, integrações, site comercial e regras de negócio continuam fora do escopo.
- Testes de lógica, sintaxe e escopo realizados; homologação no iPhone confirmada pelo responsável, incluindo restauração do modo estável e nova permissão de experimentos. Validate LUFF concluído com sucesso. Nenhum recurso futuro disponibilizado; a etapa 4.2 requer aprovação de escopo antes da implementação.


## 2026-12-13 — Admin UX: correção de contraste da barra inferior

- Homologação da versão 20261213-18: responsável informou 19 de 20 testes aprovados no iPhone (aparência clara/escura/automática, persistência, calendário, cartões, legendas, formulário escuro, cores originais, proteção contra descarte, menu, atalhos, busca, carrossel, apresentação, referências e rolagem). Única pendência: aparência da barra inferior no modo escuro. Validate LUFF da versão 18 concluído com sucesso.
- Causa identificada: especificidade do seletor de fundo branco no layout mobile compacto (0,3,0) superava o seletor do tema escuro (0,2,0). Correção exclusivamente CSS com seletor de tema e layout (0,4,0); fundo grafite e borda do tema, mantendo realce dourado do atalho ativo. Tema claro preservado.
- CSS 20261213-19, JavaScript 20261213-18 preservado. Base de reversão e21eae78ed6aac0fc088c8e909b22726f31d6827. Nenhuma alteração de dados, permissões, formulários, navegação ou site público. Teste visual da barra no iPhone aprovado pelo responsável em 13/12/2026. Homologação consolidada: 20/20 verificações aprovadas pelo usuário e 12/12 melhorias de interface homologadas; manter opções de reversão existentes.


## 2026-12-13 — Admin UX: etapa 3, tema e proteção de edição

- Etapa 2 (20261213-17) homologada pelo responsável; Validate LUFF concluído com sucesso. Últimas duas melhorias da autorização de 12 itens.
- Aparência Claro (padrão), Escuro e Automático (preferência do sistema) no menu. Preferência local no navegador, sem gravação no banco. Cores originais de fotografias, vídeos, logos e artes não são filtradas. URL `?theme=light` força o claro; `?polish=classic` desativa o tema e as confirmações opcionais da etapa; proteções básicas de envio permanecem.
- Formulários centrais de cadastro/edição: indicador de alteração não salva, confirmação de descarte ao fechar por X, Cancelar, Escape ou navegar; aviso nativo de saída/recarregamento quando suportado; bloqueio de fechamento e envio duplicado durante gravação; erros mantêm os campos. Mudanças revertidas ao valor original não são consideradas pendentes. Logout/recuperação de senha limpam o formulário, sem manter credenciais ou rascunhos em armazenamento persistente.
- Limites: não é autosave nem recuperação de rascunho após encerramento forçado do navegador; aviso nativo de saída depende do Safari/sistema. Controles inline da galeria e seleção de arquivos não fazem parte do guard central. Nenhuma alteração nos callbacks de gravação, consultas, schema, RLS, integrações ou site público.
- Versão 20261213-18. Base de rollback ab7224e736037c70c63af81d16d46ddc143158da; reverter somente commits desta etapa. Testes simulados, sintaxe e revisão de escopo aprovados; homologação visual no iPhone concluída com a correção CSS 20261213-19.


## 2026-12-13 — Admin UX: etapa 2, experiência do Marketing

- Etapa 1 (20261213-16) homologada pelo responsável no iPhone; Validate LUFF concluído com sucesso.
- Artes finais: gestos horizontais nas imagens, preservando rolagem vertical e pinça; setas continuam disponíveis. Vídeos conservam controles nativos, sem gesto sobre vídeo. Modo apresentação nativo com arte ativa, navegação e legenda, sem controles de edição; saída pelo X ou Escape, restaurando posição e interrompendo vídeo.
- Referências: visão compacta ao expandir, três colunas no celular, alternância para detalhes (classificação e ordem preservadas), abrir e baixar originais. Preferência de visualização permanece durante a sessão de navegação.
- Ficha: anterior/próxima da mesma campanha (ou conteúdos sem campanha), ordenação por data, título e ID, sem filtros; arquivados excluídos salvo quando a ficha atual é arquivada. Atalho para os controles. Nenhuma alteração de calendário.
- Fallback desta etapa: /admin/?media=classic#marketing; preserva etapa 1. Base de reversão 31ae9fbe2d09b045225676b5b49aff24650b7d42; reverter somente commits da etapa. Versão 20261213-17.
- Etapa 3 permanece autorizada e pendente (tema e proteção de edições). Sem alterações de banco, site público, permissões, mídia original ou regras de negócio. Homologação visual no iPhone pendente.


## 2026-12-13 — Admin UX: etapa 1, atalhos e navegação

- Autorização expressa: 12 melhorias em etapas, mantendo arquitetura, permissões e regras de negócio, com reversão.
- Primeira entrega: barra inferior mobile (Início, Planner, Marketing, Produtos), favoritos de módulos (até cinco, preferência local), retomada e acessos recentes em memória de sessão, busca rápida por módulos e campanhas/conteúdos autorizados, ações rápidas (formulários e importador existentes) e retorno ao início do conteúdo.
- Busca consulta apenas IDs/títulos e metadados editoriais dentro do tenant atual via acesso existente; sem gravações. Logs continua exclusivo do owner. Criação/importação depende das permissões existentes. Não publica nem importa automaticamente. Dados privados não ficam em armazenamento local.
- Menu sanduíche homologado e rolagem preservados. Barra inferior apenas no modo compacto móvel. Fallback imediato /admin/?ux=classic#marketing desabilita esta etapa mantendo versão anterior de navegação. Rollback de código: base 5dbfb20874434359315e77284ecf2fc7270f670e; reverter somente commits desta entrega. Versão 20261213-16.
- Etapas autorizadas ainda pendentes: 2) swipe nas artes, referências compactas, anterior/próxima publicação, modo apresentação; 3) tema claro/escuro/automático e proteção contra perda de alterações. Não antecipar mudanças de banco, site público ou outras propostas reservadas a Matheus.
- Testes simulados de lógica e sintaxe; homologação visual iPhone pendente.


## 2026-12-13 — Admin: menu sanduíche reversível no celular

- Homologação 20261213-14: responsável confirmou que a navegação/rolagem funciona normalmente.
- Menu compacto em telas até 760px, padrão no celular. Usa os botões, rótulos, grupos e permissões originais; abre em painel lateral com fundo escurecido, fecha pelo X, toque fora, Escape ou seleção de módulo. Cabeçalho compacto fixo ao rolar. Desktop preserva sidebar clássica.
- Reversão imediata: botão Usar menu clássico dentro do menu; no modo clássico, botão Usar menu sanduíche. Preferência local no navegador, sem gravação no banco. URL /admin/?menu=classic#marketing força modo clássico mesmo se a preferência salva for compacta. Sem JavaScript de melhoria, layout clássico permanece.
- Base de rollback integral: commit 24af28aa8776376c002e65ad16e7299034273b72 (versão 20261213-14, homologada); reverter somente commits desta entrega, preservando alterações posteriores. Não alterar dados.
- Versão 20261213-15. Testes simulados de interação, sintaxe e comparação de escopo aprovados. Homologação visual: responsável confirmou funcionamento no iPhone e aprovou manter o menu sanduíche como padrão definitivo no celular em 13/12/2026. Manter opção de menu clássico e rollback técnico por segurança. Site público, formulários, consultas, permissões, integração e mídia preservados.


## 2026-12-13 — Admin: continuidade de rolagem em todos os módulos

- Autorização específica do responsável: estender a correção de navegação do Marketing a todo o painel administrativo. Não autoriza outras mudanças nos módulos ou no site público.
- Reutiliza a mesma rotina de posição por tela, mantendo a altura durante consultas e restaurando a rolagem após atualização, edição e retorno a módulos visitados; módulos novos abrem diretamente no conteúdo. Marketing mantém posição por ficha/aba, arte selecionada e seções de mídia abertas.
- Mantém buscas locais e posição horizontal das tabelas durante a sessão, quando a tela é reconstruída. Notificações de salvamento flutuantes em todos os módulos. Estado transitório em memória, limpo na troca de sessão.
- Consultas antigas não renderizam sobre o módulo atual após uma navegação concorrente. Consultas, formulários, dados, permissões, integrações, autenticação e regras de negócio não foram modificados.
- Versão 20261213-14. Validação simulada e comparação de escopo; homologação real no iPhone pendente. Reversão por commits, sem alteração de dados.


## 2026-12-13 — Marketing: continuidade de navegação e rolagem

- Homologação da galeria 20261213-12: responsável confirmou funcionamento correto no iPhone.
- Causa identificada: renderView substituía toda a área por um indicador curto a cada ação, reduzindo a altura do documento e deslocando a rolagem para o menu mobile.
- Marketing mantém a tela anterior durante a consulta, reserva a altura, restaura a posição ao aplicar filtros, salvar ou atualizar e mantém memória de posição por ficha/aba durante a sessão no módulo. Ao abrir tela nova, posiciona no início do conteúdo, abaixo do menu. Estado de navegação apenas em memória; não grava no banco.
- Galeria mantém slide selecionado por ID, referências/versões abertas e controles de organização abertos nas atualizações. Toasts de salvamento não deslocam o layout. Galeria privada, visualizador, download, permissões e regras existentes preservados.
- Escopo: somente Marketing/Admin, sem alteração de outros módulos, site público, schema, integrações ou conteúdo. Versão 20261213-13. Testes simulados e comparação de escopo; homologação física no iPhone pendente. Reversão por commits, sem dados a remover.


## 2026-12-13 — Marketing: galeria compacta e prévia de publicação

- Autorização: reorganizar visualmente referências e artes finais, sem mudanças de dados, regras, site público ou arquitetura.
- Artes finais aparecem primeiro, como prévia interna da publicação: uma mídia por vez, na ordem já registrada, setas e contador; legenda existente junto à prévia, com cópia preservada. Fotos inteiras sem recorte, vídeos sem autoplay e com controles. A visualização ampliada e o download original permanecem os mesmos.
- Referências, versões em produção e envio de arquivos ficam em seções nativas recolhíveis por padrão, com contadores. Classificação e ordem continuam editáveis por owner/manager, agora sob Organizar arquivo. Sem exclusões nem mudança automática de classificação.
- URLs privadas temporárias são solicitadas apenas para a arte final ativa e referências visíveis expandidas; troca de slide pausa/libera vídeo anterior. Não expor URLs públicas. Recarregar galeria recupera legenda da própria ficha e volta à primeira arte. Sem arte final, legenda permanece em seu lugar original.
- Versão admin 20261213-12; testes simulados e verificação de escopo antes da incorporação. Homologação visual iPhone pendente. Reversão: commits desta entrega; nenhum dado precisa ser removido.


## 2026-12-13 — Marketing: primeira evolução de interface

- Escopo autorizado: interface Marketing/Planner. Site público, schema, RLS, autenticação, integração, catálogo e outros módulos preservados.
- Entrada: agenda de hoje, pendências de datas anteriores, próximos conteúdos. Campanhas, importador, identidade visual e lista mantidos.
- Busca e filtros por formato, status e marca identificável no título; registros sem marca explícita não são classificados automaticamente. Filtros via hash sem gravação de dados.
- Planner: mês/semana, Hoje, títulos nos dias, contagem compacta no mobile, seleção de dia e novo conteúdo por data usando formulário existente; cartões de produção, atalhos de legenda/mídias e materiais. Formulários e permissões originais mantidos, sem arraste ou publicação automática.
- Central de identidade: ativos LUFF preservados; referência cromática Chão de Giz e acesso ao dossiê da campanha de transição; arquivo oficial da logo ainda pendente. Parser de observações reconhece novos adendos e prompts mestre. Galeria, visualizador, download e importador homologados inalterados.
- Versão 20261213-11. Validação estática e simulação de funções; homologação Safari/iPhone pendente. Reversão por commits, sem excluir dados.

### Backlog para avaliação técnica do Matheus — não executar nesta entrega

- Marketing: checklists persistentes, ficha estruturada, prompts por conteúdo, marca editorial explícita distinta de fabricante, vínculo com produtos, histórico de aprovação, banco de ideias, galeria transversal, miniaturas privadas, prévia de carrossel, pacote de publicação, resultados por conteúdo, arrastar datas e ações rápidas de status. Dependências: desenho de dados/regras, RLS, privacidade e testes de regressão.
- Sincronização automática 2.3: manter protocolo e lembrete 21/12; sem transferência pública ou bypass Storage. Capa 11/12 e mídias 01/12/08/12 pendentes.
- Site público: endereço e mapa 543→545, links WhatsApp configuráveis, texto/banner sazonal, URLs, uso de site_settings/site_sections, erros parciais e limite 100 produtos. Ativar catálogo com fotos/dados confirmados; Home configurável, busca/filtros, favoritos, sacola de interesse sem checkout, looks, coleções, guia de presentes/tamanhos, horários especiais, SEO/desempenho. Dependências: Velo/fonte operacional de preços/estoque, decisão de exposição e segurança.
- Outros módulos: dashboard operacional, edição em lote, filtros e prévias, coleções/looks, CRM com consentimento, indicadores distinguindo ausência de dados, diagnóstico de integração, logs e permissões. Testes, acessibilidade, desempenho, responsividade. Não alterar sem aprovação técnica específica.
- Prioridade: conteúdo e vendas de Natal. Linktree/site Chão de Giz/Facebook/diretórios/reputação adiados. Sem upgrade Metricool ou publicação externa automatizada.


## 2026-12-12 — Marketing: protocolo de sincronização conversacional (etapa 2.3, parcial)

- Homologação 2.2: responsável confirmou no iPhone imagens em resolução original, zoom, download, reprodução ampliada de vídeo com áudio e interrupção ao fechar pelo X.
- Decisão aprovada para 2.3: durante as interações no projeto LUFF, iniciar produção muda conteúdo de planejado para em produção; fotos recebidas para um conteúdo identificado entram como referência; novas tentativas de arte não entram no acervo; somente arquivos explicitamente aprovados entram como arte final; confirmação de postagem atualiza para publicado. A categoria `draft` permanece para exceções autorizadas. Não publicar no Instagram por esta rotina.
- Reutilizar exclusivamente `luff.marketing_content`, `luff.marketing_media` e o bucket privado `luff-marketing-media`. Identificar tenant, campanha e ID de conteúdo antes de qualquer gravação. Não criar outra galeria, bucket, tabela de mídias ou estrutura de versões. Não reabrir publicado/arquivado automaticamente. Não alterar datas editoriais, legendas ou horário real de publicação sem informação suficiente. Registrar confirmação de publicação mesmo se o arquivo estiver pendente de sincronização, deixando a pendência explícita e sem criar vínculo fictício.
- Duplicidade por (content_id, SHA-256). Preservar bytes, tipo, tamanho, nome, classificação e ordem; verificar existência do objeto antes de gravar vínculo. Para uma referência que também se torne arte final, reclassificar o mesmo registro apenas após aprovação inequívoca; não duplicar nem apagar versões finais existentes. Em carrossel, respeitar a sequência aprovada; ordem em intervalos de dez. Acesso autenticado, restrito a tenant e perfis existentes; manter trilha de auditoria com origem e sem atribuir falsamente uma identidade.
- Validação em 12/12: 13 conteúdos (7 planejados, 1 em produção, 5 publicados); 38 vínculos e 38 objetos, bucket privado. Comparação dos bytes do ZIP original com SHA-256/tamanho registrados: uma imagem e dois vídeos coincidem; isso valida identificação de duplicatas, não nova transferência ou download do Storage. Nenhum conteúdo ou arquivo real alterado.
- Bloqueio: conector Supabase disponível nesta conversa oferece acesso SQL, mas não upload de Storage. O ambiente de arquivos não resolve DNS do endpoint Supabase, e o navegador conectado não está disponível neste contexto. Não usar inserções em storage.objects, chaves privilegiadas expostas, URLs públicas ou serviços intermediários não autorizados. A rotina de atualização de status pode utilizar os registros existentes; upload automático integral ainda não homologado. Manter importador manual já aprovado como contingência, sem exigir ZIP para atualização de status.
- Próximo passo técnico: habilitar um caminho autenticado com acesso aos bytes originais e à API Storage sob as permissões existentes, em ambiente suportado. Testar nova imagem e novo vídeo de ponta a ponta em conteúdo de teste autorizado, conferir SHA-256 após download, repetição idempotente, rejeição de acesso não autorizado e ausência de arquivos intermediários. Somente então declarar sincronização de mídias operacional. A rotina é acionada nas interações, não por monitoramento contínuo da conversa.

## 2026-12-12 — Marketing: expansão de mídia dentro do painel (revisão 2.2)

- Substitui a abertura em nova aba, que no celular solicitava download, por um diálogo nativo do navegador ocupando a área útil da tela, com fundo escuro e botão X.
- Imagens exibidas inteiras, sem recortes; vídeos utilizam controles nativos, áudio e tela cheia quando suportada. Sem download automático, sem nova aba e sem alterar arquivos originais.
- Fecha por X ou Escape, interrompe reprodução e libera a fonte de mídia; fecha também em navegação e encerramento de sessão. Retorna à galeria existente.
- URL HTTPS assinada de curta duração (10 minutos), como nas miniaturas; nenhuma alteração de armazenamento, banco, permissões, organização ou download manual.
- Versão 20261212-10. Testes simulados de abertura/fechamento de foto/vídeo, interrupção de áudio, falha de autorização, fechamento durante carregamento e mudança de sessão aprovados. Homologar no iPhone em produção.
- Capa incorreta de 11/12 continua como pendência futura.

## 2026-12-12 — Marketing: visualização nativa de mídias (etapa 2.2 simplificada)

- Botão Visualizar abre a mídia original em nova aba, usando o visualizador nativo do navegador (imagem com zoom conforme suporte; vídeo com controles nativos, inclusive tela cheia quando disponível).
- A abertura da aba ocorre no clique, antes da consulta assíncrona, para reduzir bloqueios no Safari. URL HTTPS assinada por 10 minutos, obtida pelas permissões existentes; aba desvinculada do opener. Falhas fecham a aba vazia e exibem mensagem.
- Miniaturas, download original, galeria, ordem, arquivos, banco e permissões mantidos. Sem visualizador personalizado.
- Versão JS: 20261212-9. Testes simulados: imagem, vídeo, erros de autorização, pop-up bloqueado, troca de sessão e rejeição de URL sem HTTPS. Validar abertura nativa no iPhone em produção; a tela cheia física depende dos recursos do navegador.
- Pendência de baixa prioridade informada pelo responsável: substituir futuramente a capa de 11/12 (1 Polo, 3 Looks) pela versão efetivamente publicada, sem alterar os demais slides. Não executado neste escopo.

## 2026-12-12 — Marketing: central de mídias privadas (etapa 2.1)

- Criado bucket exclusivo privado `luff-marketing-media` (50 MiB/arquivo, JPEG, PNG, WebP, MP4, WebM) e tabela `luff.marketing_media`, ligada a `marketing_content` pela chave composta conteúdo/tenant existente. Arquivos e metadados isolados por unidade.
- RLS: owner/manager ativos podem criar arquivos e organizar categoria/ordem; staff ativo pode consultar e baixar. Anônimos não recebem grants na tabela; não há URL pública nem chave administrativa no frontend. URLs de visualização assinadas por 10 minutos; downloads autenticados.
- Caminho de objeto: tenant/conteúdo/SHA-256.extensão. Deduplicação por conteúdo/hash; registros existentes não são sobrescritos. Upload somente com sessão autenticada, verificação do formato e hash. Em caso de falha de vínculo, reimportação verifica o objeto existente antes de recuperar metadados.
- Galeria por conteúdo com categorias Referência, Em produção e Arte final; imagens, reprodução de vídeo, download, múltiplos uploads, classificação e ordem editáveis. Links antigos permanecem como legado. Exclusão de objetos vinculados não é disponibilizada nesta etapa; FK restringe exclusão de conteúdo com mídias.
- Importador em Marketing > Importar acervo de mídias: pacote ZIP LUFF sem compressão com `manifest.json` e arquivos numerados. Valida tenant, campanha, ID e título dos conteúdos, tamanho, tipo e SHA-256 de todos os arquivos antes de gravar. Importações repetidas não duplicam arquivos nem sobrescrevem a organização. Progresso e falhas por arquivo são exibidos.
- Acervo recuperado: 4 artes finais localizadas de 11/12; reel v5 e story v2 de 12/12; 32 referências do POST 02 (12 carteiras, 18 cintos/comparações, 2 embalagens). As referências permanecem distintas de artes finais; nenhum status editorial, legenda, data ou registro de publicação é alterado.
- Migração aplicada no Croma Hub: `20261212212303_luff_marketing_media_private.sql`. Versão do painel `20261212-8`.
- Validação inicial: bucket privado, RLS e grants restritos confirmados, 13 conteúdos da campanha preservados. O ambiente de execução não possui conectividade ao endpoint de Storage nem sessão de usuário no navegador; a importação efetiva dos 38 arquivos depende do envio do pacote pelo painel autenticado. Não inserir registros de objetos via SQL nem expor os arquivos no Pages.
- Testar em produção: abrir Marketing, conferir pacote, importar, verificar 38 vínculos (4 + 1 + 1 + 32), visualizar e baixar imagens/vídeos, confirmar ordem e classificação, reimportar para validar deduplicação. Não publicar externamente.
- Reversão de interface: retornar ao asset anterior (20261212-7) sem apagar o acervo; não remover tabela/bucket sem exportação e aprovação.

## 2026-12-12 — Marketing: planner de campanhas (etapa 1)

- Marketing passa a apresentar cards de campanha, progresso de publicação e acesso separado por **Abrir planner** e **Editar**.
- Planner por campanha com Visão geral, Calendário, Produção, Estratégia e Materiais. Conteúdos vinculados pela FK existente, com consulta restrita ao tenant; a visão geral transversal mantém conteúdos sem campanha.
- Calendário mensal navegável, filtro de dia e conteúdos sem data. A data editorial não autoriza publicação nem confirma horário real.
- Detalhe individual de conteúdo para leitura de legenda, status, data e mídia HTTPS cadastrada; edição e criação permanecem restritas a owner/manager. Novo conteúdo dentro de campanha recebe a campanha selecionada.
- Observações mantidas como fonte original, agrupadas por títulos reconhecíveis, com leitura expansível; prompts existentes e legendas podem ser copiados. Referências sem URL não são tratadas como mídias. Estruturação de materiais por conteúdo fica para etapa futura.
- Datas e horários editoriais exibidos no fuso America/Sao_Paulo; gravação de alterações converte explicitamente para UTC, mantendo o valor original (inclusive segundos) quando o campo não mudou. Não preencher horário de publicação desconhecido ao editar um registro já publicado.
- Ajustes de responsividade do planner e dos controles de formulário, incluindo inputs de data no iOS.
- Sem mudanças de esquema, registros, RLS, usuários, integração social ou publicação externa. Mantidas as campanhas e os 13 conteúdos de dezembro.
- Versão de assets do admin: 20261212-7. Validação de funções e cenários simulados; validar navegação e layout em produção, em particular Safari/Chrome móvel, após publicação pelo GitHub Pages.
- Próxima etapa proposta (não implementada): central de produção com materiais estruturados, prompts, referências, produtos e artes por conteúdo.

## 2026-09-06 — LUFF Admin v0.3 Operacional

### Login e navegação

- corrigido o problema em que o usuário era autenticado, mas a tela de login permanecia visível;
- identificado conflito entre o atributo HTML `hidden` e as regras `display:grid` de `.login-shell` / `.app-shell`;
- adicionada regra explícita `[hidden] { display: none !important; }`;
- após autenticação e autorização, a navegação passa explicitamente para `#dashboard`;
- adicionadas rotas internas por hash para preservar o módulo atual em atualização/navegação;
- sessão existente é restaurada e abre o painel sem exigir novo login enquanto válida;
- logout encerra a sessão e retorna à tela de login.

### Operação real do painel

- Dashboard atualizado para refletir catálogo, clientes, campanhas, banners, coleções, looks e indicadores reais;
- Produtos passam a permitir edição da camada digital/editorial sem alterar os futuros campos operacionais do Velo;
- Coleções passam a permitir associação de múltiplos produtos;
- Looks passam a permitir associação de múltiplos produtos;
- módulo Site ativado com configurações de marca, contato, SEO, publicação e banners;
- módulo Marketing ativado com campanhas e pipeline de conteúdo;
- módulo Clientes ativado como CRM com tamanhos, preferências, observações e consentimento de comunicação;
- módulo Indicadores ativado sobre a base `sales_daily`, preparado para sincronização do Velo;
- módulo Equipe ativado para gestão interna de usuários pelo Owner;
- Logs continuam restritos ao Owner.

### Banco

- adicionados `display_name` e `email` em `luff.members`;
- criadas as tabelas `site_settings`, `site_banners`, `site_sections`, `marketing_campaigns`, `marketing_content`, `customers` e `sales_daily`;
- adicionados RLS, grants, triggers e índices para os novos módulos;
- criadas seções iniciais da Home: Novidades, Destaques, Looks e Categorias;
- criado índice composto para cobrir a FK `marketing_content(campaign_id, tenant_id)`.

### Usuários internos

- criada e implantada a Edge Function `luff-admin-users`;
- JWT é obrigatório;
- apenas `owner` ativo da LUFF pode criar ou administrar contas;
- criação de usuário interno, alteração de papel/status e definição de senha passam pelo backend;
- nenhuma chave administrativa é exposta no navegador;
- cadastro público e login social continuam proibidos no LUFF Admin.

### Documentação e versionamento

- criado `docs/OPERATION_MANUAL.md` com especificação funcional e manual operacional completo da v0.3;
- migrações da etapa operacional versionadas em `supabase/migrations/`;
- Edge Function versionada em `supabase/functions/luff-admin-users/`;
- README principal e README do Supabase atualizados para refletir o estado real do projeto.

### Validação

- escrita em `site_banners` e `customers` testada como o novo Owner por RLS dentro de transação revertida;
- advisor de segurança permanece sem alerta específico da LUFF;
- permanece apenas o aviso global do Supabase Auth sobre proteção contra senhas vazadas desabilitada;
- aviso de FK sem índice em `marketing_content` foi corrigido;
- avisos de `unused_index` permanecem informativos e esperados em um sistema recém-criado e ainda sem tráfego relevante.

### Pendências reais

- validar o login corrigido no navegador publicado usando a credencial do usuário Owner;
- criar Storage exclusivo para mídias LUFF;
- conectar o site público às tabelas operacionais/editoriais;
- homologar e implementar a sincronização com o Velo.

## 2026-09-06 — Autenticação interna do LUFF Admin

### Alterado

- removido o botão `Continuar com Google` do painel administrativo;
- removida a chamada `signInWithOAuth` e toda a lógica de redirect OAuth específica da LUFF;
- mantido somente login por e-mail e senha para usuários previamente provisionados;
- a tela de login informa explicitamente que o acesso é exclusivo para usuários criados internamente pela administração;
- não existe fluxo público de cadastro no LUFF Admin.

### Regra de arquitetura

- usuários do painel são provisionados internamente e depois vinculados ao tenant LUFF com papel `owner`, `manager` ou `staff`;
- o Google Auth do projeto Supabase compartilhado não foi desabilitado globalmente, porque o mesmo projeto também atende o Personal OS;
- a LUFF simplesmente não expõe nem utiliza OAuth do Google no próprio painel.

### Pendência operacional

- a conta owner atualmente vinculada ao tenant foi originalmente criada via Google no Supabase compartilhado; antes de depender apenas do formulário e-mail/senha, é necessário provisionar uma credencial interna compatível para o owner ou criar uma conta administrativa interna específica para a LUFF.

## 2026-09-06 — Hardening de banco LUFF

### Segurança e isolamento

- corrigida a correlação de `tenant_id` nas políticas públicas e autenticadas de `product_attribute_values`;
- políticas amplas `FOR ALL` foram substituídas por políticas específicas de `INSERT`, `UPDATE` e `DELETE`;
- cada tabela mantém uma política de leitura autenticada separada, reduzindo sobreposição de políticas permissivas;
- mantidos os papéis `owner`, `manager` e `staff` e os mesmos limites funcionais de acesso.

### Performance

- adicionados índices de cobertura para chaves estrangeiras e joins tenant-scoped no schema `luff`;
- eliminados os avisos de chaves estrangeiras sem índice no advisor do Supabase;
- eliminados os avisos de múltiplas políticas permissivas do schema `luff`.

### Validação

- leitura, inserção, atualização e exclusão foram testadas como usuário `owner` em transação revertida;
- advisor de segurança permanece sem alerta específico da LUFF;
- continua apenas o aviso global `Leaked Password Protection Disabled` do Supabase Auth;
- avisos de índices ainda “não utilizados” são esperados neste momento porque o sistema acabou de ser criado e ainda não possui tráfego real.

### Migração

- `20260906201730_harden_luff_rls_and_indexes`

## 2026-09-06 — LUFF Admin v0.2

### Implementado

- usuário principal vinculado à LUFF como `owner`;
- schema `luff` adicionado à Data API sem remover os schemas existentes;
- painel administrativo com identidade visual LUFF;
- autenticação usando Supabase Auth;
- autorização por papéis `owner`, `manager` e `staff`;
- dashboard com métricas e status da integração Velo;
- Central de Taxonomia com Famílias → Categorias → Subcategorias;
- criação e edição de famílias e categorias;
- listagem de produtos preparada para importação pelo Velo;
- cadastro e edição de marcas;
- visualização de atributos de moda;
- cadastro e edição de coleções;
- cadastro e edição de looks;
- tela de integração Velo em estado `not_configured`;
- tela de equipe;
- logs de auditoria restritos ao owner;
- módulos reservados para Site, Marketing, Clientes e Indicadores;
- chave `publishable` usada no frontend; nenhum segredo administrativo versionado;
- `.gitignore` para evitar versionamento acidental de arquivos de ambiente.

### Banco

- adicionada `luff.product_attribute_values` para atributos editoriais no nível do produto;
- RLS e grants aplicados à nova tabela;
- migração `expose_luff_schema_to_data_api` aplicada;
- migração `add_luff_product_attribute_values` aplicada.

### Validação

- teste RLS como `anon`: 4 famílias públicas, 9 categorias públicas e 0 produtos ainda publicados;
- teste RLS como usuário owner: 4 famílias, 93 categorias/subcategorias e integração Velo acessíveis;
- inserção temporária protegida por RLS testada em transação e revertida;
- schema exposto confirmado na configuração do role `authenticator` como `public, storage, graphql_public, luff`.

### Próximos passos

- validar o painel em navegador após publicação/preview;
- ativar o site público e conectar catálogo;
- criar Storage exclusivo para mídias da LUFF;
- implementar convite seguro de usuários por backend/Edge Function;
- homologar a integração Velo quando houver acesso ao ERP.

## 2026-09-06 — Fundação LUFF v0.1

### Implementado

- repositório dedicado `rdamatheus/LuffStore`;
- documentação inicial do projeto;
- uso temporário do projeto Supabase `personal-os`, mantendo separação por schemas;
- schema `luff` para dados da LUFF;
- schema `luff_private` para funções internas;
- estrutura multi-tenant com `tenants` e `members`;
- papéis `owner`, `manager` e `staff`;
- catálogo com famílias, categorias, subcategorias, marcas, atributos, produtos, variações e mídia;
- coleções e looks;
- preparação para integração Velo;
- logs de sincronização e auditoria;
- RLS habilitado em todas as tabelas LUFF;
- permissões públicas limitadas ao catálogo publicado;
- taxonomia inicial de moda masculina;
- atributos iniciais de cor, tamanho, modelagem, material e ocasião.

### Dados iniciais

- 1 tenant: LUFF Store;
- 4 famílias;
- 93 categorias/subcategorias;
- 7 atributos;
- 53 valores de atributos;
- conexão Velo criada em estado `not_configured`.

### Validação

- todas as tabelas do schema `luff` estão com RLS habilitado;
- o linter de segurança apontou inicialmente `search_path` mutável na função de atualização; corrigido em migração posterior;
- permanece um aviso global do projeto Supabase sobre proteção contra senhas vazadas desabilitada, não específico da LUFF.

### Pendências

- configurar Storage de mídia da LUFF;
- homologar API/integração do Velo em etapa posterior;
- ativar proteção contra senhas vazadas no Supabase quando disponível/configurado.
## 2026-09-07 — Site público v1.1

- Corrigido o enquadramento do logo no cabeçalho e no rodapé, removendo a área preta excessiva do arquivo original.
- Substituídas montagens editoriais inadequadas por fotografias reais da LUFF para hero, loja, camisetas, calças, bermudas e tênis.
- Removidos cards de produto de contingência que poderiam parecer produtos reais quando o catálogo está vazio.
- Catálogo público reorganizado por família e categoria, mantendo a taxonomia cadastrada no banco.
- Cada categoria passou a ter rota própria; categorias sem foto aprovada usam apresentação neutra.
- Adicionados estados vazios, consulta contextualizada pelo WhatsApp, breadcrumbs e rotas de coleção/look preparadas para publicação futura.
- Corrigidos foco visível, link para conteúdo, menu com `aria-expanded`, botão flutuante acessível, contraste e preferência por movimento reduzido.
- Site público mantém leitura anônima de conteúdo publicado; painel administrativo continua isolado.
- Validação: sintaxe JavaScript, referências de assets, HTML estático e `git diff --check` aprovados.
