-- Biker truth facts can be "not reported" (NULL), not only yes/no (P5.7 Batch T).
-- The three columns defaulted to false, so a listing nobody had described said
-- "no bike parking, no hot water, no fireplace", which is wrong for the official-list
-- stays: the list doesn't say. NULL now means "not reported"; hosts and the add
-- form still write true/false.
ALTER TABLE public.stays
  ALTER COLUMN has_bike_parking DROP NOT NULL,
  ALTER COLUMN has_bike_parking SET DEFAULT NULL,
  ALTER COLUMN has_hot_water DROP NOT NULL,
  ALTER COLUMN has_hot_water SET DEFAULT NULL,
  ALTER COLUMN has_fireplace DROP NOT NULL,
  ALTER COLUMN has_fireplace SET DEFAULT NULL;

-- The Batch T listings (20261122120000) were never described by anyone.
UPDATE public.stays
SET has_bike_parking = NULL, has_hot_water = NULL, has_fireplace = NULL
WHERE id IN (
  SELECT id FROM public.stays
  WHERE owner_id IS NULL
    AND description LIKE '%on Tawang district''s official accommodation list (tawang.nic.in, updated 08.10.2026)%'
);
