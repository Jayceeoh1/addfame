-- 79. Ștergerea contului de brand fără pierderea istoricului
--
-- Problema: brands.user_id -> auth.users are ON DELETE CASCADE, iar
-- campaigns / collaborations / brand_transactions au CASCADE pe brand.
-- Ștergerea contului de logare al unui brand ar șterge toate campaniile,
-- colaborările influencerilor și istoricul financiar.
--
-- Soluție: la ștergerea contului de logare, brandul rămâne (anonimizat
-- de /api/brand/delete-account), iar user_id devine NULL.
-- Doar citește și modifică structura; nu șterge date.

alter table public.brands alter column user_id drop not null;

alter table public.brands drop constraint if exists brands_user_id_fkey;
alter table public.brands
  add constraint brands_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;

alter table public.brands add column if not exists deleted_at timestamptz;

-- Verificare: trebuie să apară "ON DELETE SET NULL"
select conname, pg_get_constraintdef(oid)
from pg_constraint
where conrelid = 'public.brands'::regclass and conname = 'brands_user_id_fkey';
