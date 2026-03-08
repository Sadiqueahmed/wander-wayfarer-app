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
  Mountain, Lightbulb, Eye, Printer, X, ChevronDown, Globe,
  Bed, Camera, Navigation, Coffee, Wrench, ShieldCheck, Phone
} from 'lucide-react';
import jsPDF from 'jspdf';
import { useToast } from '@/hooks/use-toast';
import { GOOGLE_MAPS_API_KEY } from '@/config/googleMaps';

/* ═══════════════ Types ═══════════════ */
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

/* ═══════════════ Constants ═══════════════ */
const brandGreen = [34, 120, 69] as const;
const lightGreen = [230, 245, 235] as const;
const darkText = [30, 30, 30] as const;
const mutedText = [120, 120, 120] as const;
const dividerGray = [210, 210, 210] as const;
const accentAmber = [255, 152, 0] as const;

const fmt = (n: number | undefined | null) =>
  n ? `₹${n.toLocaleString('en-IN')}` : '—';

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
  const path =
    valid.length > 1
      ? `&path=color:0x227845ff|weight:4|${valid.map((p: any) => `${p.lat},${p.lng}`).join('|')}`
      : '';
  return `https://maps.googleapis.com/maps/api/staticmap?size=${w}x${h}&maptype=terrain&${markers}${path}&key=${GOOGLE_MAPS_API_KEY}`;
};

const travelTips = [
  { icon: '📄', text: 'Keep scanned copies of ID, driving licence & vehicle registration.' },
  { icon: '⛽', text: 'Hill routes consume more fuel — plan refuelling stops every 80-100 km.' },
  { icon: '💵', text: 'Carry cash for remote stretches without ATMs or card acceptance.' },
  { icon: '🏔️', text: 'Check road conditions before mountain passes, especially during monsoon.' },
  { icon: '🙏', text: 'Respect local customs — dress modestly near religious sites and tribal areas.' },
  { icon: '📱', text: 'Download offline maps — mobile network coverage is sparse in NE India interior.' },
  { icon: '🩺', text: 'Carry a basic first-aid kit and any prescribed medications.' },
];

const emergencyContacts = [
  { region: 'All India', contacts: [
    { name: 'Police', number: '100', icon: '🚔' },
    { name: 'Ambulance', number: '108', icon: '🚑' },
    { name: 'Fire', number: '101', icon: '🚒' },
    { name: 'Women Helpline', number: '1091', icon: '👩' },
    { name: 'Tourist Helpline', number: '1363', icon: '🧳' },
    { name: 'Road Accident', number: '1073', icon: '🛣️' },
  ]},
  { region: 'Northeast India', contacts: [
    { name: 'BRO (Border Roads)', number: '1800-118-767', icon: '🏔️' },
    { name: 'NHAI Helpline', number: '1033', icon: '🛣️' },
    { name: 'Assam Police', number: '0361-2540138', icon: '🚔' },
    { name: 'Meghalaya Police', number: '0364-2224105', icon: '🚔' },
    { name: 'Arunachal Police', number: '0360-2212110', icon: '🚔' },
    { name: 'Nagaland Police', number: '0370-2243013', icon: '🚔' },
  ]},
];

/* ═══════════════ PDF Helpers ═══════════════ */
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

const checkPage = (pdf: jsPDF, y: number, need = 30) => {
  if (y + need > pdf.internal.pageSize.getHeight() - 20) { pdf.addPage(); return 22; }
  return y;
};

const addSection = (pdf: jsPDF, title: string, y: number, m: number) => {
  if (y > 250) { pdf.addPage(); y = 22; }
  const pw = pdf.internal.pageSize.getWidth();
  pdf.setFillColor(...lightGreen);
  pdf.roundedRect(m - 2, y - 5, pw - 2 * m + 4, 10, 2, 2, 'F');
  pdf.setFont('helvetica', 'bold').setFontSize(13);
  pdf.setTextColor(...brandGreen);
  pdf.text(title, m + 2, y + 2);
  pdf.setTextColor(...darkText);
  return y + 16;
};

const kv = (pdf: jsPDF, k: string, v: string, y: number, m: number, pw: number) => {
  pdf.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...mutedText);
  pdf.text(k, m, y);
  pdf.setTextColor(...darkText).setFont('helvetica', 'normal');
  const lines = pdf.splitTextToSize(v, pw - m - 70);
  pdf.text(lines, m + 52, y);
  return y + Math.max(lines.length * 5, 7);
};

