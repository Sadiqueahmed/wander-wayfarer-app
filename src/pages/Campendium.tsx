import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  Search, Shield, Heart, Leaf, BookOpen, MapPin, FileCheck, Volume2,
  Snowflake, Sun, CloudRain, ThermometerSun, Backpack, AlertTriangle,
  ExternalLink, Bookmark, ChevronRight, Star, Globe, Mountain, Bird,
  Flower2, Bug, Skull, ScrollText, Compass, Users
} from "lucide-react";

/* ───────── TYPES ───────── */
interface KnowledgeCard {
  id: string;
  title: string;
  excerpt: string;
  pillar: 'permit' | 'culture' | 'terrain' | 'nature';
  states: string[];
  tags: string[];
  difficulty?: string;
  author?: string;
  authorBadge?: 'local-pilot' | 'veteran-biker' | 'community-expert';
  link?: string;
}

/* ───────── DATA ───────── */
const NE_STATES = [
  { id: 'all', name: 'All States', emoji: '🗺️' },
  { id: 'assam', name: 'Assam', emoji: '🦏' },
  { id: 'meghalaya', name: 'Meghalaya', emoji: '🌧️' },
  { id: 'arunachal', name: 'Arunachal Pradesh', emoji: '🏔️' },
  { id: 'nagaland', name: 'Nagaland', emoji: '🎭' },
  { id: 'manipur', name: 'Manipur', emoji: '💃' },
  { id: 'mizoram', name: 'Mizoram', emoji: '⛪' },
  { id: 'tripura', name: 'Tripura', emoji: '🏛️' },
  { id: 'sikkim', name: 'Sikkim', emoji: '🙏' },
];

const PILLAR_META = {
  permit: { icon: Shield, label: 'Permits & Logistics', color: 'text-primary' },
  culture: { icon: Heart, label: 'Tribal Etiquette & Language', color: 'text-accent' },
  terrain: { icon: Mountain, label: 'Terrain & Weather', color: 'text-river' },
  nature: { icon: Leaf, label: 'Flora, Fauna & Legends', color: 'text-forest' },
};

const PERMIT_DATA: Record<string, { type: string; required: boolean; portal: string; successRate: number; steps: string[]; tips: string }> = {
  arunachal: {
    type: 'Inner Line Permit (ILP)',
    required: true,
    portal: 'https://arunachalilp.com',
    successRate: 78,
    steps: [
      'Register on arunachalilp.com with valid ID',
      'Fill application with travel dates & destinations',
      'Upload passport-size photo + ID proof',
      'Pay ₹100 fee online',
      'Download approved ILP (usually 24-48hrs)',
      'Carry 4 printed copies while traveling'
    ],
    tips: 'Apply at least 7 days before travel. Gate permits at Bhalukpong are faster on weekdays. The online portal can be slow — try early mornings.'
  },
  nagaland: {
    type: 'Inner Line Permit (ILP)',
    required: true,
    portal: 'https://ilp.nagaland.gov.in',
    successRate: 85,
    steps: [
      'Visit ilp.nagaland.gov.in',
      'Register and fill form with itinerary',
      'Upload ID proof (Aadhaar/Passport)',
      'Pay ₹100 fee',
      'Receive ILP via email in 2-3 days'
    ],
    tips: 'During Hornbill Festival (Dec), processing is faster due to tourism push. Keep copies at every checkpoint in Dimapur.'
  },
  mizoram: {
    type: 'Inner Line Permit (ILP)',
    required: true,
    portal: 'https://mizoramilp.mizoram.gov.in',
    successRate: 82,
    steps: [
      'Apply online at mizoramilp.mizoram.gov.in',
      'Fill personal details and travel plan',
      'Upload photo and ID proof',
      'Pay ₹100 processing fee',
      'Download permit after approval'
    ],
    tips: 'Lengpui Airport has a facilitation desk. Carry physical copies — network is unreliable in rural areas.'
  },
  sikkim: {
    type: 'Restricted Area Permit (RAP/PAP)',
    required: true,
    portal: 'https://sikkimtourism.gov.in',
    successRate: 90,
    steps: [
      'For Nathula/Tsomgo: Book through registered tour operator',
      'For North Sikkim: Apply at Gangtok Tourism Office or online',
      'Submit 2 passport photos + ID proof',
      'Foreign nationals need PAP from Ministry of Home Affairs',
      'Permits are area-specific — apply for each zone'
    ],
    tips: 'North Sikkim permits take 2-3 days. Nathula is closed on Mon-Tue. Indian tourists get permits same day at Gangtok.'
  },
};

