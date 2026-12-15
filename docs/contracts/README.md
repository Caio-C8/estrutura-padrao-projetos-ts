# Contratos compartilhados

Este diretório documenta o funcionamento do package `@repo/contracts`, localizado em
`packages/contracts`. Ele é a fonte de verdade para contratos que atravessam
processos ou camadas do monorepo.

## Objetivo

Construir uma camada baseada em Zod 4 que:

- valide dados não confiáveis em runtime;
- derive tipos TypeScript dos schemas;
- possa ser usada por Next.js e NestJS;
- mantenha contratos independentes da persistência;
- normalize somente quando a operação exigir;
- produza erros previsíveis para clientes da API e formulários;
- permaneça explícita e simples de testar.

A regra central é:

> Não esconder o Zod. Complementar o Zod.

## Estado atual

O package se chama `@repo/contracts`, é consumido por `apps/web` e `apps/api` e
usa Zod 4 para contratos runtime. Ele possui testes próprios executados por
`tsx` e entrega somente o baseline genérico de respostas, erros, paginação e
health check. Contratos de domínio devem ser adicionados pelo projeto derivado
quando sua semântica estiver definida.

O exemplo completo que validou essa arquitetura permanece disponível na tag
`exemplo-produto-v1.0.0`, sem fazer parte da API pública atual.

Os documentos deste diretório descrevem o estado e as regras da camada de
validação. Exemplos marcados como conceituais não representam necessariamente
código já implementado. Objetivos futuros ficam em
[planejamento](../planning/README.md).

## Baseline entregue

- `@repo/contracts` é um package privado com API pública em `src/index.ts`,
  configuração compartilhada de TypeScript e ESLint e scripts de lint, tipos e
  testes.
- Web e API o consomem por `workspace:*`; o Next.js o transpila. O package não
  depende de `@repo/database` nem de código exclusivo do servidor.
- Contratos genéricos de resposta, erro e paginação e tipos do health check são
  compartilhados. Os contratos genéricos e a API pública possuem testes.
- Contratos de domínio são criados pelo projeto derivado quando houver semântica
  definida. Uma capacidade documentada não passa a fazer parte do baseline
  antes de ser implementada e verificada.

## Por onde começar

| Necessidade                                  | Documento                                                   |
| -------------------------------------------- | ----------------------------------------------------------- |
| Entender responsabilidades e dependências    | [Arquitetura](./architecture.md)                            |
| Criar ou revisar um schema                   | [Convenções](./conventions.md)                              |
| Padronizar mensagens e respostas de erro     | [Erros](./errors.md)                                        |
| Integrar com NestJS ou Next.js               | [Integrações](./integrations.md)                            |
| Definir testes                               | [Testes](./testing.md)                                      |
| Limitar custo de requests e responses        | [Performance](../performance/contracts-and-integrations.md) |
| Consultar implementações conceituais         | [Exemplos](./examples.md)                                   |
| Registrar uma nova capacidade                | [Planejamento](../planning/README.md)                       |
| Verificar APIs e decisões em fontes oficiais | [Referências](./references.md)                              |

## Vocabulário

- **Contrato:** representação aceita ou produzida por uma operação da aplicação.
- **Schema:** definição Zod executável em runtime.
- **Input:** valor externo antes de validação e transformação.
- **Output:** valor validado e normalizado entregue à aplicação.
- **Primitive:** schema reutilizável que representa um conceito do sistema.
- **Normalizer:** transformação de representação sem regra de negócio.
- **Codec:** conversão bidirecional entre representação externa e interna.
- **Boundary:** ponto em que dados não confiáveis entram na aplicação.

## Fluxo esperado

```text
dado não confiável
        ↓
schema Zod no boundary
        ↓
output validado
        ↓
controller ou caso de uso
        ↓
regra de negócio
        ↓
persistência
```

Frontend e backend podem importar o mesmo schema quando compartilham
verdadeiramente o mesmo contrato. A validação executada no frontend melhora a
experiência do usuário, mas nunca substitui a validação do backend.
