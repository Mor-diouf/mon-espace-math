-- ============================================================================
-- Mon Espace Math — catégories et corrections (à lancer une fois)
--
-- Supabase : SQL Editor → New query → coller tout ce fichier → Run.
-- Peut être relancé sans danger : aucun document n'est supprimé ni renommé.
--
-- 1. Ajoute le lien « ce document est la correction de… ».
-- 2. Sépare les devoirs et contrôles des examens.
-- 3. Relie les corrections déjà en ligne à leur sujet, quand les titres se correspondent.
-- ============================================================================

-- 1. La correction pointe vers son sujet. Un document qui contient à la fois le sujet
--    et la correction pointe vers lui-même. Si le sujet est retiré, la correction reste.
alter table public.documents
  add column if not exists corrige_de uuid references public.documents (id) on delete set null;

create index if not exists documents_corrige_de_idx on public.documents (corrige_de);

-- 2. « Devoir 2020-2021 », « Contrôle continu 2019-2020 »… étaient rangés avec les examens.
update public.documents
set type = 'Devoir'
where type = 'Examen' and title ~* '^(devoir|contr[oô]le)';

-- 3. « TD2 2022-2023 — Corrigé » va avec « TD2 2022-2023 »,
--    « TD1 2024-2025 — Exercices 3 à 6 — Corrigé » va avec « TD1 2024-2025 ».
update public.documents as c
set corrige_de = s.id
from public.documents as s
where c.type = 'Corrigé'
  and c.corrige_de is null
  and s.type <> 'Corrigé'
  and s.level = c.level
  and s.subject = c.subject
  and s.title = regexp_replace(c.title, '( — Exercices? [^—]*)? — Corrigé.*$', '');

-- L'app relit les colonnes de la table tout de suite.
notify pgrst, 'reload schema';

-- Bilan affiché après le lancement.
select
  count(*) filter (where type = 'Devoir') as devoirs_et_controles,
  count(*) filter (where type = 'Examen') as examens,
  count(*) filter (where corrige_de is not null) as corrections_reliees
from public.documents;
