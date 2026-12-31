# Backup e restauração

O template faz backup **lógico** do banco PostgreSQL com `pg_dump -Fc`. O dump é
transmitido pelo `docker compose exec -T` para um arquivo **no host**; não é
gravado dentro do container. O banco em execução permanece no volume nomeado
`database_data` do Compose. O script usa as ferramentas PostgreSQL do serviço `db`.

## Configuração

Copie o `.env.<ambiente>.example` para `.env.<ambiente>` ou, se o arquivo local
já existir, acrescente as variáveis abaixo:

| Variável      | Uso                                                                                          |
| ------------- | -------------------------------------------------------------------------------------------- |
| `BACKUP_DIR`  | Diretório de backups na máquina host. Obrigatório.                                           |
| `UPLOADS_DIR` | Diretório de arquivos enviados, também no host. Opcional; vazio desativa a cópia de uploads. |

Caminhos relativos, como `./backups/development`, são resolvidos a partir da
raiz do repositório. Caminhos absolutos podem apontar para outro disco ou volume
montado no host. Em staging e produção, prefira armazenamento persistente fora
do repositório e proteja as permissões, pois os dumps contêm dados da aplicação.
`BACKUP_DIR` e `UPLOADS_DIR` não podem estar um dentro do outro.

O diretório padrão `backups/` já está em `.gitignore` e `.dockerignore`. **Se
escolher outro diretório dentro da raiz, adicione-o a ambos os arquivos** para
evitar versionamento e envio de backups ao contexto de build. Para ignorá-lo só
no Git local, adicione uma linha como `meus-backups/` em `.git/info/exclude`;
isso não altera o `.dockerignore`, portanto também atualize esse arquivo ou
coloque os backups fora da raiz. Nunca use `git add -f` para esses dados.

```powershell
Add-Content -Path .git/info/exclude -Value "meus-backups/"
```

Em Bash, use `printf 'meus-backups/\n' >> .git/info/exclude`. Confira com
`git check-ignore meus-backups/arquivo.dump`. Essa regra local só funciona se
os arquivos ainda não estiverem versionados.

## Criar um backup

Pause escritas da aplicação durante a operação, especialmente se `UPLOADS_DIR`
estiver configurado. O dump do PostgreSQL representa um instante consistente do
banco; a cópia dos uploads ocorre depois e não há transação única entre banco e
arquivos. Sem pausa de escrita, uma referência no banco pode apontar para um
arquivo ausente ou de outra versão.
Utilize os comandos abaixo para interromper os serviços necessários de acordo com o ambiente:

```bash
docker compose --env-file .env.development -f compose.yaml -f compose.development.yaml stop servico1 servico2
docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml stop servico1 servico2
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml stop servico1 servico2
```

Para fazer o backup, execute na raiz do repositório de acordo com o ambiente:

```bash
pnpm backup:development
pnpm backup:staging
pnpm backup:production
```

Cada execução cria em `BACKUP_DIR` uma pasta UTC com o formato
`DD-MM-AAAA_HH-MM-SS_<id>`. O `<id>` é um UUID, para evitar colisões. Enquanto o
backup está em andamento, a pasta termina em `.partial`. O script:

1. lê o `.env` selecionado e verifica ambiente, banco e projeto Compose;
2. executa `pg_dump -Fc` no serviço `db`, transmitindo o resultado diretamente
   para `database.dump` no host;
3. calcula SHA-256 e tamanho do dump;
4. se `UPLOADS_DIR` estiver definido, copia seu conteúdo para `uploads/` e
   calcula um resumo SHA-256 da árvore de arquivos; symlinks são recusados;
5. grava `manifest.json` e renomeia a pasta `.partial` para o nome final.

O manifesto contém ambiente, nome do projeto Compose, banco, data UTC, ID,
checksums, tamanhos, `APP_VERSION`, `IMAGE_TAG` e o commit `HEAD` da máquina.
`gitDirty` informa se havia alterações locais; o commit pode não corresponder à
imagem efetivamente implantada, então compare também a versão e a tag da imagem.
Uma pasta `.partial` indica falha ou interrupção e não deve ser restaurada.

Para verificar os arquivos de um backup sem tocar no banco:

```bash
pnpm backup:verify --from "CAMINHO/DA/PASTA_DO_BACKUP"
```

## Restaurar

