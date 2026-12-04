-- 0004: listas editáveis pelo gestor + página de normas e conceitos
-- Pode ser rodado mais de uma vez.

-- 1) Libera as listas (modalidade, documento final, tipo de anexo) para o gestor poder incluir novas opções
alter table public.processos drop constraint if exists processos_modalidade_check;
alter table public.processos drop constraint if exists processos_documento_final_check;
alter table public.anexos drop constraint if exists anexos_categoria_check;

-- 2) Normas, portarias e conceitos (todos leem; só o gestor cadastra)
create table if not exists public.normas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null unique,
  categoria text not null default 'Conceito',
  resumo text,
  link text,
  criado_em timestamptz not null default now()
);
alter table public.normas enable row level security;
drop policy if exists normas_ler on public.normas;
create policy normas_ler on public.normas for select to authenticated using (true);
drop policy if exists normas_gestora on public.normas;
create policy normas_gestora on public.normas for all to authenticated
  using (public.eh_gestora()) with check (public.eh_gestora());
grant select, insert, update, delete on public.normas to authenticated;

insert into public.normas (titulo, categoria, resumo, link) values
('Lei nº 14.133/2021 (Lei de Licitações e Contratos)', 'Lei',
 'Base legal de todo o processo de contratação: planejamento (ETP, termo de referência, pesquisa de preços), licitação, contratação direta e contratos.',
 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14133.htm'),
('IN SEGES/ME nº 65/2021 (Pesquisa de preços)', 'Instrução Normativa',
 'Define como fazer a pesquisa de preços das contratações, as fontes de preço aceitas e como pedir orçamentos diretamente aos fornecedores. Confira no regulamento interno do CRECI-SC quantos orçamentos o Conselho exige.',
 'https://www.gov.br/transferegov/pt-br/legislacao/instrucoes-normativas/instrucao-normativa-seges-me-no-65-de-7-de-julho-de-2021-1'),
('Portal Compras.gov.br: Nova Lei de Licitações', 'Referência',
 'Lista oficial dos regulamentos, modelos e orientações da Lei 14.133/2021.',
 'https://www.gov.br/compras/pt-br/nllc'),
('ETP (Estudo Técnico Preliminar)', 'Conceito',
 'Documento que descreve a necessidade da contratação e compara as soluções possíveis, para mostrar que a contratação é viável (Lei 14.133/2021, art. 18, §1º). No setor, pode ser simplificado ou completo e é assinado pela Doriellen e pela Aline.',
 null),
('FD (Formalização da Demanda)', 'Conceito',
 'Documento que registra a necessidade da área e dá início ao processo. No setor há a FD de nova contratação e a FD de renovação e aditamento, assinadas pela Doriellen e pelo Jordani.',
 null),
('Termo de Referência', 'Conceito',
 'Documento com a descrição do que será contratado, as regras de execução e o valor estimado, que orienta a licitação e o contrato (Lei 14.133/2021, art. 6º, XXIII).',
 null),
('Pesquisa de preços', 'Conceito',
 'Levantamento dos preços praticados no mercado para estimar o valor da contratação (Lei 14.133/2021, art. 23). Os orçamentos de fornecedores cadastrados no processo fazem parte dessa pesquisa.',
 null),
('Dispensa de licitação', 'Conceito',
 'Contratação direta, sem licitação, nas hipóteses do art. 75 da Lei 14.133/2021. Os valores-limite são atualizados por decreto: confira o valor vigente antes de decidir.',
 null),
('Termo Aditivo', 'Conceito',
 'Documento que altera um contrato em vigor, como prorrogar a vigência ou ajustar o valor (Lei 14.133/2021, art. 124; prazos de serviços contínuos, art. 107).',
 null),
('Ordem de Compra', 'Conceito',
 'Instrumento usado em compras e serviços de menor porte no lugar do contrato, quando a lei permite (Lei 14.133/2021, art. 95). No setor: salvar na pasta do contrato, imprimir, guardar no escaninho e colar o post-it.',
 null),
('Autentique', 'Procedimento interno',
 'Plataforma de assinatura eletrônica. Os links vão primeiro para a Doriellen, que confere e encaminha. ETP: Doriellen e Aline. FD: Doriellen e Jordani. Depois, devolver os assinados ao mesmo analista da Licitação, com a Doriellen em cópia.',
 null)
on conflict (titulo) do nothing;
