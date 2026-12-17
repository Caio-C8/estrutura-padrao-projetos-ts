# Backup e restauração

O template faz backup **lógico** do banco PostgreSQL com `pg_dump -Fc`. O dump é
transmitido pelo `docker compose exec -T` para um arquivo **no host**; não é
gravado dentro do container. O banco em execução permanece no volume nomeado
`database_data` do Compose. O script usa o PostgreSQL 17 do serviço `db`.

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

- [PostgreSQL 17: pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html)
- [PostgreSQL 17: pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html)
- [Docker Compose: exec e opção `-T`](https://docs.docker.com/reference/cli/docker/compose/exec/)
- [Docker: contexto de build e `.dockerignore`](https://docs.docker.com/build/concepts/context/)
