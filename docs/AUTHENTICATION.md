# Autenticação e provisionamento — LUFF Admin

## Princípio

O painel administrativo da LUFF não possui cadastro público e não oferece login social.

O acesso é restrito a usuários provisionados internamente pela administração.

## Fluxo permitido

1. um administrador autorizado cria ou provisiona a conta no Supabase Auth por um fluxo interno/seguro;
2. a conta é vinculada ao tenant `luff-store` em `luff.members`;
3. é atribuído um papel: `owner`, `manager` ou `staff`;
4. o usuário acessa o painel apenas com e-mail e senha;
5. as permissões continuam sendo verificadas no banco por RLS, não apenas na interface.

## Fluxos proibidos no painel

- cadastro público;
- `signUp` no frontend;
- login com Google;
- login com outros provedores sociais;
- criação automática de membro ao autenticar;
- elevação automática de papel;
- uso de `service_role` no navegador.

## Projeto Supabase compartilhado

A LUFF utiliza o projeto compartilhado ativo Croma Hub, com isolamento pelo schema luff e tenant luff-store.

Por isso, provedores de autenticação usados pelos demais sistemas não devem ser desabilitados globalmente apenas por causa da LUFF. O isolamento da LUFF é feito no próprio aplicativo e pelas políticas de acesso do schema `luff`.

## Provisionamento futuro

A gestão de usuários deve ser implementada por backend/Edge Function com autorização de `owner`, usando credenciais administrativas somente no servidor. O frontend envia a solicitação, mas nunca recebe nem armazena chave `service_role`.

## Conta owner atual

A conta owner inicialmente vinculada ao tenant foi criada no projeto compartilhado usando Google. Como o painel LUFF agora aceita somente e-mail e senha, essa conta precisa receber uma credencial interna compatível ou ser substituída por uma conta administrativa interna específica da LUFF antes do uso operacional.

## Recuperação de senha — 12/12/2026

O login dispõe de controle de visibilidade e recuperação por e-mail via Supabase Auth. O fluxo solicita o link com redirectTo https://luffstore.com.br/admin/?recover=1 e abre a redefinição somente ao receber PASSWORD_RECOVERY com sessão válida; exige confirmação da senha e pelo menos 10 caracteres, encerra a sessão local após atualização e retorna ao login. A autorização por tenant e RLS permanece inalterada. O formulário não revela se o e-mail existe. Não há cadastro público.

Dependências operacionais: confirmar HTTPS no domínio, adicionar a URL exata acima à lista de Redirect URLs do projeto compartilhado (sem substituir Site URL ou remover URLs de outros sistemas), verificar configuração SMTP e realizar teste real de entrega e redefinição com o proprietário. Não foram alteradas configurações globais de Auth, senhas ou usuários durante a implementação.
