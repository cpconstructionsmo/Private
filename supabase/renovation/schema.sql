-- CP RENOVATION (page renovation/) : un espace séparé de app_data, comme le relevé.
-- À exécuter UNE fois dans Supabase › SQL Editor, par la personne qui administre
-- la base (jamais depuis l'application ni depuis une session de développement).
-- Sans danger si on le relance.
--
-- renovation_dossiers : un dossier de préchiffrage par ligne (client, pièces,
--   travaux, corrections, lignes libres) en jsonb, avec un numéro de version pour
--   la concurrence entre appareils : l'écriture n'est acceptée que si la version
--   n'a pas changé (voir renovation/sync.js, fusion à trois voies). Aucune
--   suppression depuis l'application : un dossier se range (champ « archive »).
-- renovation_reglages : réglages partagés, ligne id = 'tarif' = le catalogue
--   tarifaire de l'entreprise (prix HT). Les prix ne sont JAMAIS dans le dépôt
--   public : ils vivent ici, lisibles par les seuls utilisateurs connectés.

create table if not exists public.renovation_dossiers (
  id        uuid primary key,
  donnees   jsonb not null,
  version   bigint not null default 1,
  cree_le   timestamptz not null default now(),
  maj_le    timestamptz not null default now(),
  cree_par  uuid default auth.uid()
);
create index if not exists renovation_dossiers_maj on public.renovation_dossiers (maj_le desc);

create table if not exists public.renovation_reglages (
  id        text primary key,
  donnees   jsonb not null,
  version   bigint not null default 1,
  maj_le    timestamptz not null default now(),
  maj_par   uuid default auth.uid()
);

alter table public.renovation_dossiers enable row level security;
alter table public.renovation_reglages enable row level security;

-- Les utilisateurs connectés de l'application, comme pour app_data et le relevé :
-- toute l'équipe voit les dossiers. Aucun accès anonyme, aucune suppression.
-- IMPORTANT : suppose que l'inscription libre est FERMÉE dans Supabase ›
-- Authentication › Sign In / Providers (« Allow new users to sign up » décoché).
drop policy if exists "renovation dossiers : lecture app" on public.renovation_dossiers;
drop policy if exists "renovation dossiers : création app" on public.renovation_dossiers;
drop policy if exists "renovation dossiers : mise à jour app" on public.renovation_dossiers;
create policy "renovation dossiers : lecture app" on public.renovation_dossiers for select to authenticated using (true);
create policy "renovation dossiers : création app" on public.renovation_dossiers for insert to authenticated with check (true);
create policy "renovation dossiers : mise à jour app" on public.renovation_dossiers for update to authenticated using (true) with check (true);

drop policy if exists "renovation reglages : lecture app" on public.renovation_reglages;
drop policy if exists "renovation reglages : création app" on public.renovation_reglages;
drop policy if exists "renovation reglages : mise à jour app" on public.renovation_reglages;
create policy "renovation reglages : lecture app" on public.renovation_reglages for select to authenticated using (true);
create policy "renovation reglages : création app" on public.renovation_reglages for insert to authenticated with check (true);
create policy "renovation reglages : mise à jour app" on public.renovation_reglages for update to authenticated using (true) with check (true);

-- Photos et documents des dossiers : espace de fichiers PRIVÉ « renovation » (aucun lien public),
-- 20 Mo par fichier. Un fichier s'envoie une seule fois (son identifiant ne sert qu'une fois) :
-- lecture et ajout seulement, ni remplacement ni suppression depuis l'application.
insert into storage.buckets (id, name, public, file_size_limit)
values ('renovation', 'renovation', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = 20971520;

drop policy if exists "renovation fichiers : lecture app" on storage.objects;
drop policy if exists "renovation fichiers : ajout app" on storage.objects;
create policy "renovation fichiers : lecture app" on storage.objects for select to authenticated using (bucket_id = 'renovation');
create policy "renovation fichiers : ajout app" on storage.objects for insert to authenticated with check (bucket_id = 'renovation');
