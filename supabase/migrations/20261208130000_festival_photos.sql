-- Festival photos (2026-11-18): one free-licence Wikimedia Commons photo per festival,
-- picked by hand; self-hosted as 1280px WebP in public/images/festivals with metadata
-- stripped. Mopin, Moatsu Mong and Dree have no photo of the festival itself on
-- Commons, so they keep the date block. Keep src/data/northeastEvents.ts in sync.

UPDATE public.northeast_events SET image_url = '/images/festivals/hornbill-festival-2026.webp', image_credit = jsonb_build_object('author', 'Siddharthdhodapkar', 'license', 'CC BY-SA 4.0', 'licenseUrl', 'https://creativecommons.org/licenses/by-sa/4.0', 'sourceUrl', 'https://commons.wikimedia.org/wiki/File:Tribe-man_from_Nagaland.jpg')
  WHERE slug = 'hornbill-festival-2026';
UPDATE public.northeast_events SET image_url = '/images/festivals/bohag-bihu-2027.webp', image_credit = jsonb_build_object('author', 'Donvikro', 'license', 'CC BY-SA 4.0', 'licenseUrl', 'https://creativecommons.org/licenses/by-sa/4.0', 'sourceUrl', 'https://commons.wikimedia.org/wiki/File:Bihu_Dance_,_Festival_of_India.jpg')
  WHERE slug = 'bohag-bihu-2027';
UPDATE public.northeast_events SET image_url = '/images/festivals/ambubachi-mela-2027.webp', image_credit = jsonb_build_object('author', 'Hrishikeskashyap', 'license', 'CC BY-SA 4.0', 'licenseUrl', 'https://creativecommons.org/licenses/by-sa/4.0', 'sourceUrl', 'https://commons.wikimedia.org/wiki/File:Kamakhya_Temple_on_the_Ambubachi_Mela,_2023.jpg')
  WHERE slug = 'ambubachi-mela-2027';
UPDATE public.northeast_events SET image_url = '/images/festivals/nyokum-2027.webp', image_credit = jsonb_build_object('author', 'Nandini Velho', 'license', 'CC BY-SA 3.0', 'licenseUrl', 'https://creativecommons.org/licenses/by-sa/3.0', 'sourceUrl', 'https://commons.wikimedia.org/wiki/File:Nyokum_festival_Nyishi.JPG')
  WHERE slug = 'nyokum-2027';
UPDATE public.northeast_events SET image_url = '/images/festivals/shillong-cherry-blossom-2026.webp', image_credit = jsonb_build_object('author', 'debanutosh', 'license', 'CC0', 'licenseUrl', 'https://creativecommons.org/publicdomain/zero/1.0/', 'sourceUrl', 'https://commons.wikimedia.org/wiki/File:FLOWERING_OF_CHERRY_BLOSSOM_IN_SHILLONG.jpg')
  WHERE slug = 'shillong-cherry-blossom-2026';
UPDATE public.northeast_events SET image_url = '/images/festivals/manipur-sangai-festival-2026.webp', image_credit = jsonb_build_object('author', 'Avra10', 'license', 'CC BY-SA 4.0', 'licenseUrl', 'https://creativecommons.org/licenses/by-sa/4.0', 'sourceUrl', 'https://commons.wikimedia.org/wiki/File:Sangai_festival_Manipur.jpg')
  WHERE slug = 'manipur-sangai-festival-2026';
UPDATE public.northeast_events SET image_url = '/images/festivals/aoling-2027.webp', image_credit = jsonb_build_object('author', 'Sujansarkarphotography', 'license', 'CC BY-SA 4.0', 'licenseUrl', 'https://creativecommons.org/licenses/by-sa/4.0', 'sourceUrl', 'https://commons.wikimedia.org/wiki/File:Konyak_Women.jpg')
  WHERE slug = 'aoling-2027';
UPDATE public.northeast_events SET image_url = '/images/festivals/solung-2027.webp', image_credit = jsonb_build_object('author', 'Research Institute of World’s Ancient Traditions Cultures and Heritage', 'license', 'CC BY-SA 4.0', 'licenseUrl', 'https://creativecommons.org/licenses/by-sa/4.0', 'sourceUrl', 'https://commons.wikimedia.org/wiki/File:Ponung_dance_performance_of_Adi_women_minyong_at_high_altitude,_Gete_village,_Upper_Siang_district.jpg')
  WHERE slug = 'solung-2027';
