# Instruções para agentes — API

Estas regras complementam o [AGENTS.md](../../AGENTS.md) da raiz. Comece pelo
[índice da API](../../docs/apps/api/README.md) e leia os capítulos da tarefa.

| Tarefa                                           | Leitura adicional                                                                                                            |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Rota, autenticação, autorização ou dado externo  | [Segurança](../../docs/apps/api/security/README.md) e [ciclo da requisição](../../docs/apps/api/request-lifecycle/README.md) |
| Controller, DTO, service, repository ou módulo   | Capítulo correspondente no [índice da API](../../docs/apps/api/README.md)                                                    |
| Query, listagem, concorrência ou caminho crítico | [Performance da API](../../docs/apps/api/performance.md) e [banco](../../docs/performance/database.md), quando aplicável     |
| Testes e entrega                                 | [Workflow e testes](../../docs/apps/api/workflow-and-testing.md)                                                             |

## Antes de implementar

- Confirme os contratos de request e response, os models Prisma necessários e a infraestrutura já implementada. Se faltar semântica ou política de acesso, peça a decisão ao usuário.
- Para cada rota nova ou alterada, defina exposição pública, autenticação, permissões, autorização por recurso, campos de saída e limites proporcionais ao custo.
- Não invente políticas de autenticação, erro, paginação ou transação. Não trate Zod, CORS ou autenticação como autorização.

## Limites que devem ser preservados

- Organize domínios em `src/modules/<dominio>` e siga as responsabilidades de [controller](../../docs/apps/api/controllers.md), [service](../../docs/apps/api/services.md), [repository](../../docs/apps/api/repositories.md), [DTO](../../docs/apps/api/dtos.md) e [mapper](../../docs/apps/api/types-and-mappers.md).
- Use o provider de banco da infraestrutura; não instancie Prisma Client em cada repository. Não retorne models Prisma diretamente em responses.
- Use services para regras e orquestração. Um domínio acessa outro por seu service, não por seu repository. Registre o módulo concluído em `AppModule`.
- Crie Guard, Interceptor, Filter, Middleware, Pipe, Strategy ou decorator customizado somente após definir responsabilidade e posição no ciclo. Para um decorator customizado, explique a necessidade e solicite autorização.
- Limite paginação, entrada, upload e concorrência. Evite N+1 e métricas com dados sensíveis ou labels de alta cardinalidade.

Execute as verificações aplicáveis do [workflow](../../docs/apps/api/workflow-and-testing.md) e relate qualquer falha conhecida.
