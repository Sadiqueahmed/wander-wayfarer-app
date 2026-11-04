/**
 * DEMO STAYS — placeholder content for the /stays hub.
 *
 * The places (villages, states, approximate coordinates, stay styles) are real
 * Northeast destinations, but every host name, phone number, price and amenity
 * below is a PLACEHOLDER. Numbers are deliberately non-working (+91 00000 00000)
 * and the UI disables Call / WhatsApp for any entry with `is_demo: true`.
 *
 * Replace with verified rows in `public.stays` before launch.
 */
import type { Stay } from "@/types/stay";

const DEMO_PHONE = "+91 00000 00000";

const base = {
  host_name: "Demo Host",
  host_phone: DEMO_PHONE,
  host_whatsapp: DEMO_PHONE,
  image_url: null,
  status: "verified",
  submitted_by: null,
  created_at: "2026-11-04T00:00:00Z",
  updated_at: "2026-11-04T00:00:00Z",
  is_demo: true,
} as const;

export const DEMO_STAYS: Stay[] = [
  {
    ...base,
    id: "demo-shnongpdeng",
    name: "Umngot Riverside Bamboo Huts",
    village: "Shnongpdeng",
    state: "Meghalaya",
    stay_type: "bamboo_hut",
    description:
      "Bamboo huts above the glass-clear Umngot river. Kayaking, cliff jumping and night camping on the riverbank.",
    latitude: 25.17,
    longitude: 92.02,
    price_min: 1500,
    price_max: 3000,
    host_community: "Khasi / Jaintia",
    has_bike_parking: true,
    has_hot_water: false,
    has_fireplace: true,
    network_reliability: "patchy",
  },
  {
    ...base,
    id: "demo-mawlynnong",
    name: "Mawlynnong Canopy Treehouse",
    village: "Mawlynnong",
    state: "Meghalaya",
    stay_type: "treehouse",
    description:
      "Bamboo treehouse in the village known for its cleanliness, a short walk from the Riwai living root bridge.",
    latitude: 25.2,
    longitude: 91.92,
    price_min: 2000,
    price_max: 3500,
    host_community: "Khasi",
    has_bike_parking: true,
    has_hot_water: true,
    has_fireplace: false,
    network_reliability: "good",
  },
  {
    ...base,
    id: "demo-mechuka",
    name: "Siyom Stream Chalet",
    village: "Mechuka",
    state: "Arunachal Pradesh",
    stay_type: "cottage",
    description:
      "Wooden chalet beside a snow-fed stream at 1,830 m, close to the Samten Yongcha monastery. ILP required.",
    latitude: 28.6,
    longitude: 94.13,
    price_min: 1800,
    price_max: 3200,
    host_community: "Memba",
    has_bike_parking: true,
    has_hot_water: true,
    has_fireplace: true,
    network_reliability: "patchy",
  },
  {
    ...base,
    id: "demo-ziro",
    name: "Hong Village Bamboo Homestay",
    village: "Ziro",
    state: "Arunachal Pradesh",
    stay_type: "homestay",
    description:
      "Traditional raised bamboo home among Apatani rice paddies. Home-cooked meals and rice beer by the hearth. ILP required.",
    latitude: 27.55,
    longitude: 93.83,
    price_min: 1200,
    price_max: 2500,
    host_community: "Apatani",
    has_bike_parking: true,
    has_hot_water: true,
    has_fireplace: true,
    network_reliability: "good",
  },
  {
    ...base,
    id: "demo-pfutsero",
    name: "Pfütsero Stone Cottage",
    village: "Pfütsero",
    state: "Nagaland",
    stay_type: "cottage",
    description:
      "Stone cottage in one of Nagaland's coldest, highest towns. Frosty winter mornings and views to Glory Peak. ILP required.",
    latitude: 25.57,
    longitude: 94.3,
    price_min: 1500,
    price_max: 2800,
    host_community: "Chakhesang",
    has_bike_parking: true,
    has_hot_water: true,
    has_fireplace: true,
    network_reliability: "patchy",
  },
  {
    ...base,
    id: "demo-loktak",
    name: "Loktak Phumdi Floating Hut",
    village: "Loktak Lake",
    state: "Manipur",
    stay_type: "floating_hut",
    description:
      "Thatched hut on a floating phumdi island, close to Keibul Lamjao, the floating national park. Reached by country boat. ILP required.",
    latitude: 24.53,
    longitude: 93.8,
    price_min: 2500,
    price_max: 4000,
    host_community: "Meitei",
    has_bike_parking: false,
    has_hot_water: false,
    has_fireplace: false,
    network_reliability: "none",
  },
  {
    ...base,
    id: "demo-majuli",
    name: "Majuli Mising Eco-Cottage",
    village: "Majuli",
    state: "Assam",
    stay_type: "eco_camp",
    description:
      "Stilted chang ghar cottage on the river island, close to the satras and the mask-making villages. Ferry from Nimati Ghat.",
    latitude: 26.95,
    longitude: 94.17,
    price_min: 1000,
    price_max: 2200,
    host_community: "Mising",
    has_bike_parking: true,
    has_hot_water: false,
    has_fireplace: false,
    network_reliability: "good",
  },
];
