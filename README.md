# Setor de Apoio · Acompanhamento de processos

Sistema web (tipo Trello) para acompanhar FD, DP, orçamentos, aditivos e ordens de compra
do CRECI/SC, desde a elaboração até o retorno da licitação e a revisão do orçamento.

## O que tem

- **Login individual** para cada pessoa do setor (Supabase Auth, e-mail e senha).
- **Quadro com o fluxo oficial do Apoio Logístico** (procedimento de elaboração e tramitação para licitação):
  Em elaboração → Em análise na Licitação ⇄ Ajustes solicitados → Coleta de assinaturas →
  Aguardando formalização → Providências finais → Finalizado. Arraste o cartão para mudar de etapa.
- **Checklist de cada etapa** conforme o procedimento (e-mail à Licitação com Doriellen e Aline em cópia,
  links do Autentique primeiro para a Doriellen, devolução ao mesmo analista, arquivamento, envio ao prestador,
  e os passos extras da Ordem de Compra: pasta do contrato, impressão, escaninho e post-it).
- **Documentos**: ETP Simplificado, ETP Completo, FD Nova Contratação, FD Renovação e Aditamento, com
  quem assina cada um (ETP: Doriellen e Aline; FD: Doriellen e Jordani). Documento final esperado:
  Contrato, Termo Aditivo ou Ordem de Compra.
- **Cada colega vê só os próprios processos**; a **gestora vê os de todos**. A regra é aplicada no banco (RLS).
- **Datas automáticas** ao mover o cartão: envio à Licitação, aprovação, devolução dos assinados,
  recebimento do documento final e finalização. Conta quantas rodadas de ajuste o processo teve.
- **Anexos** por tipo (ETP, FD, orçamento, assinados, e-mail da Licitação, contrato, aditivo, OC) no Supabase Storage,
  com a mesma regra de acesso do processo.
- **Histórico automático** de tudo que aconteceu no processo.
- **Painel da gestora**: quantos processos em cada etapa, andamento por pessoa, processos parados (15+ dias na
  mesma etapa), prazos de entrega em aberto, filtros por pessoa, status, modalidade e período, e exportação CSV.

## Configuração

### 1. Banco de dados (Supabase)

Rode no **SQL Editor** do projeto Supabase, em ordem, os arquivos `supabase/migrations/0001_schema.sql`, `0002_cadastro_institucional.sql` , `0003_contratos_orcamentos_emails.sql` (contratos, orçamentos e e-mails prontos) , `0004_listas_normas.sql` (listas editáveis e normas) e `0005_aprovacao_de_acesso.sql` (novos cadastros só entram após aprovação do gestor)
(já aplicado no projeto `mauricioneto01's Project`, id `qxngisywvjflafjkdihu`).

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
- Etapas, textos e checklists: `ETAPAS` em `lib/tipos.ts`.
- Documentos, modalidades e categorias de anexo: `DOCUMENTOS`, `MODALIDADES` e `CATEGORIAS_ANEXO` em `lib/tipos.ts`
  (e as listas correspondentes no `check` do SQL).

## Aviso por e-mail ao gestor

Quando um colega altera um processo (cria, muda de etapa, salva dados, anexa arquivo, cadastra orçamento), o gestor recebe um e-mail.
Para ativar, crie uma conta gratuita em resend.com e, no Vercel (Settings → Environment Variables), cadastre:

- `RESEND_API_KEY`: a chave criada no Resend (nunca coloque no código).
- `NOTIFY_FROM` (opcional): remetente, ex.: `Setor de Apoio <aviso@seudominio.gov.br>`. Sem isso, usa `onboarding@resend.dev`, que só entrega para o e-mail dono da conta Resend.

Depois faça um novo deploy. Alterações feitas pelo próprio gestor não geram aviso.

## Importar planilha

Menu **Importar**: aceita .xlsx ou .csv com títulos na primeira linha, mostra como cada coluna foi entendida e só grava ao clicar em Importar.