const ETIQUETTE_DATA: Record<string, { tribes: string[]; rules: { do: string; dont: string }[]; phrases: { local: string; english: string; lang: string }[] }> = {
  assam: {
    tribes: ['Bodo', 'Mishing', 'Karbi', 'Dimasa'],
    rules: [
      { do: 'Accept Tamul-Paan (betel nut) when offered — it\'s a sign of welcome', dont: 'Don\'t refuse food at a Naamghar (prayer hall) gathering' },
      { do: 'Remove shoes before entering any Sattra (monastery)', dont: 'Don\'t photograph river rituals without permission' },
      { do: 'Greet elders by touching their feet (a sign of respect)', dont: 'Don\'t litter near Brahmaputra ghats — deeply sacred' },
    ],
    phrases: [
      { local: 'Namaskar', english: 'Hello / Greetings', lang: 'Assamese' },
      { local: 'Apuni kenek aase?', english: 'How are you?', lang: 'Assamese' },
      { local: 'Dhanyabaad', english: 'Thank you', lang: 'Assamese' },
      { local: 'Aamar naam...', english: 'My name is...', lang: 'Assamese' },
      { local: 'Eitu koboloi', english: 'How much is this?', lang: 'Assamese' },
    ]
  },
  meghalaya: {
    tribes: ['Khasi', 'Jaintia', 'Garo'],
    rules: [
      { do: 'Ask permission before entering Sacred Groves (Law Kyntang)', dont: 'Don\'t litter near Sacred Groves — it\'s a spiritual offense punishable by village councils' },
      { do: 'Follow the matrilineal tradition — women head the family here', dont: 'Don\'t pluck flowers or break branches in community forests' },
      { do: 'Buy local kwai (betel nut) from village markets to support locals', dont: 'Don\'t play loud music near Mawphlang Sacred Forest' },
    ],
    phrases: [
      { local: 'Kumno?', english: 'How are you?', lang: 'Khasi' },
      { local: 'Phi long kumno?', english: 'Where are you from?', lang: 'Khasi' },
      { local: 'Khublei', english: 'Thank you', lang: 'Khasi' },
      { local: 'Ka sngi kaba suk', english: 'Good day', lang: 'Khasi' },
      { local: 'Nga tip', english: 'I understand', lang: 'Khasi' },
    ]
  },
  nagaland: {
    tribes: ['Angami', 'Ao', 'Konyak', 'Sema', 'Lotha'],
    rules: [
      { do: 'Accept rice beer if offered during festivals — refusing is rude', dont: 'Don\'t photograph Konyak tribe elders\' tattooed faces without explicit consent' },
      { do: 'Participate in community feasts during Hornbill Festival', dont: 'Don\'t enter Morung (youth dormitories) without invitation' },
      { do: 'Bargain gently at local markets — prices are usually fair', dont: 'Don\'t discuss headhunting history casually — it\'s a sensitive topic' },
    ],
    phrases: [
      { local: 'Oho', english: 'Hello', lang: 'Nagamese' },
      { local: 'Kene ase?', english: 'How are you?', lang: 'Nagamese' },
      { local: 'Dhonyobad', english: 'Thank you', lang: 'Nagamese' },
      { local: 'Kitia dam?', english: 'How much?', lang: 'Nagamese' },
      { local: 'Bhalo ase', english: 'I\'m fine', lang: 'Nagamese' },
    ]
  },
  arunachal: {
    tribes: ['Monpa', 'Adi', 'Apatani', 'Nyishi', 'Mishmi'],
    rules: [
      { do: 'Bow slightly when greeting Monpa monks at monasteries', dont: 'Don\'t touch prayer wheels in the wrong direction (always clockwise)' },
      { do: 'Try local Apong (rice beer) when offered by Adi tribes', dont: 'Don\'t wear revealing clothes at Tawang Monastery' },
      { do: 'Hire local guides for Ziro Valley — they know hidden trails', dont: 'Don\'t remove Apatani nose plugs cultural artifacts from villages' },
    ],
    phrases: [
      { local: 'Tashi Delek', english: 'Hello / Blessings', lang: 'Monpa' },
      { local: 'Khamsa hamida', english: 'Thank you', lang: 'Monpa' },
      { local: 'Ayu', english: 'Yes', lang: 'Adi' },
      { local: 'Chalo', english: 'Let\'s go', lang: 'Nyishi' },
      { local: 'Oka', english: 'Water', lang: 'Adi' },
    ]
  },
  manipur: {
    tribes: ['Meitei', 'Naga', 'Kuki', 'Hmar'],
    rules: [
      { do: 'Watch a Manipuri dance performance — it\'s a spiritual art form', dont: 'Don\'t disrespect the Kangla Fort area — it\'s deeply symbolic' },
      { do: 'Try Eromba and Singju from local homes', dont: 'Don\'t take photos at military checkpoints' },
      { do: 'Visit Loktak Lake responsibly — it\'s a fragile ecosystem', dont: 'Don\'t discuss insurgency politics with locals' },
    ],
    phrases: [
      { local: 'Khurumjari', english: 'Hello', lang: 'Manipuri' },
      { local: 'Nang karam leire?', english: 'How are you?', lang: 'Manipuri' },
      { local: 'Thaagatchari', english: 'Thank you', lang: 'Manipuri' },
      { local: 'Kari touri?', english: 'What is this?', lang: 'Manipuri' },
      { local: 'Phajei', english: 'Good / Beautiful', lang: 'Manipuri' },
    ]
  },
  mizoram: {
    tribes: ['Mizo (Lushai)', 'Lai', 'Mara'],
    rules: [
      { do: 'Participate in community life — Mizo "Tlawmngaihna" culture values selfless service', dont: 'Don\'t refuse hospitality — the Mizo will insist you eat' },
      { do: 'Attend a Sunday church service if invited — it\'s a communal experience', dont: 'Don\'t smoke or drink in public outside Aizawl' },
      { do: 'Dress modestly, especially in rural areas', dont: 'Don\'t litter — Mizoram is one of India\'s cleanest states' },
    ],
    phrases: [
      { local: 'Chibai', english: 'Hello', lang: 'Mizo' },
      { local: 'I dam em?', english: 'How are you?', lang: 'Mizo' },
      { local: 'Ka lawm e', english: 'Thank you', lang: 'Mizo' },
      { local: 'Engtin nge?', english: 'How much?', lang: 'Mizo' },
      { local: 'A nuam e', english: 'It\'s nice', lang: 'Mizo' },
    ]
  },
  tripura: {
    tribes: ['Tripuri', 'Reang', 'Jamatia', 'Noatia'],
    rules: [
      { do: 'Visit Ujjayanta Palace and Neermahal with respect for heritage', dont: 'Don\'t enter tribal village ceremonial areas without permission' },
      { do: 'Try traditional Mui Borok (Tripuri) cuisine', dont: 'Don\'t touch bamboo groves near tribal homes — they may be sacred' },
      { do: 'Support local handicraft — Risha weaving is a dying art', dont: 'Don\'t photograph Garia puja rituals without asking' },
    ],
    phrases: [
      { local: 'Nomokar', english: 'Hello', lang: 'Kokborok' },
      { local: 'Nwng mung gaja?', english: 'How are you?', lang: 'Kokborok' },
      { local: 'Bah kwrwi', english: 'Thank you', lang: 'Kokborok' },
      { local: 'Abo nai?', english: 'What is this?', lang: 'Kokborok' },
      { local: 'Gaja', english: 'Good', lang: 'Kokborok' },
    ]
  },
  sikkim: {
    tribes: ['Lepcha', 'Bhutia', 'Nepali'],
    rules: [
      { do: 'Spin prayer wheels clockwise at monasteries', dont: 'Don\'t point feet at Buddhist statues or monks' },
      { do: 'Accept butter tea (Po Cha) when offered — refuse politely if you must', dont: 'Don\'t touch someone\'s head — it\'s sacred in Tibetan-Buddhist culture' },
      { do: 'Carry reusable bags — Sikkim banned plastic in 1998', dont: 'Don\'t pick rhododendrons — they\'re the state flower and protected' },
    ],
    phrases: [
      { local: 'Tashi Delek', english: 'Hello / Blessings', lang: 'Bhutia' },
      { local: 'Acho kaba moo?', english: 'Where are you going?', lang: 'Lepcha' },
      { local: 'Thuji che', english: 'Thank you', lang: 'Sikkimese' },
      { local: 'Kasto cha?', english: 'How are you?', lang: 'Nepali' },
      { local: 'Ramro', english: 'Beautiful', lang: 'Nepali' },
    ]
  },
};

