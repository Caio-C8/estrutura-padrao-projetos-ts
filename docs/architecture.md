# Arquitetura da base

## Limites

`apps` contém unidades executáveis e implantáveis. `packages` contém código compartilhado que não sobe sozinho. Essa separação permite acrescentar mais sites, painéis administrativos, workers, CLIs ou aplicativos móveis sem misturar seus ciclos de deploy.

Uma aplicação pode depender de um pacote. Uma aplicação não deve importar diretamente outra aplicação. Se dois apps precisam do mesmo contrato ou função, mova apenas essa parte para um pacote pequeno e explícito.

## Pacotes atuais

- `@repo/config`: configurações compartilhadas de ESLint e TypeScript;
- `@repo/database`: contrato Prisma ORM 8, migrations e fábrica do cliente;
- `@repo/contracts`: contratos que atravessam processos ou camadas;
- `@repo/utils`: funções puras e independentes de plataforma.

Não existe um pacote `ui` inicialmente porque componentes React para web e componentes React Native não são intercambiáveis. Crie `packages/ui-web` ou `packages/ui-native` apenas quando houver reutilização real.

## Banco de dados

O contrato `packages/database/prisma/contract.prisma` começa sem modelos.
Adicione somente entidades do novo domínio. O Prisma ORM 8 emite
`contract.json` e `contract.d.ts`, consumidos pelo runtime e pela tipagem.
Versione esses artefatos e a história em `packages/database/migrations/`.
A aplicação da API também começa desacoplada do banco para que o health check
continue útil durante falhas de infraestrutura.

Para evoluir o banco, emita o contrato (`pnpm db:generate`), planeje
(`pnpm db:migrate:plan --name nome-da-mudanca`), revise a migration gerada,
aplique em desenvolvimento e confira com `pnpm db:verify:development`. A
migration inicial registra a assinatura do contrato vazio. O estado aplicado
em desenvolvimento é registrado em `migrations/app/refs/db.json`. Versione
essa referência, o snapshot e as operações revisadas; staging e produção não
devem reescrever a referência local. Consulte [evolução do banco e migrations](./database-workflow.md)
para os comandos de cada ambiente e o procedimento de deploy.

Referências: [Prisma ORM 8: conceitos](https://www.prisma.io/docs/orm/core-concepts)
e [migrations](https://www.prisma.io/docs/orm/migrations/how-migrations-work).

Em aplicações NestJS, o módulo de persistência instancia
`createDatabaseClient()`, conecta com `connect()` e encerra a conexão com
`close()` no shutdown. Cada módulo de domínio
que usa persistência importa esse módulo explicitamente; a base vazia não o
importa em `AppModule` apenas para manter uma conexão ociosa. Evite um singleton
global escondido em importações, pois isso atrapalha testes, scripts e builds.

## Deploy

`compose.yaml` define a topologia comum. Os arquivos `compose.<ambiente>.yaml` contêm apenas diferenças operacionais. TLS e roteamento público ficam fora da aplicação; isso permite usar a mesma imagem com proxy reverso próprio, Kubernetes ou plataformas gerenciadas.

O serviço `migrate` aplica as migrations versionadas sem alterar a referência
de desenvolvimento, verifica a assinatura e o schema e termina antes de a API
iniciar. Se uma dessas verificações falhar, a nova versão não sobe parcialmente.

O PostgreSQL 19 utiliza o volume lógico `database_data` montado em
`/var/lib/postgresql`, isolado por projeto Compose. A mudança de versão major
exige transferência lógica ou outro procedimento explícito, definido no
projeto que possui os dados; consulte [backup e restauração](./backup-and-restore.md).
