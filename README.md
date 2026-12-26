# WeslleyMods Admin — versão com API online

Este projeto contém:
- `index.html`: painel administrativo.
- `netlify/functions/login.js`: autenticação do administrador.
- `netlify/functions/keys.js`: criação, listagem e bloqueio de keys.
- `netlify/functions/validate.js`: endpoint para o APK validar e registrar aparelhos.
- `netlify/functions/logout.js`: encerra a sessão.
- `netlify/functions/_shared.js`: funções compartilhadas.
- `netlify.toml`: configuração de publicação e Functions.

## 1. Firebase
1. Abra o Firebase Console e selecione o projeto WeslleyMods.
2. Confirme que o Firestore está habilitado.
3. Nas regras do Firestore, mantenha o acesso direto bloqueado. O servidor usa Firebase Admin SDK.
4. Em Configurações do projeto > Contas de serviço, gere uma chave privada do Firebase Admin SDK.
5. Guarde o JSON com segurança. Não o envie no chat nem o coloque no GitHub.

## 2. GitHub
Envie todos os arquivos e pastas deste ZIP para a raiz do repositório `weslleymods-admin`.
A estrutura precisa manter `netlify/functions/`.

## 3. Netlify
1. Importe o repositório GitHub no Netlify.
2. Em Site configuration > Environment variables, adicione:
   - `ADMIN_PASSWORD`: uma senha nova, forte e exclusiva para o painel.
   - `SESSION_SECRET`: uma sequência aleatória longa, com pelo menos 32 caracteres.
   - `FIREBASE_SERVICE_ACCOUNT_JSON`: o conteúdo completo do JSON da conta de serviço do Firebase.
3. Configure o comando de build vazio e o diretório de publicação como `.`. O `netlify.toml` já define a pasta de Functions.
4. Faça um novo deploy depois de salvar as variáveis.

## 4. Teste administrativo
Abra o site publicado, entre com `ADMIN_PASSWORD`, crie uma key e confira se ela aparece na lista.
Não compartilhe os valores das variáveis secretas.

## 5. Integração do APK
Endpoint de validação:
`POST https://SEU-SITE.netlify.app/.netlify/functions/validate`

JSON:
`{"key":"WM-XXXXXXXX-XXXXXXXX-XXXXXXXX","deviceId":"IDENTIFICADOR_ESTAVEL_DO_APARELHO"}`

Resposta válida inclui `valid: true`. A primeira validação registra o identificador do aparelho; as próximas validações do mesmo aparelho não ocupam vagas adicionais.

O APK ainda precisa ser programado para chamar esse endpoint e tratar as respostas. Não coloque credenciais administrativas nem a chave privada do Firebase dentro do APK.

## Segurança e limites
- Não use a senha que você já compartilhou em conversa. Crie uma nova senha exclusiva.
- Proteja a conta Google/Firebase e o GitHub com autenticação em dois fatores.
- A API de validação é pública por projeto; antes de uso amplo, acrescente rate limiting e monitoramento de abuso no provedor.
- O identificador do aparelho deve ser criado/gerenciado pelo próprio app de forma estável e respeitando as regras de privacidade aplicáveis.
- Este projeto não inclui interface para remover/desvincular aparelhos já registrados.
