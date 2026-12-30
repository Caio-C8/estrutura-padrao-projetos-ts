# Roadmap - Modernização da stack

**Status:** em andamento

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
| STACK-3 | Atualizar NestJS, TypeScript e contratos; adaptar API.                    | STACK-2      | Planejada |
| STACK-4 | Atualizar Next.js, React e bibliotecas da Web.                            | STACK-3      | Planejada |
| STACK-5 | Atualizar e validar ferramentas de qualidade e testes.                    | STACK-4      | Planejada |
| STACK-6 | Tratar vulnerabilidades transitivas remanescentes.                        | STACK-5      | Planejada |
| STACK-7 | Validar integração completa, documentação e preparar nova versão.         | STACK-6      | Planejada |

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

## Critérios de conclusão

- [ ] Fases entregues e verificadas individualmente.
- [ ] Vulnerabilidades remanescentes tratadas ou justificadas.
- [ ] Documentação permanente atualizada e nova versão preparada.
