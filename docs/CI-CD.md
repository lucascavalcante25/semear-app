# CI/CD e padrões do projeto

## Fluxo

```
branch/PR ──► CI/CD (GitHub Actions) ──► revisão ──► merge na main ──► CI/CD de novo ──► deploy
```

| Etapa | Onde | O que faz |
|---|---|---|
| **App (React)** | `.github/workflows/ci.yml` | `npm ci` → tipagem (`tsc`) → lint (`eslint`) → testes (`vitest`) → build (`vite build`) |
| **API (Spring Boot)** | `.github/workflows/ci.yml` | `./mvnw verify` → testes de unidade (Surefire) + integração (Failsafe, PostgreSQL via Testcontainers) |
| **Deploy API** | mesmo workflow, job `deploy-api` | Só na `main`, só com tudo verde e só se `backend/` ou `deploy/contabo/` mudou. SSH na Contabo → `docker compose up -d --build api` → espera `/management/health` = UP |
| **Deploy App** | Vercel (integração Git) | Publica a `main` automaticamente |

Os jobs só rodam para a parte que mudou (mudou só o app → a API não é testada nem publicada, e vice-versa).
Para publicar a API sem mudança no código: **Actions → CI/CD → Run workflow → "Fazer deploy da API"**.

Quando a API falha nos testes, o job anexa os relatórios (`surefire-reports` / `failsafe-reports`) como artefato da execução.

## Configuração única no GitHub (uma vez)

1. **Settings → Branches → Add branch ruleset** (ou *branch protection rule*) para `main`:
   - *Require a pull request before merging*
   - *Require status checks to pass*: marcar **App (React)** e **API (Spring Boot)**
   - *Block force pushes*
2. Secrets já existentes continuam valendo: `CONTABO_HOST`, `CONTABO_USER`, `CONTABO_SSH_KEY`.

Com a proteção ligada, nada chega à `main` (e portanto à Vercel e à Contabo) sem passar pelos testes.

## Rodar o mesmo que o CI, na sua máquina

App:

```bash
npm ci
npx tsc -p tsconfig.app.json --noEmit
npm run lint
npm test
npm run build
```

API (precisa do Docker Desktop aberto para os testes de integração):

```bash
cd backend
./mvnw verify        # Windows: mvnw.cmd verify
```

## Padrões de código

- **Testes junto com a mudança.** Regra nova = teste novo. Lógica pura vai para `src/lib/*.ts` (app) ou classes de serviço/util (API), para poder ser testada sem tela nem banco.
- **Tipagem sem erro.** O CI falha com qualquer erro do `tsc`. Evite `any`; quando o backend manda formatos variados, declare o tipo do formato.
- **Hooks do React começam com `use`** (ex.: `useAutenticacao`). É assim que o lint e o React reconhecem um hook e verificam as regras de uso.
- **Multi-igreja.** Todo dado de igreja passa pelo `TenantService`; testes de integração que listam dados precisam criar o registro na igreja do usuário logado.
- **Segredos só em variável de ambiente** (`.env` do servidor, Secrets do GitHub, variáveis da Vercel). Nunca no código.
- **Commits pequenos e descritivos**, no formato `tipo(área): descrição` — `feat`, `fix`, `refactor`, `test`, `docs`, `ci`, `chore`.
- **Banco só por Liquibase.** Nunca alterar tabela à mão em produção.

## Pendências conhecidas

- `modernizer` está em modo aviso (`failOnViolations=false`): mostra no log onde há API Java antiga, sem quebrar o build.
- O `Dockerfile` da API pula os testes (`-DskipTests`) de propósito: eles já rodaram no CI antes do deploy.