const divider = (pdf: jsPDF, y: number, m: number) => {
  pdf.setDrawColor(...dividerGray).setLineWidth(0.3);
  pdf.line(m, y, pdf.internal.pageSize.getWidth() - m, y);
  return y + 6;
};

/* ═══════════════ Component ═══════════════ */
const ExportDialog: React.FC<ExportDialogProps> = ({
  tripData, waypoints, routeData, dayPlans, aiItinerary, aiBudget, fuelCost, disabled
}) => {
  const { toast } = useToast();
  const [step, setStep] = useState<'closed' | 'preview' | 'download'>('closed');
  const [exporting, setExporting] = useState<'pdf' | 'word' | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  // Editable overrides
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editingField, setEditingField] = useState<string | null>(null);

  const open = step !== 'closed';
  const validWps = waypoints.filter((w: any) => w.lat !== 0 && w.lng !== 0);
  const title = editTitle || tripData.title || 'Trip Itinerary';
  const desc = editDesc || tripData.description;
  const mapUrl = staticMapUrl(validWps);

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
    setStep('preview');
  };

  /* ══════ PDF generation ══════ */
  const generatePDF = async () => {
    setExporting('pdf');
    try {
      const pdf = new jsPDF();
      const m = 18;
      const pw = pdf.internal.pageSize.getWidth();
      const ph = pdf.internal.pageSize.getHeight();
      let y = 0;

      // Header
      pdf.setFillColor(...brandGreen);
      pdf.rect(0, 0, pw, 46, 'F');
      pdf.setFillColor(...accentAmber);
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
      pdf.text(`Generated on ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}  •  TripWeave`, m, 41);
      y = 58;
      pdf.setTextColor(...darkText);

      // Map
      try {
        if (mapUrl) {
          const img = await loadImage(mapUrl);
          if (img) {
            const iw = pw - 2 * m, ih = iw * 0.5;
            pdf.setDrawColor(...brandGreen).setLineWidth(0.5);
            pdf.roundedRect(m - 1, y - 1, iw + 2, ih + 2, 3, 3, 'S');
            pdf.addImage(img, 'PNG', m, y, iw, ih);
            y += ih + 8;
            pdf.setFontSize(7).setTextColor(...mutedText);
            pdf.text('🟢 Start    📌 Stops    🔴 Destination    ─── Route', m, y);
            y += 8;
          }
        }
      } catch { /* optional */ }

      // Trip Details
      y = addSection(pdf, 'Trip Details', y, m);
      if (tripData.startDate && tripData.endDate) y = kv(pdf, 'Dates', `${tripData.startDate} → ${tripData.endDate}`, y, m, pw);
      y = kv(pdf, 'Travelers', `${tripData.travelers}`, y, m, pw);
      y = kv(pdf, 'Budget', fmt(tripData.budget), y, m, pw);
      y = kv(pdf, 'Vehicle', `${tripData.vehicleType} (${tripData.fuelType})`, y, m, pw);
      y = kv(pdf, 'Mileage', `${tripData.mileage} km/l`, y, m, pw);
      if (routeData.distance) y = kv(pdf, 'Distance', `${routeData.distance.toFixed(1)} km`, y, m, pw);
      if (durationText) y = kv(pdf, 'Est. Time', durationText, y, m, pw);
      if (fuelCost) y = kv(pdf, 'Fuel Cost', fmt(fuelCost), y, m, pw);
      if (desc) {
        y += 2;
        pdf.setFont('helvetica', 'italic').setFontSize(9).setTextColor(...mutedText);
        const dl = pdf.splitTextToSize(desc, pw - 2 * m);
        pdf.text(dl, m, y);
        y += dl.length * 5 + 4;
        pdf.setTextColor(...darkText);
      }
      y = divider(pdf, y + 2, m);

      // Route
      if (validWps.length > 0) {
        y = checkPage(pdf, y, 40);
        y = addSection(pdf, 'Route & Stops', y, m);
        pdf.setFontSize(10);
        validWps.forEach((wp: any, i: number) => {
          y = checkPage(pdf, y, 14);
          const isS = wp.type === 'start', isE = wp.type === 'end';
          if (isS) pdf.setFillColor(34, 163, 85);
          else if (isE) pdf.setFillColor(229, 57, 53);
          else pdf.setFillColor(...accentAmber);
          pdf.circle(m + 3, y - 1.5, 2.5, 'F');
          const label = isS ? 'Start' : isE ? 'Destination' : `Stop ${i}`;
          pdf.setFont('helvetica', 'bold').setFontSize(10);
          pdf.text(label, m + 10, y);
          pdf.setFont('helvetica', 'normal').setFontSize(9);
          const nl = pdf.splitTextToSize(wp.name || wp.address || 'Unnamed', pw - m - 60);
          pdf.text(nl, m + 46, y);
          y += Math.max(nl.length * 5, 7) + 3;
          if (i < validWps.length - 1) {
            pdf.setDrawColor(...lightGreen).setLineWidth(0.4);
            pdf.line(m + 3, y - 2, m + 3, y + 2);
            y += 2;
          }
        });
        y = divider(pdf, y + 4, m);
      }

      // AI Itinerary
      if (aiItinerary?.days?.length > 0) {
        y = checkPage(pdf, y, 50);
        y = addSection(pdf, 'Day-by-Day Itinerary', y, m);
        aiItinerary.days.forEach((day: any) => {
          y = checkPage(pdf, y, 55);
          pdf.setFillColor(245, 247, 250);
          pdf.roundedRect(m, y - 5, pw - 2 * m, 11, 2, 2, 'F');
          pdf.setFillColor(...brandGreen);
          pdf.rect(m, y - 5, 3, 11, 'F');
          pdf.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...brandGreen);
          pdf.text(`Day ${day.day_number}`, m + 7, y + 2);
          pdf.setTextColor(...darkText).setFont('helvetica', 'normal').setFontSize(10);
          pdf.text(day.location || '', m + 32, y + 2);
          y += 14;
          pdf.setFontSize(9);
          [
            { l: '🌅 Morning', d: day.morning },
            { l: '☀️ Afternoon', d: day.afternoon },
            { l: '🌙 Evening', d: day.evening },
          ].forEach(({ l, d }) => {
            if (d?.activity) {
              y = checkPage(pdf, y, 16);
              pdf.setFont('helvetica', 'bold').text(l, m + 6, y);
              pdf.setFont('helvetica', 'normal');
              const al = pdf.splitTextToSize(d.activity, pw - 2 * m - 44);
              pdf.text(al, m + 38, y);
              y += al.length * 4.5 + 3;
              if (d.tips) {
                pdf.setTextColor(180, 140, 60).setFontSize(8);
                const tl = pdf.splitTextToSize(`💡 ${d.tips}`, pw - 2 * m - 44);
                pdf.text(tl, m + 38, y);
                y += tl.length * 4 + 2;
                pdf.setTextColor(...darkText).setFontSize(9);
              }
            }
          });
          if (day.accommodation) {
            y = checkPage(pdf, y, 10);
            pdf.setFont('helvetica', 'bold').setFontSize(9).text('🏨 Stay:', m + 6, y);
            pdf.setFont('helvetica', 'normal').text(typeof day.accommodation === 'string' ? day.accommodation : day.accommodation.name || '', m + 30, y);
            y += 7;
          }
          if (day.notes) {
            y = checkPage(pdf, y, 10);
            pdf.setTextColor(...mutedText).setFontSize(8);
            const nl = pdf.splitTextToSize(`📝 ${day.notes}`, pw - 2 * m - 12);
            pdf.text(nl, m + 6, y); y += nl.length * 4 + 2;
            pdf.setTextColor(...darkText);
          }
          y += 5;
        });
        y = divider(pdf, y, m);
      }

      // Manual Day Plans (always shown when available)
      if (dayPlans?.length > 0) {
        y = checkPage(pdf, y, 40);
        y = addSection(pdf, aiItinerary?.days?.length ? 'Route Day Plans' : 'Day-by-Day Itinerary', y, m);
        dayPlans.forEach((dp: any, di: number) => {
          y = checkPage(pdf, y, 30);
          // Day header
          pdf.setFillColor(245, 247, 250);
          pdf.roundedRect(m, y - 5, pw - 2 * m, 11, 2, 2, 'F');
          pdf.setFillColor(...brandGreen);
          pdf.rect(m, y - 5, 3, 11, 'F');
          pdf.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...brandGreen);
          pdf.text(`Day ${di + 1}`, m + 7, y + 2);
          pdf.setTextColor(...darkText).setFont('helvetica', 'normal').setFontSize(9);
          if (dp.date) pdf.text(dp.date, m + 30, y + 2);
          // Day summary on right
          if (dp.summary) {
            const sumText = `${dp.summary.distanceKm?.toFixed(0) || 0} km • ${Math.floor((dp.summary.durationMin || 0) / 60)}h ${Math.round((dp.summary.durationMin || 0) % 60)}m • ${fmt(dp.summary.estimatedCost)}`;
            pdf.setFontSize(8).setTextColor(...mutedText);
            pdf.text(sumText, pw - m, y + 2, { align: 'right' });
            pdf.setTextColor(...darkText);
          }
          y += 14;
          
          // Items
          pdf.setFontSize(9);
          (dp.items || []).forEach((item: any) => {
            y = checkPage(pdf, y, 14);
            const iconMap: Record<string, string> = { leg: '🚗', poi: '📍', lodging: '🏨', photo: '📸', note: '📝', fuel: '⛽', food: '🍽️', rest: '☕' };
            const ic = iconMap[item.type] || '📍';
            pdf.setFont('helvetica', 'bold').text(`${ic}  ${item.title}`, m + 6, y);
            y += 5;
            if (item.details) {
              pdf.setFont('helvetica', 'normal').setTextColor(...mutedText);
              const dl = pdf.splitTextToSize(item.details, pw - 2 * m - 12);
              pdf.text(dl, m + 14, y);
              y += dl.length * 4 + 1;
              pdf.setTextColor(...darkText);
            }
            // Meta info line
            const meta: string[] = [];
            if (item.time) meta.push(`⏱ ${item.time}`);
            if (item.cost) meta.push(`💰 ${item.cost}`);
            if (item.distanceKm) meta.push(`📏 ${item.distanceKm.toFixed(0)} km`);
            if (meta.length) {
              pdf.setFontSize(8).setTextColor(...mutedText);
              pdf.text(meta.join('  •  '), m + 14, y);
              y += 5;
              pdf.setFontSize(9).setTextColor(...darkText);
            }
            y += 2;
          });
          y += 4;
        });
        y = divider(pdf, y, m);
      }

      // Budget
      if (aiBudget || fuelCost) {
        y = checkPage(pdf, y, 60);
        y = addSection(pdf, 'Budget Breakdown', y, m);
        pdf.setFontSize(10);
        const cats = aiBudget?.categories || aiBudget?.breakdown || [];
        if (Array.isArray(cats) && cats.length) {
          pdf.setFillColor(245, 247, 250);
          pdf.rect(m, y - 4, pw - 2 * m, 8, 'F');
          pdf.setFont('helvetica', 'bold').setFontSize(9);
          pdf.text('Category', m + 2, y); pdf.text('Amount', pw - m - 30, y);
          y += 8; pdf.setFont('helvetica', 'normal').setFontSize(10);
          cats.forEach((c: any) => {
            y = checkPage(pdf, y, 8);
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
          pdf.setDrawColor(...brandGreen).setLineWidth(0.5);
          pdf.line(m, y - 1, pw - m, y - 1);
          y += 4;
          pdf.setFont('helvetica', 'bold').setFontSize(12).setTextColor(...brandGreen);
          pdf.text('Total Estimated', m + 2, y);
          pdf.text(fmt(aiBudget?.total || fuelCost), pw - m - 30, y);
          pdf.setTextColor(...darkText); y += 10;
        }
        y = divider(pdf, y + 2, m);
      }

      // Tips
      y = checkPage(pdf, y, 60);
      y = addSection(pdf, 'Travel Notes & Tips', y, m);
      pdf.setFontSize(9).setFont('helvetica', 'normal');
      travelTips.forEach(({ icon, text }) => {
        y = checkPage(pdf, y, 10);
        pdf.setFont('helvetica', 'bold').text(icon, m, y);
        pdf.setFont('helvetica', 'normal').setTextColor(...mutedText);
        const tl = pdf.splitTextToSize(text, pw - 2 * m - 12);
        pdf.text(tl, m + 10, y);
        y += tl.length * 4.5 + 3;
        pdf.setTextColor(...darkText);
      });

      // Emergency Contacts
      y = checkPage(pdf, y, 60);
      y = addSection(pdf, 'Emergency Contacts', y, m);
      pdf.setFontSize(9);
      emergencyContacts.forEach((group) => {
        y = checkPage(pdf, y, 20);
        pdf.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...brandGreen);
        pdf.text(group.region, m, y); y += 7;
        pdf.setTextColor(...darkText).setFontSize(9);
        group.contacts.forEach((c) => {
          y = checkPage(pdf, y, 7);
          pdf.setFont('helvetica', 'normal');
          pdf.text(`${c.icon}  ${c.name}`, m + 4, y);
          pdf.setFont('helvetica', 'bold');
          pdf.text(c.number, pw - m - 10, y, { align: 'right' });
          y += 6;
        });
        y += 4;
      });

      // Footer
      const pages = pdf.getNumberOfPages();
      for (let i = 1; i <= pages; i++) {
        pdf.setPage(i);
        pdf.setDrawColor(...lightGreen).setLineWidth(0.3);
        pdf.line(m, ph - 14, pw - m, ph - 14);
        pdf.setFontSize(7).setTextColor(...mutedText);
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

  /* ══════ Word generation ══════ */
  const generateWord = () => {
    setExporting('word');
    try {
      let h = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${title}</title>
<style>
@page{margin:2cm}body{font-family:Calibri,sans-serif;color:#1e1e1e;line-height:1.6}
h1{color:#227845;font-size:26pt;border-bottom:3px solid #227845;padding-bottom:8px}
h2{color:#227845;font-size:14pt;margin-top:24px;border-bottom:2px solid #e6f5eb;padding-bottom:4px}
table{border-collapse:collapse;width:100%;margin:8px 0 16px}
td,th{padding:7px 14px;border-bottom:1px solid #e6f5eb;text-align:left;font-size:11pt}
th{background:#e6f5eb;font-weight:bold;color:#227845}
.label{font-weight:bold;width:140px;color:#555}
.muted{color:#888;font-size:10pt}
.day-header{background:#f5f7fa;padding:8px 14px;border-left:4px solid #227845;margin-top:18px;font-size:12pt}
ul{margin:6px 0;padding-left:24px}li{margin-bottom:4px}
.notes-box{background:#fffde7;padding:10px 14px;border-left:3px solid #ffc107;margin:12px 0;font-size:10pt}
.total-row{font-weight:bold;font-size:12pt;border-top:2px solid #227845}
.footer{color:#aaa;font-size:9pt;text-align:center;margin-top:30px;border-top:1px solid #eee;padding-top:8px}
</style></head><body>
<h1>${title}</h1>
<p class="muted">Generated on ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })} • TripWeave</p>`;

      if (mapUrl) h += `<div style="margin:14px 0"><img src="${mapUrl}" alt="Route Map" style="width:100%;max-width:640px;border-radius:6px;border:1px solid #ddd"/></div>`;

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

      if (validWps.length) {
        h += `<h2>📍 Route & Stops</h2><table><tr><th>#</th><th>Type</th><th>Location</th></tr>`;
        validWps.forEach((wp: any, i: number) => {
          const dot = wp.type === 'start' ? '🟢 Start' : wp.type === 'end' ? '🔴 Destination' : `📌 Stop ${i}`;
          h += `<tr><td>${i + 1}</td><td>${dot}</td><td>${wp.name || wp.address || 'Unnamed'}</td></tr>`;
        });
        h += `</table>`;
      }

      if (aiItinerary?.days?.length) {
        h += `<h2>🗓️ Day-by-Day Itinerary</h2>`;
        aiItinerary.days.forEach((d: any) => {
          h += `<div class="day-header"><strong>Day ${d.day_number}:</strong> ${d.location || ''}</div><ul>`;
          if (d.morning?.activity) h += `<li><b>🌅 Morning:</b> ${d.morning.activity}${d.morning.tips ? ` <span class="muted">(💡 ${d.morning.tips})</span>` : ''}</li>`;
          if (d.afternoon?.activity) h += `<li><b>☀️ Afternoon:</b> ${d.afternoon.activity}${d.afternoon.tips ? ` <span class="muted">(💡 ${d.afternoon.tips})</span>` : ''}</li>`;
          if (d.evening?.activity) h += `<li><b>🌙 Evening:</b> ${d.evening.activity}${d.evening.tips ? ` <span class="muted">(💡 ${d.evening.tips})</span>` : ''}</li>`;
          if (d.accommodation) h += `<li><b>🏨 Stay:</b> ${typeof d.accommodation === 'string' ? d.accommodation : d.accommodation.name || ''}</li>`;
          if (d.notes) h += `<li class="muted"><em>📝 ${d.notes}</em></li>`;
          h += `</ul>`;
        });
      }

      // Manual Day Plans in Word (always shown when available)
      if (dayPlans?.length > 0) {
        h += `<h2>🗺️ ${aiItinerary?.days?.length ? 'Route Day Plans' : 'Day-by-Day Itinerary'}</h2>`;
        const iconMap: Record<string, string> = { leg: '🚗', poi: '📍', lodging: '🏨', photo: '📸', note: '📝', fuel: '⛽', food: '🍽️', rest: '☕' };
        dayPlans.forEach((dp: any, di: number) => {
          const sumParts: string[] = [];
          if (dp.summary?.distanceKm) sumParts.push(`${dp.summary.distanceKm.toFixed(0)} km`);
          if (dp.summary?.durationMin) sumParts.push(`${Math.floor(dp.summary.durationMin / 60)}h ${Math.round(dp.summary.durationMin % 60)}m`);
          if (dp.summary?.estimatedCost) sumParts.push(fmt(dp.summary.estimatedCost));
          h += `<div class="day-header"><strong>Day ${di + 1}</strong>${dp.date ? ` — ${dp.date}` : ''}${sumParts.length ? ` <span class="muted" style="float:right">${sumParts.join(' • ')}</span>` : ''}</div><ul>`;
          (dp.items || []).forEach((item: any) => {
            const ic = iconMap[item.type] || '📍';
            h += `<li><b>${ic} ${item.title}</b>`;
            if (item.details) h += `<br><span class="muted">${item.details}</span>`;
            const meta: string[] = [];
            if (item.time) meta.push(`⏱ ${item.time}`);
            if (item.cost) meta.push(`💰 ${item.cost}`);
            if (item.distanceKm) meta.push(`📏 ${item.distanceKm.toFixed(0)} km`);
            if (meta.length) h += `<br><span class="muted" style="font-size:9pt">${meta.join(' &bull; ')}</span>`;
            h += `</li>`;
          });
          h += `</ul>`;
        });
      }

      if (aiBudget || fuelCost) {
        h += `<h2>💰 Budget Breakdown</h2><table><tr><th>Category</th><th>Amount</th></tr>`;
        const cats = aiBudget?.categories || aiBudget?.breakdown || [];
        if (Array.isArray(cats)) cats.forEach((c: any) => { h += `<tr><td>${c.name || c.category || '—'}</td><td>${fmt(c.amount || c.estimated_cost)}</td></tr>`; });
        if (fuelCost) h += `<tr><td>Fuel (estimated)</td><td>${fmt(fuelCost)}</td></tr>`;
        if (aiBudget?.total || fuelCost) h += `<tr class="total-row"><td>Total Estimated</td><td>${fmt(aiBudget?.total || fuelCost)}</td></tr>`;
        h += `</table>`;
      }

      h += `<div class="notes-box"><strong>🧳 Travel Notes</strong><br><br>${travelTips.map(t => `${t.icon} ${t.text}`).join('<br>')}</div>`;

      // Emergency Contacts in Word
      h += `<h2>🚨 Emergency Contacts</h2>`;
      emergencyContacts.forEach((group) => {
        h += `<p><strong>${group.region}</strong></p><table><tr><th>Service</th><th>Number</th></tr>`;
        group.contacts.forEach((c) => {
          h += `<tr><td>${c.icon} ${c.name}</td><td><strong>${c.number}</strong></td></tr>`;
        });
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

  /* ═══════════════ Inline Edit Helper ═══════════════ */
  const EditableText = ({ field, value, onChange, multiline = false, className = '' }: {
    field: string; value: string; onChange: (v: string) => void; multiline?: boolean; className?: string;
  }) => {
    if (editingField === field) {
      return (
        <div className="flex items-center gap-2">
          {multiline ? (
            <Textarea value={value} onChange={e => onChange(e.target.value)} className="text-sm min-h-[60px]" autoFocus />
          ) : (
            <Input value={value} onChange={e => onChange(e.target.value)} className={`${className}`} autoFocus />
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

  /* ═══════════════ Render ═══════════════ */
  return (
    <>
      <Button variant="outline" size="sm" disabled={disabled} onClick={handleOpen}>
        <Download className="h-4 w-4 mr-2" />
        Export
      </Button>

      <Dialog open={open} onOpenChange={(o) => { if (!o) setStep('closed'); }}>
        <DialogContent className="max-w-4xl h-[92vh] p-0 flex flex-col overflow-hidden gap-0">
          {/* ── Top Bar ── */}
          <div className="shrink-0 border-b bg-background px-4 sm:px-6 py-3 flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setStep('closed')} className="gap-1.5">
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

            {/* Download buttons */}
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={generateWord}
                disabled={!!exporting}
                className="gap-1.5 hidden sm:flex"
              >
                {exporting === 'word' ? <Loader2 className="h-4 w-4 animate-spin" /> : <File className="h-4 w-4" />}
                Word
              </Button>
              <Button
                size="sm"
                onClick={generatePDF}
                disabled={!!exporting}
                className="gap-1.5"
              >
                {exporting === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                <span className="hidden sm:inline">Download</span> PDF
              </Button>
            </div>
          </div>

          {/* ── Document Preview ── */}
          <div className="flex-1 overflow-y-auto bg-muted/40">
            <div className="max-w-[720px] mx-auto my-4 sm:my-8" ref={previewRef}>
              {/* Paper sheet */}
              <div className="bg-background rounded-xl shadow-xl border overflow-hidden">

                {/* ── Branded Header ── */}
                <div className="bg-gradient-to-br from-[hsl(var(--forest))] via-[hsl(var(--forest-light))] to-[hsl(var(--accent))] p-6 sm:p-8 text-white relative overflow-hidden">
                  <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'40\' height=\'40\' viewBox=\'0 0 40 40\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cpath d=\'M20 20l20 20H0z\' fill=\'%23fff\' fill-opacity=\'0.1\'/%3E%3C/svg%3E")' }} />
                  <div className="relative z-10">
                    <div className="flex items-center gap-2 mb-4">
                      <Globe className="h-8 w-8 text-white drop-shadow" />
                      <span className="text-lg font-bold tracking-wide bg-gradient-to-r from-white to-white/80 bg-clip-text text-transparent">TripWeave</span>
                    </div>
                    <EditableText
                      field="title"
                      value={title}
                      onChange={setEditTitle}
                      className="text-2xl sm:text-3xl font-bold text-white leading-tight"
                    />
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
                      <img
                        src={mapUrl}
                        alt="Route Map"
                        className="w-full rounded-xl border shadow-sm"
                      />
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground px-1">
                        <span>🟢 Start</span><span>📌 Stops</span><span>🔴 Destination</span><span>── Route path</span>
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

                  {/* ── Route ── */}
                  {validWps.length > 0 && (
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
                              {/* Timeline line */}
                              {i < validWps.length - 1 && (
                                <div className="absolute left-[11px] top-[24px] bottom-0 w-0.5 bg-border" />
                              )}
                              {/* Dot */}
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
                  )}

                  {validWps.length > 0 && <Separator />}

                  {/* ── AI Day-by-Day ── */}
                  {aiItinerary?.days?.length > 0 && (
                    <section>
                      <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
                        <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center"><Calendar className="h-3.5 w-3.5 text-primary" /></div>
                        Day-by-Day Itinerary
                      </h2>
                      <div className="space-y-4">
                        {aiItinerary.days.map((day: any) => (
                          <div key={day.day_number} className="rounded-lg border overflow-hidden">
                            <div className="bg-muted/60 px-4 py-2.5 flex items-center gap-2 border-b border-l-4 border-l-primary">
                              <span className="text-sm font-bold text-primary">Day {day.day_number}</span>
                              <span className="text-sm font-medium">{day.location}</span>
                            </div>
                            <div className="p-4 space-y-2.5">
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
                                <div className="flex items-center gap-2 pt-1 text-sm">
                                  <span>🏨</span>
                                  <span className="font-medium">Stay:</span>
                                  <span>{typeof day.accommodation === 'string' ? day.accommodation : day.accommodation.name}</span>
                                </div>
                              )}
                              {day.notes && <p className="text-xs text-muted-foreground italic mt-1">📝 {day.notes}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* ── Manual Day Plans (shown always when available) ── */}
                  {dayPlans?.length > 0 && (
                    <section>
                      <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
                        <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center"><Calendar className="h-3.5 w-3.5 text-primary" /></div>
                        {aiItinerary?.days?.length ? 'Route Day Plans' : 'Day-by-Day Itinerary'}
                      </h2>
                      <div className="space-y-4">
                        {dayPlans.map((dp: any, di: number) => (
                          <div key={di} className="rounded-lg border overflow-hidden">
                            <div className="bg-muted/60 px-4 py-2.5 flex items-center justify-between border-b border-l-4 border-l-primary">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-primary">Day {di + 1}</span>
                                {dp.date && <span className="text-xs text-muted-foreground">{new Date(dp.date).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' })}</span>}
                              </div>
                              {dp.summary && (
                                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                  <span className="flex items-center gap-1"><Navigation className="h-3 w-3" />{dp.summary.distanceKm?.toFixed(0) || 0} km</span>
                                  <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{Math.floor((dp.summary.durationMin || 0) / 60)}h {Math.round((dp.summary.durationMin || 0) % 60)}m</span>
                                  <span className="flex items-center gap-1"><DollarSign className="h-3 w-3" />{fmt(dp.summary.estimatedCost)}</span>
                                </div>
                              )}
                            </div>
                            <div className="p-4 space-y-2">
                              {(dp.items || []).map((item: any, ii: number) => {
                                const iconMap: Record<string, { icon: string; color: string }> = {
                                  leg: { icon: '🚗', color: 'text-blue-600' },
                                  poi: { icon: '📍', color: 'text-primary' },
                                  lodging: { icon: '🏨', color: 'text-purple-600' },
                                  photo: { icon: '📸', color: 'text-pink-600' },
                                  note: { icon: '📝', color: 'text-muted-foreground' },
                                  fuel: { icon: '⛽', color: 'text-amber-600' },
                                  food: { icon: '🍽️', color: 'text-orange-600' },
                                  rest: { icon: '☕', color: 'text-brown-600' },
                                };
                                const { icon, color } = iconMap[item.type] || iconMap.poi;
                                return (
                                  <div key={ii} className="flex items-start gap-2.5 group">
                                    <span className="text-sm mt-0.5 shrink-0">{icon}</span>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm font-medium">{item.title}</p>
                                      {item.details && <p className="text-xs text-muted-foreground">{item.details}</p>}
                                      <div className="flex items-center gap-3 mt-0.5">
                                        {item.time && <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><Clock className="h-2.5 w-2.5" />{item.time}</span>}
                                        {item.cost && <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><DollarSign className="h-2.5 w-2.5" />{item.cost}</span>}
                                        {item.distanceKm && <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><Navigation className="h-2.5 w-2.5" />{item.distanceKm.toFixed(0)} km</span>}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {(aiItinerary?.days?.length > 0 || dayPlans?.length > 0) && <Separator />}

                  {/* ── Budget ── */}
                  {(aiBudget || fuelCost > 0) && (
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
                  )}

                  <Separator />

                  {/* ── Travel Tips ── */}
                  <section>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
                      <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center"><Lightbulb className="h-3.5 w-3.5 text-primary" /></div>
                      Travel Notes & Tips
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {travelTips.map((tip, i) => (
                        <div key={i} className="flex items-start gap-2 p-2.5 rounded-lg bg-muted/40 text-sm">
                          <span className="text-base">{tip.icon}</span>
                          <span className="text-muted-foreground text-xs leading-relaxed">{tip.text}</span>
                        </div>
                      ))}
                    </div>
                  </section>

                  <Separator />

                  {/* ── Emergency Contacts ── */}
                  <section>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
                      <div className="h-6 w-6 rounded bg-destructive/10 flex items-center justify-center"><Phone className="h-3.5 w-3.5 text-destructive" /></div>
                      Emergency Contacts
                    </h2>
                    <div className="space-y-4">
                      {emergencyContacts.map((group, gi) => (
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

                  {/* ── Footer Branding ── */}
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