**A restauração substitui os objetos do banco contidos no dump.** Interrompa
web, API, workers e qualquer outro processo que escreva no banco ou nos uploads;
mantenha apenas `db` em execução. Faça um backup do estado atual antes. Confirme
que o banco de destino usa a mesma aplicação e uma versão de schema compatível.
Utilize os comandos abaixo para interromper os serviços necessários de acordo com o ambiente:

```bash
docker compose --env-file .env.development -f compose.yaml -f compose.development.yaml stop servico1 servico2
docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml stop servico1 servico2
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml stop servico1 servico2
```

Depois da restauração e da conferência, inicie novamente os processos da
aplicação com o procedimento de deploy do ambiente.

```bash
pnpm restore:development --from "CAMINHO/DA/PASTA_DO_BACKUP" --confirm development
pnpm restore:staging --from "CAMINHO/DA/PASTA_DO_BACKUP" --confirm staging
pnpm restore:production --from "CAMINHO/DA/PASTA_DO_BACKUP" --confirm production
```

Execute somente o comando correspondente ao destino. O script exige confirmação
explícita, confere ambiente, projeto Compose e banco registrados no manifesto e
verifica checksums antes de escrever. Um backup de outro ambiente não é aceito
automaticamente. Ele prepara a cópia dos uploads, quando presente, e executa
`pg_restore` no banco existente com limpeza dos objetos incluídos no dump,
`--if-exists`, `--single-transaction` e `--exit-on-error`. Assim, uma falha do
PostgreSQL aborta a transação do restore. Objetos que já existam no destino e
**não** estejam no dump podem permanecer; para uma recuperação limpa, use um
banco de destino preparado para esse backup.

Após o banco ser restaurado, o script troca o diretório de uploads preparado
pelo atual e conserva o anterior com sufixo `.before-restore-<id>`. A troca de
diretórios não é transacional com o banco: se ela falhar, o banco já poderá estar
restaurado. Confira o resultado antes de voltar a receber tráfego. Se o backup
não tiver uploads, `UPLOADS_DIR` também deve estar vazio no destino; se tiver,
deve estar configurado. Pastas de preparação `.restore-<id>` podem sobrar após
uma falha e devem ser avaliadas antes da limpeza manual.

O dump cobre **um banco**. Ele não inclui roles globais do PostgreSQL, outros
bancos, configuração do servidor nem arquivos fora de `UPLOADS_DIR`. O usuário e
o banco de destino precisam existir. Este procedimento não oferece recuperação
para um instante arbitrário entre backups; isso exigiria uma estratégia de
arquivamento de WAL. Defina em cada projeto frequência, retenção, cópia externa,
controle de acesso e teste periódico de restauração.

## Atualização major do PostgreSQL

O PostgreSQL 19 não pode abrir diretamente os arquivos de dados do PostgreSQL 17. Desde o PostgreSQL 18 a imagem oficial também usa um `PGDATA` específico
por versão dentro de `/var/lib/postgresql`.

O template mantém o nome lógico genérico `database_data`. Ele não cria nem
renomeia volumes para migrar dados. **Não suba a imagem de uma nova versão
major sobre o volume antigo.** O procedimento de atualização e a escolha
de um novo volume físico pertencem ao projeto que possui os dados.

### Exemplo: PostgreSQL 17 para 19 em staging

Teste a migração com uma cópia representativa dos dados antes de agendar a
janela de manutenção. Identifique os volumes reais (`docker volume ls` e
`docker volume inspect NOME_DO_VOLUME`), a versão do banco, o projeto Compose,
roles, extensões e demais dependências. Preserve os arquivos e imagens da
versão anterior para uma eventual recuperação. Os comandos abaixo usam
staging; em desenvolvimento ou produção, substitua **todos** os arquivos,
scripts e confirmações pelo ambiente correspondente.

1. Ainda com o Compose, as ferramentas e o banco da versão anterior,
   interrompa todas as escritas (inclusive workers e integrações externas)
   e faça o backup:

   ```bash
   docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml stop web api
   pnpm backup:staging
   pnpm backup:verify --from "CAMINHO/DA/PASTA_DO_BACKUP"
   docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml down
   ```

   Se a versão anterior não possuir esses scripts, providencie um dump
   lógico equivalente e uma restauração validada. Não use `down -v`.

