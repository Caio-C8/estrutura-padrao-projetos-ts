# Instruções para agentes

## Antes de alterar

- Inspecione o código, a configuração e os usos existentes da área afetada.
- Preserve mudanças do usuário fora da tarefa; faça alterações pequenas e verificáveis.
- Diferencie o que está implementado do padrão documentado. Não invente semântica de campos, contratos, políticas de segurança ou requisitos de produto. Pergunte quando uma dessas decisões não puder ser inferida com segurança.
- Confirme APIs e recomendações na documentação oficial das versões usadas. Para afirmações incertas, consulte fonte confiável e forneça o link.
- Explique decisões arquiteturais e trade-offs relevantes. Não altere contratos externos silenciosamente.
- Compare propostas com a arquitetura e as versões atuais. Quando houver risco ou complexidade desnecessária, explique o impacto e proponha uma alternativa; peça decisão quando mudar comportamento externo, segurança, custo relevante ou escopo.

## Onde começar

Leia o índice da área e somente os capítulos relacionados à tarefa.

| Tarefa                                                                                    | Entrada e regras adicionais                                                                                           |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Arquitetura, ambientes ou novos apps                                                      | [docs/README.md](docs/README.md)                                                                                      |
| Planejamento, roadmap ou task                                                             | [docs/planning/README.md](docs/planning/README.md)                                                                    |
| Passagem entre agentes                                                                    | [docs/agents/workflow.md](docs/agents/workflow.md)                                                                    |
| Branches e commits                                                                        | [CONTRIBUTING.md](CONTRIBUTING.md) e [skill de versionamento](.agents/skills/versionar-git/SKILL.md)                  |
| Contratos ou consumidores de contratos                                                    | [docs/contracts/README.md](docs/contracts/README.md)                                                                  |
| API                                                                                       | [apps/api/AGENTS.md](apps/api/AGENTS.md) e [docs/apps/api/README.md](docs/apps/api/README.md)                         |
| Web                                                                                       | [apps/web/AGENTS.md](apps/web/AGENTS.md) e [docs/apps/web/README.md](docs/apps/web/README.md)                         |
| Schema, migration ou cliente do banco                                                     | `packages/database/`, [arquitetura](docs/architecture.md) e [performance de banco](docs/performance/database.md)      |
| CI, build ou dependências                                                                 | `.github/workflows/`, `package.json`, `pnpm-lock.yaml` e [operação e build](docs/performance/operations-and-build.md) |
| Chamadas Web → API, autenticação, responses ou cache remoto                               | [docs/integrations/web-api/README.md](docs/integrations/web-api/README.md)                                            |
| Caminhos críticos, banco, listagens, upload, cache, concorrência, build ou infraestrutura | [docs/performance/README.md](docs/performance/README.md) e o capítulo da camada                                       |
| Banco e deploy                                                                            | [docs/architecture.md](docs/architecture.md) e [docs/environments.md](docs/environments.md)                           |
| Backup, restauração ou uploads                                                            | [docs/backup-and-restore.md](docs/backup-and-restore.md)                                                              |

Uma tarefa pode envolver várias áreas; aplique as instruções de todas as áreas afetadas. Consulte a documentação de planejamento apenas quando a tarefa envolver uma entrega registrada ali.

## Regras de contratos

- Para novos contratos runtime, use Zod 4; derive tipos do schema e diferencie `z.input` de `z.output` quando houver transformação.
- Valide dados externos no boundary. Preserve a diferença entre propriedade ausente, `undefined`, `null` e string vazia.
- Não presuma que Create, Update, formulário, banco e response tenham o mesmo contrato. Mantenha regras de banco e permissões fora dos schemas.
- Mantenha `@repo/contracts` independente de `@repo/database` sem decisão arquitetural explícita e não crie uma DSL genérica sobre Zod.
- Antes de reutilizar primitives, normalizers, codecs ou helpers em várias features, adicione testes. As convenções estão em [docs/contracts/conventions.md](docs/contracts/conventions.md).
- Antes de criar capacidade relevante ou mudar o comportamento externo de um contrato, registre um objetivo concreto conforme [docs/planning/README.md](docs/planning/README.md).

## Verificação

- Após alterar somente `@repo/contracts`, execute lint, typecheck e o script de testes do package.
- Para mudanças que afetem consumidores, valide os apps envolvidos ou execute `pnpm check` e `pnpm format:check`.
- Para as demais áreas, siga as verificações indicadas em seus guias. Relate falhas ou verificações que não puderem ser executadas.
- Atualize a documentação permanente quando o comportamento ou a arquitetura mudarem. Encerre tasks conforme [docs/planning/README.md](docs/planning/README.md).
