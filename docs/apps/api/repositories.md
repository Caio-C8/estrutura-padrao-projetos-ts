# Repositories

## Responsabilidade

O repository é a camada mínima de acesso ao banco. Ele traduz uma operação de
persistência para uma chamada Prisma e retorna o resultado sem transformá-lo em
resposta HTTP.

Um repository pode usar recursos nativos da consulta, como:

- `where()`, `select()` e `include()`;
- `orderBy()`;
- `offset()`, `limit()` e cursores;
- `count`, agregações e transações, quando o padrão transacional do projeto já
  estiver definido.

Não deve:

- implementar regra de negócio;
- validar permissão ou estado do domínio;
- formatar strings, datas ou respostas;
- lançar exceções HTTP ou de domínio por um registro não encontrado;
- chamar mappers;
- acessar repositories pertencentes a outros domínios.

## Tipos de entrada e retorno

O Prisma ORM 8 utiliza uma API fluente e tipos derivados do contrato emitido.
Use tipos exportados pelo pacote de banco quando representarem corretamente a
operação; preserve o vínculo entre a seleção e o resultado. Por exemplo, para
um model `Recurso` com chave `id`:

```ts
async findById(id: number) {
  return this.prisma.orm.public.Recurso.whereUnique({ id }).first();
}
```

`first()` retorna `null` quando não há resultado. O método `whereUnique()`
expressa uma consulta por chave única. Para consultas com relações, derive o
payload da seleção ou utilize `Shape` conforme [tipos e mappers](./types-and-mappers.md).
Não repasse argumentos de filtro externos sem validação nem use operações
sem limite inadvertidamente.

## Injeção do client

O cliente Prisma deve ser criado uma vez pelo módulo de infraestrutura e
injetado nos repositories. Não execute `createDatabaseClient()` dentro de cada
repository.

Exemplo conceitual:

```ts
@Injectable()
export class RecursoRepository {
  constructor(
    @Inject(DATABASE_CLIENT)
    private readonly prisma: DatabaseClient,
  ) {}
}
```

O token `DATABASE_CLIENT`, o provider e o ciclo de vida do client já são
definidos pelo `DatabaseModule` da API. O módulo de domínio importa esse módulo
e o repository injeta o mesmo token; não instancia outro Prisma Client.

## Granularidade dos métodos

Prefira métodos que expressem uma operação de persistência clara, por exemplo:

```text
create
findById
findCompleteById
findMany
count
update
delete
```

Não esconda um fluxo de negócio com várias decisões dentro de um único método
de repository. A composição de múltiplas operações pertence ao service.

## Performance

- selecione somente campos e relações exigidos pelo consumidor;
- evite N+1 e observe a quantidade de queries por operação;
- não ofereça listagem sem paginação e limite finito;
- mantenha ordenação determinística para paginação;
- proponha índice a partir de query real e confirme seu plano no banco;
- não aumente pool ou aplique cache dentro do repository para esconder query
  lenta.

Consulte [Performance do banco](../../performance/database.md).
