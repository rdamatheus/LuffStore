# Planner avançado · LUFF Labs 4.3

Versão 20261213-22. A etapa 4.2 foi aprovada pelo responsável no iPhone em 13/12/2026 com 20 de 20 verificações. A referência stable-20261213-21 preserva esse ponto.

## Acesso e reversão

Abra o menu → LUFF Labs → Permitir experimentos → Planner avançado → Salvar e aplicar. Entre por Planner na barra inferior ou por Marketing → Abrir Planner avançado. A Central de trabalho é independente. Quando os dois experimentos estão ligados, os títulos dos quatro grupos abrem suas listas filtradas.

Para voltar ao Planner anterior, desmarque apenas Planner avançado e salve. Em emergência, abra /admin/?labs=off#marketing. A opção de emergência não apaga preferências. Em caso de regressão técnica reverta apenas o commit da etapa, após revisar mudanças posteriores. Preserve dados, mídias e preferências.

## Uso e decisões

- Agenda reúne as campanhas acessíveis e separa o histórico. Cada conteúdo tem um único grupo. Semana começa na segunda. Próximos sete dias compreende amanhã até hoje + 7. Mês e Semana permitem selecionar uma data. Hoje retorna à data de Brasília. A hora é editorial, inclusive 00:00.
- Produção mostra uma etapa por vez. Criação e edição seguem os formulários e permissões existentes. O novo conteúdo de uma data abre com meia-noite editorial, ajustável antes de salvar. Não há publicação automática, movimentação por arraste ou aprovação formal.
- Indicadores consideram os filtros e o período antes da seleção de dia ou coluna. Progresso é publicados / total da seleção. Arquivados só aparecem quando solicitados e não entram no progresso. Pronto sugere revisão. As classificações de marca seguem o título e não alteram cadastros.
- Um atraso exige data anterior a hoje e conteúdo em aberto. A pendência de mídia considera post, story ou reel em produção, pronto ou agendado sem arquivo final nem link. O filtro Sem arte final vinculada considera apenas o acervo. Vídeo é identificado pelo formato ou anexo. Falhas de leitura de mídias são sinalizadas.
- Favoritos guardam os campos de filtro no navegador, por loja e usuário. Períodos relativos são recalculados. Não sincronizam entre aparelhos. Evite termos confidenciais em buscas e nomes, pois os filtros aparecem no histórico local. Limpar dados do navegador pode apagar favoritos.
- O módulo js/planner.js é carregado sob demanda. Consultas paginadas usam as permissões da sessão e o identificador da loja. Miniaturas visíveis usam URLs temporárias do acervo privado e podem transferir a imagem original. Não são salvas nos favoritos. Sem novas tabelas, políticas, serviços ou alterações da vitrine.

## Validação no iPhone

Use uma aba normal. Não é necessário salvar, publicar ou editar conteúdos reais. Marque como não testado qualquer cenário sem dados.

1. Abra a Agenda pelo atalho Planner com a Central desligada.
2. Confira se duas campanhas aparecem na mesma Agenda, sem duplicar fichas.
3. Em Dia, compare Hoje e os horários com o cadastro.
4. Em Semana, selecione uma data e confira a contagem.
5. Em Mês, avance e volte na virada de ano. Toque em Hoje.
6. Abra Criar em uma data, confira a data e feche sem salvar, se tiver permissão.
7. Em Produção, compare as contagens por etapa.
8. Alterne entre Planejados e Em produção.
9. Verifique Prontos, Agendados e Publicados.
10. Abra uma ficha pela coluna e volte à mesma etapa.
11. Combine marca, campanha, canal e formato.
12. Busque por título, legenda e nome de campanha.
13. Filtre um intervalo personalizado e confira as duas extremidades.
14. Salve um favorito, recarregue a página e reaplique.
15. Renomeie e remova o favorito de teste. Limpe a seleção.
16. Compare os cartões Compacto e Detalhado.
17. Confira a prévia de uma imagem privada e abra Mídias.
18. Verifique as quantidades de mídias e o filtro de referências.
19. Toque em Campanha e volte pelo navegador.
20. Confira se Atrasados exclui publicados e arquivados.
21. Compare um conteúdo com link e outro com arquivo final.
22. Confira Sem data e a sugestão de revisão de legenda.
23. Filtre uma campanha e confira percentual e indicadores clicáveis.
24. Com a Central ativa, abra Hoje, Pendências, Aguardando aprovação e Próximos 7 dias pelos títulos.
25. Use Anterior e Próximo entre fichas filtradas.
26. Volte à lista e confira a posição e os grupos recolhidos.
27. Confira temas claro e escuro, rolagem e botões sem sobreposição.
28. Desative só o Planner e confirme a Central e o calendário anterior.
29. Reative o Planner e confira a persistência após recarregar.
30. Abra o modo de segurança, depois retorne à URL normal e confira as preferências.

## Teste local

Na raiz do projeto, execute python tests/planner.py com Playwright para Python e Chromium instalado. A variável CHROMIUM aceita um executável local. Os dados e a sessão são simulados e as requisições são interceptadas. O teste não certifica permissões reais do banco nem substitui o teste no iPhone.

