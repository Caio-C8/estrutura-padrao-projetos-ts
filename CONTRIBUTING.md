# Contribuindo

1. Crie uma branch curta e focada, usando `<tipo>/<descricao-curta>` em
   minúsculas e com palavras separadas por hífen: `feat/api-health`,
   `fix/web-timeout` ou `docs/agents-workflow`.
2. Nunca versione arquivos `.env` nem credenciais.
3. Adicione ou atualize testes junto com a mudança.
4. Execute `pnpm check` e `pnpm format:check` antes de abrir a revisão.
5. Inclua migrations Prisma quando o schema mudar e nunca edite uma migration já aplicada.

Use [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/)
nas mensagens: `<tipo>(escopo opcional): descrição curta`. Use `feat` para
funcionalidade e `fix` para correção. Outros tipos úteis são `refactor`, `docs`,
`test`, `ci`, `build`, `chore`, `perf` e `style`. Escreva a descrição com verbo no
imperativo, como `adiciona`, `corrige` ou `simplifica`: por exemplo,
`refactor(api): simplifica serviço de saúde`. Para mudança incompatível, use
`!` antes dos dois pontos ou um rodapé `BREAKING CHANGE:` com a descrição do
impacto. O prefixo da branch segue os mesmos tipos por convenção deste
repositório; a especificação Conventional Commits define as mensagens de commit.

Commits e pull requests devem explicar a intenção da mudança, não apenas listar
arquivos alterados.