const TERRAIN_DATA: Record<string, { altitude: string; climate: string; bestTime: string; avoid: string; packingZone: 'plains' | 'mid-hills' | 'high-altitude'; hazards: string[] }> = {
  assam: { altitude: '50-200m', climate: 'Tropical Monsoon', bestTime: 'Oct–Mar', avoid: 'Jun–Aug (severe flooding)', packingZone: 'plains', hazards: ['Flash floods', 'Leeches in forests', 'Elephant crossings at night'] },
  meghalaya: { altitude: '500-1800m', climate: 'Subtropical Highland', bestTime: 'Oct–May', avoid: 'Jun–Sep (extreme rain)', packingZone: 'mid-hills', hazards: ['Landslides on NH6', 'Dense fog above 1200m', 'Slippery living root bridges'] },
  arunachal: { altitude: '200-4500m', climate: 'Alpine to Sub-tropical', bestTime: 'Mar–Jun, Sep–Nov', avoid: 'Dec–Feb (heavy snow above 3000m)', packingZone: 'high-altitude', hazards: ['Sela Pass snowstorms', 'Altitude sickness above 3500m', 'Road closures Nov-Mar'] },
  nagaland: { altitude: '200-3800m', climate: 'Sub-tropical to Temperate', bestTime: 'Oct–May', avoid: 'Jun–Sep (monsoon roads)', packingZone: 'mid-hills', hazards: ['Narrow mountain roads', 'Limited fuel stations', 'Network dead zones'] },
  manipur: { altitude: '700-2600m', climate: 'Sub-tropical', bestTime: 'Oct–Mar', avoid: 'Jun–Sep (road disruptions)', packingZone: 'mid-hills', hazards: ['Bandh/blockade culture', 'Limited ATMs outside Imphal', 'Unpredictable weather'] },
  mizoram: { altitude: '400-2100m', climate: 'Mild Tropical', bestTime: 'Oct–Mar', avoid: 'May–Sep (heavy monsoon)', packingZone: 'mid-hills', hazards: ['Steep hairpin roads', 'Limited medical facilities', 'Bamboo death (mass flowering)'] },
  tripura: { altitude: '15-900m', climate: 'Tropical', bestTime: 'Sep–Mar', avoid: 'Apr–Jun (extreme heat)', packingZone: 'plains', hazards: ['Cyclone remnants', 'Humidity-related illness', 'Limited road network'] },
  sikkim: { altitude: '300-8500m', climate: 'Alpine to Subtropical', bestTime: 'Mar–May, Oct–Dec', avoid: 'Jun–Sep (landslides)', packingZone: 'high-altitude', hazards: ['Altitude sickness at Gurudongmar', 'Road collapse on NH10', 'Glacial lake outbursts'] },
};

