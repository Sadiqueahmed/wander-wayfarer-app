-- R1.31d-2: fix "Asia first green village" on the Khonoma card.
-- Matches the wording used elsewhere in the app (stateGuides, communities).
-- Data only, safe to apply before or after the deploy.
update public.destinations
set description = 'India''s first green village'
where name = 'Khonoma' and description = 'Asia first green village';
