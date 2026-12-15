# Instruções para agentes — Web

Estas regras complementam o [AGENTS.md](../../AGENTS.md) da raiz. Comece pelo
[índice da Web](../../docs/apps/web/README.md) e leia os capítulos da tarefa.

| Tarefa                                        | Leitura adicional                                                                                                                                                                                  |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema, formulário ou tipo compartilhado      | [Contratos](../../docs/contracts/README.md) e [formulários](../../docs/apps/web/forms-and-validation.md)                                                                                           |
| Chamada à API, operação, hook ou cache remoto | [Integração Web–API](../../docs/integrations/web-api/README.md)                                                                                                                                    |
| Página ou componente visual                   | [Páginas](../../docs/apps/web/pages-and-routing.md), [componentes](../../docs/apps/web/components-and-design-system.md) e [acessibilidade](../../docs/apps/web/responsive-ux-and-accessibility.md) |
| Dados externos, credenciais ou código Client  | [Segurança Web](../../docs/apps/web/security.md)                                                                                                                                                   |
| Renderização, bundle, mídia ou rede           | [Performance Web](../../docs/apps/web/performance.md)                                                                                                                                              |
| Testes e entrega                              | [Testes e workflow](../../docs/apps/web/testing-and-workflow.md)                                                                                                                                   |

## Antes de implementar

- Confirme estado real, dependências, contratos, endpoints e componentes existentes. Não invente comportamento de produto, autenticação, erro ou cache.
- Pergunte antes de escolher uma biblioteca transversal quando essa decisão estiver pendente.
- Uma tarefa pode implementar interface e integração juntas; aplique as instruções de ambas.

## Limites que devem ser preservados

- Prefira Server Components e use `"use client"` na menor fronteira necessária. Mantenha estado próximo de quem o usa e componentes exclusivos junto da rota.
- Primitives visuais ficam em `components/ui`; regras de domínio não entram ali. Não adicione estado global, effects ou memoização sem necessidade concreta.
- Confirme os contratos de request e response antes da integração. Formulário e operação só compartilham schema quando sua semântica coincide; preserve `z.input`, `z.output`, ausência, `undefined`, `null` e string vazia.
- Use os clientes HTTP centrais e as operações e hooks descritos na [integração](../../docs/integrations/web-api/README.md). Não faça chamada HTTP diretamente no componente de formulário.
- Planeje estados de loading, vazio, erro e permissão; verifique teclado, foco, zoom e viewports relevantes. Não exponha segredos ou HTML não confiável.
- Confirme o título final de cada página no formato `Nome da página | Nome do projeto`, inclusive a home.

Execute as verificações aplicáveis em [testes e workflow](../../docs/apps/web/testing-and-workflow.md) e relate limitações de teste visual, acessibilidade ou integração.
