-- P5.1: one listing model. `stays` now holds every kind of local listing:
-- homestays, camps and guesthouses, vehicle rentals (bike, car, taxi),
-- local guides and experiences. One table keeps one approval queue, one
-- map and one enquiry flow; type-specific fields are nullable columns.

ALTER TABLE public.stays
  ADD COLUMN listing_type text NOT NULL DEFAULT 'homestay',
  ADD COLUMN address text CHECK (char_length(address) <= 200),
  ADD COLUMN hours text CHECK (char_length(hours) <= 120),
  ADD COLUMN website text CHECK (website ~ '^https://[^ ]{4,250}$'),
  -- Rentals only: what they rent, and whether you drive it yourself.
  ADD COLUMN vehicles text[] CHECK (vehicles <@ ARRAY['car','bike']::text[] AND cardinality(vehicles) > 0),
  ADD COLUMN drive_mode text CHECK (drive_mode IN ('self_drive','with_driver','both'));

ALTER TABLE public.stays ADD CONSTRAINT stays_listing_type_check CHECK (listing_type IN (
  'homestay','camp','guesthouse','vehicle_rental','guide','experience'
));

-- stay_type is the kind of stay (bamboo hut, treehouse...), so only stays have one.
ALTER TABLE public.stays ALTER COLUMN stay_type DROP NOT NULL;
UPDATE public.stays SET listing_type = 'camp' WHERE stay_type = 'eco_camp';
ALTER TABLE public.stays ADD CONSTRAINT stays_stay_type_only_for_stays CHECK (
  stay_type IS NULL OR listing_type IN ('homestay','camp','guesthouse')
);
ALTER TABLE public.stays ADD CONSTRAINT stays_rental_fields CHECK (
  CASE WHEN listing_type = 'vehicle_rental'
    THEN vehicles IS NOT NULL AND drive_mode IS NOT NULL
    ELSE vehicles IS NULL AND drive_mode IS NULL
  END
);

CREATE INDEX stays_type_status_idx ON public.stays (listing_type, status);

