-- Drop restrictive category check and add new categories
ALTER TABLE public.destinations DROP CONSTRAINT destinations_category_check;
ALTER TABLE public.destinations ADD CONSTRAINT destinations_category_check 
  CHECK (category = ANY (ARRAY['nature','heritage','adventure','food','culture','waterfall','homestay','picnic','biker-route']));

-- Update existing rows to have discovery_status
UPDATE public.destinations SET discovery_status = 'iconic' WHERE discovery_status = 'iconic' OR discovery_status IS NULL;