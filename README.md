# Plataforma de Simulados ENADE

Aplicação web para administrar um banco de questões extraídas de provas anteriores do ENADE, montar simulados e permitir que alunos realizem cada prova uma única vez.

O sistema possui dois perfis:

- **ADMIN**: importa PDFs, revisa e corrige questões, define o gabarito, monta e publica provas e configura a divulgação de gabarito e desempenho.
- **STUDENT**: consulta apenas provas publicadas, realiza a tentativa (uma por prova) e acessa gabarito e desempenho quando liberados.

## Stack

- **Next.js 16** (App Router) com **React 19** e **TypeScript**
- **PostgreSQL** com **Prisma 7** (driver `@prisma/adapter-pg`)
- **PDF.js** para extração textual e **Tesseract.js** para OCR
- **Vitest** para testes unitários e de integração
- **ESLint** para análise estática

A arquitetura é um **monólito modular**: os módulos ficam em `src/modules` com separação em domínio, aplicação, infraestrutura e apresentação; a camada de domínio não depende de Next.js, React ou Prisma. As Server Actions e Route Handlers atuam como adaptadores de entrada.

## Pré-requisitos

- Node.js 20.9+ (recomendado 22 ou 24)
- Docker e Docker Compose (para os bancos de desenvolvimento e de teste)

## Como rodar localmente

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Crie o arquivo de ambiente a partir do exemplo e ajuste se necessário:

   ```bash
   cp .env.example .env
   ```

   O `.env.example` já aponta para os bancos do `docker-compose.yml`. Nunca faça commit do `.env` real.

3. Suba os bancos PostgreSQL (desenvolvimento na porta `5434` e teste na `5433`):

   ```bash
   npm run db:up
   ```

4. Aplique as migrations e gere o client do Prisma:

   ```bash
   npm run db:migrate
   npm run db:generate
   ```

5. Popule o usuário administrador inicial (valores definidos no `.env`):

   ```bash
   npm run db:seed
   ```

6. Inicie o servidor de desenvolvimento:

   ```bash
   npm run dev
   ```

   Acesse [http://localhost:3000](http://localhost:3000).

## Scripts

| Script | Descrição |
|---|---|
| `npm run dev` | Inicia o servidor de desenvolvimento |
| `npm run build` | Gera o build de produção |
| `npm run start` | Executa o build de produção |
| `npm run lint` | Executa o ESLint |
| `npm run typecheck` | Verifica os tipos com `tsc --noEmit` |
| `npm test` | Executa a suíte de testes (Vitest) |
| `npm run test:watch` | Executa os testes em modo watch |
| `npm run db:up` | Sobe os containers `postgres` e `postgres-test` |
| `npm run db:migrate` | Cria/aplica migrations em desenvolvimento (`prisma migrate dev`) |
| `npm run db:generate` | Gera o Prisma Client |
| `npm run db:seed` | Popula o banco com o administrador inicial |
| `npm run db:test:migrate` | Aplica migrations no banco de teste (`TEST_DATABASE_URL`) |
| `npm run prisma:validate` | Valida o schema do Prisma |

## Testes

Os testes de integração rodam contra um PostgreSQL real (`TEST_DATABASE_URL`). Antes de executar a suíte, garanta que o banco de teste esteja no ar e migrado:

```bash
npm run db:up
npm run db:test:migrate
npm test
```

A configuração do Vitest (`vitest.config.ts`) serializa a execução dos arquivos de teste para evitar corrida entre suites que compartilham o mesmo banco.

## Estrutura do projeto

```text
src/
  app/                 Rotas (App Router), layouts e Server Actions
    (admin)/           Área administrativa
    (auth)/            Autenticação
    (student)/         Área do aluno
    _components/       Componentes compartilhados
  modules/             Módulos de domínio
    identity/          Usuários, autenticação e sessão
    pdf-processing/    Upload, extração, OCR e revisão
    questions/         Banco de questões
    exams/             Montagem, revisão e publicação de provas
    assessments/       Tentativas e respostas
    results/           Correção, gabarito e desempenho
prisma/                Schema, migrations e seed
tests/                 Testes unitários e de integração
docs/                  Documentação técnica e decisões arquiteturais
```

## Regras de negócio principais

- Somente provas publicadas ficam visíveis e podem ser iniciadas por alunos.
- A publicação exige prova revisada e todas as questões com exatamente uma alternativa correta.
- A prova publicada preserva seu conteúdo por snapshot.
- Cada aluno tem no máximo uma tentativa por prova, garantida também por constraint no banco.
- As respostas são validadas e persistidas no servidor; a resposta correta nunca é enviada ao cliente durante a prova.
- Gabarito e desempenho são liberados de forma independente, conforme a configuração da prova.

## Documentação

A referência técnica completa está em [`docs/README.md`](docs/README.md). Destaques:

- [`docs/PROJECT.md`](docs/PROJECT.md) — visão, escopo e atores
- [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md) — arquitetura e camadas
- [`docs/requirements/FUNCTIONAL.md`](docs/requirements/FUNCTIONAL.md) — requisitos funcionais
- [`docs/requirements/BUSINESS_RULES.md`](docs/requirements/BUSINESS_RULES.md) — regras de negócio
- [`docs/development/TESTING.md`](docs/development/TESTING.md) — estratégia de testes
- [`docs/devops/GIT_WORKFLOW.md`](docs/devops/GIT_WORKFLOW.md) — branches, commits e Pull Requests
- [`docs/decisions/`](docs/decisions/) — decisões arquiteturais (ADRs)

## Contribuição

O trabalho segue um GitHub Flow simplificado: branches curtas por tarefa (`feat/`, `fix/`, `test/`, `docs/`), commits no padrão Conventional Commits e integração por Pull Request, sem push direto na `main`. Detalhes em [`docs/devops/GIT_WORKFLOW.md`](docs/devops/GIT_WORKFLOW.md) e [`docs/development/CONTRIBUTING.md`](docs/development/CONTRIBUTING.md).

## Segurança

- Operações administrativas verificam sessão e perfil ADMIN no servidor.
- Senhas são armazenadas com hash (Argon2).
- Arquivos `.env` e credenciais não devem ser versionados; use apenas o `.env.example` como referência.
