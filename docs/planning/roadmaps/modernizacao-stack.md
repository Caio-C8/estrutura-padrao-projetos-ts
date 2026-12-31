# Roadmap - Modernização da stack

**Status:** validação local concluída. Candidata preparada para revisão.

## Contexto e objetivo

Modernizar a base reutilizável para novos projetos, priorizando versões
estáveis recentes e compatíveis, correções de segurança e linhas suportadas.
Atualizações major podem exigir adaptações nos apps, packages e infraestrutura;
a tag `exemplo-produto-v1.0.0` permanece imutável. Uma nova versão do exemplo
será preparada posteriormente, conforme o guia de manutenção da base.

Cada fase é uma entrega independente. A fase seguinte só começa após a
confirmação do usuário. O roadmap de CI/CD mantém seu próprio escopo.

## Referências

- [Manutenção da base e do exemplo](../../template-and-example.md)
- [Integração contínua](../../ci-cd/ci.md)
- [Performance de operação e build](../../performance/operations-and-build.md)
- [Versionamento semântico](https://semver.org/lang/pt-BR/)

## Entregas

| ID      | Entrega                                                                   | Dependências | Status    |
| ------- | ------------------------------------------------------------------------- | ------------ | --------- |
| STACK-1 | Atualizar runtime Node.js, pnpm, tipos Node e infraestrutura de execução. | Nenhuma      | Concluída |
| STACK-2 | Atualizar PostgreSQL e Prisma; validar migrations e recuperação.          | STACK-1      | Concluída |
| STACK-3 | Atualizar NestJS, TypeScript e contratos; adaptar API.                    | STACK-2      | Concluída |
| STACK-4 | Atualizar Next.js, React e bibliotecas da Web.                            | STACK-3      | Concluída |
| STACK-5 | Atualizar e validar ferramentas de qualidade e testes.                    | STACK-4      | Concluída |
| STACK-6 | Tratar vulnerabilidades transitivas remanescentes.                        | STACK-5      | Concluída |
| STACK-7 | Validar integração completa, documentação e preparar nova versão.         | STACK-6      | Concluída |

## STACK-1 - Escopo autorizado

- Node.js `26.15.1` LTS, pnpm `12.31.0` e `@types/node` da linha 26.
- Preservar a instalação congelada e os pins das actions; o CI já lê as versões
  de `.nvmrc` e `packageManager`.
- Substituir o Corepack nos Dockerfiles e no guia de instalação por pnpm fixado
  pelo npm, sem alterar o PostgreSQL nem o Prisma nesta fase.
- Regenerar o lockfile de forma restrita, preservando versões alheias ao escopo.
- Validar instalação, `pnpm check`, build, Playwright e Docker quando disponíveis.

### Validações realizadas

- Instalação limpa com `pnpm install --frozen-lockfile`: aprovada.
- `pnpm check` (geração Prisma, lint, typecheck, testes e formatação): aprovado.
- `pnpm build` da API e Web: aprovado.
- Playwright (Chromium): 6 testes aprovados.
- Docker Compose: configuração de development, staging e production válida.
- Builds Docker dos targets de migration, API e Web: aprovados.
- Não foram executadas migrations contra banco nem alterados volumes ou dados;
  o CI remoto e a integração com banco ainda precisam ser validados.

### Ressalva de compatibilidade

O Prisma 7.8.0 ainda declara suporte às linhas 20, 22 e 24 do Node.js e emite
um aviso de versão na instalação com Node.js 26. A geração do cliente e os
builds funcionaram nos testes, mas isso não substitui suporte oficial. O
[Prisma 8](https://www.prisma.io/docs/orm/supported-versions) inclui o Node.js
26 entre as versões suportadas, ao contrário dos [requisitos do Prisma 7](https://www.prisma.io/docs/orm/v7/reference/system-requirements).
A STACK-2 resolveu a incompatibilidade ao migrar para o Prisma ORM 8.0.1 e
validar a combinação com o Node.js 26.15.1.

## STACK-2 - PostgreSQL e Prisma

- PostgreSQL `17-alpine` → `19.0-alpine`, mantendo o nome lógico genérico
  `database_data` e a montagem em `/var/lib/postgresql`. A migração de
  volumes físicos entre versões major é específica de cada projeto.
  O guia de [evolução do banco](../../database-workflow.md) e o de
  [backup e restauração](../../backup-and-restore.md) registram os procedimentos.
- Prisma ORM `7.8.0` → `8.0.1`: substituição dos packages antigos pelo
  cliente PostgreSQL e packages da plataforma ORM 8; uso do contrato nativo
  `contract.prisma` e da migration inicial sem modelos de domínio.
- `pg` e `@types/pg` → `8.23.1`; `temporal-polyfill` `1.0.9` como peer
  exigido pelo ORM. O mínimo de TypeScript do package passa a `5.9.3`,
  versão já instalada anteriormente. Prisma CLI e bibliotecas devem ser
  atualizados em conjunto.
- A etapa de emissão do contrato é offline e verifica os artefatos no CI.
  O deploy aplica migrations e verifica a assinatura/schema antes de liberar
  a API. A base continua sem dependência obrigatória de banco no health check.
- [Versões PostgreSQL suportadas](https://www.postgresql.org/support/versioning/),
  [Prisma 8: requisitos](https://www.prisma.io/docs/orm/supported-versions),
  [capabilities PostgreSQL](https://www.prisma.io/docs/orm/contract-authoring/capabilities).

### Validações realizadas

- Instalação congelada, emissão determinística, `pnpm check`, `pnpm build`
  e Playwright (6/6): aprovados. O primeiro teste Web falhou de forma
  intermitente na resolução do tsconfig; as duas reexecuções passaram.
- Migration inicial, assinatura, verificação, nova migration com model
  fictício, CRUD tipado, reaplicação idempotente, seed e ciclo de vida do
  `DatabaseModule` com conexão real: aprovados em bancos isolados.
- Backup lógico PostgreSQL 17.12, verificação de checksums e restauração
  PostgreSQL 19.0 bem-sucedidos, com conferência do registro restaurado.
- Compose dos três ambientes, builds das imagens e inicialização completa
  de db, migrate, API e Web em projeto descartável: aprovados.
- Auditoria de 30/12/2026 continua sinalizando problemas (11 low, 66 moderate,
  65 high e 10 critical, conforme a contagem do pnpm). Há transitivas também
  no Prisma CLI, como `cross-spawn` e `vite`. Tratar nas fases de dependências
  e na STACK-6; não considerar esta combinação pronta para uma nova tag só
  por ter passado nos testes. O workflow remoto ainda não foi executado.
- Comparação com o lockfile da STACK-1 (7 low, 60 moderate, 48 high e 10
  critical): 33 novos advisories de `tar` e 6 advisories removidos. A cadeia
  `prisma` → `@prisma/compute-sdk` → `@vercel/nft` →
  `@mapbox/node-pre-gyp@2.0.3` exige `tar` na linha 7 (resolvido em `7.5.24`).
  As correções requerem a linha 8; a última versão estável consultada foi
  `8.2.3`. A versão estável de `node-pre-gyp` ainda exige `^7.4.0`. Não foi
  forçado override major fora da faixa declarada. `pnpm audit --prod` não
  sinalizou `tar`, mas o container de migrations usa o CLI: a pendência deve
  ser resolvida antes da nova tag, mesmo sendo uma dependência de tooling.
- A emissão no container Linux produziu hashes idênticos aos artefatos
  emitidos no Windows.
- Os containers e volumes de teste foram descartados. Dados e volumes
  originais não foram acessados ou modificados.
- Ajuste posterior: nome lógico `database_data` validado nos três ambientes,
  com o volume físico isolado por projeto. Em um novo projeto Docker
  descartável, a pré-visualização, aplicação da migration inicial,
  verificação e nova pré-visualização sem pendências foram aprovadas
  usando PostgreSQL 19 e a imagem de migration já construída na STACK-2.
  Somente os recursos desse teste foram descartados.

## STACK-3 - NestJS, TypeScript e contratos

- NestJS Common, Core, Testing e Platform Express passaram de `11.1.28` para
  `12.8.0`. Config passou de `4.0.4` para `12.1.2` e o CLI de `11.0.24` para
  `12.1.0`. A API mantém a validação de ambiente com Zod e o callback
  `validate`. RxJS `7.8.2` e `reflect-metadata` `0.2.2` continuam compatíveis.
- TypeScript `5.9.3` → `6.0.3` nos seis projetos. A linha 6 atende ao CLI,
  ao `typescript-eslint` `8.63.0` (limite inferior a 6.1) e ao `ts-jest`
  `29.4.11` (limite inferior a 7). Reavaliar a linha 7 na STACK-5.
- Zod `4.5.4` → `4.6.7` na API, na Web e em `@repo/contracts`.
  `nestjs-zod` passou de `5.5.0` para `5.7.0`. Os testes confirmaram os
  contratos de paginação, respostas e erros. O pacote de contratos segue
  independente de `@repo/database`.
- O [guia de migração do NestJS](https://docs.nestjs.com/migration-guide)
  recomenda Rspack. A API usa `@rspack/core` `2.4.0` com verificação de tipos
  pelo CLI. O bundle CommonJS incorpora `@repo/*` e o Node.js 26 carrega
  o NestJS em ESM. O Jest 30.4.2 precisou de `--experimental-vm-modules` para
  executar os testes. A flag se aplica somente ao script de testes da API.
- `@nestjs/schematics` foi fixado em `12.0.17` dentro da faixa do CLI.
  A versão `12.1.0` traz Angular DevKit `22.3.0`, que exige `chokidar` 6
  quando presente. O CLI instala `chokidar` 5. A versão escolhida usa
  Angular DevKit `22.2.7`, igual ao CLI. Revisar o pin na próxima atualização.

### Validações e pendências

- Node.js `26.15.1` e pnpm `12.31.0`. Instalação com `--frozen-lockfile`
  e `--strict-peer-dependencies`, `pnpm check` e `pnpm build` aprovados.
  Passaram 37 testes da API, 17 de contratos, 26 da Web, 2 do banco e 4 de
  backup. Os 37 testes da API passaram novamente após a atualização transitiva.
- Os seis testes Playwright passaram após instalar o Chromium exigido pela
  suíte. A primeira execução passou nos dois testes HTTP e falhou nos quatro
  testes que precisavam do navegador.
- Builds Docker da API e da Web aprovados. Em container isolado, a API
  retornou 200 em `/api/health` e 404 em rota inexistente, com o mesmo ID no
  corpo do erro e no cabeçalho. O CI remoto permanece pendente.
- Auditoria de 31/12/2026 antes da fase (low/moderate/high/critical)
  12/67/67/10. Após a fase, 11/63/56/10 no workspace e 3/40/25/7 com
  `--prod`. A auditoria de produção não apontou caminhos via NestJS.
- O pnpm resolveu `body-parser` `2.4.0` para Express `5.3.0` da API e
  `fast-uri` `3.1.9` para o DevKit dentro das faixas aceitas. A cadeia
  `shadcn` → `@modelcontextprotocol/sdk` ainda traz Zod 3 e Express
  `5.2.1` com `body-parser` `2.3.0`. Revisar na STACK-4.
- O CLI fixa `minimatch` `11.0.10`, com alertas de severidade baixa e
  moderada. Acompanhar a atualização do CLI e tratar as transitivas restantes
  na STACK-6, incluindo `tar` da STACK-2. A nova tag depende dessa revisão.

## STACK-4 - Next.js, React e bibliotecas da Web

- Next.js e `eslint-config-next` passaram de `16.2.11` para `16.5.3`.
  O [guia do Next.js 16](https://nextjs.org/docs/app/guides/upgrading/version-16)
  prevê o uso explícito de `--webpack`. A Web mantém essa opção no
  desenvolvimento e no build, com saída `standalone`.
- React e React DOM passaram de `19.2.4` para `19.3.1`. Os tipos de React
  passaram de `19.2.17` para `19.3.4` e os de React DOM de `19.2.3` para
  `19.3.0`. A instalação estrita confirmou a compatibilidade das dependências.
- `shadcn` `4.21.1` → `4.24.1`, `radix-ui` `1.6.7` → `1.10.1`,
  `cn` `0.4.0` → `0.5.2` e `tw-animate-css` `1.4.0` → `1.5.0`.
  Tailwind CSS e seu plugin PostCSS passaram de `4.3.3` para `4.3.5`.
  PostCSS passou de `8.5.28` para `8.5.35`.
- `lucide-react` passou de `1.49.0` para `1.97.0`. A versão `1.98.0`
  foi publicada em 31/12/2026 e ainda exigia uma exceção à idade mínima
  do pnpm. A resolução respeita a política vigente. `next-themes` `0.4.6`,
  `sonner` `2.0.8`, `class-variance-authority` `0.7.1` e Zod `4.6.7`
  já estavam nas versões estáveis mais recentes.
- O `shadcn` passou a usar `@modelcontextprotocol/server`. O lockfile
  deixou de incluir Zod 3 e a cadeia antiga do SDK com Express `5.2.1`.
  O pnpm atualizou as transitivas da Web dentro das faixas aceitas,
  incluindo `cross-spawn`, `systeminformation` e `source-map-js`.

### Validações e pendências

- Instalação congelada com verificação estrita de peers aprovada. A CLI
  do `shadcn` e os imports de CSS foram verificados. O build Docker da Web
  gerou a home estática e a rota dinâmica `/api/health`.
- `pnpm check`, `pnpm build` e os seis testes Playwright passaram. Em
  Chromium, com CPU e rede limitadas, a home apresentou o título esperado,
  sem rolagem horizontal e com foco nos dois links de health na ordem
  prevista, em larguras de 390 e 1280 pixels.
- Em rede Docker descartável, a Web foi testada com a imagem da API da
  STACK-3. A primeira consulta ao proxy retornou 500 durante a inicialização.
  Após aguardar a API, a home, os dois health checks, o ID da requisição,
  a CSP e os nove arquivos JS e CSS da home passaram na verificação.
  Os containers e a rede foram removidos.
- Auditoria de 31/12/2026 (low/moderate/high/critical) passou de
  11/63/56/10 para 8/30/38/4 no workspace. Com `--prod`, passou de
  3/40/25/7 para 0/3/5/0. Os alertas de produção restantes envolvem
  `@repo/config` e `@repo/database`. A auditoria não apontou caminhos
  de produção via `apps/web`.
- Na STACK-5, revisar a cadeia de ESLint, Vitest e jsdom, incluindo
  `js-yaml`, `brace-expansion`, `vite`, `undici` e `parse5`.
  A STACK-6 cobre as transitivas remanescentes. O CI remoto segue pendente.

## STACK-5 - Qualidade e testes

- ESLint `9.39.4` → `10.17.0`, `@eslint/js` `9.39.4` → `10.0.1`,
  `typescript-eslint` `8.63.0` → `8.79.0` e `globals` `16.5.0` → `17.15.1`.
  A [linha 9 encerrou o suporte](https://eslint.org/version-support/).
  A configuração compartilhada usa `defineConfig` e mantém TypeScript
  `6.0.3`. O TypeScript `7.1.2` excede os limites do `typescript-eslint`
  e do `ts-jest`, respectivamente abaixo de 6.1 e de 7.
- A Web usa diretamente `@next/eslint-plugin-next` `16.5.3` com Core Web
  Vitals. O `eslint-config-next` dependia de plugins de React, imports e
  acessibilidade com suporte até ESLint 9. A nova configuração usa
  `@eslint-react/eslint-plugin` `5.30.10`, `eslint-plugin-react-hooks`
  `7.1.1`, `eslint-plugin-import-x` `4.20.5` e `eslint-plugin-jsx-a11y-x`
  `0.2.1`. O plugin de hooks verifica regras e dependências sem duplicar
  esses dois diagnósticos. O `FieldError` usa a mensagem única como chave.
- Jest `30.4.2` → `30.5.2`, `ts-jest` `29.4.11` → `29.4.16`,
  Supertest `7.2.2` → `7.3.2` e `@types/supertest` `6.0.3` → `7.2.1`.
  A execução direta do Jest falhou ao carregar os módulos ESM do NestJS.
  O script da API mantém `--experimental-vm-modules`. O pnpm bloqueia
  o build local de `@parcel/watcher` e usa o binário pré-compilado.
- Vitest `5.0.3` → `5.1.2`, Vite `8.3.2` → `8.4.6`,
  `@vitejs/plugin-react` `6.1.1` → `6.4.0`, jsdom `30.1.2` → `31.3.0`,
  Playwright `1.64.0` → `1.66.1` e `@axe-core/playwright` `4.13.0` →
  `4.14.1`. React Testing Library e DOM Testing Library seguem em
  `16.3.3` e `10.4.2`.
- Prettier `3.9.5` → `3.10.3`, tsx `4.23.0` → `4.23.18` e Turborepo
  `2.10.4` → `2.11.18`. A versão `2.11.19` do Turbo foi publicada no dia
  da validação e ainda estava dentro da janela de idade mínima do pnpm.

### Validações e pendências

- Instalação congelada com peers estritos e `pnpm check` aprovados.
  O actionlint `1.7.12` validou os workflows em container Linux após
  verificação do SHA-256 fixado pelo CI. O CI remoto segue pendente.
- `pnpm build` aprovado na API e na Web. Passaram 86 testes do projeto
  e seis testes Playwright com Chromium, incluindo acessibilidade e CSP.
- A verificação do ESLint confirmou 22 regras do Next.js e 16 de hooks.
  Uma amostra em memória detectou hook condicional e imagem sem texto
  alternativo. O teste de `FieldError` com jsdom confirmou deduplicação,
  reordenação e remoção das mensagens.
- Auditoria de 31/12/2026 (low/moderate/high/critical) passou de
  8/30/38/4 para 7/16/22/0. Com `--prod`, passou de 0/3/5/0 para
  0/0/1/0. O alerta restante de produção é `source-map-js` via Prisma.
  Na STACK-6, revisar também `glob` e `minimatch` via `test-exclude`
  no Jest e as demais transitivas. Evitar overrides fora das faixas aceitas.

## STACK-6 - Vulnerabilidades transitivas

- A [vulnerabilidade de produção no source-map-js](https://github.com/advisories/GHSA-68fv-2mgg-jv7q)
  exigia a versão `1.2.2` ou superior. O pnpm resolveu `1.3.0` para
  `magicast@0.5.5` dentro da faixa `^1.2.1`. A versão `1.2.1` saiu do
  lockfile. A cadeia via `c12` e a cadeia via `@prisma/compute-sdk` usam
  a mesma resolução.
- `glob` `10.5.0`, `13.0.7` e `14.0.9` passaram para `15.0.20`
  nos consumidores do Jest, `test-exclude` e `@vercel/nft`.
  `minimatch` `9.0.9`, `10.2.6` e `11.0.10` deram lugar a `11.0.31`.
  O Nest CLI fixa `11.0.10`. Os overrides são específicos para cada
  consumidor e versão, pois as faixas anteriores excluíam as correções.
- `tar` `7.5.24` → `8.2.3` na cadeia Prisma CLI → `@prisma/compute-sdk`
  → `@vercel/nft` → `@mapbox/node-pre-gyp`. A versão estável `2.0.3`
  do último pacote exige `tar` `^7.4.0`. O
  [patch local](../../../patches/@mapbox__node-pre-gyp@2.0.3.patch)
  adapta a criação e a extração de arquivos à
  [API do tar 8](https://github.com/isaacs/node-tar/blob/v8.2.3/README.md#migration-from-version-7).
  A extração aguarda a escrita dos arquivos antes de informar sucesso.
- Ao atualizar esses consumidores, revisar as resoluções e o patch conforme
  o [guia de CI](../../ci-cd/ci.md#auditoria-de-dependências). O CI remoto
  permanece pendente.

### Validações realizadas

- Auditorias de 31/12/2026. O workspace passou de 45 para zero alertas
  conhecidos e `pnpm audit --prod` passou de um para zero. A auditoria
  completa inclui as dependências do CLI usado na imagem de migrations.
- Instalação congelada com verificação estrita, `pnpm check`, `pnpm build`
  e 86 testes do projeto aprovados. A API passou também nos 37 testes
  com cobertura. Os contratos gerados pelo Prisma coincidiram com os
  artefatos versionados.
- Verificações específicas de `test-exclude` síncrono e assíncrono,
  padrões do Nest CLI e rastreamento de arquivos dinâmicos por
  `@vercel/nft`. No `node-pre-gyp`, a criação do arquivo e a extração
  por arquivo local, HTTP e S3 simulado preservaram o conteúdo. Arquivos
  inválidos foram rejeitados pela extração local e por HTTP.

- Os seis testes Playwright passaram. A imagem Docker de migrations
  contém apenas as versões corrigidas dos quatro pacotes. Os testes de
  arquivos do `node-pre-gyp` passaram no Windows e no Linux da imagem.
- Em PostgreSQL 19.0 descartável, o dry-run identificou a migration
  inicial. A aplicação e a verificação de assinatura e schema passaram.
  A reaplicação e o dry-run final confirmaram que não havia operações
  pendentes. O banco usou armazenamento temporário em memória. Os
  containers e a rede de teste foram removidos.

### Revisão da STACK-6 - Testes da API

A API migrou de Jest e `ts-jest` para Vitest `5.1.2`, com
`@vitest/coverage-v8` `5.1.2`, `unplugin-swc` `2.0.0` e `@swc/core`
`1.16.32`. Os testes HTTP continuam usando Supertest. Os testes unitários
usam `vi` para mocks e spies. O SWC usa os metadados de decorators do
TypeScript e os testes de integração confirmam a injeção do NestJS.

A migração eliminou os cinco overrides de `@jest/reporters`,
`jest-config`, `jest-runtime` e `test-exclude`. Permanecem os três
overrides de `@nestjs/cli`, `@vercel/nft` e `@mapbox/node-pre-gyp`, além
do patch local. O pnpm usa o binário pré-compilado do SWC com o script
de instalação bloqueado. A regra do `@parcel/watcher` saiu junto com o Jest.

A instalação congelada com peers estritos, `pnpm check`, `pnpm build`
e os seis testes Playwright passaram. O Vitest executou os mesmos 37
testes da API, inclusive seis testes HTTP. A cobertura de linhas com
V8 foi de 83,5%. O lockfile ficou sem Jest e `test-exclude`. Tanto
`pnpm audit` quanto `pnpm audit --prod` retornaram zero alertas.

## STACK-7 - Candidata da base reutilizável

A versão proposta para a primeira publicação da base é `starter-v1.0.0`.
O template reúne Node.js `26.15.1`, pnpm `12.31.0`, TypeScript `6.0.3`,
NestJS `12.8.0`, Next.js `16.5.3`, React `19.3.1`, Zod `4.6.7`,
PostgreSQL `19.0`, Prisma `8.0.1`, ESLint `10.17.0`, Vitest `5.1.2`
e Playwright `1.66.1`. A versão dos pacotes privados permanece `0.1.0`.

Para projetos derivados de uma versão anterior, a atualização exige
conferir os requisitos de [runtime](../../../README.md#pré-requisitos),
planejar a [migração de dados do PostgreSQL](../../backup-and-restore.md#atualização-major-do-postgresql)
e revisar o [fluxo de migrations](../../database-workflow.md). O exemplo
de Produto continua em `exemplo-produto-v1.0.0` e tem um ciclo próprio.

### Validação local

- Instalação congelada com verificação estrita de peers em cópia limpa.
  `pnpm check` passou no Windows e em Linux Alpine. O contrato Prisma
  permaneceu idêntico aos arquivos versionados. A API passou em 37 testes,
  a Web em 26, os contratos em 17, o banco em 2 e o backup em 4.
- `pnpm build` passou na API e na Web. Os seis testes Playwright passaram
  com o servidor standalone. O actionlint `1.7.12` validou o workflow
  com o checksum fixado no CI. As auditorias completa e de produção
  retornaram zero alertas em 31/12/2026.
- A imagem de migrations contém os pacotes corrigidos na STACK-6. A
  imagem de execução da API usa um usuário sem privilégios de root e
  dispensa o Prisma CLI, o Nest CLI, o Vitest e o SWC.
- Em desenvolvimento, a migration inicial, a verificação e o seed
  passaram. Um teste isolado inicializou e encerrou o `DatabaseModule`
  conectado ao PostgreSQL. O backup e a restauração recuperaram o valor
  de um registro SQL e os bytes de um upload. A verificação de checksums
  e a nova verificação do contrato passaram.

- Os três projetos Docker Compose funcionaram simultaneamente com bancos,
  redes e volumes isolados. Apenas o desenvolvimento publicou a porta do
  PostgreSQL. Em homologação e produção, o serviço `migrate` aplicou a
  migration inicial. Nos três ambientes, a verificação da assinatura e do
  schema passou e o dry-run final indicou ausência de operações pendentes.
- A API e a Web rodaram com UID 1001 nos três ambientes. A home, os dois
  health checks e o proxy Web → API responderam com o ambiente esperado.
  A rota inexistente retornou 404 com o mesmo ID no corpo e no cabeçalho.
  A validação de CORS aceitou a origem configurada e rejeitou outra origem.
  Os seis testes Playwright passaram em cada ambiente, incluindo assets,
  acessibilidade e CSP.
- Em um quarto projeto descartável, a falha induzida no serviço `migrate`
  impediu a inicialização da API e da Web. Os recursos de teste foram
  removidos após as verificações.

### Preparação da versão

A candidata local reúne os arquivos versionados da base e as revisões de
documentação. O ZIP inclui o patch do pnpm, o lockfile, os exemplos de
ambiente e os artefatos Prisma. A publicação depende da execução do CI
remoto no commit escolhido. A validação local não publicou artefatos no
GitHub nem modificou a tag do exemplo.

## Critérios de conclusão

- [x] Fases entregues e verificadas individualmente.
- [x] Vulnerabilidades remanescentes tratadas ou justificadas.
- [x] Documentação permanente atualizada e nova versão preparada.