-- The Guwahati rental agencies that lived in src/components/planner/rental-data.ts,
-- from their public business listings. Verified: they were already shown as-is.
INSERT INTO public.stays (name, village, state, description, address, hours, host_phone, vehicles, drive_mode, listing_type, stay_type, status)
SELECT v.name, v.village, v.state, v.description, v.address, v.hours, v.phone, v.vehicles, v.drive_mode, 'vehicle_rental', NULL, 'verified'
FROM (VALUES
  ('Crazy Carz', 'Guwahati', 'Assam', 'Freedom, flexibility, and fantastic destinations — self-drive car rentals in Guwahati.', 'Uzan Bazar, Jahaz Ghat, Guwahati', 'Open 24 hours', '084538 26474', ARRAY['car'], 'self_drive'),
  ('The Copilot Car Rental Service', 'Guwahati', 'Assam', 'Self-drive cars, chauffeur services, and curated tour packages in Guwahati.', 'Barsajai, Shangrila Towers, 2nd Floor, Guwahati', 'Open 24 hours', '084719 59560', ARRAY['car'], 'both'),
  ('Zoom Northeast Tours and Travels', 'Guwahati', 'Assam', 'TT on Rent — includes Tolls, Parking, Fuel, Driver''s Night Allowance, and Road Tax. 12–26 Seats.', 'August Kranti Path, Guwahati', 'Open 24 hours', '096783 66356', ARRAY['car'], 'with_driver'),
  ('Country Rides', 'Guwahati', 'Assam', 'Rental bikes and scooties at very affordable prices.', 'H.no 5, Udayan Path, Krishnapur-Jayanagar Rd, Guwahati', 'Open 24 hours', '099582 97569', ARRAY['bike'], 'self_drive'),
  ('RK Rentals', 'Guwahati', 'Assam', 'Self-drive car and bike rental in Guwahati with on-site services.', 'Nilgiri Path, Guwahati', 'Opens 6 am', '086388 70746', ARRAY['car','bike'], 'self_drive'),
  ('ri Rides', 'Guwahati', 'Assam', 'Self-drive car and bike rental with a large fleet and competitive pricing.', 'H/No 49, Hatigaon Main Rd, Guwahati', 'Opens 7 am', '095555 81581', ARRAY['car','bike'], 'self_drive'),
  ('Country Wheels', 'Guwahati', 'Assam', 'Bikes and cars rental with on-site services and website booking.', 'Patarkuchi Rd, Guwahati', 'Opens 9 am', '098647 08447', ARRAY['car','bike'], 'self_drive'),
  ('Razzle Rides', 'Guwahati', 'Assam', 'Prompt service and quite reasonable rates for self-drive rentals.', 'RG Baruah Rd, opp. City Center, Guwahati', 'Open 24 hours', '087210 57612', ARRAY['car'], 'self_drive'),
  ('Zoomera Self Drive Cars and Bikes', 'Guwahati', 'Assam', 'Self-drive cars and bikes with on-site services.', 'Guwahati', 'Open 24 hours', '080113 15121', ARRAY['car','bike'], 'self_drive'),
  ('BrozCars', 'Guwahati', 'Assam', 'Cars, bikes, and scooties for self-drive rental.', 'Namghar Path, near Urban Mantra, Guwahati', 'Open 24 hours', '070861 00215', ARRAY['car','bike'], 'self_drive'),
  ('GEAR UP NOW', 'Guwahati', 'Assam', 'Reliable service and well-maintained vehicles for self-drive.', 'Nilachal Housing Society, Bhetapara, Guwahati', 'Open 24 hours', NULL, ARRAY['car'], 'self_drive'),
  ('Happydrive Rentals', 'Guwahati', 'Assam', 'Reasonable rates and perfect vehicles for your Northeast adventure.', 'H.no 49, Basistha Chariali Road, Guwahati', 'Open 24 hours', '093959 58055', ARRAY['car'], 'both'),
  ('Nextgear Rentals', 'Guwahati', 'Assam', 'Awesome service and well-maintained vehicles for self-drive trips.', 'Guwahati, Assam', 'Open 24 hours', '081358 29196', ARRAY['car'], 'self_drive'),
  ('Drive Guwahati Self Drive', 'Guwahati', 'Assam', 'Affordable rates and well-maintained vehicles.', 'Royal Path, near Royal Global University, Guwahati', 'Open 24 hours', '097073 42770', ARRAY['car'], 'self_drive'),
  ('GET RIDE SELF DRIVE', 'Guwahati', 'Assam', 'Well-maintained cars and very good service.', 'Dargah Rd, near SBI Building, Guwahati', 'Open 24 hours', '070020 82310', ARRAY['car'], 'self_drive'),
  ('Bhara Gari - Car Rental Guwahati', 'Guwahati', 'Assam', 'Cars and bikes in great condition at reasonable prices.', 'Pub Sarania Rd, Guwahati', 'Open 24 hours', '081338 84198', ARRAY['car','bike'], 'both'),
  ('AM Bike and Car Rental', 'Guwahati', 'Assam', 'Well-maintained bikes for stress-free trips.', 'Pillingkata Rd, near Pragati Path, Guwahati', 'Open 24 hours', '070028 90410', ARRAY['car','bike'], 'self_drive'),
  ('Zoom Ride Self Drive', 'Charili', 'Assam', 'Good service and good prices for car and bike rentals.', 'Charili, Assam', 'Opens 7 am', '097061 42843', ARRAY['car','bike'], 'self_drive'),
  ('SAWARI AS-01 CAR / BIKE RENTAL', 'Guwahati', 'Assam', 'Clean vehicles, well maintained, and low rates.', 'PD Chaliha Rd, Guwahati', 'Open 24 hours', '060008 44088', ARRAY['car','bike'], 'both')
) AS v(name, village, state, description, address, hours, phone, vehicles, drive_mode)
WHERE NOT EXISTS (
  SELECT 1 FROM public.stays s WHERE s.listing_type = 'vehicle_rental' AND s.name = v.name
);
