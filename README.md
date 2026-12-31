# Project Starter

Base para iniciar produtos com múltiplas aplicações em um único monorepo. A
estrutura reúne aplicação web, API, PostgreSQL/Prisma e pacotes compartilhados.
A branch `main` contém somente a estrutura reutilizável; o exemplo didático de
Produto permanece preservado em uma tag versionada.

## Tecnologias incluídas

- pnpm 12 workspaces e Turborepo 2 para orquestrar o monorepo;
- Next.js 16 e React 19 em `apps/web`;
- NestJS 12 em `apps/api`;
- PostgreSQL 19 e Prisma ORM 8 em `packages/database`;
- ESLint 10 e TypeScript 6 com configurações em `packages/config`;
- contratos TypeScript e Zod 4 em `packages/contracts`;
- utilitários agnósticos em `packages/utils`;
- Docker Compose separado para desenvolvimento, homologação (`staging`) e produção;
- Vitest 5 na API e na Web, Supertest para HTTP e Playwright para o navegador;
- CI com lint, tipos, testes, formatação e build;
- backup lógico do PostgreSQL no host, com cópia opcional de uploads.

## Estrutura

```text
.
├── apps/
│   ├── api/                 # API NestJS
│   └── web/                 # aplicação Next.js
├── packages/
│   ├── config/              # ESLint e TypeScript compartilhados
│   ├── database/            # Prisma, migrations e cliente do banco
│   ├── contracts/           # contratos compartilhados
│   └── utils/               # funções sem dependência de framework
├── docker/                  # imagens de produção
├── docs/                    # guias permanentes e planejamento
├── compose.yaml             # serviços comuns
├── compose.development.yaml # ajustes de desenvolvimento
├── compose.staging.yaml     # ajustes de homologação
└── compose.production.yaml  # ajustes de produção
```

Qualquer diretório adicionado diretamente em `apps/*` ou `packages/*` é descoberto automaticamente pelo workspace. Consulte [como adicionar apps](docs/adding-apps.md) antes de criar um novo web, worker ou mobile.

## Reutilização e exemplo versionado

A branch `main` destinada ao GitHub Template deve conter somente a base limpa.
O exemplo completo de Produto deve ser preservado em tags anotadas como
`exemplo-produto-v1.0.0`; essas tags permanecem no repositório de origem, mas
não entram no código nem no histórico dos projetos gerados pelo template.

Para consultar a política de manutenção ou publicar uma nova versão do exemplo,
siga o guia de
[manutenção da base e versionamento do exemplo](docs/template-and-example.md).
O guia também aponta as integrações preservadas entre Web, API e banco.

## Pré-requisitos