const PACKING_LISTS: Record<string, string[]> = {
  plains: ['Light cotton clothing', 'Rain poncho', 'Mosquito repellent', 'Sunscreen SPF50', 'Reusable water bottle', 'Basic first-aid kit', 'Torch/headlamp', 'Power bank'],
  'mid-hills': ['Layered clothing', 'Waterproof jacket', 'Trekking shoes', 'Thermal inner (Oct-Feb)', 'Rain cover for bags', 'Leech socks', 'Poncho', 'Altitude medicine', 'Dry bags for electronics'],
  'high-altitude': ['Down jacket', 'Thermal layers (top + bottom)', 'Snow boots', 'Balaclava & gloves', 'UV sunglasses', 'Diamox (altitude sickness)', 'Lip balm SPF', 'Hand warmers', 'Oxygen cylinder (for 4000m+)', 'Emergency blanket'],
};

const NATURE_DATA: Record<string, { fauna: { name: string; status: string; where: string }[]; flora: { name: string; note: string }[]; legend: { title: string; story: string } }> = {
  assam: {
    fauna: [
      { name: 'One-horned Rhinoceros', status: 'Vulnerable', where: 'Kaziranga National Park' },
      { name: 'Hoolock Gibbon', status: 'Endangered', where: 'Hollongapar Gibbon Sanctuary' },
      { name: 'Gangetic River Dolphin', status: 'Endangered', where: 'Brahmaputra River' },
    ],
    flora: [
      { name: 'Foxtail Orchid (Kopou Phool)', note: 'State flower, blooms in April — symbol of Bihu festival' },
      { name: 'Bhut Jolokia (Ghost Pepper)', note: 'World\'s 7th hottest pepper — grown in Nagaon district' },
    ],
    legend: { title: 'The Kamakhya Mystery', story: 'Atop Nilachal Hill in Guwahati sits Kamakhya Temple, where the goddess bleeds every monsoon. The river turns red — science says iron-rich soil, but locals say it\'s divine menstruation. The temple closes for 3 days during Ambubachi Mela, and devotees wait for the "holy cloth" stained with the sacred blood.' }
  },
  meghalaya: {
    fauna: [
      { name: 'Clouded Leopard', status: 'Vulnerable', where: 'Nokrek National Park' },
      { name: 'Red Panda', status: 'Endangered', where: 'Upper Shillong forests' },
      { name: 'Mawphlang Pythons', status: 'Protected', where: 'Mawphlang Sacred Forest' },
    ],
    flora: [
      { name: 'Nepenthes Khasiana (Pitcher Plant)', note: 'Only pitcher plant native to India — found in Jaintia Hills' },
      { name: 'Cherrapunji Moss Gardens', note: 'World\'s wettest region supports unique moss ecosystems' },
    ],
    legend: { title: 'The Jatinga Bird Mystery', story: 'Every September, hundreds of birds dive toward lights in Jatinga village and crash to their death. Scientists theorize it\'s disorientation from monsoon fog and artificial lights, but local Zeme Naga tribes say the spirits of the hills call the birds to their doom. The phenomenon has been documented since the 1900s and remains unexplained.' }
  },
  nagaland: {
    fauna: [
      { name: 'Blyth\'s Tragopan', status: 'Vulnerable', where: 'Mount Saramati' },
      { name: 'Mithun (Semi-wild Gayal)', status: 'Cultural', where: 'Throughout Nagaland' },
    ],
    flora: [
      { name: 'Rhododendron Forest', note: 'Over 30 species found above 2500m in Dzükou Valley' },
      { name: 'Dzükou Lily', note: 'Endemic flower found ONLY in Dzükou Valley — blooms Jun-Jul' },
    ],
    legend: { title: 'The Headhunters\' Last Tattoo', story: 'The Konyak tribe\'s last tattooed headhunters still live in Longwa village. Each facial tattoo represents a head taken in battle. The village chief\'s house straddles the India-Myanmar border — his living room is in India, bedroom in Myanmar. The tradition ended in the 1960s, but the elders carry the marks of a warrior age.' }
  },
  arunachal: {
    fauna: [
      { name: 'Snow Leopard', status: 'Vulnerable', where: 'Tawang district above 4000m' },
      { name: 'Red Panda', status: 'Endangered', where: 'Eaglenest Wildlife Sanctuary' },
      { name: 'Bugun Liocichla', status: 'Critically Endangered', where: 'Eaglenest — discovered in 2006' },
    ],
    flora: [
      { name: 'Blue Vanda Orchid', note: 'State flower — one of the rarest orchids in the world' },
      { name: 'Medicinal Plants of Monpa', note: 'Sowa-Rigpa (Tibetan medicine) uses 200+ plants from the region' },
    ],
    legend: { title: 'The Yeti of Sela Pass', story: 'Truck drivers on the Tezpur-Tawang road report seeing a large, ape-like figure near Sela Pass (4170m) during blizzards. The Monpa people call it "Migoi" and consider it a mountain guardian. In 2008, Indian Army soldiers posted at Sela claimed to have found oversized footprints in the snow. The pass remains one of India\'s highest motorable roads — and its loneliest.' }
  },
  manipur: {
    fauna: [
      { name: 'Sangai (Brow-antlered Deer)', status: 'Critically Endangered', where: 'Keibul Lamjao — world\'s only floating national park' },
      { name: 'Shirui Lily', status: 'Rare', where: 'Shirui Peak, Ukhrul district' },
    ],
    flora: [
      { name: 'Shirui Lily (Lilium Mackliniae)', note: 'Found ONLY on Shirui Peak — blooms May-Jun, cannot be transplanted' },
    ],
    legend: { title: 'The Dancing Deer of Loktak', story: 'The Sangai deer "dances" on floating phumdis (vegetation mats) on Loktak Lake. The Meitei believe it\'s the reincarnation of a prince cursed to live as a deer. With fewer than 260 left, the Sangai is the most endangered deer on Earth — and it exists nowhere else.' }
  },
  mizoram: {
    fauna: [
      { name: 'Mrs. Hume\'s Pheasant', status: 'Vulnerable', where: 'Murlen National Park' },
      { name: 'Leaf Deer', status: 'Newly discovered', where: 'Southern forests — discovered 1999' },
    ],
    flora: [
      { name: 'Bamboo Forests', note: '31 species of bamboo — when they flower every 48 years, it triggers Mautam (famine of rats)' },
    ],
    legend: { title: 'The Mautam: When Bamboo Kills', story: 'Every 48 years, Mizoram\'s bamboo forests flower simultaneously. The seeds trigger a rat population explosion — millions of rats devour crops, causing famine. The last Mautam in 2007 devastated villages. The 1959 Mautam led to starvation so severe it sparked the Mizo independence movement. The next is expected around 2055.' }
  },
  tripura: {
    fauna: [
      { name: 'Capped Langur', status: 'Vulnerable', where: 'Sepahijala Wildlife Sanctuary' },
      { name: 'Spectacled Monkey', status: 'Near Threatened', where: 'Gumti Wildlife Sanctuary' },
    ],
    flora: [
      { name: 'Rubber Plantations', note: 'India\'s 2nd largest rubber producer — plantations cover the hills' },
    ],
    legend: { title: 'The 14 Gods of Tripura', story: 'Chaturdasha Devata Temple in Old Agartala houses 14 deities worshipped by the Tripuri kings. During the July festival, the Maharaja (now ceremonial) still performs rituals. The temple survived invasions and earthquakes since the 15th century — locals say the 14 gods protect the land.' }
  },
  sikkim: {
    fauna: [
      { name: 'Red Panda', status: 'Endangered', where: 'Singalila National Park' },
      { name: 'Blood Pheasant', status: 'State bird', where: 'Above 3000m forests' },
    ],
    flora: [
      { name: 'Rhododendron (36 species)', note: 'State tree — Sikkim has the most species in India. Blooms Mar-May' },
      { name: 'Noble Orchid', note: 'Over 550 orchid species in Sikkim — more than most European countries' },
    ],
    legend: { title: 'The Hidden Valley of Beyul Demoshong', story: 'Tibetan Buddhists believe Sikkim is one of the "Beyul" — sacred hidden valleys blessed by Guru Padmasambhava. When the world ends, the faithful will find refuge here. The Khangchendzonga peak (8586m) is never summited out of respect — climbers stop meters short. The mountain is a living deity.' }
  },
};

