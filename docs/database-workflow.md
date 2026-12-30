# Evolução do banco e migrations

Este guia descreve o fluxo da base com Prisma ORM 8 e PostgreSQL 19. O banco
evolui por migrations revisadas, de desenvolvimento para staging e, por fim,
produção. A atualização major do servidor PostgreSQL é uma operação distinta
e deve seguir [backup e restauração](./backup-and-restore.md#atualização-major-do-postgresql).

## Arquivos e responsabilidades

Todos os caminhos abaixo são relativos a `packages/database/`.

| Arquivo ou diretório             | Responsabilidade                                                      |
| -------------------------------- | --------------------------------------------------------------------- |
| `prisma/contract.prisma`         | Fonte do modelo de persistência que o desenvolvedor altera.           |
| `prisma/contract.json` e `.d.ts` | Contrato emitido, consumido pelo runtime e pela tipagem.              |
| `prisma.config.ts`               | Configuração do ORM e conexão por `DATABASE_URL`.                     |
| `migrations/app/<data>_<nome>/`  | Migration planejada: `migration.ts`, `ops.json` e `migration.json`.   |
| `migrations/snapshots/`          | Estados históricos do contrato, identificados por hash.               |
| `migrations/app/refs/db.json`    | Referência do estado a partir do qual se planejam as mudanças locais. |

Além dos arquivos, o Prisma 8 registra no banco a assinatura que identifica o
contrato aplicado (em `prisma.signatures`) e os metadados de migrations.
Versione o contrato, seus artefatos emitidos e toda a pasta `migrations/`
junto da mudança de código. Não altere manualmente hashes, snapshots,
`ops.json`, referências ou migrations já implantadas.

O contrato de persistência do Prisma não substitui os contratos HTTP/Zod
de `@repo/contracts`. Ao alterar modelos, revise os consumidores, testes e
regras de negócio correspondentes.

## Ambientes e cuidados

Execute os comandos deste guia na raiz do repositório, com as versões de
Node e pnpm fixadas no projeto e Docker Compose disponível.

| Ambiente        | Arquivo local      | Acesso padrão ao PostgreSQL          | Execução da migration |
| --------------- | ------------------ | ------------------------------------ | --------------------- |
| Desenvolvimento | `.env.development` | `localhost:5432` (porta publicada)   | pnpm no host          |
| Homologação     | `.env.staging`     | `db:5432` na rede interna do Compose | Serviço `migrate`     |
| Produção        | `.env.production`  | `db:5432` na rede interna do Compose | Serviço `migrate`     |

Antes de cada operação:

- Confira o ambiente, `COMPOSE_PROJECT_NAME`, credenciais, banco, porta
  (quando publicada) e volume corretos. Cada ambiente tem seu próprio
  projeto Compose e volume. Variáveis já exportadas no shell podem
  prevalecer sobre o arquivo escolhido; não reutilize variáveis de outro
  ambiente.
- Preserve o nome lógico `database_data`; o nome físico padrão do volume é
  `<COMPOSE_PROJECT_NAME>_database_data`. Verifique o volume existente antes
  de alterar nomes de projeto, montagens ou versões major.
- Use `docker compose ... config --quiet` para validar a configuração sem
  imprimir segredos. Em comandos que precisem de um backup, substitua
  `CAMINHO/DA/PASTA_DO_BACKUP` pelo caminho retornado pelo script.
- Não use `docker compose down -v` em ambientes com dados a preservar.
  Não utilize `db update`, `db init`, `db sign` ou manipulação manual
  de metadados como atalho para uma migration normal.

## Desenvolvimento

### Preparar um ambiente novo

Crie `.env.development` a partir de `.env.development.example` somente se
ainda não existir. Ajuste as credenciais e confira se `DATABASE_URL` usa a
porta publicada no host. Para uma instalação limpa, execute:

```bash
pnpm install --frozen-lockfile
docker compose --env-file .env.development -f compose.yaml -f compose.development.yaml config --quiet
docker compose --env-file .env.development -f compose.yaml -f compose.development.yaml up -d --wait db
pnpm db:generate
pnpm db:migrate:development
pnpm db:verify:development
pnpm dev
```

O comando `pnpm infra:development:up` também inicia apenas o banco, mas
aguarde ele ficar saudável antes de aplicar migrations. A base inclui uma
migration inicial sem entidades de domínio: não planeje outra só para
recriar o banco. Se o projeto tiver seed, execute intencionalmente
`pnpm db:seed:development` após a migration. O seed do template não inclui
dados de domínio. `pnpm db:studio` permite inspeção local.

### Criar ou alterar modelos

1. Comece com o banco local no estado da versão anterior do projeto.
   Aplique as migrations pendentes dessa versão e verifique o banco.
   Se houver dados locais importantes, gere e confira um
   `pnpm backup:development` antes de mudanças que possam perdê-los.
2. Analise o impacto da mudança (dados existentes, nullability, defaults,
   unicidade, relacionamentos, índices, locks, compatibilidade e
   necessidade de backfill). Pare aplicações locais que não sejam
   compatíveis durante a transição.
3. Edite `packages/database/prisma/contract.prisma` e emita o contrato.
   Planeje uma migration com nome descritivo; `adicionar_produto` é apenas
   um exemplo de nome, não um modelo imposto ao template.

   ```bash
   pnpm db:generate
   pnpm db:migrate:plan --name adicionar_produto
   ```

   O planejamento usa o contrato emitido e a referência local `db`;
   ele não executa SQL contra o banco.

4. Revise os arquivos novos em `packages/database/migrations/`. Para
   inspecionar as operações e o SQL, substitua `NOME_DA_PASTA` pelo nome
   da pasta de migration gerada:

   ```bash
   pnpm --filter @repo/database exec prisma migration show NOME_DA_PASTA
   pnpm exec dotenv -e .env.development -- pnpm --filter @repo/database exec prisma db migrate --dry-run
   ```

   O dry-run mostra o caminho das migrations, mas não executa operações
   nem testa sua compatibilidade com os dados. Se precisar transformar
   dados ou ajustar uma operação, edite conscientemente a migration
   ainda não aplicada e recompile os artefatos:

   ```bash
   pnpm --filter @repo/database exec node migrations/app/NOME_DA_PASTA/migration.ts
   pnpm --filter @repo/database exec prisma migration show NOME_DA_PASTA
   ```

5. Aplique e verifique o resultado. O comando de desenvolvimento avança
   a referência `db`; esse avanço faz parte dos arquivos a versionar.

   ```bash
   pnpm db:migrate:development
   pnpm db:verify:development
   pnpm check
   pnpm build
   git status --short
   git diff --check
   ```

6. Teste as consultas, escritas, regras de integridade e contratos dos
   consumidores afetados. Teste a criação de um banco vazio e a evolução
   de uma cópia representativa do banco anterior, especialmente quando
   existir transformação de dados. Revise e versione em conjunto o código,
   o contrato, os artefatos emitidos, migrations, snapshots e referências.

Se duas branches criarem migrations a partir de estados diferentes, confira
o [grafo de migrations](https://www.prisma.io/docs/orm/migrations/the-migration-graph)
antes de integrar. Não apague referências ou escolha `--from` arbitrariamente
para ignorar divergências. Se uma migration já foi implantada e requer
correção, planeje uma nova migration.

## Homologação (staging)

O procedimento padrão abaixo considera uma atualização da aplicação
**sem alteração major do PostgreSQL**. Para atualização major ou mudança
de volume, conclua primeiro o procedimento específico de backup e restore.

Prepare a versão a implantar e o `.env.staging` existente, sem sobrescrever
credenciais. Use uma `IMAGE_TAG` identificável e imutável por release/commit,
mantendo a versão anterior disponível. Registre a versão/commit e as imagens
que estão efetivamente rodando antes de trocá-los: o manifesto do backup
registra os valores do ambiente e do repositório no momento da execução,
que podem já corresponder à próxima release. Valide a configuração e
construa as imagens a partir do código revisado:

```bash
docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml config --quiet
docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml build migrate api web
docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml ps -a
```

Em uma primeira instalação, inicie o banco vazio com o comando abaixo e
pule a etapa de backup do ambiente anterior. Em uma atualização, mantenha
o banco já identificado e saudável; não crie outro inadvertidamente.

```bash
docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml up -d --wait db
```

Em um ambiente com dados existentes, bloqueie o tráfego, pare API, Web e
quaisquer outros escritores (workers, jobs e integrações), então faça o
backup e verifique o caminho retornado:

```bash
docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml stop web api
pnpm backup:staging
pnpm backup:verify --from "CAMINHO/DA/PASTA_DO_BACKUP"
```

Pré-visualize as migrations através de um container temporário da imagem
de migration que foi construída. Se o caminho estiver correto e o backup
estiver verificado, execute o deploy:

```bash
docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml run --rm --no-deps -T migrate pnpm --filter @repo/database exec prisma db migrate --dry-run --no-advance-ref
docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml up -d --wait --no-build
docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml ps -a
docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml logs migrate
docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml run --rm --no-deps -T migrate pnpm --filter @repo/database db:verify
```

O serviço `migrate` executa `prisma db migrate --no-advance-ref` seguido de
`prisma db verify`. A API depende do sucesso desse serviço e a Web depende
da saúde da API. Confira `migrate` com saída zero, os demais serviços
saudáveis e os endpoints. Com as portas padrão, em Bash:

```bash
curl -f http://127.0.0.1:3101/api/health
curl -f http://127.0.0.1:3100/api/health
```

No Windows PowerShell, use `curl.exe` em vez de `curl`. Ajuste as portas
ou domínios conforme o ambiente. Valide também casos reais de leitura e
escrita, dados migrados e desempenho; health checks não provam que a
aplicação consegue operar com todos os dados. Só depois libere o tráfego e
aprove a versão para produção.

## Produção

Promova o mesmo código, contrato e migrations validados em staging.
Quando houver um pipeline de imagens, promova os artefatos correspondentes
e verificados em vez de reconstruí-los. No fluxo local do template, construa
as imagens da mesma revisão aprovada com as variáveis de produção.
Confirme o plano de recuperação e a janela de manutenção.
Registre também a revisão e as imagens atualmente implantadas antes de
atualizar o código ou a tag.

```bash
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml config --quiet
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml build migrate api web
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml ps -a
```

Somente para a primeira instalação, inicie o banco vazio:

```bash
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml up -d --wait db
```

Para uma atualização, confirme que o banco existente está saudável, bloqueie
o tráfego e todas as escritas e crie um backup verificado:

```bash
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml stop web api
pnpm backup:production
pnpm backup:verify --from "CAMINHO/DA/PASTA_DO_BACKUP"
```

Se todas as verificações passarem, pré-visualize e aplique somente as
migrations versionadas:

```bash
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml run --rm --no-deps -T migrate pnpm --filter @repo/database exec prisma db migrate --dry-run --no-advance-ref
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml up -d --wait --no-build
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml ps -a
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml logs migrate
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml run --rm --no-deps -T migrate pnpm --filter @repo/database db:verify
```

Com portas padrão, em Bash (ou `curl.exe` no Windows):

```bash
curl -f http://127.0.0.1:3201/api/health
curl -f http://127.0.0.1:3200/api/health
```

Confira dados, casos funcionais, logs e métricas antes de liberar o tráfego.
Não planeje migrations, altere o contrato, avance referências locais ou
execute seeds de desenvolvimento em produção. Guarde o registro da versão
implantada e do backup de recuperação.

Os scripts `pnpm stack:staging:up` e `pnpm stack:production:up` são
atalhos para construir e iniciar a stack. Para este procedimento controlado,
os passos são separados para permitir revisar e validar antes de iniciar
as imagens; não é necessário executar os atalhos depois.

Os scripts `pnpm db:migrate:staging` e `pnpm db:migrate:production` aplicam
e verificam migrations **a partir do host**. Use-os apenas em projetos cujo
banco seja acessível de forma intencional e segura a partir do host, com
`DATABASE_URL` correto. O DNS `db` do template só funciona na rede Docker;
não publique o banco apenas para executar esses comandos.

## Falhas, recuperação e evolução sem indisponibilidade

- Se o backup, dry-run, migration ou verificação falhar, pare o fluxo,
  mantenha o tráfego bloqueado e investigue os logs e o estado do banco.
  Não avance para a etapa seguinte. Em caso de falha após iniciar a stack,
  pare novamente todos os escritores antes de qualquer reparo.
- `db verify` verifica a assinatura e a conformidade do schema com o
  contrato; por padrão, não rejeita todo objeto adicional nem valida os
  registros ou a lógica da aplicação.
- Não suponha que a falha desfez todas as operações. Determine quais
  migrations foram aplicadas, se o banco está íntegro e se a aplicação
  anterior é compatível. Avalie uma correção nova ou restauração testada
  com a versão de aplicação compatível; restaurar um backup pode perder
  escritas posteriores. Consulte [backup e restauração](./backup-and-restore.md).
- O template adota uma janela de manutenção porque mudanças de schema
  podem tornar a versão antiga incompatível. Para serviços que exigem
  disponibilidade contínua, planeje expand/contract em releases separadas:
  acrescente estruturas compatíveis, migre os dados/teste, troque os
  consumidores e só depois remova as estruturas antigas. Avalie locks,
  volume de dados e índices conforme [performance do banco](./performance/database.md).

## Adoção do Prisma 8 em projetos existentes

Este não é um passo necessário ao iniciar um projeto com o template atual.
Um projeto derivado que já usa Prisma 7 precisa de um plano próprio, mesmo
quando permanece na mesma major do PostgreSQL.

1. Faça backup verificado do banco anterior e teste a migração em uma
   cópia isolada. Preserve a versão anterior da aplicação e suas migrations
   no histórico Git. Não copie a migration inicial vazia do template
   para representar o histórico de um projeto com tabelas existentes.
2. Atualize packages, configuração e cliente conforme o
   [guia oficial de atualização PostgreSQL](https://www.prisma.io/docs/guides/upgrade-prisma-orm/postgresql).
   O Prisma 8 também pode ler o schema anterior pela configuração de
   compatibilidade `prisma7Schema`; esta base nova usa `contract.prisma`.
   O contrato emitido nesta etapa deve corresponder ao schema existente,
   sem acrescentar novas entidades ou mudanças de negócio.
3. Somente na cópia de desenvolvimento já restaurada, usando os scripts
   adaptados ao Prisma 8 e sem um histórico Prisma 8 pré-existente, faça
   a adoção (assinatura e baseline). Confira o destino antes de executar:

   ```bash
   pnpm db:generate
   pnpm exec dotenv -e .env.development -- pnpm --filter @repo/database exec prisma db sign
   pnpm db:migrate:plan --name baseline
   ```

   Revise a baseline gerada com `migration show` antes de aplicar:

   ```bash
   pnpm db:migrate:development
   pnpm db:verify:development
   ```

   `db sign` verifica o schema antes
   de registrar a assinatura, e a primeira migration planejada representa
   o estado de origem. O banco existente assinado nesse estado não deve
   recriar suas tabelas; um banco novo deve aplicar a baseline.
   Teste ambos os caminhos e os dados. Em caso de divergência, investigue
   mapeamentos, extensões e objetos personalizados; não force a assinatura.
   A baseline precisa reproduzir também as estruturas necessárias ao
   projeto; avalie separadamente as operações antigas de dados e SQL
   personalizado.

4. Versione a baseline, artefatos e código adaptado. Após validar em
   desenvolvimento e ensaiar a restauração, promova primeiro um release
   de adoção, sem mudanças funcionais de schema. Com staging pausado,
   backup verificado, banco restaurado se necessário, e imagem `migrate`
   construída a partir desse release, assine o banco existente uma única vez:

   ```bash
   docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml run --rm --no-deps -T migrate pnpm --filter @repo/database exec prisma db sign --no-advance-ref
   ```

   Siga o dry-run, deploy e verificações de staging. Após aprovação e
   preparação equivalente de produção, execute somente no banco de
   produção que ainda não tem assinatura do Prisma 8:

   ```bash
   docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml run --rm --no-deps -T migrate pnpm --filter @repo/database exec prisma db sign --no-advance-ref
   ```

   Prossiga com a pré-visualização e deploy de produção. Não assine
   novamente um banco já gerenciado pelo Prisma 8 ou restaurado de um
   backup que já contenha sua assinatura. Se a assinatura não corresponder
   ao contrato, investigue antes de prosseguir.

Se também for atualizar PostgreSQL 17 para 19, separe a transferência física
ou lógica dos dados da adoção do ORM: siga primeiro o procedimento
de [atualização major do PostgreSQL](./backup-and-restore.md#atualização-major-do-postgresql)
para restaurar o banco antigo em um destino compatível, e então aplique a
adoção validada. Novas alterações de modelos seguem o fluxo normal.

## Referências oficiais

- [Como funcionam as migrations no Prisma 8](https://www.prisma.io/docs/orm/migrations/how-migrations-work)
- [Prisma: aplicar migrations e gerenciar referências](https://www.prisma.io/docs/orm/migrations/applying-a-migration)
- [Prisma CLI: migration plan](https://www.prisma.io/docs/cli/migration-plan)
- [Prisma CLI: db migrate](https://www.prisma.io/docs/cli/db-migrate)
- [Prisma CLI: db verify](https://www.prisma.io/docs/cli/db-verify)
- [Prisma CLI: db sign](https://www.prisma.io/docs/cli/db-sign)
- [Prisma: atualização de projetos PostgreSQL 6/7 para 8](https://www.prisma.io/docs/guides/upgrade-prisma-orm/postgresql)
- [Docker Compose: volumes](https://docs.docker.com/reference/compose-file/volumes/)
- [Docker Compose: up](https://docs.docker.com/reference/cli/docker/compose/up/)
- [PostgreSQL: atualização de versão major](https://www.postgresql.org/docs/19/upgrading.html)
