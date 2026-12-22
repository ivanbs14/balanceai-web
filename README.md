# Balance AI — Frontend

Aplicação web de **gestão financeira pessoal**, desenvolvida com Next.js, React e TypeScript. O Balance AI reúne visão mensal de receitas e despesas, transações, cartões e custos fixos em uma interface integrada à API do projeto.

Este repositório contém o frontend; o backend está em [balanceai-api](https://github.com/ivanbs14/balanceai-api).

**Aplicação em produção:** https://balanceaiw.netlify.app/

## Funcionalidades implementadas no código

- **Autenticação:** login por e-mail e senha, início do fluxo de login com Google, consulta de sessão e logout.
- **Dashboard mensal:** consulta de dados agregados na API conforme usuário e mês selecionado.
- **Transações:** chamadas de criação, edição, exclusão e atualização do status de pagamento.
- **Cartões:** consulta e cadastro; visualização de transações vinculadas a cartões.
- **Custos fixos:** chamadas de cadastro, edição e atualização do status mensal.
- **Interface responsiva:** componentes organizados por funcionalidades, com modais e visualizações financeiras.

As integrações acima estão presentes no código-fonte. O comportamento de ponta a ponta depende da configuração e disponibilidade do backend e do banco de dados.

## Tecnologias

- **Next.js 16** (App Router), **React 19** e **TypeScript**
- **Tailwind CSS 4**, Material UI e Lucide React
- **date-fns** para operações com datas
- API REST com autenticação baseada em cookies

## Arquitetura e integração

```text
Usuário → Next.js / React → API REST (NestJS) → Prisma → PostgreSQL
                     ↕
          Sessão autenticada (cookie)
```

Organização principal:

- `src/app/`: rotas e entrada da aplicação;
- `src/features/auth/`: autenticação e gerenciamento de sessão;
- `src/features/dashboard/`: dashboard, componentes, contratos e comunicação com a API;
- `src/features/dashboard/api.ts`: funções de acesso aos endpoints financeiros.

Exemplos de chamadas utilizadas no frontend:

| Operação | Endpoint |
| --- | --- |
| Consultar sessão | `GET /auth/me` |
| Autenticar | `POST /auth` |
| Consultar dados mensais | `GET /transations/dashboard/:userId/:monthId` |
| Criar transação | `POST /transations` |
| Editar transação | `PUT /transations/:id` |
| Excluir transação | `DELETE /transations/:id` |
| Atualizar status de pagamento | `PATCH /transations/:id/payment-status` |

> A grafia `transations` segue os endpoints existentes no backend.

## Executar localmente

**Pré-requisitos:** Node.js 20+, npm e [Balance API](https://github.com/ivanbs14/balanceai-api) configurada.

```bash
git clone https://github.com/ivanbs14/balanceai-web.git
cd balanceai-web
npm install
```

Crie `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

Execute:

```bash
npm run dev
```

Acesse **http://localhost:3000**. As requisições usam `credentials: "include"`, portanto o backend precisa permitir a origem do frontend e cookies nas configurações de CORS.

## Login no domínio de produção

A função [balance-api](netlify/functions/balance-api.mjs) encaminha `/api` e as rotas de autenticação e do painel financeiro para o Render. O navegador usa o mesmo domínio para o retorno do Google, o cookie de sessão e as chamadas do painel.

1. No cliente OAuth do Google Cloud, adicione `https://balanceaiw.netlify.app/api/auth/google/callback` às URIs de redirecionamento autorizadas. Mantenha o endereço atual durante a migração.
2. Gere um segredo aleatório com pelo menos 32 caracteres. Cadastre o mesmo valor em `BALANCE_WEB_PROXY_SECRET` no Render e na Netlify. Na Netlify, também configure `BALANCE_API_ORIGIN=https://balanceai-api.onrender.com`. Se houver seleção de escopo, use **Functions** para essas duas variáveis.
3. Publique a revisão da API no Render com `FRONTEND_URL=https://balanceaiw.netlify.app` e `GOOGLE_WEB_PROXY_REDIRECT_URI=https://balanceaiw.netlify.app/api/auth/google/callback`. Preserve o `GOOGLE_REDIRECT_URI` atual para o fluxo direto.
4. Depois que a API estiver no ar com essas variáveis, publique o frontend com `NEXT_PUBLIC_SAME_ORIGIN_API=true` no contexto **Production** da Netlify. Se houver seleção de escopo, use **Builds**.
5. No iPhone, abra o site em abas normais do Safari e do Chrome. Entre pelo Google com uma conta já cadastrada, confirme que o painel carrega e recarregue a página para verificar a sessão. Faça logout e confirme que o acesso volta à tela de login.

Para voltar ao fluxo direto, defina `NEXT_PUBLIC_SAME_ORIGIN_API=false` na Netlify e faça um novo build do frontend com o `NEXT_PUBLIC_API_URL` de produção.

## Scripts

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Ambiente de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run start` | Executa o build |
| `npm run lint` | Verificação com ESLint |

## Docker

O projeto inclui configuração para containerização; consulte os arquivos Docker/Compose do repositório e ajuste os endereços conforme seu ambiente.

## Projeto relacionado

- [Balance AI — API NestJS](https://github.com/ivanbs14/balanceai-api)