| Ferramenta                | Versão          | Uso no projeto                                                         | Instalação                                                                                                                         |
| ------------------------- | --------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Git                       | atual suportada | Clonar o repositório e versionar as alterações                         | [Downloads oficiais](https://git-scm.com/downloads/)                                                                               |
| NVM                       | atual suportada | Instalar e alternar a versão fixada do Node.js                         | [Windows](https://docs.nvm-windows.com/install/installers/) · [macOS/Linux](https://github.com/nvm-sh/nvm#installing-and-updating) |
| Node.js                   | 26.15.1         | Executar pnpm, scripts, API e aplicação web localmente                 | Instale pelo NVM ou use o [download oficial da versão 26.15.1](https://nodejs.org/download/release/v26.15.1/)                      |
| pnpm                      | 12.31.0         | Instalar dependências e executar o monorepo                            | Instale a versão fixada pelo npm; consulte a [documentação do pnpm](https://pnpm.io/installation)                                  |
| Docker com Docker Compose | atual suportada | Executar o PostgreSQL e, opcionalmente, toda a aplicação em containers | [Docker Desktop](https://docs.docker.com/desktop/) · [Docker Engine e Compose](https://docs.docker.com/compose/install/)           |

O NVM é recomendado, mas não obrigatório: use o gerenciador correspondente ao seu sistema operacional ou instale diretamente a versão exata do Node.js. No Windows, NVM for Windows e `nvm-sh` são ferramentas diferentes; use NVM for Windows fora do WSL e `nvm-sh` dentro do WSL, macOS ou Linux. Depois de instalar uma ferramenta que altera o `PATH`, feche e reabra o terminal ou o VS Code.

O Docker Desktop já inclui Docker Engine e Docker Compose. Não é necessário instalar PostgreSQL ou Prisma separadamente: o PostgreSQL 19.0 é iniciado pelo Docker Compose e o Prisma ORM 8 é instalado como dependência do workspace.

**Atenção se já utilizava PostgreSQL 17:** o Compose mantém o nome lógico `database_data`, mas o PostgreSQL 19 usa outro layout de dados. Não há migração automática. Consulte [a atualização de versão major do banco](docs/backup-and-restore.md#atualização-major-do-postgresql) antes de iniciar um ambiente que contenha dados importantes.

As versões são fixadas em `.nvmrc`, `package.json`, Docker e CI. Em uma máquina nova ou depois de trocar a versão do Node, prepare o ambiente com:

```powershell
nvm install 26.15.1
nvm use 26.15.1
npm install --global pnpm@12.31.0
node --version
pnpm --version
docker --version
docker compose version
git --version
```

O Corepack não é mais distribuído junto ao Node.js 26. A instalação do pnpm pelo npm funciona sem ele e utiliza o executável nativo da linha 12. No Windows, se `pnpm --version` mostrar outra versão, use `where.exe pnpm` para identificar instalações concorrentes no `PATH`, ajuste a instalação ativa e reabra o terminal. Não altere a versão fixada pelo projeto apenas para coincidir com uma instalação global antiga.

## Desenvolvimento local

1. Crie o arquivo local de ambiente:

   ```powershell
   Copy-Item .env.development.example .env.development
   ```

   Em Bash, use `cp .env.development.example .env.development`.

2. Instale as dependências:

   ```bash
   pnpm install --frozen-lockfile
   ```

3. Inicie somente o PostgreSQL:

   ```bash
   pnpm compose:check:development
   pnpm infra:development:up
   ```

4. Com o banco saudável, emita o contrato do Prisma ORM 8 e aplique a migration inicial (a base não possui tabelas de domínio):

   ```bash
   pnpm db:generate
   pnpm db:migrate:development
   pnpm db:verify:development
   ```

   Para adicionar ou alterar modelos, siga o [fluxo de evolução do banco](docs/database-workflow.md), que detalha planejamento, revisão, migrations e deploy nos três ambientes.

5. Inicie web e API com hot reload:

   ```bash
   pnpm dev
   ```

- Web: <http://localhost:3000>
- API: <http://localhost:3001/api/health>
- Proxy web para API: <http://localhost:3000/api/backend/health>

Também é possível executar tudo em containers com `pnpm stack:development:up`.

Para criar ou restaurar backups, consulte o guia de
[backup e restauração](docs/backup-and-restore.md).

## Homologação

`staging` é o nome técnico adotado para o ambiente de homologação.

```powershell
Copy-Item .env.staging.example .env.staging
```

Troque as credenciais no arquivo criado. O template usa `localhost:3100` para
permitir a execução simultânea com desenvolvimento. Depois execute:

```bash
pnpm compose:check:staging
pnpm stack:staging:up
```

Para atualizar um ambiente existente, siga o [procedimento de deploy do banco](docs/database-workflow.md#homologação-staging) antes de subir a stack.

Para encerrar:

```bash
pnpm stack:staging:down
```

## Produção

```powershell
Copy-Item .env.production.example .env.production
```

Para teste local simultâneo, o template usa `localhost:3200`. Preencha segredos
fortes e valide a configuração:

```bash
pnpm compose:check:production
pnpm stack:production:up
```

Para atualizar um ambiente existente, siga o [procedimento de deploy em produção](docs/database-workflow.md#produção).

Por padrão, as portas de produção são publicadas em `127.0.0.1`. Coloque Caddy, Nginx, Traefik, um ingress ou a plataforma de hospedagem na frente dos containers para TLS e domínio público.

Ao fazer um deploy real, substitua `WEB_URL` e `CORS_ORIGINS` pelo domínio HTTPS
público. Consulte a [lógica de portas e isolamento dos ambientes](docs/environments.md).

## Comandos principais

| Comando                               | Finalidade                                                                       |
| ------------------------------------- | -------------------------------------------------------------------------------- |
| `pnpm dev`                            | Executa todos os apps que têm script `dev`                                       |
| `pnpm dev:web` / `pnpm dev:api`       | Executa apenas um app                                                            |
| `pnpm check`                          | Emite o contrato Prisma, valida formato, lint, tipos e testes (incluindo backup) |
| `pnpm build:staging`                  | Build local com variáveis de homologação                                         |
| `pnpm build:production`               | Build local com variáveis de produção                                            |
| `pnpm compose:check`                  | Valida os três arquivos Compose com as variáveis dos exemplos                    |
| `pnpm infra:development:up`           | Inicia o PostgreSQL e aguarda o health check                                     |
| `pnpm db:contract:check`              | Emite o contrato Prisma e compara os artefatos com o commit atual                |
| `pnpm db:migrate:plan --name nome`    | Planeja uma migration para revisão, sem modificar o banco                        |
| `pnpm db:migrate:show <pasta>`        | Exibe as operações e o SQL de uma migration                                      |
| `pnpm db:migrate:dry-run:development` | Mostra as migrations pendentes em desenvolvimento                                |
| `pnpm db:migrate:development`         | Aplica migrations revisadas em desenvolvimento                                   |
| `pnpm db:migrate:staging`             | Aplica e verifica migrations no container do serviço `migrate`                   |
| `pnpm db:migrate:production`          | Aplica e verifica migrations no container do serviço `migrate`                   |
| `pnpm db:verify:development`          | Confere a assinatura e o schema do banco de desenvolvimento                      |
| `pnpm db:studio`                      | Abre o Prisma Studio no ambiente local                                           |
| `pnpm stack:staging:status`           | Lista os serviços, incluindo a migration concluída                               |
| `pnpm stack:staging:health`           | Confere os endpoints de saúde da API e da Web                                    |
| `pnpm test:e2e`                       | Executa os testes Playwright da Web                                              |
| `pnpm format`                         | Formata arquivos suportados                                                      |

## Validação local

Para conferir o template após uma instalação limpa, execute os comandos
abaixo. Os testes automatizados usam uma URL fictícia e dispensam um banco
ativo. A validação das migrations usa o PostgreSQL do ambiente escolhido.

```bash
pnpm audit
pnpm audit --prod
pnpm audit engines
pnpm compose:check
pnpm check
pnpm db:contract:check
pnpm build
pnpm test:e2e:install
pnpm test:e2e
```

O `pnpm db:contract:check` compara os artefatos com o commit atual.
O Playwright constrói a Web por padrão. Para reutilizar o build anterior,
defina `PLAYWRIGHT_SKIP_BUILD=1` no ambiente do processo de teste. Veja
o [guia de CI](docs/ci-cd/ci.md) e os [testes da Web](docs/apps/web/testing-and-workflow.md).

## Regras para manter a base reutilizável

Em staging e produção, use o serviço Compose `migrate` no deploy padrão: o
banco não tem porta publicada no host. Consulte o [fluxo de evolução do banco](docs/database-workflow.md).

- Não coloque regra de negócio em `packages/config`, `contracts` ou `utils`.
- Uma aplicação não deve importar arquivos internos de outra aplicação.
- Compartilhe contratos estáveis por pacotes, usando dependências `workspace:*`.
- Planeje e revise migrations somente em desenvolvimento; staging e produção aplicam as migrations versionadas com `prisma db migrate --no-advance-ref`.
- Não versione `.env.development`, `.env.staging` ou `.env.production`.
- Trate imagens Docker como artefatos imutáveis e use `IMAGE_TAG` por versão/commit.

Mais detalhes estão em [arquitetura](docs/architecture.md),
[contratos compartilhados](docs/contracts/README.md) e
[ambientes](docs/environments.md) e [CI/CD](docs/ci-cd/README.md). Consulte também o
[índice completo da documentação](docs/README.md).
