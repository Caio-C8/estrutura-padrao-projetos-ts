# CI/CD

A base usa GitHub Actions para executar verificações em pull requests e na
`main`, com Node.js, pnpm e Turborepo. O CI valida o código e os artefatos de
build sem acessar infraestrutura ou segredos reais.

- [CI: execução, comandos e critérios](./ci.md).
- [Segurança, dependências e proteção da main](./security.md).
- [Ambientes](../environments.md).
- [Performance de operação e build](../performance/operations-and-build.md).
- [Testes da API](../apps/api/workflow-and-testing.md) e [da Web](../apps/web/testing-and-workflow.md).

A publicação e o deploy ainda não são automatizados. O planejamento das
melhorias está separado da documentação do comportamento implementado.
