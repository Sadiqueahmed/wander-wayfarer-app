import React, { useState, useMemo, useRef } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import {
  Download, FileText, File, Loader2, ArrowLeft, Edit3, Check,
  MapPin, Calendar, DollarSign, Route, Clock, Car, Users, Fuel,
  Mountain, Lightbulb, Eye, X, Globe, Bed, Camera, Navigation,
  Coffee, Wrench, ShieldCheck, Phone, AlertTriangle, Utensils,
  TreePine, Info, ChevronRight, Shield
} from 'lucide-react';
import jsPDF from 'jspdf';
import { useToast } from '@/hooks/use-toast';
import { GOOGLE_MAPS_API_KEY } from '@/config/googleMaps';

/* ══════════════════════════════════════════════════════
   Types
   ══════════════════════════════════════════════════════ */
interface ExportDialogProps {
  tripData: {
    title: string;
    description: string;
    startDate: string;
    endDate: string;
    travelers: number;
    budget: number;
    vehicleType: string;
    fuelType: string;
    mileage: number;
    fuelPrice: number;
  };
  waypoints: any[];
  routeData: any;
  dayPlans: any[];
  aiItinerary: any;
  aiBudget?: any;
  fuelCost: number;
  disabled?: boolean;
}

/* ══════════════════════════════════════════════════════
   Constants & Data
   ══════════════════════════════════════════════════════ */
const BRAND = { green: [34, 120, 69], lightGreen: [230, 245, 235], dark: [30, 30, 30], muted: [120, 120, 120], divider: [210, 210, 210], amber: [255, 152, 0], red: [220, 50, 50], white: [255, 255, 255] } as const;

const fmt = (n: number | undefined | null) => n ? `₹${n.toLocaleString('en-IN')}` : '—';

const ITEM_META: Record<string, { emoji: string; label: string; pdfColor: readonly [number, number, number] }> = {
  leg:     { emoji: '🚗', label: 'Drive',        pdfColor: [59, 130, 246] },
  poi:     { emoji: '📍', label: 'Point of Interest', pdfColor: [34, 120, 69] },
  lodging: { emoji: '🏨', label: 'Stay / Hotel',  pdfColor: [147, 51, 234] },
  photo:   { emoji: '📸', label: 'Photo Spot',    pdfColor: [236, 72, 153] },
  note:    { emoji: '📝', label: 'Note',          pdfColor: [120, 120, 120] },
  fuel:    { emoji: '⛽', label: 'Fuel Station',   pdfColor: [245, 158, 11] },
  food:    { emoji: '🍽️', label: 'Food / Restaurant', pdfColor: [249, 115, 22] },
  rest:    { emoji: '☕', label: 'Rest Stop',      pdfColor: [139, 92, 42] },
};

const TRAVEL_TIPS = [
  { icon: '📄', text: 'Keep scanned copies of ID, driving licence & vehicle registration.' },
  { icon: '⛽', text: 'Hill routes consume more fuel — plan refuelling every 80–100 km.' },
  { icon: '💵', text: 'Carry cash for remote stretches without ATMs or card machines.' },
  { icon: '🏔️', text: 'Check road conditions before mountain passes, especially in monsoon.' },
  { icon: '🙏', text: 'Respect local customs — dress modestly near religious/tribal areas.' },
  { icon: '📱', text: 'Download offline maps — network is sparse in NE India interior.' },
  { icon: '🩺', text: 'Carry a first-aid kit and any prescribed medications.' },
  { icon: '🧊', text: 'Pack warm layers for high-altitude passes (Sela, Bumla, Nathu La).' },
];

const ALL_INDIA_CONTACTS = [
  { name: 'Police', number: '100', icon: '🚔' },
  { name: 'Ambulance', number: '108', icon: '🚑' },
  { name: 'Fire', number: '101', icon: '🚒' },
  { name: 'Women Helpline', number: '1091', icon: '👩' },
  { name: 'Tourist Helpline', number: '1363', icon: '🧳' },
  { name: 'Road Accident', number: '1073', icon: '🛣️' },
];

const NE_COMMON_CONTACTS = [
  { name: 'BRO (Border Roads)', number: '1800-118-767', icon: '🏔️' },
  { name: 'NHAI Helpline', number: '1033', icon: '🛣️' },
];

const STATE_CONTACTS: Record<string, { name: string; number: string; icon: string }[]> = {
  'Assam': [
    { name: 'Assam Police Control', number: '0361-2540138', icon: '🚔' },
    { name: 'GMCH Guwahati', number: '0361-2529457', icon: '🏥' },
    { name: 'Assam Tourism', number: '0361-2737833', icon: '🧳' },
    { name: 'Disaster Helpline', number: '1070', icon: '⚠️' },
  ],
  'Meghalaya': [
    { name: 'Meghalaya Police', number: '0364-2224105', icon: '🚔' },
    { name: 'NEIGRIHMS Shillong', number: '0364-2538043', icon: '🏥' },
    { name: 'Meghalaya Tourism', number: '0364-2226054', icon: '🧳' },
  ],
  'Arunachal Pradesh': [
    { name: 'AP Police Control', number: '0360-2212110', icon: '🚔' },
    { name: 'Itanagar Hospital', number: '0360-2212546', icon: '🏥' },
    { name: 'AP Tourism', number: '0360-2217045', icon: '🧳' },
    { name: 'ITBP Helpline', number: '0360-2292100', icon: '🛡️' },
    { name: 'BRO Road Helpline', number: '1800-180-3478', icon: '🏔️' },
  ],
  'Nagaland': [
    { name: 'Nagaland Police', number: '0370-2243013', icon: '🚔' },
    { name: 'Kohima Hospital', number: '0370-2290172', icon: '🏥' },
    { name: 'Nagaland Tourism', number: '0370-2221382', icon: '🧳' },
  ],
  'Mizoram': [
    { name: 'Mizoram Police', number: '0389-2322429', icon: '🚔' },
    { name: 'Civil Hospital Aizawl', number: '0389-2342273', icon: '🏥' },
    { name: 'Mizoram Tourism', number: '0389-2341443', icon: '🧳' },
  ],
  'Manipur': [
    { name: 'Manipur Police', number: '0385-2450199', icon: '🚔' },
    { name: 'RIMS Imphal', number: '0385-2414654', icon: '🏥' },
    { name: 'Manipur Tourism', number: '0385-2452069', icon: '🧳' },
  ],
  'Tripura': [
    { name: 'Tripura Police', number: '0381-2324059', icon: '🚔' },
    { name: 'GBP Hospital Agartala', number: '0381-2312346', icon: '🏥' },
    { name: 'Tripura Tourism', number: '0381-2225930', icon: '🧳' },
  ],
  'Sikkim': [
    { name: 'Sikkim Police', number: '0359-2202110', icon: '🚔' },
    { name: 'STNM Hospital Gangtok', number: '0359-2222059', icon: '🏥' },
    { name: 'Sikkim Tourism', number: '0359-2222634', icon: '🧳' },
    { name: 'Nathu La Border Check', number: '0359-2203100', icon: '🛡️' },
  ],
  'West Bengal': [
    { name: 'Kolkata Police', number: '033-22143230', icon: '🚔' },
    { name: 'Siliguri Hospital', number: '0353-2432101', icon: '🏥' },
    { name: 'WB Tourism', number: '033-22485917', icon: '🧳' },
  ],
};

const NE_STATE_NAMES = Object.keys(STATE_CONTACTS);

