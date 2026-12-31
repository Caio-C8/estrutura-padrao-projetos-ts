# Documentação do projeto

Os guias abaixo descrevem a base atual e as regras duradouras de desenvolvimento.
Objetivos e tarefas em andamento ficam em [planejamento](./planning/README.md).

## Documentação geral

Os documentos abaixo tratam de decisões transversais e permanecem na raiz:

- [Arquitetura da base](./architecture.md);
- [Ambientes](./environments.md);
- [Evolução do banco e migrations](./database-workflow.md);
- [CI/CD](./ci-cd/README.md);
- [Backup e restauração](./backup-and-restore.md);
- [Como adicionar aplicações e pacotes](./adding-apps.md);
- [Manutenção da base e versionamento do exemplo](./template-and-example.md).

## Áreas específicas

- [Contratos compartilhados](./contracts/README.md);
- [Aplicações](./apps/README.md);
- [Integrações entre aplicações](./integrations/README.md).
- [Performance](./performance/README.md).

Cada nova aplicação pode receber um diretório próprio em `docs/apps/<app>`.
Crie documentação detalhada somente quando suas decisões forem conhecidas.

## Planejamento

- [Como registrar roadmaps e tasks](./planning/README.md).
- [Fluxo entre agentes](./agents/workflow.md).

O planejamento descreve entregas ainda relevantes. Ao concluir uma entrega,
atualize os guias permanentes e remova instruções temporárias que perderam a
função. O Git e os pull requests preservam o histórico.

O [AGENTS.md](../AGENTS.md) da raiz direciona agentes para a área da tarefa.
Explicações, decisões e guias de desenvolvimento permanecem em `docs/`.
