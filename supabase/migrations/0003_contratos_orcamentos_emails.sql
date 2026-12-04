-- Melhorias para a licitação:
-- 1) Contratos com data de vigência (avisos de renovação)
-- 2) Orçamentos de cada processo, com validade
-- 3) Configurações de e-mail (Licitação, Doriellen, Aline) para os e-mails prontos

-- ============ CONTRATOS ============
create table if not exists public.contratos (
  id uuid primary key default gen_random_uuid(),
  numero text,
  objeto text not null,
  fornecedor text,
  responsavel_id uuid not null default auth.uid() references public.perfis(id),
  data_inicio date,
  data_fim date not null,
  valor numeric(14,2),
  observacoes text,
  processo_renovacao_id uuid references public.processos(id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists contratos_fim_idx on public.contratos(data_fim);

alter table public.contratos enable row level security;
drop policy if exists contratos_ler on public.contratos;
create policy contratos_ler on public.contratos for select to authenticated
  using (responsavel_id = auth.uid() or public.eh_gestora());
drop policy if exists contratos_criar on public.contratos;
create policy contratos_criar on public.contratos for insert to authenticated
  with check (responsavel_id = auth.uid() or public.eh_gestora());
drop policy if exists contratos_editar on public.contratos;
create policy contratos_editar on public.contratos for update to authenticated
  using (responsavel_id = auth.uid() or public.eh_gestora())
  with check (responsavel_id = auth.uid() or public.eh_gestora());
drop policy if exists contratos_excluir on public.contratos;
create policy contratos_excluir on public.contratos for delete to authenticated
  using (responsavel_id = auth.uid() or public.eh_gestora());

-- ============ ORÇAMENTOS ============
create table if not exists public.orcamentos (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processos(id) on delete cascade,
  fornecedor text not null,
  valor numeric(14,2) not null,
  data_orcamento date,
  data_validade date,
  observacao text,
  criado_por uuid default auth.uid() references public.perfis(id),
  criado_em timestamptz not null default now()
);
create index if not exists orcamentos_processo_idx on public.orcamentos(processo_id);

alter table public.orcamentos enable row level security;
drop policy if exists orcamentos_ler on public.orcamentos;
create policy orcamentos_ler on public.orcamentos for select to authenticated
  using (public.pode_acessar_processo(processo_id));
drop policy if exists orcamentos_criar on public.orcamentos;
create policy orcamentos_criar on public.orcamentos for insert to authenticated
  with check (public.pode_acessar_processo(processo_id));
drop policy if exists orcamentos_editar on public.orcamentos;
create policy orcamentos_editar on public.orcamentos for update to authenticated
  using (public.pode_acessar_processo(processo_id)) with check (public.pode_acessar_processo(processo_id));
drop policy if exists orcamentos_excluir on public.orcamentos;
create policy orcamentos_excluir on public.orcamentos for delete to authenticated
  using (public.pode_acessar_processo(processo_id));

create or replace function public.orcamentos_registrar_historico()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into historico(processo_id, usuario_id, acao)
    values (new.processo_id, auth.uid(), 'Orçamento adicionado: ' || new.fornecedor || ' (R$ ' || new.valor || ')');
    return new;
  else
    insert into historico(processo_id, usuario_id, acao)
    select old.processo_id, auth.uid(), 'Orçamento removido: ' || old.fornecedor
    where exists (select 1 from processos where id = old.processo_id);
    return old;
  end if;
end $$;
drop trigger if exists orcamentos_registrar_historico on public.orcamentos;
create trigger orcamentos_registrar_historico after insert or delete on public.orcamentos
  for each row execute function public.orcamentos_registrar_historico();

-- ============ E-MAIL DO ANALISTA NO PROCESSO ============
alter table public.processos add column if not exists email_analista_licitacao text;

-- ============ CONFIGURAÇÕES ============
create table if not exists public.configuracoes (
  chave text primary key,
  valor text
);
alter table public.configuracoes enable row level security;
drop policy if exists configuracoes_ler on public.configuracoes;
create policy configuracoes_ler on public.configuracoes for select to authenticated using (true);
drop policy if exists configuracoes_gestora on public.configuracoes;
create policy configuracoes_gestora on public.configuracoes for all to authenticated
  using (public.eh_gestora()) with check (public.eh_gestora());

insert into public.configuracoes (chave, valor) values
  ('email_licitacao', ''), ('email_doriellen', ''), ('email_aline', ''), ('email_jordani', '')
on conflict (chave) do nothing;

-- ============ PERMISSÕES ============
grant select, insert, update, delete on public.contratos to authenticated;
grant select, insert, update, delete on public.orcamentos to authenticated;
grant select, insert, update, delete on public.configuracoes to authenticated;