/** ILP (Inner Line Permit) requirement data */
const ILP_STATES: Record<string, { portalUrl: string; fee: string; validity: string; processingDays: string; docs: string[]; tips: string[] }> = {
  'Arunachal Pradesh': {
    portalUrl: 'https://arunachalilp.com',
    fee: '₹100 (Indian) / ₹500–₹2000 (Foreign)',
    validity: '15–30 days',
    processingDays: '2–7 working days',
    docs: ['Aadhaar Card / Voter ID', 'Passport-size photos (2)', 'Travel itinerary with dates', 'Hotel booking confirmation'],
    tips: ['Apply at least 2 weeks before travel', 'Carry 4+ printed copies — checkpoints retain them', 'Separate permits needed for different districts', 'Tawang requires additional Protected Area Permit for foreigners'],
  },
  'Nagaland': {
    portalUrl: 'https://ilp.nagaland.gov.in',
    fee: '₹100 (Indian) / ₹500 (Foreign)',
    validity: '10 days (extendable)',
    processingDays: '1–3 working days',
    docs: ['Aadhaar Card / Passport', 'Passport-size photos (2)', 'Travel itinerary'],
    tips: ['Can be obtained at Dimapur entry point', 'Hornbill Festival (Dec) may have streamlined permits', 'Keep copies for each checkpoint crossing'],
  },
  'Mizoram': {
    portalUrl: 'https://mizoramilp.mizoram.gov.in',
    fee: '₹100 (Indian)',
    validity: '15 days (extendable)',
    processingDays: '1–3 working days',
    docs: ['Aadhaar Card / Voter ID', 'Passport-size photos (2)', 'Travel itinerary'],
    tips: ['Available at Silchar (Assam) entry gate', 'Online application recommended for faster processing'],
  },
  'Manipur': {
    portalUrl: 'https://manipurilp.mn.gov.in',
    fee: '₹100 (Indian)',
    validity: '15 days',
    processingDays: '1–3 working days',
    docs: ['Aadhaar Card / Voter ID', 'Passport-size photos (2)', 'Travel purpose declaration'],
    tips: ['ILP mandatory since Jan 2020 for all Indian citizens', 'Can apply at Jiribam / Mao Gate entry points'],
  },
};

const ILP_STATE_NAMES = Object.keys(ILP_STATES);

/** Detect ILP-required states from waypoints */
function detectILPStates(waypoints: any[]): string[] {
  const text = waypoints
    .map((w: any) => `${w.name || ''} ${w.address || ''}`)
    .join(' ')
    .toLowerCase();
  return ILP_STATE_NAMES.filter((s) => text.includes(s.toLowerCase()));
}

/** Detect NE states from waypoint names/addresses */
function detectRouteStates(waypoints: any[]): string[] {
  const text = waypoints
    .map((w: any) => `${w.name || ''} ${w.address || ''}`)
    .join(' ')
    .toLowerCase();
  return NE_STATE_NAMES.filter((s) => text.includes(s.toLowerCase()));
}

/** Build dynamic emergency contacts based on detected states */
function buildEmergencyContacts(waypoints: any[]) {
  const detected = detectRouteStates(waypoints);
  const groups: { region: string; contacts: typeof ALL_INDIA_CONTACTS }[] = [
    { region: 'All India', contacts: ALL_INDIA_CONTACTS },
  ];

  if (detected.length > 0) {
    groups.push({ region: 'NE India — Common', contacts: NE_COMMON_CONTACTS });
    detected.forEach((state) => {
      if (STATE_CONTACTS[state]) {
        groups.push({ region: state, contacts: STATE_CONTACTS[state] });
      }
    });
  } else {
    // If no NE states detected, show NE common + all state contacts as fallback
    groups.push({
      region: 'Northeast India',
      contacts: [
        ...NE_COMMON_CONTACTS,
        { name: 'Assam Police', number: '0361-2540138', icon: '🚔' },
        { name: 'Meghalaya Police', number: '0364-2224105', icon: '🚔' },
        { name: 'Arunachal Police', number: '0360-2212110', icon: '🚔' },
        { name: 'Nagaland Police', number: '0370-2243013', icon: '🚔' },
      ],
    });
  }

  return { groups, detectedStates: detected };
}

/* ══════════════════════════════════════════════════════
   Helpers
   ══════════════════════════════════════════════════════ */
const staticMapUrl = (wps: any[], w = 640, h = 320) => {
  const valid = wps.filter((p: any) => p.lat && p.lng);
  if (!valid.length) return null;
  const markers = valid
    .map((p: any, i: number) => {
      const l = p.type === 'start' ? 'S' : p.type === 'end' ? 'E' : String(i);
      const c = p.type === 'start' ? '0x22A355' : p.type === 'end' ? '0xE53935' : '0xFF9800';
      return `markers=color:${c}%7Clabel:${l}%7C${p.lat},${p.lng}`;
    })
    .join('&');
  const path = valid.length > 1
    ? `&path=color:0x227845ff|weight:4|${valid.map((p: any) => `${p.lat},${p.lng}`).join('|')}`
    : '';
  return `https://maps.googleapis.com/maps/api/staticmap?size=${w}x${h}&maptype=terrain&${markers}${path}&key=${GOOGLE_MAPS_API_KEY}`;
};

function loadImage(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        c.getContext('2d')?.drawImage(img, 0, 0);
        resolve(c.toDataURL('image/png'));
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/* PDF micro-helpers */
const pdfCheckPage = (pdf: jsPDF, y: number, need = 30) => {
  if (y + need > pdf.internal.pageSize.getHeight() - 20) { pdf.addPage(); return 22; }
  return y;
};

const pdfSection = (pdf: jsPDF, title: string, y: number, m: number) => {
  y = pdfCheckPage(pdf, y, 20);
  const pw = pdf.internal.pageSize.getWidth();
  pdf.setFillColor(...BRAND.lightGreen);
  pdf.roundedRect(m - 2, y - 5, pw - 2 * m + 4, 10, 2, 2, 'F');
  pdf.setFont('helvetica', 'bold').setFontSize(13);
  pdf.setTextColor(...BRAND.green);
  pdf.text(title, m + 2, y + 2);
  pdf.setTextColor(...BRAND.dark);
  return y + 16;
};

const pdfKV = (pdf: jsPDF, k: string, v: string, y: number, m: number, pw: number) => {
  pdf.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...BRAND.muted);
  pdf.text(k, m, y);
  pdf.setTextColor(...BRAND.dark).setFont('helvetica', 'normal');
  const lines = pdf.splitTextToSize(v, pw - m - 70);
  pdf.text(lines, m + 52, y);
  return y + Math.max(lines.length * 5, 7);
};

const pdfDivider = (pdf: jsPDF, y: number, m: number) => {
  pdf.setDrawColor(...BRAND.divider).setLineWidth(0.3);
  pdf.line(m, y, pdf.internal.pageSize.getWidth() - m, y);
  return y + 6;
};

/* ══════════════════════════════════════════════════════
   Auto-generate day plans from route when none exist
   ══════════════════════════════════════════════════════ */
function generateFallbackDays(waypoints: any[], routeData: any) {
  const validWps = waypoints.filter((w: any) => w.lat !== 0 && w.lng !== 0);
  if (validWps.length < 2 || !routeData.distance) return [];

  const totalDistance = routeData.distance;
  const avgDaily = 400;
  const numDays = Math.max(1, Math.ceil(totalDistance / avgDaily));
  const days: any[] = [];

  for (let i = 0; i < numDays; i++) {
    const dayDist = i === numDays - 1 ? totalDistance - i * avgDaily : avgDaily;
    const dayDur = (dayDist / totalDistance) * (routeData.duration || 0);
    const from = i < validWps.length ? validWps[i] : validWps[validWps.length - 1];
    const to = i + 1 < validWps.length ? validWps[i + 1] : validWps[validWps.length - 1];
    const startDate = new Date(); startDate.setDate(startDate.getDate() + i);

    const items: any[] = [];

    // Morning start
    items.push({ id: `start-${i}`, type: 'note', title: `Start from ${from.name || 'Location'}`, details: 'Check vehicle, fuel up, begin journey', time: '7:00 AM' });

    // Fuel stop
    items.push({ id: `fuel-${i}`, type: 'fuel', title: 'Fuel Stop', details: `Refuel before hill stretch (~${Math.round(dayDist * 0.4)} km mark)`, time: '~9:00 AM', cost: `₹${Math.round(dayDist * 4)}` });

    // Drive leg
    if (to && to.name !== from.name) {
      items.push({ id: `leg-${i}`, type: 'leg', title: `${from.name || 'Start'} → ${to.name || 'Next'}`, details: `Drive ${dayDist.toFixed(0)} km through scenic route`, time: `${Math.floor(dayDur / 60)}h ${Math.round(dayDur % 60)}m`, distanceKm: dayDist, durationMin: dayDur });
    }

    // Food stop
    items.push({ id: `food-${i}`, type: 'food', title: 'Lunch Break', details: 'Local restaurant or dhaba along the route', time: '~12:30 PM', cost: '₹200–₹500' });

    // POI / sightseeing
    items.push({ id: `poi-${i}`, type: 'poi', title: `Explore ${to.name || 'Destination'}`, details: 'Visit local attractions, viewpoints & landmarks', time: '2–3 hours' });

    // Photo spot
    items.push({ id: `photo-${i}`, type: 'photo', title: 'Scenic Viewpoint', details: 'Capture photos at key viewpoints along the route', time: '30 min' });

    // Evening food
    items.push({ id: `dinner-${i}`, type: 'food', title: 'Dinner', details: 'Local cuisine at destination', time: '~7:30 PM', cost: '₹300–₹600' });

    // Hotel / Stay
    items.push({ id: `hotel-${i}`, type: 'lodging', title: `Stay at ${to.name || 'Destination'}`, details: 'Hotel / Guesthouse / Homestay', cost: '₹1,500–₹4,000', time: 'Overnight' });

    days.push({
      id: `day-${i}`,
      date: startDate.toISOString().split('T')[0],
      items,
      summary: { distanceKm: dayDist, durationMin: dayDur, estimatedCost: 3000 + Math.round(dayDist * 4) },
    });
  }
  return days;
}

