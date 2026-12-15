# Fluxo de trabalho entre agentes

Este fluxo organiza a passagem de funcionalidades e mudanças relevantes entre
planejamento, implementação e versionamento. Use os critérios de
[planejamento](../planning/README.md) para decidir quando criar um roadmap ou
uma task; correções pequenas não exigem documento próprio.

O objetivo é permitir que cada conversa receba contexto suficiente por meio de
documentos versionados, sem depender do histórico completo das outras.

## Responsabilidades

### Planejador

- consulta requisitos, decisões, roadmaps e o estado existente relacionado ao
  objetivo;
- avalia criticamente a solução proposta e suas dependências;
- define escopo, fora do escopo e critérios de aceite;
- registra decisões novas no documento que já é fonte de verdade para o tema;
- atualiza o roadmap quando o objetivo ou suas dependências mudarem;
- prepara uma especificação de tarefa compreensível sem o histórico do chat.

O planejador não marca implementação como concluída sem evidência do estado
real. Use [o modelo de task](../planning/templates/task.md) quando o trabalho
precisar de uma especificação versionada.

### Implementador

- recebe o pedido autorizado ou a task definida e confirma o estado real do
  código, da branch e das dependências relevantes;
- consulta as instruções e somente a documentação aplicável ao escopo;
- implementa o escopo autorizado e preserva mudanças alheias;
- executa verificações proporcionais ao impacto e ao risco;
- atualiza a documentação permanente e o roadmap afetado somente depois de
  verificar o resultado; encerra a task conforme o guia de planejamento;
- informa alterações, validações, limitações e pendências.

Se faltar uma decisão de produto ou segurança que altere comportamento, o
implementador solicita esclarecimento em vez de inventar a regra.

### Versionador

- inspeciona o estado Git atual e somente as alterações relevantes;
- diferencia mudanças staged, unstaged e untracked;
- identifica agrupamentos coerentes a partir dos diffs;
- sugere nomes de branch e mensagens de commit conforme
  [Contribuindo](../../CONTRIBUTING.md), além de comandos prontos para execução;
- não altera código ou documentação e não executa staging, commit ou push.

Quando disponível, use a skill
[`versionar-git`](../../.agents/skills/versionar-git/SKILL.md) para esse fluxo.

## Passagem da tarefa

1. O planejador identifica as fontes de verdade e cria ou atualiza somente os
   registros necessários.
2. Quando houver task, ela referencia requisitos e decisões existentes em vez
   de copiá-los. Contém objetivo, escopo, critérios, verificações e decisões
   bloqueantes. O pedido do usuário também pode autorizar a execução diretamente.
3. O implementador confirma o estado atual antes de agir. Divergências que
   alterem comportamento, segurança, custo relevante ou escopo pedem decisão.
4. Após implementar e verificar, o implementador atualiza o estado e registra
   evidências e limitações nos documentos apropriados.
5. O versionador reinspeciona o worktree vivo. Listas de arquivos ou commits de
   uma conversa anterior não substituem essa inspeção.

Uma passagem entre conversas aponta para a task, quando existir, e para as
fontes de verdade relevantes. Não precisa transcrever raciocínio, saídas
extensas de ferramentas ou todo o histórico da sessão.

## Responsabilidade de cada documento

| Documento               | Responsabilidade principal                    |
| ----------------------- | --------------------------------------------- |
| Requisitos              | comportamento e regras do produto             |
| Arquitetura e segurança | decisões técnicas e políticas aprovadas       |
| Roadmap                 | objetivos, dependências e progresso geral     |
| Documento de tarefa     | escopo e critérios de trabalho em andamento   |
| Resumo de passagem      | contexto temporário para continuar uma tarefa |

Registre cada informação completa em uma única fonte de verdade e use links
relativos nos demais documentos. O resumo de passagem não substitui a task nem
a documentação permanente e deve descrever apenas o estado verificado. Ao
concluir, siga a [limpeza do planejamento](../planning/README.md).

## Uso eficiente do contexto

- organize sessões por objetivo ou tarefa quando isso facilitar o handoff, sem
  criar uma conversa nova para cada ajuste pequeno;
- reutilize o contexto verificado da sessão atual;
- localize símbolos e leia trechos relevantes antes de abrir documentos
  completos;
- mantenha prompts de implementação centrados no escopo autorizado e em links
  específicos;
- limite saídas de ferramentas e resumos finais ao que sustenta decisões,
  validações, limitações e próximos passos;
- amplie a investigação quando dependências, riscos ou incertezas exigirem.
