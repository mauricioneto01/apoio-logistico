# Setor de Apoio · Acompanhamento de processos

Sistema web (tipo Trello) para acompanhar FD, DP, orçamentos, aditivos e ordens de compra
do CRECI/SC, desde a elaboração até o retorno da licitação e a revisão do orçamento.

## O que tem

- **Login individual** para cada pessoa do setor (Supabase Auth, e-mail e senha).
- **Quadro por etapa**: Em elaboração → Enviado à licitação → Retornou da licitação → Revisão do orçamento → Concluído.
  Arraste o cartão para mudar de etapa.
- **Cada colega vê só os próprios processos**; a **gestora vê os de todos**. A regra é aplicada no banco (RLS),
  não só na tela.
- **Cartão do processo** com tipo, nº, responsável, status (pendente/resolvido), data do orçamento,
  data de envio à licitação, data de retorno, resultado da revisão (orçamento mantido/atualizado), valor e observações.
- **Anexos** (orçamento, FD, DP, aditivo, ordem de compra, retorno da licitação...) guardados no Supabase Storage,
  com a mesma regra de acesso do processo.
- **Histórico automático** de tudo que aconteceu no processo (mudança de etapa, status, anexos).
- **Automações**: ao mover para “Enviado à licitação” ou “Retornou da licitação”, a data é preenchida com o dia de hoje
  (se estiver vazia). Ao concluir, o status vira “resolvido”.
- **Painel da gestora**: indicadores, andamento por pessoa, lista de processos parados (15+ dias na mesma etapa),
  filtros por pessoa, status, tipo e período, e exportação para planilha (CSV).

## Configuração

### 1. Banco de dados (Supabase)

Rode o arquivo `supabase/migrations/0001_schema.sql` no **SQL Editor** do projeto Supabase
(já aplicado no projeto `apoio-logistico`, se você está usando ele).

Em **Authentication → Sign In / Providers**, desative **Allow new users to sign up**, para que só
quem você cadastrar consiga entrar.

### 2. Cadastrar as pessoas

1. Em **Authentication → Users → Add user → Create new user**, informe e-mail e uma senha provisória
   e marque **Auto Confirm User**. Repita para cada colega e para a gestora.
2. Para tornar alguém gestora, rode no SQL Editor:
   ```sql
   update perfis set papel = 'gestora', nome = 'Nome da Gestora' where email = 'gestora@exemplo.com';
   ```
   Depois disso a própria gestora consegue ajustar nomes e papéis na tela **Equipe**.

### 3. Publicar no Vercel

1. No Vercel, **Add New → Project** e importe este repositório.
2. Em **Environment Variables**, cadastre:
   - `NEXT_PUBLIC_SUPABASE_URL` (Supabase → Project Settings → API → Project URL)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase → Project Settings → API Keys → chave `anon`/publishable)
3. Clique em **Deploy**.
4. No Supabase, em **Authentication → URL Configuration**, coloque o endereço do Vercel em **Site URL**
   (necessário para o link de “Esqueci minha senha”).

### Rodar no computador (opcional)

```bash
cp .env.example .env.local   # preencha com as chaves acima
npm install
npm run dev                  # abre em http://localhost:3000
```

## Ajustes simples

- Dias para considerar um processo “parado”: `DIAS_PARADO` em `lib/tipos.ts`.
- Tipos de processo e categorias de anexo: `TIPOS` e `CATEGORIAS_ANEXO` em `lib/tipos.ts`
  (e as listas correspondentes no `check` do SQL).