/* ══════════════════════════════════════════════════════
   Merge all itinerary data into unified day structure
   ══════════════════════════════════════════════════════ */
function buildUnifiedDays(dayPlans: any[], aiItinerary: any, waypoints: any[], routeData: any) {
  const unified: any[] = [];

  // AI itinerary days
  if (aiItinerary?.days?.length > 0) {
    aiItinerary.days.forEach((day: any) => {
      unified.push({
        type: 'ai',
        dayNumber: day.day_number,
        location: day.location || '',
        morning: day.morning,
        afternoon: day.afternoon,
        evening: day.evening,
        accommodation: day.accommodation,
        notes: day.notes,
        items: [],
        summary: null,
        date: null,
      });
    });
  }

  // Use existing dayPlans or generate fallback from route
  const plans = dayPlans?.length > 0 ? dayPlans : generateFallbackDays(waypoints, routeData);
  if (plans.length > 0) {
    plans.forEach((dp: any, di: number) => {
      unified.push({
        type: 'manual',
        dayNumber: (aiItinerary?.days?.length || 0) + di + 1,
        date: dp.date,
        items: dp.items || [],
        summary: dp.summary,
        location: null,
        morning: null,
        afternoon: null,
        evening: null,
        accommodation: null,
        notes: null,
      });
    });
  }

  return unified;
}

/* ══════════════════════════════════════════════════════
   Component
   ══════════════════════════════════════════════════════ */
