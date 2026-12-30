# Segurança do CI/CD

## Detecção de segredos

O job `secrets` do CI usa Gitleaks 8.30.1 para analisar o histórico Git
alcançável pelo `HEAD` do checkout, incluindo os commits anteriores e os diffs
de merge em relação ao primeiro pai. O checkout não é raso. Para esta base,
o histórico completo é suficientemente pequeno e evita depender de intervalos
de commits específicos de cada evento. Em repositórios maiores, avalie o custo
e a adoção de intervalos de PR/push, mantendo a revisão periódica do histórico.

O script `scripts/ci/scan-secrets.sh` é compartilhado pelo CI e pelo workflow
periódico. Baixa o binário Linux x64 do release oficial, verifica o SHA-256
antes de executar e usa saída com redação de segredos. Não são publicados
relatórios com o conteúdo dos segredos. Falhas do scanner, de instalação ou
achados impedem a aprovação do job. Comentários `gitleaks:allow` não são
considerados exceções pelo scanner.

Para executar localmente, instale a mesma versão do Gitleaks para seu sistema
operacional e execute a partir da raiz:

```bash
gitleaks git --redact=100 --no-banner --verbose --ignore-gitleaks-allow --log-opts="HEAD --full-history --diff-merges=first-parent" .
```

Um achado real exige revogar/rotacionar a credencial, investigar o uso e
avaliar a remoção segura do histórico com os responsáveis. Remover somente
o arquivo no commit seguinte não resolve o vazamento. Para falsos positivos
confirmados, prefira uma exceção por fingerprint em `.gitleaksignore`, com
justificativa revisada; não desabilite regras inteiras nem publique o segredo.

## Auditoria de dependências

O comando bloqueante é:

```bash
pnpm audit:dependencies
```

Usa `pnpm audit --audit-level high` sobre o `pnpm-lock.yaml` do workspace. São
consideradas dependências diretas, transitivas, de produção, desenvolvimento
e opcionais. Achados de severidade alta ou crítica, ou falhas de execução da
auditoria, fazem o job falhar. Severidades baixa e moderada não bloqueiam a
entrega, mas devem ser revisadas com `pnpm audit` e os alertas do Dependabot.
O comando não altera o lockfile nem executa `audit --fix` automaticamente.

Nos workflows, `pnpm --config.verifyDepsBeforeRun=false run audit:dependencies`
evita a instalação automática que o pnpm 11 pode disparar ao executar scripts.
O job não precisa de `node_modules` nem de executar scripts das dependências.

Priorize correções upstream, atualizações compatíveis e a validação do projeto.
Não ignore advisories sem avaliação. Uma exceção no `audit.ignore` do
`pnpm-workspace.yaml`, quando indispensável, deve apontar somente para o GHSA
específico e ser acompanhada de justificativa, impacto, responsável e data de
revisão/expiração, em um registro versionado. A revisão e remoção da exceção
são responsabilidades do projeto; a expiração não é automatizada nesta base.
Não há exceções configuradas por padrão.

## Verificações periódicas

O workflow [Security](../../.github/workflows/security.yml) executa às quartas
às 07:17 UTC (04:17 em Brasília) na branch padrão e pode ser acionado
manualmente pela aba **Actions**. Audita o lockfile e executa Gitleaks em todas
as refs disponíveis no checkout completo, não apenas no `HEAD`.

O agendamento não substitui as verificações dos PRs nem dispara deploy. A
equipe deve acompanhar as falhas do workflow e tratar os alertas mesmo quando
não houver alterações de código. A revisão das imagens com Trivy será tratada
na fase de validação da infraestrutura; SAST é uma evolução posterior.

## Dependabot

O arquivo [dependabot.yml](../../.github/dependabot.yml) habilita propostas
semanais de atualização para:

| Ecossistema      | Diretório | Escopo                                        |
| ---------------- | --------- | --------------------------------------------- |
| `npm` (pnpm)     | `/`       | Dependências do workspace e lockfile          |
| `github-actions` | `/`       | Versões e SHAs das actions                    |
| `docker`         | `/docker` | Imagens de base dos Dockerfiles               |
| `docker-compose` | `/`       | Imagens externas referenciadas pelos Composes |

Há limite de cinco PRs de atualização de versão por configuração. Atualizações
minor e patch relacionadas de Prisma, NestJS e Next/React são agrupadas para
facilitar a revisão. Majors não entram nesses grupos. PRs não são mesclados
automaticamente. Revise também a compatibilidade das versões de Node e pnpm
declaradas no repositório e a atualização manual dos binários fixados com
checksum (Gitleaks e actionlint), que não são actions do marketplace.

No GitHub, confira em **Settings > Advanced Security** (ou **Code security**,
conforme a interface) se o dependency graph, Dependabot alerts e security
updates estão habilitados. As configurações disponíveis dependem do tipo e
plano do repositório. O arquivo versionado configura os version updates, mas
não substitui essas opções. Após o merge, confira os primeiros logs de
atualização, inclusive a compatibilidade do updater com a versão de pnpm e
o formato do lockfile deste workspace.

## Proteção da branch principal

Configure um ruleset ativo para `main` em **Settings > Rules > Rulesets**
(ou uma regra equivalente de branch protection) conforme os recursos do plano:

- exigir pull request para alterações na `main`;
- exigir o status check estável `ci-gate`, preferencialmente da GitHub Actions;
- exigir atualização da branch em relação à base antes de mesclar;
- bloquear force pushes e exclusão da branch;
- exigir resolução das conversas da revisão;
- restringir bypass e documentar o procedimento de emergência;
- em equipes, exigir pelo menos uma aprovação de outra pessoa; em projetos
  individuais, adequar a quantidade para não inviabilizar a revisão;
- definir assinatura de commits, histórico linear, método de merge e
  eventual CODEOWNERS conforme a política de cada projeto.

O `ci-gate` agrega todos os jobs mandatórios. Não é necessário cadastrar cada
job separadamente no ruleset. Não cadastre os jobs periódicos de Security como
checks obrigatórios de PR. Confirme que a lista de checks obrigatórios contém
de fato `ci-gate`: habilitar a regra de status checks deixando a lista vazia
não exige o resultado desse job.

As regras administrativas do GitHub e suas permissões são específicas do
repositório e não são provisionadas pelos workflows desta base.

## Referências oficiais

- [Gitleaks 8.30.1](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1)
- [Gitleaks: comandos e tratamento de achados](https://github.com/gitleaks/gitleaks)
- [pnpm 11: auditoria](https://pnpm.io/11.x/cli/audit)
- [Dependabot: opções](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference)
- [GitHub: regras de rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)
