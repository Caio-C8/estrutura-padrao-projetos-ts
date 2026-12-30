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

| ID      | Entrega                                                                   | Dependências | Status              |
| ------- | ------------------------------------------------------------------------- | ------------ | ------------------- |
| CI-CD-1 | Consolidar checks, actionlint, concorrência, versões e CI Gate.           | Nenhuma      | Validada localmente |
| CI-CD-2 | Gitleaks, auditoria, Dependabot, segurança periódica e proteção da main.  | CI-CD-1      | Planejada           |
| CI-CD-3 | Compose de CI, PostgreSQL isolado, migrations, integração, smoke e Trivy. | CI-CD-2      | Planejada           |
| CI-CD-4 | Testar recuperação real e preservar relatórios e evidências de testes.    | CI-CD-3      | Planejada           |
| CI-CD-5 | Preparar build independente do ambiente, release e publicação no GHCR.    | CI-CD-4      | Planejada           |
| CI-CD-6 | Preparar promoção de imagens, deploy, smoke pós-deploy e rollback.        | CI-CD-5      | Planejada           |
| CI-CD-7 | Avaliar SAST, SBOM, provenance, reutilização e otimizações mensuráveis.   | CI-CD-6      | Planejada           |

## CI-CD-1 — resultado e próximo passo

- Steps individuais no CI preservam `pnpm check` como atalho local.
- Geração do Prisma separada do typecheck; cache revisto e build standalone
  reutilizado no Playwright, com verificação de assets.
- Actions fixadas por SHA; actionlint com checksum, concorrência por ref e
  agregação dos resultados obrigatórios no `ci-gate`.
- Instalação congelada, actionlint 1.7.12, formatação, geração, lint, typecheck,
  testes de packages (80), testes de backup (4), build e Playwright (6) passaram
  localmente com Node 24.19.0 e pnpm 11.19.0.
- Falta a primeira execução do workflow alterado no GitHub Actions. Nenhuma
  proteção de branch foi configurada nesta fase. A fase 2 aguarda confirmação.

## Critérios de conclusão

- [ ] CI valida código, segurança, imagens e infraestrutura real descartável.
- [ ] Release publica imagens verificadas e identificadas por digest.
- [ ] Deploy e rollback são preparados sem acoplar a base à infraestrutura real.
- [ ] Documentação permanente atualizada e limites de cada projeto registrados.
