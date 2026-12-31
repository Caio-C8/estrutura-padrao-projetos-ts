# Manutenção da base e do exemplo

## Responsabilidades

A branch `main` entrega a base reutilizável para novos projetos. Tags
`exemplo-produto-vX.Y.Z` preservam snapshots didáticos de Produto e Avaliação.
O exemplo não é incluído no código de um projeto criado a partir do template.

A `main` contém Web, API, contratos genéricos, Prisma, PostgreSQL, Docker e CI,
mas não contém models, migrations, rotas, páginas ou contratos de Produto e
Avaliação. O estado técnico de cada área está em [arquitetura](./architecture.md),
[API](./apps/api/README.md), [Web](./apps/web/README.md) e
[contratos](./contracts/README.md). Confira código e configuração ao atualizar
essas descrições.

A primeira separação do exemplo já foi concluída. Seu procedimento e os arquivos
removidos podem ser consultados no histórico da `main` e na tag
`exemplo-produto-v1.0.0`; não constituem uma tarefa pendente da base.

## Criar projetos a partir da base

Marque o repositório como **Template repository** no GitHub e use **Use this
template → Create a new repository**, sem selecionar **Include all branches**.
O novo repositório recebe os arquivos da branch padrão e um novo commit inicial;
o histórico e as tags da origem não são copiados. Consulte o exemplo no
repositório de origem escolhendo uma tag.

Um fork é apropriado quando o novo repositório precisa permanecer ligado ao
upstream. Se produtos derivados precisarem receber atualizações da base
continuamente, defina antes uma política própria de distribuição dessas
atualizações.

## Dependências que a base preserva

O contrato Prisma começa sem models de domínio. `DatabaseModule` e a fábrica do
Prisma Client permanecem disponíveis para módulos persistentes, que importam
`DatabaseModule` explicitamente. A base vazia não o importa em `AppModule`:
`GET /api/health` é um liveness check e não consulta PostgreSQL. Ao adicionar
um domínio persistente, valide também o comportamento de inicialização e a
necessidade de um readiness check específico.

A Web mantém o rewrite `/api/backend/:path*` para `${API_INTERNAL_URL}/api/:path*`.
Estes caminhos permitem verificar os processos e a integração Web → API:

```text
GET http://localhost:3000/api/health
GET http://localhost:3000/api/backend/health
GET http://localhost:3001/api/health
```

Migrations do exemplo não pertencem à `main`. Um banco de desenvolvimento que
recebeu essas migrations não representa automaticamente o schema vazio da base.
Use outro banco para um projeto novo; trate volumes existentes como dados a
preservar até confirmar o ambiente e sua finalidade.

## Publicar outra versão do exemplo

Uma tag publicada é um snapshot fixo. Para atualizar o exemplo:

1. crie uma branch a partir da última tag `exemplo-produto-vX.Y.Z`;
2. aplique as mudanças relevantes da `main` em commits autocontidos ou adapte-as
   manualmente quando estiverem misturadas à remoção do domínio;
3. adapte Produto e Avaliação e execute `pnpm check`, `pnpm format:check`,
   `pnpm build` e `pnpm --filter @repo/web test:e2e`;
4. valide as integrações com banco e Compose afetadas pela atualização;
5. publique uma **nova tag anotada** e confirme seu commit no remoto.

Não faça merge indiscriminado da `main` na branch do exemplo: a `main` contém
commits que removeram o domínio. Não mova ou reutilize uma tag já publicada.

Use o prefixo `exemplo-produto-v` e números `MAJOR.MINOR.PATCH`:

- patch (`v1.0.1`): correção compatível;
- minor (`v1.1.0`): funcionalidade ou melhoria compatível;
- major (`v2.0.0`): alteração incompatível para quem usa o exemplo, inclusive
  mudança no baseline de runtime suportado.

Uma atualização major de dependência não determina sozinha uma versão major do
exemplo; avalie a compatibilidade do resultado. Se a base limpa tiver releases
próprios, use outro prefixo, como `starter-v1.0.0`. As versões `0.1.0` dos
packages privados não precisam acompanhar as tags.

## Consultar o snapshot anterior

Inspecione o exemplo sem alterar a branch atual:

```bash
git show exemplo-produto-v1.0.0 --no-patch
git ls-tree -r --name-only exemplo-produto-v1.0.0
git show exemplo-produto-v1.0.0:caminho/do/arquivo
```

Para executar o snapshot, use um checkout separado ou
`git switch --detach exemplo-produto-v1.0.0`. Revise contratos, dependências e decisões antes de
reaproveitar seus arquivos em outro projeto.

## Referências oficiais

- [GitHub: criar um repositório a partir de um template](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template)
- [Git: tags anotadas](https://git-scm.com/book/en/v2/Git-Basics-Tagging.html)
- [Semantic Versioning](https://semver.org/spec/v2.0.0.html)
