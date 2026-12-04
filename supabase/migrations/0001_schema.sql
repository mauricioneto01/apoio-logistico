-- Sistema de acompanhamento de processos do Setor de Apoio
-- Tabelas, permissões (RLS) e armazenamento de anexos.

-- ============ PERFIS ============
create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text,
  papel text not null default 'colaborador' check (papel in ('colaborador','gestora')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Cria o perfil automaticamente quando um usuário é cadastrado
create or replace function public.criar_perfil_novo_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, nome, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)), new.email)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil_novo_usuario();

-- Perfis de usuários que já existiam antes desta migração
insert into public.perfis (id, nome, email)
select id, coalesce(raw_user_meta_data->>'nome', split_part(email,'@',1)), email from auth.users
on conflict (id) do nothing;

create or replace function public.eh_gestora()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'gestora' and ativo);
$$;

-- ============ PROCESSOS ============
-- Etapas seguem o "Procedimento – Fluxo de elaboração e tramitação de documentos para licitação":
-- elaboracao → analise_licitacao ⇄ ajustes → assinaturas → aguardando_formalizacao → providencias → concluido
create table if not exists public.processos (
  id uuid primary key default gen_random_uuid(),
  numero text,
  titulo text not null,
  modalidade text not null default 'Nova contratação'
    check (modalidade in ('Nova contratação','Renovação','Aditamento')),
  documentos text[] not null default '{}'
    check (documentos <@ array['ETP – Simplificado','ETP – Completo','FD – Nova Contratação','FD – Renovação e Aditamento']),
  documento_final text
    check (documento_final in ('Contrato','Termo Aditivo','Ordem de Compra')),
  responsavel_id uuid not null default auth.uid() references public.perfis(id),
  etapa text not null default 'elaboracao'
    check (etapa in ('elaboracao','analise_licitacao','ajustes','assinaturas','aguardando_formalizacao','providencias','concluido')),
  status text not null default 'pendente' check (status in ('pendente','resolvido')),
  checklist jsonb not null default '{}'::jsonb,
  analista_licitacao text,
  fornecedor text,
  valor numeric(14,2),
  resultado_revisao text check (resultado_revisao in ('mantido','atualizado')),
  rodadas_ajuste int not null default 0,
  data_orcamento date,
  data_envio_licitacao date,
  data_aprovacao_licitacao date,
  data_devolucao_assinados date,
  data_recebimento_final date,
  data_envio_prestador date,
  prazo_entrega date,
  data_conclusao date,
  observacoes text,
  etapa_alterada_em timestamptz not null default now(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists processos_responsavel_idx on public.processos(responsavel_id);
create index if not exists processos_etapa_idx on public.processos(etapa);

-- ============ ANEXOS ============
create table if not exists public.anexos (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processos(id) on delete cascade,
  nome_arquivo text not null,
  caminho text not null unique,
  categoria text not null default 'Outro'
    check (categoria in ('ETP','FD','Orçamento','ETP/FD assinado','E-mail / parecer da Licitação',
                         'Contrato','Termo Aditivo','Ordem de Compra','Outro')),
  tamanho bigint,
  tipo_mime text,
  enviado_por uuid default auth.uid() references public.perfis(id),
  criado_em timestamptz not null default now()
);
create index if not exists anexos_processo_idx on public.anexos(processo_id);

-- ============ HISTÓRICO ============
create table if not exists public.historico (
  id bigint generated always as identity primary key,
  processo_id uuid not null references public.processos(id) on delete cascade,
  usuario_id uuid references public.perfis(id),
  acao text not null,
  criado_em timestamptz not null default now()
);
create index if not exists historico_processo_idx on public.historico(processo_id);

-- ============ AUTOMAÇÕES ============
create or replace function public.nome_etapa(e text) returns text language sql immutable as $$
  select case e
    when 'elaboracao' then 'Em elaboração'
    when 'analise_licitacao' then 'Em análise na Licitação'
    when 'ajustes' then 'Ajustes solicitados'
    when 'assinaturas' then 'Coleta de assinaturas'
    when 'aguardando_formalizacao' then 'Aguardando formalização'
    when 'providencias' then 'Providências finais'
    when 'concluido' then 'Finalizado' else e end;
$$;

create or replace function public.processos_antes_salvar()
returns trigger language plpgsql set search_path = public as $$
begin
  new.atualizado_em := now();
  if tg_op = 'INSERT' or new.etapa is distinct from old.etapa then
    new.etapa_alterada_em := now();
    -- Preenche datas automaticamente ao mover o cartão (só se estiverem vazias)
    if new.etapa = 'analise_licitacao' and new.data_envio_licitacao is null then
      new.data_envio_licitacao := current_date;
    end if;
    if new.etapa = 'ajustes' and tg_op = 'UPDATE' then
      new.rodadas_ajuste := coalesce(old.rodadas_ajuste, 0) + 1;
    end if;
    if new.etapa = 'assinaturas' and new.data_aprovacao_licitacao is null then
      new.data_aprovacao_licitacao := current_date;
    end if;
    if new.etapa = 'aguardando_formalizacao' and new.data_devolucao_assinados is null then
      new.data_devolucao_assinados := current_date;
    end if;
    if new.etapa = 'providencias' and new.data_recebimento_final is null then
      new.data_recebimento_final := current_date;
    end if;
    if new.etapa = 'concluido' then
      new.status := 'resolvido';
      new.data_conclusao := coalesce(new.data_conclusao, current_date);
    elsif tg_op = 'UPDATE' and old.etapa = 'concluido' then
      new.status := 'pendente';
      new.data_conclusao := null;
    end if;
  end if;
  -- Colaborador não pode transferir o processo para outra pessoa
  if tg_op = 'UPDATE' and new.responsavel_id is distinct from old.responsavel_id
     and not public.eh_gestora() then
    raise exception 'Apenas a gestora pode trocar o responsável do processo';
  end if;
  return new;
end $$;

drop trigger if exists processos_antes_salvar on public.processos;
create trigger processos_antes_salvar before insert or update on public.processos
  for each row execute function public.processos_antes_salvar();

create or replace function public.processos_registrar_historico()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into historico(processo_id, usuario_id, acao) values (new.id, auth.uid(), 'Processo criado');
  else
    if new.etapa is distinct from old.etapa then
      insert into historico(processo_id, usuario_id, acao)
      values (new.id, auth.uid(), 'Etapa: ' || nome_etapa(old.etapa) || ' → ' || nome_etapa(new.etapa));
    end if;
    if new.status is distinct from old.status then
      insert into historico(processo_id, usuario_id, acao)
      values (new.id, auth.uid(), 'Status alterado para ' || new.status);
    end if;
    if new.resultado_revisao is distinct from old.resultado_revisao and new.resultado_revisao is not null then
      insert into historico(processo_id, usuario_id, acao)
      values (new.id, auth.uid(), 'Revisão do orçamento: ' || new.resultado_revisao);
    end if;
    if new.responsavel_id is distinct from old.responsavel_id then
      insert into historico(processo_id, usuario_id, acao)
      values (new.id, auth.uid(), 'Responsável alterado');
    end if;
  end if;
  return new;
end $$;

drop trigger if exists processos_registrar_historico on public.processos;
create trigger processos_registrar_historico after insert or update on public.processos
  for each row execute function public.processos_registrar_historico();

create or replace function public.anexos_registrar_historico()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into historico(processo_id, usuario_id, acao)
    values (new.processo_id, auth.uid(), 'Anexo adicionado: ' || new.nome_arquivo);
    return new;
  else
    insert into historico(processo_id, usuario_id, acao)
    select old.processo_id, auth.uid(), 'Anexo removido: ' || old.nome_arquivo
    where exists (select 1 from processos where id = old.processo_id);
    return old;
  end if;
end $$;

drop trigger if exists anexos_registrar_historico on public.anexos;
create trigger anexos_registrar_historico after insert or delete on public.anexos
  for each row execute function public.anexos_registrar_historico();

-- ============ PERMISSÕES (RLS) ============
-- Regra: cada colega vê e edita apenas os próprios processos; a gestora vê e edita todos.
create or replace function public.pode_acessar_processo(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.processos
    where id = p and (responsavel_id = auth.uid() or public.eh_gestora())
  );
$$;

alter table public.perfis enable row level security;
alter table public.processos enable row level security;
alter table public.anexos enable row level security;
alter table public.historico enable row level security;

drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated using (true);
drop policy if exists perfis_gestora_editar on public.perfis;
create policy perfis_gestora_editar on public.perfis for update to authenticated
  using (public.eh_gestora()) with check (public.eh_gestora());

drop policy if exists processos_ler on public.processos;
create policy processos_ler on public.processos for select to authenticated
  using (responsavel_id = auth.uid() or public.eh_gestora());
drop policy if exists processos_criar on public.processos;
create policy processos_criar on public.processos for insert to authenticated
  with check (responsavel_id = auth.uid() or public.eh_gestora());
drop policy if exists processos_editar on public.processos;
create policy processos_editar on public.processos for update to authenticated
  using (responsavel_id = auth.uid() or public.eh_gestora())
  with check (responsavel_id = auth.uid() or public.eh_gestora());
drop policy if exists processos_excluir on public.processos;
create policy processos_excluir on public.processos for delete to authenticated
  using (responsavel_id = auth.uid() or public.eh_gestora());

drop policy if exists anexos_ler on public.anexos;
create policy anexos_ler on public.anexos for select to authenticated
  using (public.pode_acessar_processo(processo_id));
drop policy if exists anexos_criar on public.anexos;
create policy anexos_criar on public.anexos for insert to authenticated
  with check (public.pode_acessar_processo(processo_id));
drop policy if exists anexos_excluir on public.anexos;
create policy anexos_excluir on public.anexos for delete to authenticated
  using (public.pode_acessar_processo(processo_id));

drop policy if exists historico_ler on public.historico;
create policy historico_ler on public.historico for select to authenticated
  using (public.pode_acessar_processo(processo_id));

-- Permissões de tabela para usuários logados (projetos novos do Supabase não dão isso automaticamente).
-- Quem vê o quê continua sendo decidido pelas regras RLS.
grant usage on schema public to authenticated;
grant select, update on public.perfis to authenticated;
grant select, insert, update, delete on public.processos to authenticated;
grant select, insert, delete on public.anexos to authenticated;
grant select on public.historico to authenticated;
grant execute on function public.eh_gestora(), public.pode_acessar_processo(uuid) to authenticated;

revoke execute on function public.eh_gestora() from anon;
revoke execute on function public.pode_acessar_processo(uuid) from anon;

-- ============ ARMAZENAMENTO DE ARQUIVOS ============
-- Bucket privado; o arquivo fica em <processo_id>/<arquivo> e segue a mesma regra do processo.
insert into storage.buckets (id, name, public, file_size_limit)
values ('anexos', 'anexos', false, 52428800)
on conflict (id) do nothing;

drop policy if exists anexos_storage_ler on storage.objects;
create policy anexos_storage_ler on storage.objects for select to authenticated
  using (bucket_id = 'anexos' and public.pode_acessar_processo(((storage.foldername(name))[1])::uuid));
drop policy if exists anexos_storage_enviar on storage.objects;
create policy anexos_storage_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos' and public.pode_acessar_processo(((storage.foldername(name))[1])::uuid));
drop policy if exists anexos_storage_excluir on storage.objects;
create policy anexos_storage_excluir on storage.objects for delete to authenticated
  using (bucket_id = 'anexos' and public.pode_acessar_processo(((storage.foldername(name))[1])::uuid));
