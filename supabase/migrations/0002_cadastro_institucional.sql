-- 1) Permissões de tabela para usuários logados e
-- 2) permite que os colegas criem a própria conta no primeiro acesso,
-- mas só com e-mail institucional @creci-sc.gov.br.
-- Quem se cadastra entra como "colaborador" (vê só os próprios processos).

create or replace function public.validar_email_institucional()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) not like '%@creci-sc.gov.br' then
    raise exception 'Cadastro permitido apenas para e-mails @creci-sc.gov.br';
  end if;
  return new;
end $$;

drop trigger if exists validar_email_institucional on auth.users;
create trigger validar_email_institucional before insert on auth.users
  for each row execute function public.validar_email_institucional();

-- Garante perfil para quem já tinha usuário criado antes do banco
insert into public.perfis (id, nome, email)
select id, coalesce(raw_user_meta_data->>'nome', split_part(email,'@',1)), email from auth.users
on conflict (id) do nothing;

-- Permissões de tabela para usuários logados (projetos novos do Supabase não dão isso automaticamente).
-- Quem vê o quê continua sendo decidido pelas regras RLS.
grant usage on schema public to authenticated;
grant select, update on public.perfis to authenticated;
grant select, insert, update, delete on public.processos to authenticated;
grant select, insert, delete on public.anexos to authenticated;
grant select on public.historico to authenticated;
grant execute on function public.eh_gestora(), public.pode_acessar_processo(uuid) to authenticated;
