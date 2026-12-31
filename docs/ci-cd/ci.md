# Integração contínua

## Workflow

O workflow [CI](../../.github/workflows/ci.yml) executa em pull requests e
pushes na `main`. A concorrência cancela execuções anteriores do mesmo ref e
workflow, sem interferir em PRs distintos. Não use essa política de
cancelamento automático em operações de deploy ou migrations reais.

| Job            | Responsabilidade                                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| `secrets`      | Verifica o histórico alcançável pelo commit em análise com Gitleaks.                                              |
| `dependencies` | Audita dependências de produção e desenvolvimento a partir do lockfile.                                           |
| `validate`     | Valida workflows, compatibilidade, Compose, formatação, contrato Prisma, lint, tipos, testes, build e Playwright. |
| `ci-gate`      | Exige `success` de todos os jobs obrigatórios declarados em `needs`.                                              |

Ao adicionar um job obrigatório, inclua-o no `needs` de `ci-gate`. A verificação
final não considera jobs ignorados, cancelados ou com falha como aprovados.
O ruleset da `main` exige o check `ci-gate`. A configuração administrativa
fica no GitHub.

O CI usa `contents: read`, checkout sem persistência de credenciais e actions
fixadas pelo SHA completo do commit, com a versão correspondente em comentário.
Node é obtido de `.nvmrc` e pnpm de `packageManager` no `package.json`; mantenha
essas declarações consistentes com `engines` e os Dockerfiles. O cache do pnpm
é do store de dependências, não de `node_modules`.

O `pnpm/action-setup` v6.1.1 suporta pnpm 12 e instala a versão declarada em
`packageManager`; o `actions/setup-node` continua responsável pelo Node.js e
pelo cache. Nos Dockerfiles e no ambiente local, instale o pnpm fixado pelo npm,
sem depender do Corepack, que não é distribuído com o Node.js 26.

O actionlint é baixado do release oficial fixado, verificando o SHA-256 do
arquivo antes da execução. Para validar localmente, instale a mesma versão
conforme as [instruções oficiais](https://github.com/rhysd/actionlint/blob/main/docs/install.md)
e execute `actionlint` na raiz. Ao atualizar, confira a versão e o digest no
release oficial.

## Comandos de validação

Cada etapa do workflow tem um comando próprio para facilitar o diagnóstico e
preservar o cache de dependências dentro de um único job:

```bash
pnpm audit engines
pnpm --config.verifyDepsBeforeRun=false run compose:check
pnpm install --frozen-lockfile
pnpm format:check
pnpm db:contract:check
pnpm lint
pnpm typecheck
pnpm test
pnpm test:backup
pnpm build
pnpm test:e2e:install --with-deps
pnpm test:e2e
```

O `pnpm check` combina as verificações rápidas, incluindo emissão do contrato
Prisma, testes de backup e formatação, para uso local. Não inclui build,
Playwright ou actionlint. `pnpm test` cobre os testes de aplicações e packages,
exceto os testes de backup. A API usa Vitest, com Supertest nos testes HTTP.

Após instalar dependências ou mudar `contract.prisma`, execute `pnpm db:generate`
antes de lint, typecheck, testes ou build que dependam do contrato. O Prisma 8
executa `prisma contract emit` offline. O script `pnpm db:contract:check`
emite o contrato e usa `git diff --exit-code HEAD` para comparar
`contract.json` e `contract.d.ts` com o commit atual. O `pnpm check`
apenas emite o contrato, permitindo trabalhar em mudanças ainda em revisão.

O `pnpm audit engines` consulta o lockfile para conferir a compatibilidade
com o Node.js e a plataforma do runner. O `pnpm compose:check` valida os
três ambientes com `docker compose config --quiet` e os arquivos
`.env.*.example`, sem iniciar serviços. O CI desativa a instalação automática
do pnpm nessa etapa para executar a instalação congelada no passo seguinte.
Para conferir o arquivo local, use `pnpm compose:check:development`, `pnpm compose:check:staging` ou
`pnpm compose:check:production`.

O CI utiliza `APP_ENV=test`, `NEXT_PUBLIC_APP_ENV=test` e uma URL PostgreSQL
fictícia, sem iniciar um banco. `NODE_ENV=test` é usado nas verificações e
`NODE_ENV=production` no build e no Playwright. A suíte de navegador reutiliza
o build standalone feito no job; a execução local constrói por padrão. Consulte
os [testes da Web](../apps/web/testing-and-workflow.md) para opções de execução.

Os jobs de segurança executam em paralelo com `validate`. A auditoria usa
`pnpm audit:dependencies` sem instalar dependências, a partir do lockfile
(`--config.verifyDepsBeforeRun=false` desativa a instalação automática do pnpm 12).
Consulte [segurança](./security.md) para os critérios bloqueantes, a verificação
periódica e a configuração administrativa do GitHub.

O CI não valida ainda a inicialização da stack Docker, as migrations em um
banco real, backup/restauração integrada ou a segurança das imagens de container.
Não confunda health checks e testes sem banco com essas verificações.

## Auditoria de dependências

Execute `pnpm audit` para o workspace e `pnpm audit --prod` para as
dependências de produção. A imagem de migrations inclui o Prisma CLI e suas
dependências de desenvolvimento. A auditoria completa cobre essa cadeia.

O pnpm aplica o patch de `@mapbox/node-pre-gyp@2.0.3` durante a instalação.
Ele adapta a criação e a extração de arquivos ao `tar` 8, que usa Promises
e recebe o stream na opção `input`. Mantenha o arquivo em `patches/` junto
com `pnpm-workspace.yaml` e `pnpm-lock.yaml` na revisão e no contexto Docker.

Ao atualizar os consumidores das versões fixadas em `overrides`, confira as
faixas declaradas. Quando a cadeia do Prisma dispensar o patch, remova-o
junto com o override de `tar`. Regenere o lockfile pelo pnpm e repita as
duas auditorias, a instalação congelada, os testes e o build de migrations.

## Referências oficiais

- [GitHub Actions: segurança](https://docs.github.com/en/actions/reference/security/secure-use)
- [GitHub Actions: concorrência](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)
- [actionlint](https://github.com/rhysd/actionlint/releases/tag/v1.7.12)
- [Turborepo: tarefas](https://turborepo.dev/docs/crafting-your-repository/configuring-tasks)
- [Playwright: web server](https://playwright.dev/docs/test-webserver)
- [pnpm: overrides](https://pnpm.io/settings#overrides)
- [pnpm: patch](https://pnpm.io/cli/patch)
- [tar: migração da versão 7](https://github.com/isaacs/node-tar/blob/v8.2.3/README.md#migration-from-version-7)
- [pnpm: instalação](https://pnpm.io/installation)
- [pnpm: action-setup](https://github.com/pnpm/action-setup)
- [Next.js: output standalone](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)
