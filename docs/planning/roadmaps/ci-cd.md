# Roadmap — CI/CD da base

**Status:** em andamento

## Contexto e objetivo

Evoluir o CI existente para validar código, segurança, imagens e infraestrutura
e preparar a entrega de artefatos imutáveis e recuperação operacional. A base
não deve incorporar domínios fictícios nem depender de servidores ou credenciais
de projetos derivados. As próximas fases são iniciadas após confirmação do usuário.

## Referências

- [CI/CD](../../ci-cd/README.md)
- [Ambientes](../../environments.md)
- [Backup e restauração](../../backup-and-restore.md)
- [Performance de operação e build](../../performance/operations-and-build.md)

## Entregas

| ID      | Entrega                                                                   | Dependências | Status                                       |
| ------- | ------------------------------------------------------------------------- | ------------ | -------------------------------------------- |
| CI-CD-1 | Consolidar checks, actionlint, concorrência, versões e CI Gate.           | Nenhuma      | Concluída                                    |
| CI-CD-2 | Gitleaks, auditoria, Dependabot, segurança periódica e proteção da main.  | CI-CD-1      | Implementada, aguardando validação no GitHub |
| CI-CD-3 | Compose de CI, PostgreSQL isolado, migrations, integração, smoke e Trivy. | CI-CD-2      | Planejada                                    |
| CI-CD-4 | Testar recuperação real e preservar relatórios e evidências de testes.    | CI-CD-3      | Planejada                                    |
| CI-CD-5 | Preparar build independente do ambiente, release e publicação no GHCR.    | CI-CD-4      | Planejada                                    |
| CI-CD-6 | Preparar promoção de imagens, deploy, smoke pós-deploy e rollback.        | CI-CD-5      | Planejada                                    |
| CI-CD-7 | Avaliar SAST, SBOM, provenance, reutilização e otimizações mensuráveis.   | CI-CD-6      | Planejada                                    |

## CI-CD-1 — resultado e próximo passo

- Steps individuais no CI preservam `pnpm check` como atalho local.
- Geração do Prisma separada do typecheck; cache revisto e build standalone
  reutilizado no Playwright, com verificação de assets.
- Actions fixadas por SHA; actionlint com checksum, concorrência por ref e
  agregação dos resultados obrigatórios no `ci-gate`.
- Instalação congelada, actionlint 1.7.12, formatação, geração, lint, typecheck,
  testes de packages (80), testes de backup (4), build e Playwright (6) passaram
  localmente com Node 24.19.0 e pnpm 11.19.0.
- O workflow no GitHub Actions passou na execução #37, após o merge do PR #1.

## CI-CD-2 — resultado e pendências

- Gitleaks 8.30.1 com checksum fixado; `secrets` e `dependencies` são jobs
  independentes no CI, ambos obrigatórios no `ci-gate`. Workflow `Security`
  semanal/manual e configuração semanal do Dependabot implementados.
- Instalação congelada, `pnpm check`, actionlint e sintaxe do script passaram.
  Gitleaks não encontrou segredos em 80 commits alcançáveis pela `main` e
  em 82 commits nas refs locais; em um Git descartável, detectou o segredo
  sintético removido em commit posterior.
- Em 30/12/2026, a auditoria identificou 125 vulnerabilidades, das quais 48
  altas e 10 críticas. A [modernização da stack](./modernizacao-stack.md)
  corrigiu os achados no PR #3, mesclado na `main` em `24f6e05`. A correção
  incluiu atualizações, três overrides e o patch de `@mapbox/node-pre-gyp`.
- Após o rebase em `956f1a6`, com Node.js 26.15.1 e pnpm 12.31.0, as
  auditorias completa, de produção e bloqueante retornaram zero achados
  em cópia limpa sem `node_modules`. O bloqueio de altos e críticos
  continua valendo para todo o workspace, sem exceções.
- O ruleset ativo da `main` exige `ci-gate`, PR, assinatura, histórico linear
  e resolução de conversas. Também bloqueia exclusão e force push.
- Pendências da fase 2: validar o CI no PR e, após o merge, conferir o
  primeiro ciclo do Dependabot, as opções administrativas de segurança
  e a execução do workflow `Security` semanal ou manual.

## Critérios de conclusão

- [ ] CI valida código, segurança, imagens e infraestrutura real descartável.
- [ ] Release publica imagens verificadas e identificadas por digest.
- [ ] Deploy e rollback são preparados sem acoplar a base à infraestrutura real.
- [ ] Documentação permanente atualizada e limites de cada projeto registrados.
