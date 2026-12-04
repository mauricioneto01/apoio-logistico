-- 0005: segurança do acesso
-- 1) Quem cria conta no "Primeiro acesso" só entra depois que o gestor aprovar (em Equipe).
-- 2) "Ativo = desmarcado" passa a bloquear de verdade (antes só escondia da lista).
-- Quem já tem conta continua ativo. Pode ser rodado mais de uma vez.

create or replace function public.usuario_ativo()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;
revoke execute on function public.usuario_ativo() from public, anon;
grant execute on function public.usuario_ativo() to authenticated;

-- Novos cadastros nascem bloqueados até a aprovação
create or replace function public.criar_perfil_novo_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, nome, email, ativo)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)), 120), new.email, false)
  on conflict (id) do nothing;
  return new;
end $$;

-- Dono do processo só acessa se estiver ativo (a gestora já exige estar ativa)
create or replace function public.pode_acessar_processo(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.processos
    where id = p and ((responsavel_id = auth.uid() and public.usuario_ativo()) or public.eh_gestora())
  );
$$;

-- Perfis: cada um enxerga o próprio; os demais só quem está ativo
drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated
  using (id = auth.uid() or public.usuario_ativo());

-- Processos
drop policy if exists processos_ler on public.processos;
create policy processos_ler on public.processos for select to authenticated
  using ((responsavel_id = auth.uid() and public.usuario_ativo()) or public.eh_gestora());
drop policy if exists processos_criar on public.processos;
create policy processos_criar on public.processos for insert to authenticated
  with check ((responsavel_id = auth.uid() and public.usuario_ativo()) or public.eh_gestora());
drop policy if exists processos_editar on public.processos;
create policy processos_editar on public.processos for update to authenticated
  using ((responsavel_id = auth.uid() and public.usuario_ativo()) or public.eh_gestora())
  with check ((responsavel_id = auth.uid() and public.usuario_ativo()) or public.eh_gestora());
drop policy if exists processos_excluir on public.processos;
create policy processos_excluir on public.processos for delete to authenticated
  using ((responsavel_id = auth.uid() and public.usuario_ativo()) or public.eh_gestora());

-- Contratos
drop policy if exists contratos_ler on public.contratos;
create policy contratos_ler on public.contratos for select to authenticated
  using ((responsavel_id = auth.uid() and public.usuario_ativo()) or public.eh_gestora());
drop policy if exists contratos_criar on public.contratos;
create policy contratos_criar on public.contratos for insert to authenticated
  with check ((responsavel_id = auth.uid() and public.usuario_ativo()) or public.eh_gestora());
drop policy if exists contratos_editar on public.contratos;
create policy contratos_editar on public.contratos for update to authenticated
  using ((responsavel_id = auth.uid() and public.usuario_ativo()) or public.eh_gestora())
  with check ((responsavel_id = auth.uid() and public.usuario_ativo()) or public.eh_gestora());
drop policy if exists contratos_excluir on public.contratos;
create policy contratos_excluir on public.contratos for delete to authenticated
  using ((responsavel_id = auth.uid() and public.usuario_ativo()) or public.eh_gestora());

-- Configurações e normas: só para quem está ativo
drop policy if exists configuracoes_ler on public.configuracoes;
create policy configuracoes_ler on public.configuracoes for select to authenticated using (public.usuario_ativo());
drop policy if exists normas_ler on public.normas;
create policy normas_ler on public.normas for select to authenticated using (public.usuario_ativo());

-- Anexos, orçamentos, histórico e arquivos já usam pode_acessar_processo(), que agora exige estar ativo.