2. Com os arquivos atualizados, configure um volume físico novo e exclusivo
   no override do ambiente do projeto. Por exemplo, em `compose.staging.yaml`:

   ```yaml
   volumes:
     database_data:
       name: ${COMPOSE_PROJECT_NAME}_database_data_v19
   ```

   Esse nome é apenas um exemplo de destino; confirme que o volume não
   existe ou está vazio. Mantenha essa configuração no projeto derivado
   enquanto ele utilizar esse volume. Os scripts de backup e restore usam
   o Compose base e o override do ambiente, portanto o destino permanece
   consistente. Preserve o nome do projeto, banco e identidade do ambiente
   registrados no manifesto; o script não aceita outro ambiente automaticamente.

3. Confira a configuração, garanta espaço para ambas as cópias, inicie
   somente o banco de destino e valide a versão e o volume montado:

   ```bash
   docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml config --quiet
   docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml up -d --wait db
   docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml exec db postgres --version
   docker compose --env-file .env.staging -f compose.yaml -f compose.staging.yaml ps db
   ```

   Compare os mounts do container com `docker inspect ID_DO_CONTAINER`.
   Prepare roles e extensões compatíveis que não fazem parte do dump.
   Não inicie API, Web ou migrations antes da restauração.

4. Restaure no banco vazio e confira registros, restrições, sequências,
   permissões e uploads aplicáveis:

   ```bash
   pnpm restore:staging --from "CAMINHO/DA/PASTA_DO_BACKUP" --confirm staging
   ```

   Se o projeto também estiver mudando de Prisma 7 para 8, siga a seção
   [adoção do Prisma 8 em projetos existentes](./database-workflow.md#adoção-do-prisma-8-em-projetos-existentes)
   antes das migrations normais. Se já usa Prisma 8, não assine novamente:
   preserve a assinatura restaurada e verifique com a versão compatível.

5. Siga o [deploy de staging](./database-workflow.md#homologação-staging)
   e valide a aplicação, dados e um novo backup. Mantenha o tráfego bloqueado
   até a aprovação. Retenha o volume antigo e o backup pelo prazo definido
   no plano de recuperação; não exclua automaticamente.

Em um projeto novo não há dados a migrar. Projetos maiores podem avaliar
`pg_upgrade` em vez de dump/restore, com procedimento e recuperação próprios.

### Mudança somente do nome lógico do volume

Renomear uma chave do Compose não renomeia nem transfere um volume Docker.
Se um projeto chegou a usar `database_data_v19` com PostgreSQL 19, mantenha
o volume físico existente por meio de `name`, como no exemplo acima, após
confirmar seu nome real, ou faça backup e restore em um novo volume.
Não inicialize a stack apontando inadvertidamente para um banco vazio.
Não aponte o PostgreSQL 19 para arquivos físicos do PostgreSQL 17.

## Uploads em projetos derivados

O template ainda não implementa envio de arquivos. `UPLOADS_DIR` reserva um
diretório de **host** para quando essa capacidade for adicionada. A aplicação
deve persistir no banco uma chave lógica estável, por exemplo
`uploads/<uuid>/<nome-do-arquivo>`, e resolver essa chave contra a raiz de
uploads configurada, validando que o caminho resultante continua dentro dela.
Evite guardar caminho absoluto do host, URL pública ou caminho de container no
banco. URLs podem ser geradas a partir da chave e do backend de armazenamento.

Ao implementar uploads, defina também montagem do diretório no container,
permissões, limites de tamanho, nomes seguros, tratamento de exclusões, política
de retenção e testes de backup e restauração com arquivos reais. O script atual
faz cópia de uma árvore local; se o projeto usar armazenamento de objetos,
substitua essa etapa por uma integração própria e registre sua versão no
manifesto. Para consistência entre banco e arquivos, pare as escritas ou adote
um mecanismo de snapshot coordenado.

## Referências

- [PostgreSQL 19: pg_dump](https://www.postgresql.org/docs/19/app-pgdump.html)
- [PostgreSQL 19: pg_restore](https://www.postgresql.org/docs/19/app-pgrestore.html)
- [Política de versões do PostgreSQL](https://www.postgresql.org/support/versioning/)
- [Imagem oficial PostgreSQL: PGDATA](https://hub.docker.com/_/postgres)
- [Prisma: atualização de projetos PostgreSQL para a versão 8](https://www.prisma.io/docs/guides/upgrade-prisma-orm/postgresql)
- [Docker Compose: exec e opção `-T`](https://docs.docker.com/reference/cli/docker/compose/exec/)
- [Docker: contexto de build e `.dockerignore`](https://docs.docker.com/build/concepts/context/)