const ExportDialog: React.FC<ExportDialogProps> = ({
  tripData, waypoints, routeData, dayPlans, aiItinerary, aiBudget, fuelCost, disabled
}) => {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'word' | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editingField, setEditingField] = useState<string | null>(null);

  const validWps = waypoints.filter((w: any) => w.lat !== 0 && w.lng !== 0);
  const title = editTitle || tripData.title || 'Trip Itinerary';
  const desc = editDesc || tripData.description;
  const mapUrl = staticMapUrl(validWps);
  const unifiedDays = useMemo(() => buildUnifiedDays(dayPlans, aiItinerary, waypoints, routeData), [dayPlans, aiItinerary, waypoints, routeData]);

  const durationText = useMemo(() => {
    if (!routeData.duration) return null;
    const h = Math.floor(routeData.duration / 60);
    const m = Math.round(routeData.duration % 60);
    return `${h}h ${m}m`;
  }, [routeData.duration]);

  const handleOpen = () => {
    setEditTitle(tripData.title);
    setEditDesc(tripData.description);
    setEditingField(null);
    setOpen(true);
  };

  /* ═══════════════════════════════════════
     PDF Export
     ═══════════════════════════════════════ */
  const generatePDF = async () => {
    setExporting('pdf');
    try {
      const pdf = new jsPDF();
      const m = 18;
      const pw = pdf.internal.pageSize.getWidth();
      const ph = pdf.internal.pageSize.getHeight();
      let y = 0;

      // ── Cover Header ──
      pdf.setFillColor(...BRAND.green);
      pdf.rect(0, 0, pw, 46, 'F');
      pdf.setFillColor(...BRAND.amber);
      pdf.rect(0, 46, pw, 2, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(24).setFont('helvetica', 'bold');
      pdf.text(title, m, 22);
      pdf.setFontSize(10).setFont('helvetica', 'normal');
      const sub = [
        tripData.startDate && tripData.endDate ? `${tripData.startDate} → ${tripData.endDate}` : null,
        `${tripData.travelers} traveler${tripData.travelers > 1 ? 's' : ''}`,
        tripData.vehicleType,
      ].filter(Boolean).join('  •  ');
      pdf.text(sub, m, 32);
      pdf.setFontSize(8).setTextColor(220, 240, 220);
      pdf.text(`Generated ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}  •  TripWeave`, m, 41);
      y = 58;
      pdf.setTextColor(...BRAND.dark);

      // ── Map ──
      try {
        if (mapUrl) {
          const img = await loadImage(mapUrl);
          if (img) {
            const iw = pw - 2 * m, ih = iw * 0.5;
            pdf.setDrawColor(...BRAND.green).setLineWidth(0.5);
            pdf.roundedRect(m - 1, y - 1, iw + 2, ih + 2, 3, 3, 'S');
            pdf.addImage(img, 'PNG', m, y, iw, ih);
            y += ih + 8;
            pdf.setFontSize(7).setTextColor(...BRAND.muted);
            pdf.text('🟢 Start    📌 Stops    🔴 Destination    ─── Route', m, y);
            y += 8;
          }
        }
      } catch { /* map optional */ }

      // ── Trip Details ──
      y = pdfSection(pdf, '📋  Trip Details', y, m);
      if (tripData.startDate && tripData.endDate) y = pdfKV(pdf, 'Dates', `${tripData.startDate} → ${tripData.endDate}`, y, m, pw);
      y = pdfKV(pdf, 'Travelers', `${tripData.travelers}`, y, m, pw);
      y = pdfKV(pdf, 'Budget', fmt(tripData.budget), y, m, pw);
      y = pdfKV(pdf, 'Vehicle', `${tripData.vehicleType} (${tripData.fuelType})`, y, m, pw);
      y = pdfKV(pdf, 'Mileage', `${tripData.mileage} km/l`, y, m, pw);
      if (routeData.distance) y = pdfKV(pdf, 'Distance', `${routeData.distance.toFixed(1)} km`, y, m, pw);
      if (durationText) y = pdfKV(pdf, 'Est. Time', durationText, y, m, pw);
      if (fuelCost) y = pdfKV(pdf, 'Fuel Cost', fmt(fuelCost), y, m, pw);
      if (desc) {
        y += 2;
        pdf.setFont('helvetica', 'italic').setFontSize(9).setTextColor(...BRAND.muted);
        const dl = pdf.splitTextToSize(desc, pw - 2 * m);
        pdf.text(dl, m, y); y += dl.length * 5 + 4;
        pdf.setTextColor(...BRAND.dark);
      }
      y = pdfDivider(pdf, y + 2, m);

      // ── Route & Stops ──
      if (validWps.length > 0) {
        y = pdfCheckPage(pdf, y, 40);
        y = pdfSection(pdf, '📍  Route & Stops', y, m);
        validWps.forEach((wp: any, i: number) => {
          y = pdfCheckPage(pdf, y, 14);
          const isS = wp.type === 'start', isE = wp.type === 'end';
          if (isS) pdf.setFillColor(34, 163, 85);
          else if (isE) pdf.setFillColor(229, 57, 53);
          else pdf.setFillColor(...BRAND.amber);
          pdf.circle(m + 3, y - 1.5, 2.5, 'F');
          const label = isS ? 'Start' : isE ? 'Destination' : `Stop ${i}`;
          pdf.setFont('helvetica', 'bold').setFontSize(10);
          pdf.text(label, m + 10, y);
          pdf.setFont('helvetica', 'normal').setFontSize(9);
          const nl = pdf.splitTextToSize(wp.name || wp.address || 'Unnamed', pw - m - 60);
          pdf.text(nl, m + 46, y);
          y += Math.max(nl.length * 5, 7) + 3;
          if (i < validWps.length - 1) {
            pdf.setDrawColor(...BRAND.lightGreen).setLineWidth(0.4);
            pdf.line(m + 3, y - 2, m + 3, y + 2);
            y += 2;
          }
        });
        y = pdfDivider(pdf, y + 4, m);
      }

      // ── Day-by-Day Itinerary (unified) ──
      if (unifiedDays.length > 0) {
        y = pdfCheckPage(pdf, y, 50);
        y = pdfSection(pdf, '🗓️  Day-by-Day Itinerary', y, m);

        unifiedDays.forEach((day) => {
          y = pdfCheckPage(pdf, y, 40);

          // Day header bar
          pdf.setFillColor(245, 247, 250);
          pdf.roundedRect(m, y - 5, pw - 2 * m, 12, 2, 2, 'F');
          pdf.setFillColor(...BRAND.green);
          pdf.rect(m, y - 5, 3, 12, 'F');
          pdf.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...BRAND.green);
          pdf.text(`Day ${day.dayNumber}`, m + 7, y + 3);

          // Location or date on right
          pdf.setTextColor(...BRAND.dark).setFont('helvetica', 'normal').setFontSize(9);
          const headerRight = day.location || (day.date ? new Date(day.date).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' }) : '');
          if (headerRight) pdf.text(headerRight, m + 35, y + 3);

          // Summary stats on far right
          if (day.summary) {
            const sumText = `${day.summary.distanceKm?.toFixed(0) || 0} km • ${Math.floor((day.summary.durationMin || 0) / 60)}h${Math.round((day.summary.durationMin || 0) % 60)}m • ${fmt(day.summary.estimatedCost)}`;
            pdf.setFontSize(7).setTextColor(...BRAND.muted);
            pdf.text(sumText, pw - m, y + 3, { align: 'right' });
          }
          y += 16;

          // AI itinerary sections
          if (day.type === 'ai') {
            pdf.setFontSize(9);
            [
              { label: '🌅 Morning', data: day.morning },
              { label: '☀️ Afternoon', data: day.afternoon },
              { label: '🌙 Evening', data: day.evening },
            ].forEach(({ label, data }) => {
              if (data?.activity) {
                y = pdfCheckPage(pdf, y, 16);
                pdf.setFont('helvetica', 'bold').text(label, m + 6, y);
                pdf.setFont('helvetica', 'normal');
                const al = pdf.splitTextToSize(data.activity, pw - 2 * m - 44);
                pdf.text(al, m + 38, y);
                y += al.length * 4.5 + 3;
                if (data.tips) {
                  pdf.setTextColor(180, 140, 60).setFontSize(8);
                  const tl = pdf.splitTextToSize(`💡 ${data.tips}`, pw - 2 * m - 44);
                  pdf.text(tl, m + 38, y);
                  y += tl.length * 4 + 2;
                  pdf.setTextColor(...BRAND.dark).setFontSize(9);
                }
              }
            });
            // Accommodation
            if (day.accommodation) {
              y = pdfCheckPage(pdf, y, 10);
              pdf.setFont('helvetica', 'bold').setFontSize(9).text('🏨 Stay:', m + 6, y);
              pdf.setFont('helvetica', 'normal');
              const accName = typeof day.accommodation === 'string' ? day.accommodation : day.accommodation.name || '';
              pdf.text(accName, m + 28, y);
              y += 7;
            }
            if (day.notes) {
              y = pdfCheckPage(pdf, y, 10);
              pdf.setTextColor(...BRAND.muted).setFontSize(8);
              const nl = pdf.splitTextToSize(`📝 ${day.notes}`, pw - 2 * m - 12);
              pdf.text(nl, m + 6, y); y += nl.length * 4 + 2;
              pdf.setTextColor(...BRAND.dark);
            }
          }

          // Manual day plan items (POIs, fuel, food, lodging, legs, etc.)
          if (day.type === 'manual' && day.items.length > 0) {
            pdf.setFontSize(9);
            day.items.forEach((item: any) => {
              y = pdfCheckPage(pdf, y, 16);
              const meta = ITEM_META[item.type] || ITEM_META.poi;

              // Category dot
              pdf.setFillColor(...meta.pdfColor);
              pdf.circle(m + 5, y - 1, 1.5, 'F');

              // Title
              pdf.setFont('helvetica', 'bold').setTextColor(...BRAND.dark);
              pdf.text(`${meta.emoji}  ${item.title}`, m + 10, y);
              y += 5;

              // Details
              if (item.details) {
                pdf.setFont('helvetica', 'normal').setTextColor(...BRAND.muted).setFontSize(8);
                const dl = pdf.splitTextToSize(item.details, pw - 2 * m - 16);
                pdf.text(dl, m + 14, y);
                y += dl.length * 4 + 1;
              }

              // Meta line (time, cost, distance)
              const metaParts: string[] = [];
              if (item.time) metaParts.push(`⏱ ${item.time}`);
              if (item.cost) metaParts.push(`💰 ${item.cost}`);
              if (item.distanceKm) metaParts.push(`📏 ${item.distanceKm.toFixed(0)} km`);
              if (metaParts.length) {
                pdf.setFontSize(7).setTextColor(...BRAND.muted);
                pdf.text(metaParts.join('   •   '), m + 14, y);
                y += 5;
              }

              pdf.setFontSize(9).setTextColor(...BRAND.dark);
              y += 2;
            });
          }

          y += 5;
        });
        y = pdfDivider(pdf, y, m);
      }

      // ── Budget Breakdown ──
      if (aiBudget || fuelCost) {
        y = pdfCheckPage(pdf, y, 60);
        y = pdfSection(pdf, '💰  Budget Breakdown', y, m);
        const cats = aiBudget?.categories || aiBudget?.breakdown || [];
        if (Array.isArray(cats) && cats.length) {
          pdf.setFillColor(245, 247, 250);
          pdf.rect(m, y - 4, pw - 2 * m, 8, 'F');
          pdf.setFont('helvetica', 'bold').setFontSize(9);
          pdf.text('Category', m + 2, y); pdf.text('Amount', pw - m - 30, y);
          y += 8;
          pdf.setFont('helvetica', 'normal').setFontSize(10);
          cats.forEach((c: any) => {
            y = pdfCheckPage(pdf, y, 8);
            pdf.text(c.name || c.category || '—', m + 2, y);
            pdf.text(fmt(c.amount || c.estimated_cost), pw - m - 30, y);
            y += 7;
          });
        }
        if (fuelCost) {
          pdf.text('Fuel (estimated)', m + 2, y);
          pdf.text(fmt(fuelCost), pw - m - 30, y);
          y += 7;
        }
        if (aiBudget?.total || fuelCost) {
          y += 2;
          pdf.setDrawColor(...BRAND.green).setLineWidth(0.5);
          pdf.line(m, y - 1, pw - m, y - 1);
          y += 4;
          pdf.setFont('helvetica', 'bold').setFontSize(12).setTextColor(...BRAND.green);
          pdf.text('Total Estimated', m + 2, y);
          pdf.text(fmt(aiBudget?.total || fuelCost), pw - m - 30, y);
          pdf.setTextColor(...BRAND.dark); y += 10;
        }
        y = pdfDivider(pdf, y + 2, m);
      }

      // ── ILP Permit Warnings ──
      const ilpStates = detectILPStates(waypoints);
      if (ilpStates.length > 0) {
        y = pdfCheckPage(pdf, y, 60);
        y = pdfSection(pdf, '🛡️  Inner Line Permit (ILP) Required', y, m);
        pdf.setFontSize(9);
        pdf.setFont('helvetica', 'bold').setTextColor(...BRAND.red);
        const warnLines = pdf.splitTextToSize(`⚠️  Your route passes through ${ilpStates.join(', ')} — ILP is mandatory for all Indian citizens. Entry without a valid permit is prohibited.`, pw - 2 * m);
        pdf.text(warnLines, m, y); y += warnLines.length * 4.5 + 4;
        pdf.setTextColor(...BRAND.dark);

        ilpStates.forEach(state => {
          const info = ILP_STATES[state];
          y = pdfCheckPage(pdf, y, 40);
          pdf.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...BRAND.green);
          pdf.text(`📋  ${state}`, m, y); y += 6;
          pdf.setFontSize(9).setTextColor(...BRAND.dark);
          pdf.setFont('helvetica', 'normal');
          y = pdfCheckPage(pdf, y, 7); pdf.text(`Fee: ${info.fee}`, m + 4, y); y += 5;
          y = pdfCheckPage(pdf, y, 7); pdf.text(`Validity: ${info.validity}  |  Processing: ${info.processingDays}`, m + 4, y); y += 5;
          y = pdfCheckPage(pdf, y, 7); pdf.text(`Apply Online: ${info.portalUrl}`, m + 4, y); y += 6;
          pdf.setFont('helvetica', 'bold'); pdf.text('Documents Required:', m + 4, y); y += 5;
          pdf.setFont('helvetica', 'normal');
          info.docs.forEach(doc => { y = pdfCheckPage(pdf, y, 5); pdf.text(`• ${doc}`, m + 8, y); y += 4.5; });
          y += 2;
          pdf.setFont('helvetica', 'bold'); pdf.text('Tips:', m + 4, y); y += 5;
          pdf.setFont('helvetica', 'normal').setTextColor(...BRAND.muted);
          info.tips.forEach(tip => {
            y = pdfCheckPage(pdf, y, 7);
            const tl = pdf.splitTextToSize(`• ${tip}`, pw - 2 * m - 12);
            pdf.text(tl, m + 8, y); y += tl.length * 4.5;
          });
          pdf.setTextColor(...BRAND.dark);
          y += 6;
        });
      }

      // ── Travel Tips ──
      y = pdfCheckPage(pdf, y, 60);
      y = pdfSection(pdf, '🧳  Travel Notes & Tips', y, m);
      pdf.setFontSize(9);
      TRAVEL_TIPS.forEach(({ icon, text }) => {
        y = pdfCheckPage(pdf, y, 10);
        pdf.setFont('helvetica', 'bold').text(icon, m, y);
        pdf.setFont('helvetica', 'normal').setTextColor(...BRAND.muted);
        const tl = pdf.splitTextToSize(text, pw - 2 * m - 12);
        pdf.text(tl, m + 10, y);
        y += tl.length * 4.5 + 3;
        pdf.setTextColor(...BRAND.dark);
      });

      // ── Emergency Contacts ──
      const { groups: emergencyGroups } = buildEmergencyContacts(waypoints);
      y = pdfCheckPage(pdf, y, 60);
      y = pdfSection(pdf, '🚨  Emergency Contacts', y, m);
      emergencyGroups.forEach((group) => {
        y = pdfCheckPage(pdf, y, 20);
        pdf.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...BRAND.green);
        pdf.text(group.region, m, y); y += 7;
        pdf.setTextColor(...BRAND.dark).setFontSize(9);
        group.contacts.forEach((c) => {
          y = pdfCheckPage(pdf, y, 7);
          pdf.setFont('helvetica', 'normal');
          pdf.text(`${c.icon}  ${c.name}`, m + 4, y);
          pdf.setFont('helvetica', 'bold');
          pdf.text(c.number, pw - m - 10, y, { align: 'right' });
          y += 6;
        });
        y += 4;
      });

      // ── Footer on every page ──
      const pages = pdf.getNumberOfPages();
      for (let i = 1; i <= pages; i++) {
        pdf.setPage(i);
        pdf.setDrawColor(...BRAND.lightGreen).setLineWidth(0.3);
        pdf.line(m, ph - 14, pw - m, ph - 14);
        pdf.setFontSize(7).setTextColor(...BRAND.muted);
        pdf.text('TripWeave — Your Northeast India Travel Companion', m, ph - 9);
        pdf.text(`Page ${i} of ${pages}`, pw - m, ph - 9, { align: 'right' });
      }

      pdf.save(`${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_itinerary.pdf`);
      toast({ title: '✅ PDF Downloaded', description: 'Your itinerary has been saved.' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Export Failed', variant: 'destructive' });
    } finally { setExporting(null); }
  };

  /* ═══════════════════════════════════════
     Word Export
     ═══════════════════════════════════════ */
  const generateWord = () => {
    setExporting('word');
    try {
      let h = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${title}</title>
<style>
@page{margin:2cm}body{font-family:Calibri,sans-serif;color:#1e1e1e;line-height:1.6}
h1{color:#227845;font-size:26pt;border-bottom:3px solid #227845;padding-bottom:8px}
h2{color:#227845;font-size:14pt;margin-top:24px;border-bottom:2px solid #e6f5eb;padding-bottom:4px}
h3{color:#333;font-size:12pt;margin:12px 0 4px;padding:6px 10px;background:#f5f7fa;border-left:4px solid #227845}
table{border-collapse:collapse;width:100%;margin:8px 0 16px}
td,th{padding:7px 14px;border-bottom:1px solid #e6f5eb;text-align:left;font-size:11pt}
th{background:#e6f5eb;font-weight:bold;color:#227845}
.label{font-weight:bold;width:140px;color:#555}
.muted{color:#888;font-size:10pt}
.item{margin:4px 0 8px 16px;padding:4px 0;border-bottom:1px dotted #eee}
.item-type{font-size:9pt;color:#888;text-transform:uppercase;letter-spacing:0.5px}
.item-title{font-weight:bold}
.item-meta{font-size:9pt;color:#999;margin-top:2px}
ul{margin:6px 0;padding-left:24px}li{margin-bottom:4px}
.notes-box{background:#fffde7;padding:10px 14px;border-left:3px solid #ffc107;margin:12px 0;font-size:10pt}
.total-row{font-weight:bold;font-size:12pt;border-top:2px solid #227845}
.footer{color:#aaa;font-size:9pt;text-align:center;margin-top:30px;border-top:1px solid #eee;padding-top:8px}
</style></head><body>
<h1>${title}</h1>
<p class="muted">Generated on ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })} • TripWeave</p>`;

      if (mapUrl) h += `<div style="margin:14px 0"><img src="${mapUrl}" alt="Route Map" style="width:100%;max-width:640px;border-radius:6px;border:1px solid #ddd"/></div>`;

      // Trip details
      h += `<h2>📋 Trip Details</h2><table>`;
      if (tripData.startDate && tripData.endDate) h += `<tr><td class="label">Dates</td><td>${tripData.startDate} → ${tripData.endDate}</td></tr>`;
      h += `<tr><td class="label">Travelers</td><td>${tripData.travelers}</td></tr>`;
      h += `<tr><td class="label">Budget</td><td>${fmt(tripData.budget)}</td></tr>`;
      h += `<tr><td class="label">Vehicle</td><td>${tripData.vehicleType} (${tripData.fuelType}, ${tripData.mileage} km/l)</td></tr>`;
      if (routeData.distance) h += `<tr><td class="label">Distance</td><td>${routeData.distance.toFixed(1)} km</td></tr>`;
      if (durationText) h += `<tr><td class="label">Est. Time</td><td>${durationText}</td></tr>`;
      if (fuelCost) h += `<tr><td class="label">Fuel</td><td>${fmt(fuelCost)}</td></tr>`;
      h += `</table>`;
      if (desc) h += `<p class="muted" style="font-style:italic">${desc}</p>`;

      // Route
      if (validWps.length) {
        h += `<h2>📍 Route & Stops</h2><table><tr><th>#</th><th>Type</th><th>Location</th></tr>`;
        validWps.forEach((wp: any, i: number) => {
          const dot = wp.type === 'start' ? '🟢 Start' : wp.type === 'end' ? '🔴 Destination' : `📌 Stop ${i}`;
          h += `<tr><td>${i + 1}</td><td>${dot}</td><td>${wp.name || wp.address || 'Unnamed'}</td></tr>`;
        });
        h += `</table>`;
      }

      // Unified Day-by-Day
      if (unifiedDays.length > 0) {
        h += `<h2>🗓️ Day-by-Day Itinerary</h2>`;
        unifiedDays.forEach((day) => {
          const summaryStr = day.summary
            ? ` <span class="muted" style="float:right">${day.summary.distanceKm?.toFixed(0) || 0} km • ${Math.floor((day.summary.durationMin || 0) / 60)}h${Math.round((day.summary.durationMin || 0) % 60)}m • ${fmt(day.summary.estimatedCost)}</span>`
            : '';
          h += `<h3>Day ${day.dayNumber}${day.location ? ': ' + day.location : ''}${day.date ? ' — ' + new Date(day.date).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' }) : ''}${summaryStr}</h3>`;

          if (day.type === 'ai') {
            h += '<ul>';
            if (day.morning?.activity) h += `<li><b>🌅 Morning:</b> ${day.morning.activity}${day.morning.tips ? ` <span class="muted">(💡 ${day.morning.tips})</span>` : ''}</li>`;
            if (day.afternoon?.activity) h += `<li><b>☀️ Afternoon:</b> ${day.afternoon.activity}${day.afternoon.tips ? ` <span class="muted">(💡 ${day.afternoon.tips})</span>` : ''}</li>`;
            if (day.evening?.activity) h += `<li><b>🌙 Evening:</b> ${day.evening.activity}${day.evening.tips ? ` <span class="muted">(💡 ${day.evening.tips})</span>` : ''}</li>`;
            if (day.accommodation) h += `<li><b>🏨 Stay:</b> ${typeof day.accommodation === 'string' ? day.accommodation : day.accommodation.name || ''}</li>`;
            if (day.notes) h += `<li class="muted"><em>📝 ${day.notes}</em></li>`;
            h += '</ul>';
          }

          if (day.type === 'manual' && day.items.length > 0) {
            day.items.forEach((item: any) => {
              const meta = ITEM_META[item.type] || ITEM_META.poi;
              h += `<div class="item">`;
              h += `<span class="item-type">${meta.emoji} ${meta.label}</span><br>`;
              h += `<span class="item-title">${item.title}</span>`;
              if (item.details) h += `<br><span class="muted">${item.details}</span>`;
              const metaParts: string[] = [];
              if (item.time) metaParts.push(`⏱ ${item.time}`);
              if (item.cost) metaParts.push(`💰 ${item.cost}`);
              if (item.distanceKm) metaParts.push(`📏 ${item.distanceKm.toFixed(0)} km`);
              if (metaParts.length) h += `<div class="item-meta">${metaParts.join(' &bull; ')}</div>`;
              h += `</div>`;
            });
          }
        });
      }

      // Budget
      if (aiBudget || fuelCost) {
        h += `<h2>💰 Budget Breakdown</h2><table><tr><th>Category</th><th>Amount</th></tr>`;
        const cats = aiBudget?.categories || aiBudget?.breakdown || [];
        if (Array.isArray(cats)) cats.forEach((c: any) => { h += `<tr><td>${c.name || c.category || '—'}</td><td>${fmt(c.amount || c.estimated_cost)}</td></tr>`; });
        if (fuelCost) h += `<tr><td>Fuel (estimated)</td><td>${fmt(fuelCost)}</td></tr>`;
        if (aiBudget?.total || fuelCost) h += `<tr class="total-row"><td>Total Estimated</td><td>${fmt(aiBudget?.total || fuelCost)}</td></tr>`;
        h += `</table>`;
      }
      // ILP Warnings in Word
      const wordIlpStates = detectILPStates(waypoints);
      if (wordIlpStates.length > 0) {
        h += `<h2 style="color:#dc2626;">🛡️ Inner Line Permit (ILP) Required</h2>`;
        h += `<p style="color:#dc2626;font-weight:600;">⚠️ Your route passes through ${wordIlpStates.join(', ')} — ILP is mandatory for all Indian citizens.</p>`;
        wordIlpStates.forEach(state => {
          const info = ILP_STATES[state];
          h += `<h3>📋 ${state}</h3>`;
          h += `<table><tr><th>Detail</th><th>Info</th></tr>`;
          h += `<tr><td>Fee</td><td>${info.fee}</td></tr>`;
          h += `<tr><td>Validity</td><td>${info.validity}</td></tr>`;
          h += `<tr><td>Processing Time</td><td>${info.processingDays}</td></tr>`;
          h += `<tr><td>Apply Online</td><td><a href="${info.portalUrl}">${info.portalUrl}</a></td></tr>`;
          h += `</table>`;
          h += `<p><strong>Documents:</strong> ${info.docs.join(' • ')}</p>`;
          h += `<p><strong>Tips:</strong><br>${info.tips.map(t => `• ${t}`).join('<br>')}</p>`;
        });
      }

      // Tips
      h += `<div class="notes-box"><strong>🧳 Travel Notes</strong><br><br>${TRAVEL_TIPS.map(t => `${t.icon} ${t.text}`).join('<br>')}</div>`;

      const { groups: wordEmergencyGroups } = buildEmergencyContacts(waypoints);
      h += `<h2>🚨 Emergency Contacts</h2>`;
      wordEmergencyGroups.forEach((group) => {
        h += `<p><strong>${group.region}</strong></p><table><tr><th>Service</th><th>Number</th></tr>`;
        group.contacts.forEach((c) => { h += `<tr><td>${c.icon} ${c.name}</td><td><strong>${c.number}</strong></td></tr>`; });
        h += `</table>`;
      });

      h += `<p class="footer">TripWeave — Your Northeast India Travel Companion</p></body></html>`;

      const blob = new Blob(['\ufeff', h], { type: 'application/msword' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_itinerary.doc`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: '✅ Word Downloaded', description: 'Your itinerary has been saved.' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Export Failed', variant: 'destructive' });
    } finally { setExporting(null); }
  };

  /* ═══════════════════════════════════════
     Inline Edit Helper
     ═══════════════════════════════════════ */
  const EditableText = ({ field, value, onChange, multiline = false, className = '' }: {
    field: string; value: string; onChange: (v: string) => void; multiline?: boolean; className?: string;
  }) => {
    if (editingField === field) {
      return (
        <div className="flex items-center gap-2">
          {multiline ? (
            <Textarea value={value} onChange={e => onChange(e.target.value)} className="text-sm min-h-[60px]" autoFocus />
          ) : (
            <Input value={value} onChange={e => onChange(e.target.value)} className={className} autoFocus />
          )}
          <Button size="icon" variant="ghost" className="shrink-0 h-8 w-8" onClick={() => setEditingField(null)}>
            <Check className="h-4 w-4 text-primary" />
          </Button>
        </div>
      );
    }
    return (
      <div className="group flex items-center gap-1.5 cursor-pointer" onClick={() => setEditingField(field)}>
        <span className={className}>{value || <span className="text-muted-foreground italic">Click to add...</span>}</span>
        <Edit3 className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
      </div>
    );
  };

  /* ═══════════════════════════════════════
     Preview Item Component
     ═══════════════════════════════════════ */
  const PreviewItem = ({ item }: { item: any }) => {
    const meta = ITEM_META[item.type] || ITEM_META.poi;
    const colorMap: Record<string, string> = {
      leg: 'text-blue-600', poi: 'text-primary', lodging: 'text-purple-600',
      photo: 'text-pink-600', note: 'text-muted-foreground', fuel: 'text-amber-600',
      food: 'text-orange-600', rest: 'text-amber-800',
    };
    return (
      <div className="flex items-start gap-2.5 py-1.5">
        <span className="text-sm mt-0.5 shrink-0">{meta.emoji}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium">{item.title}</p>
            <Badge variant="outline" className={`text-[9px] px-1.5 py-0 h-4 ${colorMap[item.type] || ''}`}>
              {meta.label}
            </Badge>
          </div>
          {item.details && <p className="text-xs text-muted-foreground mt-0.5">{item.details}</p>}
          <div className="flex items-center gap-3 mt-0.5">
            {item.time && <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><Clock className="h-2.5 w-2.5" />{item.time}</span>}
            {item.cost && <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><DollarSign className="h-2.5 w-2.5" />{item.cost}</span>}
            {item.distanceKm && <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><Navigation className="h-2.5 w-2.5" />{item.distanceKm.toFixed(0)} km</span>}
          </div>
        </div>
      </div>
    );
  };

  /* ═══════════════════════════════════════
     Render
     ═══════════════════════════════════════ */
  return (
    <>
      <Button variant="outline" size="sm" disabled={disabled} onClick={handleOpen}>
        <Download className="h-4 w-4 mr-2" />
        Export
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl h-[92vh] p-0 flex flex-col overflow-hidden gap-0">
          {/* ── Top Bar ── */}
          <div className="shrink-0 border-b bg-background px-4 sm:px-6 py-3 flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)} className="gap-1.5">
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Back to Editor</span>
            </Button>
            <Separator orientation="vertical" className="h-6" />
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-md bg-primary/10 flex items-center justify-center">
                <Eye className="h-4 w-4 text-primary" />
              </div>
              <DialogTitle className="text-sm font-semibold">Export Preview</DialogTitle>
            </div>
            <DialogDescription className="sr-only">Preview and edit your trip itinerary before exporting</DialogDescription>
            <div className="flex-1" />
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={generateWord} disabled={!!exporting} className="gap-1.5 hidden sm:flex">
                {exporting === 'word' ? <Loader2 className="h-4 w-4 animate-spin" /> : <File className="h-4 w-4" />}
                Word
              </Button>
              <Button size="sm" onClick={generatePDF} disabled={!!exporting} className="gap-1.5">
                {exporting === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                <span className="hidden sm:inline">Download</span> PDF
              </Button>
            </div>
          </div>

          {/* ── Document Preview ── */}
          <div className="flex-1 overflow-y-auto bg-muted/40">
            <div className="max-w-[720px] mx-auto my-4 sm:my-8" ref={previewRef}>
              <div className="bg-background rounded-xl shadow-xl border overflow-hidden">

                {/* ── Branded Header ── */}
                <div className="bg-gradient-to-br from-[hsl(var(--forest))] via-[hsl(var(--forest-light))] to-[hsl(var(--accent))] p-6 sm:p-8 text-white relative overflow-hidden">
                  <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'40\' height=\'40\' viewBox=\'0 0 40 40\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cpath d=\'M20 20l20 20H0z\' fill=\'%23fff\' fill-opacity=\'0.1\'/%3E%3C/svg%3E")' }} />
                  <div className="relative z-10">
                    <div className="flex items-center gap-2 mb-4">
                      <Globe className="h-8 w-8 text-white drop-shadow" />
                      <span className="text-lg font-bold tracking-wide">TripWeave</span>
                    </div>
                    <EditableText field="title" value={title} onChange={setEditTitle} className="text-2xl sm:text-3xl font-bold text-white leading-tight" />
                    <div className="flex flex-wrap items-center gap-3 mt-3 text-sm opacity-90">
                      {tripData.startDate && tripData.endDate && (
                        <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{tripData.startDate} → {tripData.endDate}</span>
                      )}
                      <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{tripData.travelers} traveler{tripData.travelers > 1 ? 's' : ''}</span>
                      <span className="flex items-center gap-1"><Car className="h-3.5 w-3.5" />{tripData.vehicleType}</span>
                    </div>
                    <p className="text-xs opacity-60 mt-3">Generated on {new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}</p>
                  </div>
                </div>

                <div className="p-5 sm:p-8 space-y-8">

                  {/* ── Map ── */}
                  {mapUrl && (
                    <section>
                      <img src={mapUrl} alt="Route Map" className="w-full rounded-xl border shadow-sm" />
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground px-1">
                        <span>🟢 Start</span><span>📌 Stops</span><span>🔴 Destination</span><span>── Route</span>
                      </div>
                    </section>
                  )}

                  {/* ── Trip Details ── */}
                  <section>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
                      <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center"><Route className="h-3.5 w-3.5 text-primary" /></div>
                      Trip Details
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {[
                        tripData.startDate && tripData.endDate && { icon: <Calendar className="h-4 w-4" />, label: 'Dates', value: `${tripData.startDate} → ${tripData.endDate}` },
                        { icon: <Users className="h-4 w-4" />, label: 'Travelers', value: `${tripData.travelers}` },
                        { icon: <DollarSign className="h-4 w-4" />, label: 'Budget', value: fmt(tripData.budget) },
                        { icon: <Car className="h-4 w-4" />, label: 'Vehicle', value: `${tripData.vehicleType} (${tripData.fuelType})` },
                        { icon: <Fuel className="h-4 w-4" />, label: 'Mileage', value: `${tripData.mileage} km/l` },
                        routeData.distance && { icon: <Route className="h-4 w-4" />, label: 'Distance', value: `${routeData.distance.toFixed(1)} km` },
                        durationText && { icon: <Clock className="h-4 w-4" />, label: 'Est. Time', value: durationText },
                        fuelCost > 0 && { icon: <Fuel className="h-4 w-4" />, label: 'Fuel Cost', value: fmt(fuelCost) },
                      ].filter(Boolean).map((item: any, i) => (
                        <div key={i} className="flex items-start gap-2 p-3 rounded-lg bg-muted/50 border border-transparent hover:border-border transition-colors">
                          <div className="text-muted-foreground mt-0.5">{item.icon}</div>
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{item.label}</p>
                            <p className="text-sm font-semibold">{item.value}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    {(desc || !editDesc) && (
                      <div className="mt-3">
                        <EditableText field="desc" value={desc} onChange={setEditDesc} multiline className="text-sm text-muted-foreground italic" />
                      </div>
                    )}
                  </section>

                  <Separator />

                  {/* ── Route & Stops ── */}
                  {validWps.length > 0 && (
                    <>
                      <section>
                        <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
                          <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center"><MapPin className="h-3.5 w-3.5 text-primary" /></div>
                          Route & Stops
                        </h2>
                        <div className="space-y-0 relative">
                          {validWps.map((wp: any, i: number) => {
                            const isS = wp.type === 'start', isE = wp.type === 'end';
                            return (
                              <div key={i} className="flex items-start gap-3 relative">
                                {i < validWps.length - 1 && (
                                  <div className="absolute left-[11px] top-[24px] bottom-0 w-0.5 bg-border" />
                                )}
                                <div className={`relative z-10 mt-1 h-6 w-6 rounded-full border-2 flex items-center justify-center shrink-0 text-[10px] font-bold ${
                                  isS ? 'border-green-500 bg-green-50 text-green-700' :
                                  isE ? 'border-red-500 bg-red-50 text-red-700' :
                                  'border-primary bg-primary/10 text-primary'
                                }`}>
                                  {isS ? 'S' : isE ? 'E' : i}
                                </div>
                                <div className="pb-5">
                                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                    {isS ? 'Start' : isE ? 'Destination' : `Stop ${i}`}
                                  </p>
                                  <p className="text-sm font-medium">{wp.name || wp.address || 'Unnamed'}</p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                      <Separator />
                    </>
                  )}

                  {/* ── Unified Day-by-Day Itinerary ── */}
                  {unifiedDays.length > 0 && (
                    <>
                      <section>
                        <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
                          <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center"><Calendar className="h-3.5 w-3.5 text-primary" /></div>
                          Day-by-Day Itinerary
                        </h2>
                        <div className="space-y-4">
                          {unifiedDays.map((day, di) => (
                            <div key={di} className="rounded-lg border overflow-hidden">
                              {/* Day header */}
                              <div className="bg-muted/60 px-4 py-2.5 flex items-center justify-between border-b border-l-4 border-l-primary">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-bold text-primary">Day {day.dayNumber}</span>
                                  {day.location && <span className="text-sm font-medium">{day.location}</span>}
                                  {day.date && <span className="text-xs text-muted-foreground">{new Date(day.date).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' })}</span>}
                                </div>
                                {day.summary && (
                                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                    <span className="flex items-center gap-1"><Navigation className="h-3 w-3" />{day.summary.distanceKm?.toFixed(0) || 0} km</span>
                                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{Math.floor((day.summary.durationMin || 0) / 60)}h {Math.round((day.summary.durationMin || 0) % 60)}m</span>
                                    <span className="flex items-center gap-1"><DollarSign className="h-3 w-3" />{fmt(day.summary.estimatedCost)}</span>
                                  </div>
                                )}
                              </div>

                              <div className="p-4 space-y-1">
                                {/* AI itinerary sections */}
                                {day.type === 'ai' && (
                                  <div className="space-y-2.5">
                                    {[
                                      { e: '🌅', l: 'Morning', d: day.morning },
                                      { e: '☀️', l: 'Afternoon', d: day.afternoon },
                                      { e: '🌙', l: 'Evening', d: day.evening },
                                    ].map(({ e, l, d }) => d?.activity && (
                                      <div key={l} className="flex items-start gap-2">
                                        <span className="text-sm mt-0.5">{e}</span>
                                        <div>
                                          <span className="text-xs font-semibold text-muted-foreground uppercase">{l}</span>
                                          <p className="text-sm">{d.activity}</p>
                                          {d.tips && <p className="text-xs text-amber-600 mt-0.5">💡 {d.tips}</p>}
                                        </div>
                                      </div>
                                    ))}
                                    {day.accommodation && (
                                      <div className="flex items-center gap-2 pt-1 text-sm border-t border-dashed mt-2">
                                        <span>🏨</span>
                                        <span className="font-medium">Stay:</span>
                                        <span>{typeof day.accommodation === 'string' ? day.accommodation : day.accommodation.name}</span>
                                      </div>
                                    )}
                                    {day.notes && <p className="text-xs text-muted-foreground italic mt-1">📝 {day.notes}</p>}
                                  </div>
                                )}

                                {/* Manual items (legs, POIs, fuel, food, lodging, etc.) */}
                                {day.type === 'manual' && day.items.length > 0 && (
                                  <div className="divide-y divide-dashed">
                                    {day.items.map((item: any, ii: number) => (
                                      <PreviewItem key={ii} item={item} />
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                      <Separator />
                    </>
                  )}

                  {/* ── Budget ── */}
                  {(aiBudget || fuelCost > 0) && (
                    <>
                      <section>
                        <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
                          <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center"><DollarSign className="h-3.5 w-3.5 text-primary" /></div>
                          Budget Breakdown
                        </h2>
                        <div className="rounded-lg border overflow-hidden">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="bg-muted/60">
                                <th className="text-left px-4 py-2 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Category</th>
                                <th className="text-right px-4 py-2 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Amount</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(aiBudget?.categories || aiBudget?.breakdown || []).map((c: any, i: number) => (
                                <tr key={i} className="border-t">
                                  <td className="px-4 py-2.5">{c.name || c.category || '—'}</td>
                                  <td className="px-4 py-2.5 text-right font-medium">{fmt(c.amount || c.estimated_cost)}</td>
                                </tr>
                              ))}
                              {fuelCost > 0 && (
                                <tr className="border-t">
                                  <td className="px-4 py-2.5">Fuel (estimated)</td>
                                  <td className="px-4 py-2.5 text-right font-medium">{fmt(fuelCost)}</td>
                                </tr>
                              )}
                            </tbody>
                            {(aiBudget?.total || fuelCost > 0) && (
                              <tfoot>
                                <tr className="border-t-2 border-primary/30 bg-primary/5">
                                  <td className="px-4 py-3 font-bold">Total Estimated</td>
                                  <td className="px-4 py-3 text-right font-bold text-primary text-base">{fmt(aiBudget?.total || fuelCost)}</td>
                                </tr>
                              </tfoot>
                            )}
                          </table>
                        </div>
                        {aiBudget?.tips && (
                          <div className="mt-3 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                            {(Array.isArray(aiBudget.tips) ? aiBudget.tips : [aiBudget.tips]).map((t: string, i: number) => (
                              <p key={i} className="mb-1 last:mb-0">💡 {t}</p>
                            ))}
                          </div>
                        )}
                      </section>
                      <Separator />
                    </>
                  )}

                  {/* ── ILP Permit Warnings ── */}
                  {(() => {
                    const ilpStates = detectILPStates(waypoints);
                    if (ilpStates.length === 0) return null;
                    return (
                      <>
                        <section className="rounded-xl border-2 border-destructive/30 bg-destructive/5 p-5">
                          <h2 className="text-base font-bold text-destructive flex items-center gap-2 mb-3">
                            <div className="h-6 w-6 rounded bg-destructive/10 flex items-center justify-center"><Shield className="h-3.5 w-3.5 text-destructive" /></div>
                            Inner Line Permit (ILP) Required
                            <Badge variant="destructive" className="text-[10px] ml-2">{ilpStates.length} {ilpStates.length === 1 ? 'state' : 'states'}</Badge>
                          </h2>
                          <p className="text-xs text-destructive/80 font-medium mb-4">
                            ⚠️ Your route passes through <strong>{ilpStates.join(', ')}</strong> — ILP is mandatory for all Indian citizens. Entry without a valid permit is prohibited.
                          </p>
                          <div className="space-y-4">
                            {ilpStates.map(state => {
                              const info = ILP_STATES[state];
                              return (
                                <div key={state} className="rounded-lg bg-background border p-4 space-y-3">
                                  <h3 className="font-bold text-sm flex items-center gap-2">
                                    <Shield className="h-4 w-4 text-primary" />
                                    {state}
                                  </h3>
                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    <div className="p-2 rounded bg-muted/50">
                                      <p className="text-[10px] text-muted-foreground uppercase">Fee</p>
                                      <p className="text-xs font-semibold">{info.fee}</p>
                                    </div>
                                    <div className="p-2 rounded bg-muted/50">
                                      <p className="text-[10px] text-muted-foreground uppercase">Validity</p>
                                      <p className="text-xs font-semibold">{info.validity}</p>
                                    </div>
                                    <div className="p-2 rounded bg-muted/50">
                                      <p className="text-[10px] text-muted-foreground uppercase">Processing</p>
                                      <p className="text-xs font-semibold">{info.processingDays}</p>
                                    </div>
                                    <div className="p-2 rounded bg-muted/50">
                                      <p className="text-[10px] text-muted-foreground uppercase">Apply</p>
                                      <a href={info.portalUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-primary hover:underline truncate block">{info.portalUrl.replace('https://', '')}</a>
                                    </div>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase mb-1.5">Documents Required</p>
                                    <div className="flex flex-wrap gap-1.5">
                                      {info.docs.map((doc, i) => (
                                        <Badge key={i} variant="outline" className="text-[10px]">{doc}</Badge>
                                      ))}
                                    </div>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase mb-1.5">Tips</p>
                                    <ul className="space-y-1">
                                      {info.tips.map((tip, i) => (
                                        <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                                          <AlertTriangle className="h-3 w-3 text-amber-500 mt-0.5 shrink-0" />
                                          {tip}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </section>
                        <Separator />
                      </>
                    );
                  })()}

                  {/* ── Travel Tips ── */}
                  <section>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
                      <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center"><Lightbulb className="h-3.5 w-3.5 text-primary" /></div>
                      Travel Notes & Tips
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {TRAVEL_TIPS.map((tip, i) => (
                        <div key={i} className="flex items-start gap-2 p-2.5 rounded-lg bg-muted/40 text-sm">
                          <span className="text-base">{tip.icon}</span>
                          <span className="text-muted-foreground text-xs leading-relaxed">{tip.text}</span>
                        </div>
                      ))}
                    </div>
                  </section>

                  <Separator />

                  {/* ── Emergency Contacts ── */}
                  {(() => {
                    const { groups: uiEmergencyGroups, detectedStates } = buildEmergencyContacts(waypoints);
                    return (
                  <section>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
                      <div className="h-6 w-6 rounded bg-destructive/10 flex items-center justify-center"><Phone className="h-3.5 w-3.5 text-destructive" /></div>
                      Emergency Contacts
                      {detectedStates.length > 0 && (
                        <Badge variant="outline" className="ml-2 text-[10px]">
                          {detectedStates.join(', ')} detected
                        </Badge>
                      )}
                    </h2>
                    <div className="space-y-4">
                      {uiEmergencyGroups.map((group, gi) => (
                        <div key={gi}>
                          <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">{group.region}</p>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {group.contacts.map((c, ci) => (
                              <div key={ci} className="flex items-center gap-2 p-2 rounded-lg bg-muted/40 border border-transparent hover:border-border">
                                <span className="text-sm">{c.icon}</span>
                                <div className="min-w-0">
                                  <p className="text-[10px] text-muted-foreground truncate">{c.name}</p>
                                  <p className="text-xs font-bold text-foreground">{c.number}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                   </section>
                    );
                  })()}

                  {/* ── Footer ── */}
                  <div className="pt-6 pb-2 border-t mt-8">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Globe className="h-7 w-7 text-primary" />
                        <div>
                          <p className="text-xs font-bold text-foreground">TripWeave</p>
                          <p className="text-[10px] text-muted-foreground">Your Northeast India Travel Companion</p>
                        </div>
                      </div>
                      <p className="text-[10px] text-muted-foreground">tripweave.app</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Bottom Bar ── */}
          <div className="shrink-0 border-t bg-background px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Edit3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Click any text to edit before downloading</span>
              <span className="sm:hidden">Tap to edit</span>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={generateWord} disabled={!!exporting} className="gap-1.5">
                {exporting === 'word' ? <Loader2 className="h-4 w-4 animate-spin" /> : <File className="h-4 w-4" />}
                Word
              </Button>
              <Button size="sm" onClick={generatePDF} disabled={!!exporting} className="gap-1.5">
                {exporting === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                PDF
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ExportDialog;
