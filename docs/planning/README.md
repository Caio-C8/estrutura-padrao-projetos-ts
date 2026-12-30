# Planejamento de entregas

Este diretório reúne objetivos e instruções de execução **ainda relevantes**. A documentação fora de `planning/` descreve o estado atual, as regras e a operação da base. O histórico do Git e dos pull requests registra como ela evoluiu.

| Artefato     | Finalidade                                                          | Quando criar                                                                 |
| ------------ | ------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `roadmaps/`  | Coordenar entregas concretas, dependências e critérios de conclusão | Quando houver um objetivo real a acompanhar                                  |
| `tasks/`     | Especificar uma entrega próxima da implementação                    | Quando o escopo, as decisões e os critérios precisarem de um arquivo próprio |
| `templates/` | Modelos opcionais para novos roadmaps e tasks                       | Disponíveis nesta base para projetos derivados                               |

Não crie roadmaps, tasks ou diretórios de domínio hipotéticos no template. Correções pequenas não exigem task formal. Use identificadores estáveis apenas quando ajudarem a relacionar roadmap, task, PR e testes. Não repita regras arquiteturais: vincule o capítulo permanente relevante.

## Roadmaps

Um roadmap descreve contexto, objetivo, entregas, dependências, status e critérios de conclusão. Deixe detalhes de implementação nas tasks. Registre decisões que afetem consumidores, comportamento externo, segurança ou custo antes de executar a entrega.

Para uma capacidade relevante em `@repo/contracts` ou mudança de comportamento externo, registre antes um objetivo com contexto, escopo, consumidores afetados, decisões semânticas e critérios de aceite. Atualize seu status somente após verificar os critérios. Promova ao baseline apenas o que estiver implementado, validado e for reutilizável por qualquer projeto derivado.

Um roadmap pontual concluído pode ser resumido ou removido depois que seus resultados estiverem na documentação permanente e em commits ou PRs. Um roadmap de evolução contínua permanece enquanto ainda orientar trabalho real. Não use um roadmap concluído como descrição técnica do sistema.

## Tasks

Uma task delimita objetivo, contexto, áreas afetadas, dependências, escopo, decisões pendentes e critérios de aceite. Liste verificações proporcionais ao risco. Crie tasks detalhadas quando a entrega estiver próxima; não antecipe soluções para features ainda indefinidas.

Ao concluir uma task:

1. confirme implementação, testes e critérios de aceite;
2. atualize documentação permanente e registre decisões duradouras no capítulo relevante;
3. atualize o roadmap e vincule o PR ou commit quando isso ajudar a rastrear a entrega;
4. remova a task quando ela deixar de orientar trabalho ativo e corrija links para ela.

Tasks concluídas podem permanecer enquanto ainda forem úteis a um roadmap ativo. Antes de removê-las, confirme onde sua especificação ficará recuperável: um squash merge pode eliminar do histórico da `main` um arquivo criado e removido na mesma branch. Nesse caso, registre a informação que precisa sobreviver no PR, issue ou documento permanente.

## Estado desta base

A `main` não possui roadmap nem task de domínio ativo. Os diretórios `roadmaps/` e `tasks/` surgem quando houver uma entrega concreta para esta base ou para um projeto derivado. Os modelos estão em [roadmap.md](./templates/roadmap.md) e [task.md](./templates/task.md).

Iniciativas atuais da própria base:

- [Roadmap de CI/CD](./roadmaps/ci-cd.md).
- [Modernização da stack](./roadmaps/modernizacao-stack.md).