const AUTHOR_BADGES = {
  'local-pilot': { label: 'Verified Local Pilot', color: 'bg-accent text-accent-foreground' },
  'veteran-biker': { label: 'Veteran Biker', color: 'bg-secondary text-secondary-foreground' },
  'community-expert': { label: 'Community Expert', color: 'bg-primary text-primary-foreground' },
};

/* ───────── COMPONENT ───────── */
const Campendium = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [selectedState, setSelectedState] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activePillar, setActivePillar] = useState('permit');

  const currentMonth = new Date().getMonth(); // 0-11
  const isMonsoon = currentMonth >= 5 && currentMonth <= 8;
  const isWinter = currentMonth >= 10 || currentMonth <= 1;

  const filteredStates = selectedState === 'all'
    ? Object.keys(ETIQUETTE_DATA)
    : [selectedState];

  const handleSaveToTrip = (title: string) => {
    toast({
      title: "📌 Saved to your trip!",
      description: `"${title}" clipped to your profile.`,
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Hero */}
      <section className="relative py-16 px-4 bg-gradient-to-br from-[hsl(var(--forest))] via-[hsl(var(--forest-light))] to-[hsl(var(--river))]">
        <div className="max-w-6xl mx-auto text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <BookOpen className="h-8 w-8 text-white/90" />
            <h1 className="text-4xl md:text-5xl font-bold text-white font-serif">
              The Northeast Compendium
            </h1>
          </div>
          <p className="text-white/80 text-lg max-w-2xl mx-auto mb-6 font-serif italic">
            The Great Book of the Seven Sisters — Permits, Culture, Terrain & Wild Legends
          </p>

          {/* Search */}
          <div className="relative max-w-xl mx-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              placeholder="Search permits, etiquette, packing lists, wildlife..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12 h-12 rounded-full bg-white/95 border-0 text-foreground text-base"
            />
          </div>

          {/* Seasonal Alert */}
          {isMonsoon && (
            <div className="mt-4 inline-flex items-center gap-2 bg-destructive/90 text-destructive-foreground px-4 py-2 rounded-full text-sm font-medium">
              <CloudRain className="h-4 w-4" />
              Monsoon Active — Check terrain advisories before traveling
            </div>
          )}
          {isWinter && (
            <div className="mt-4 inline-flex items-center gap-2 bg-secondary text-secondary-foreground px-4 py-2 rounded-full text-sm font-medium">
              <Snowflake className="h-4 w-4" />
              Winter Season — High passes may be closed. Verify road status.
            </div>
          )}
        </div>
      </section>

      {/* State Filter Bar */}
      <section className="sticky top-0 z-30 bg-background border-b border-border">
        <div className="max-w-6xl mx-auto px-4 py-3 overflow-x-auto">
          <div className="flex gap-2 min-w-max">
            {NE_STATES.map((state) => (
              <Button
                key={state.id}
                variant={selectedState === state.id ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedState(state.id)}
                className="whitespace-nowrap"
              >
                <span className="mr-1">{state.emoji}</span>
                {state.name}
              </Button>
            ))}
          </div>
        </div>
      </section>

      {/* Pillars */}
      <main className="max-w-6xl mx-auto px-4 py-8">
        <Tabs value={activePillar} onValueChange={setActivePillar}>
          <TabsList className="w-full grid grid-cols-4 h-auto p-1 mb-8">
            {Object.entries(PILLAR_META).map(([key, meta]) => {
              const Icon = meta.icon;
              return (
                <TabsTrigger key={key} value={key} className="flex flex-col gap-1 py-3 text-xs sm:text-sm data-[state=active]:bg-card">
                  <Icon className={`h-5 w-5 ${meta.color}`} />
                  <span className="hidden sm:inline">{meta.label}</span>
                  <span className="sm:hidden">{meta.label.split(' ')[0]}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>

          {/* ═══ PERMIT PILLAR ═══ */}
          <TabsContent value="permit" className="space-y-6">
            <div className="flex items-center gap-3 mb-2">
              <Shield className="h-6 w-6 text-primary" />
              <h2 className="text-2xl font-bold font-serif">The Permit Encyclopedia</h2>
            </div>
            <p className="text-muted-foreground mb-6">Step-by-step guides for ILP, RAP & PAP — with community success rates.</p>

            {filteredStates.filter(s => PERMIT_DATA[s]).length === 0 ? (
              <Card className="p-8 text-center">
                <Shield className="h-12 w-12 mx-auto mb-3 text-accent" />
                <p className="font-semibold text-lg">No permit required!</p>
                <p className="text-muted-foreground">
                  {selectedState === 'all' ? 'Select a specific state to see permit details.' : `${NE_STATES.find(s => s.id === selectedState)?.name} does not require special permits for Indian citizens.`}
                </p>
              </Card>
            ) : (
              <div className="grid md:grid-cols-2 gap-6">
                {filteredStates.filter(s => PERMIT_DATA[s]).map((stateId) => {
                  const permit = PERMIT_DATA[stateId];
                  const stateName = NE_STATES.find(s => s.id === stateId)?.name || stateId;
                  return (
                    <Card key={stateId} className="overflow-hidden border-2 hover:border-primary/30 transition-colors">
                      <CardHeader className="bg-muted/50 pb-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <CardTitle className="font-serif text-lg">{stateName}</CardTitle>
                            <Badge variant="secondary" className="mt-1">{permit.type}</Badge>
                          </div>
                          <Button variant="ghost" size="sm" onClick={() => handleSaveToTrip(`${stateName} Permit Guide`)}>
                            <Bookmark className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-4 space-y-4">
                        {/* Success Rate */}
                        <div>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-muted-foreground">Community Success Rate</span>
                            <span className="font-semibold">{permit.successRate}%</span>
                          </div>
                          <Progress value={permit.successRate} className="h-2" />
                        </div>

                        {/* Steps */}
                        <Accordion type="single" collapsible>
                          <AccordionItem value="steps">
                            <AccordionTrigger className="text-sm font-medium">
                              <span className="flex items-center gap-2"><FileCheck className="h-4 w-4" /> Step-by-Step Process</span>
                            </AccordionTrigger>
                            <AccordionContent>
                              <ol className="space-y-2 pl-1">
                                {permit.steps.map((step, i) => (
                                  <li key={i} className="flex gap-3 text-sm">
                                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-bold">{i + 1}</span>
                                    <span>{step}</span>
                                  </li>
                                ))}
                              </ol>
                            </AccordionContent>
                          </AccordionItem>
                        </Accordion>

                        {/* Tips */}
                        <div className="p-3 rounded-lg bg-muted/50 border text-sm">
                          <p className="font-medium text-xs uppercase tracking-wide text-muted-foreground mb-1">💡 Local Tip</p>
                          <p>{permit.tips}</p>
                        </div>

                        {/* Portal Link */}
                        <Button variant="outline" size="sm" className="w-full" asChild>
                          <a href={permit.portal} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-4 w-4 mr-2" />
                            Official Portal
                          </a>
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* ═══ CULTURE PILLAR ═══ */}
          <TabsContent value="culture" className="space-y-6">
            <div className="flex items-center gap-3 mb-2">
              <Heart className="h-6 w-6 text-accent" />
              <h2 className="text-2xl font-bold font-serif">Tribal Etiquette & Language</h2>
            </div>
            <p className="text-muted-foreground mb-6">Respectful travel starts with understanding. Dos, don'ts & essential phrases for every state.</p>

            <div className="space-y-8">
              {filteredStates.filter(s => ETIQUETTE_DATA[s]).map((stateId) => {
                const data = ETIQUETTE_DATA[stateId];
                const stateName = NE_STATES.find(s => s.id === stateId)?.name || stateId;
                return (
                  <Card key={stateId} className="overflow-hidden">
                    <CardHeader className="bg-muted/50">
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="font-serif text-lg">{stateName}</CardTitle>
                          <div className="flex flex-wrap gap-1 mt-2">
                            {data.tribes.map(t => <Badge key={t} variant="outline" className="text-xs">{t}</Badge>)}
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => handleSaveToTrip(`${stateName} Etiquette`)}>
                          <Bookmark className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-4 space-y-6">
                      {/* Dos and Don'ts */}
                      <div>
                        <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                          <ScrollText className="h-4 w-4" /> Respect Rules
                        </h4>
                        <div className="space-y-3">
                          {data.rules.map((rule, i) => (
                            <div key={i} className="grid grid-cols-2 gap-3">
                              <div className="p-3 rounded-lg bg-accent/10 border border-accent/20 text-sm">
                                <span className="text-accent font-medium">✅ Do:</span>
                                <p className="mt-1">{rule.do}</p>
                              </div>
                              <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm">
                                <span className="text-destructive font-medium">❌ Don't:</span>
                                <p className="mt-1">{rule.dont}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Phrases */}
                      <div>
                        <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                          <Globe className="h-4 w-4" /> Essential Phrases ({data.phrases[0]?.lang})
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {data.phrases.map((phrase, i) => (
                            <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg border bg-card hover:bg-muted/50 transition-colors">
                              <Volume2 className="h-4 w-4 text-primary flex-shrink-0 cursor-pointer hover:text-primary/80" />
                              <div className="flex-1 min-w-0">
                                <p className="font-semibold text-sm">{phrase.local}</p>
                                <p className="text-xs text-muted-foreground">{phrase.english}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* ═══ TERRAIN PILLAR ═══ */}
          <TabsContent value="terrain" className="space-y-6">
            <div className="flex items-center gap-3 mb-2">
              <Mountain className="h-6 w-6" style={{ color: 'hsl(var(--river))' }} />
              <h2 className="text-2xl font-bold font-serif">Terrain & Weather Bible</h2>
            </div>
            <p className="text-muted-foreground mb-6">Altitude, climate, hazards & dynamic packing lists for the Northeast's diverse zones.</p>

            <div className="space-y-6">
              {filteredStates.filter(s => TERRAIN_DATA[s]).map((stateId) => {
                const terrain = TERRAIN_DATA[stateId];
                const stateName = NE_STATES.find(s => s.id === stateId)?.name || stateId;
                const packingList = PACKING_LISTS[terrain.packingZone];
                return (
                  <Card key={stateId} className="overflow-hidden">
                    <CardHeader className="bg-muted/50">
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="font-serif text-lg">{stateName}</CardTitle>
                          <div className="flex flex-wrap gap-2 mt-2 text-xs">
                            <Badge variant="outline"><Mountain className="h-3 w-3 mr-1" />{terrain.altitude}</Badge>
                            <Badge variant="outline"><ThermometerSun className="h-3 w-3 mr-1" />{terrain.climate}</Badge>
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => handleSaveToTrip(`${stateName} Packing List`)}>
                          <Bookmark className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-4 space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-3 rounded-lg border">
                          <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Best Time</p>
                          <p className="font-semibold text-sm flex items-center gap-1"><Sun className="h-4 w-4 text-primary" /> {terrain.bestTime}</p>
                        </div>
                        <div className="p-3 rounded-lg border border-destructive/20 bg-destructive/5">
                          <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Avoid</p>
                          <p className="font-semibold text-sm flex items-center gap-1"><AlertTriangle className="h-4 w-4 text-destructive" /> {terrain.avoid}</p>
                        </div>
                      </div>

                      {/* Hazards */}
                      <div>
                        <h4 className="font-semibold text-sm mb-2 flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-destructive" /> Known Hazards</h4>
                        <div className="flex flex-wrap gap-2">
                          {terrain.hazards.map((h, i) => (
                            <Badge key={i} variant="secondary" className="text-xs">{h}</Badge>
                          ))}
                        </div>
                      </div>

                      {/* Dynamic Packing List */}
                      <Accordion type="single" collapsible>
                        <AccordionItem value="packing">
                          <AccordionTrigger className="text-sm font-medium">
                            <span className="flex items-center gap-2"><Backpack className="h-4 w-4" /> Packing List — {terrain.packingZone.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())} Zone</span>
                          </AccordionTrigger>
                          <AccordionContent>
                            <div className="grid grid-cols-2 gap-2">
                              {packingList.map((item, i) => (
                                <div key={i} className="flex items-center gap-2 text-sm p-2 rounded bg-muted/50">
                                  <span className="text-accent">✓</span> {item}
                                </div>
                              ))}
                            </div>
                          </AccordionContent>
                        </AccordionItem>
                      </Accordion>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* ═══ NATURE PILLAR ═══ */}
          <TabsContent value="nature" className="space-y-6">
            <div className="flex items-center gap-3 mb-2">
              <Leaf className="h-6 w-6" style={{ color: 'hsl(var(--forest))' }} />
              <h2 className="text-2xl font-bold font-serif">Flora, Fauna & Legends</h2>
            </div>
            <p className="text-muted-foreground mb-6">The Northeast's incredible biodiversity and the myths that make it magical.</p>

            <div className="space-y-8">
              {filteredStates.filter(s => NATURE_DATA[s]).map((stateId) => {
                const data = NATURE_DATA[stateId];
                const stateName = NE_STATES.find(s => s.id === stateId)?.name || stateId;
                return (
                  <Card key={stateId} className="overflow-hidden">
                    <CardHeader className="bg-muted/50">
                      <div className="flex items-start justify-between">
                        <CardTitle className="font-serif text-lg">{stateName}</CardTitle>
                        <Button variant="ghost" size="sm" onClick={() => handleSaveToTrip(`${stateName} Nature Guide`)}>
                          <Bookmark className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-4 space-y-6">
                      {/* Fauna */}
                      <div>
                        <h4 className="font-semibold text-sm mb-3 flex items-center gap-2"><Bird className="h-4 w-4" /> Notable Fauna</h4>
                        <div className="space-y-2">
                          {data.fauna.map((animal, i) => (
                            <div key={i} className="flex items-center justify-between p-3 rounded-lg border">
                              <div>
                                <p className="font-medium text-sm">{animal.name}</p>
                                <p className="text-xs text-muted-foreground">{animal.where}</p>
                              </div>
                              <Badge variant={animal.status.includes('Critically') ? 'destructive' : animal.status.includes('Endangered') ? 'secondary' : 'outline'} className="text-xs">
                                {animal.status}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Flora */}
                      <div>
                        <h4 className="font-semibold text-sm mb-3 flex items-center gap-2"><Flower2 className="h-4 w-4" /> Notable Flora</h4>
                        <div className="space-y-2">
                          {data.flora.map((plant, i) => (
                            <div key={i} className="p-3 rounded-lg bg-accent/5 border border-accent/20">
                              <p className="font-medium text-sm">{plant.name}</p>
                              <p className="text-xs text-muted-foreground mt-1">{plant.note}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Legend */}
                      <div className="p-4 rounded-lg bg-secondary/5 border-2 border-secondary/20">
                        <h4 className="font-semibold text-sm mb-2 flex items-center gap-2 font-serif">
                          <Skull className="h-4 w-4" /> Myth & Legend: {data.legend.title}
                        </h4>
                        <p className="text-sm leading-relaxed italic">{data.legend.story}</p>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </main>

      <Footer />
    </div>
  );
};

export default Campendium;
