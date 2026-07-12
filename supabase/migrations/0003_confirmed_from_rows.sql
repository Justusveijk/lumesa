-- Make `dishes.allergens_confirmed` a DERIVED cache of the allergen_confirmations
-- rows, so it can never drift out of sync with the actual sign-off record.
--
-- Why: the boolean was being set independently of the rows, and that split has
-- now caused three bugs — go-live activation, the review/go-live count desync,
-- and demo-bistro returning no recommendations (rows present, flag false). The
-- confirmation ROWS are the single source of truth; a dish is "confirmed" iff it
-- has at least one allergen_confirmations row. Voiding deletes the rows.

create or replace function sync_dish_allergens_confirmed()
returns trigger language plpgsql as $$
declare
  target uuid := coalesce(new.dish_id, old.dish_id);
begin
  update dishes d
  set allergens_confirmed = exists (
    select 1 from allergen_confirmations ac where ac.dish_id = target
  )
  where d.id = target;
  return null;
end;
$$;

drop trigger if exists trg_sync_allergens_confirmed on allergen_confirmations;
create trigger trg_sync_allergens_confirmed
  after insert or update or delete on allergen_confirmations
  for each row execute function sync_dish_allergens_confirmed();

-- Backfill (the data fix): recompute the flag from the rows for every dish.
-- This corrects demo-bistro (rows present, flag false) and any other drift.
update dishes d
set allergens_confirmed = exists (
  select 1 from allergen_confirmations ac where ac.dish_id = d.id
);
