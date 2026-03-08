import React, { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import {
  Download, FileText, File, Loader2, CheckCircle, MapPin, Calendar,
  DollarSign, Route, ClipboardList, Lightbulb, Map, Car, Users, ArrowRight
} from 'lucide-react';
import jsPDF from 'jspdf';
import { useToast } from '@/hooks/use-toast';
import { GOOGLE_MAPS_API_KEY } from '@/config/googleMaps';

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

/* ── Color constants for PDF ── */
const brandGreen = [34, 120, 69] as const;
const lightGreen = [230, 245, 235] as const;
const darkText = [30, 30, 30] as const;
const mutedText = [120, 120, 120] as const;
const dividerGray = [210, 210, 210] as const;
const accentAmber = [255, 152, 0] as const;

const fmt = (n: number | undefined | null) => (n ? `₹${n.toLocaleString('en-IN')}` : '—');

const staticMapUrl = (waypoints: any[], width = 640, height = 320) => {
  const valid = waypoints.filter((w: any) => w.lat && w.lng);
  if (valid.length === 0) return null;
  const markers = valid
    .map((w: any, i: number) => {
      const label = w.type === 'start' ? 'S' : w.type === 'end' ? 'E' : String(i);
      const color = w.type === 'start' ? '0x22A355' : w.type === 'end' ? '0xE53935' : '0xFF9800';
      return `markers=color:${color}%7Clabel:${label}%7C${w.lat},${w.lng}`;
    })
    .join('&');
  const path =
    valid.length > 1
      ? `&path=color:0x227845ff|weight:4|${valid.map((w: any) => `${w.lat},${w.lng}`).join('|')}`
      : '';
  return `https://maps.googleapis.com/maps/api/staticmap?size=${width}x${height}&maptype=terrain&${markers}${path}&key=${GOOGLE_MAPS_API_KEY}`;
};

/* ── PDF section helpers ── */
const addSectionTitle = (pdf: jsPDF, title: string, y: number, margin: number): number => {
  if (y > 250) { pdf.addPage(); y = 22; }
  pdf.setFillColor(...lightGreen);
  pdf.roundedRect(margin - 2, y - 5, pdf.internal.pageSize.getWidth() - 2 * margin + 4, 10, 2, 2, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.setTextColor(...brandGreen);
  pdf.text(title, margin + 2, y + 2);
  pdf.setTextColor(...darkText);
  return y + 16;
};

const addKeyValue = (pdf: jsPDF, key: string, value: string, y: number, margin: number, pw: number): number => {
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(...mutedText);
  pdf.text(key, margin, y);
  pdf.setTextColor(...darkText);
  pdf.setFont('helvetica', 'normal');
  const valLines = pdf.splitTextToSize(value, pw - margin - 70);
  pdf.text(valLines, margin + 52, y);
  return y + Math.max(valLines.length * 5, 7);
};

const addDivider = (pdf: jsPDF, y: number, margin: number): number => {
  const pw = pdf.internal.pageSize.getWidth();
  pdf.setDrawColor(...dividerGray);
  pdf.setLineWidth(0.3);
  pdf.line(margin, y, pw - margin, y);
  return y + 6;
};

const checkPage = (pdf: jsPDF, y: number, needed = 30): number => {
  if (y + needed > pdf.internal.pageSize.getHeight() - 20) { pdf.addPage(); return 22; }
  return y;
};

/* ── Load image helper ── */
function loadImage(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/* ══════════════════ Component ══════════════════ */
const ExportDialog: React.FC<ExportDialogProps> = ({
  tripData, waypoints, routeData, dayPlans, aiItinerary, aiBudget, fuelCost, disabled
}) => {
  const { toast } = useToast();
  const [exporting, setExporting] = useState<'pdf' | 'word' | null>(null);
  const [open, setOpen] = useState(false);

  // Section toggles
  const [sections, setSections] = useState({
    map: true,
    details: true,
    route: true,
    itinerary: true,
    budget: true,
    tips: true,
  });

  const toggle = (key: keyof typeof sections) =>
    setSections(prev => ({ ...prev, [key]: !prev[key] }));

  const validWaypoints = waypoints.filter((wp: any) => wp.lat !== 0 && wp.lng !== 0);

  // Content availability summary
  const availability = useMemo(() => ({
    map: validWaypoints.length >= 2,
    details: true,
    route: validWaypoints.length > 0,
    itinerary: !!(aiItinerary?.days?.length || dayPlans?.length),
    budget: !!(aiBudget || fuelCost),
    tips: true,
  }), [validWaypoints, aiItinerary, dayPlans, aiBudget, fuelCost]);

  const sectionMeta: { key: keyof typeof sections; icon: React.ReactNode; label: string; desc: string }[] = [
    { key: 'map', icon: <Map className="h-4 w-4" />, label: 'Route Map', desc: 'Static map with markers & path' },
    { key: 'details', icon: <ClipboardList className="h-4 w-4" />, label: 'Trip Details', desc: 'Dates, budget, vehicle, distance' },
    { key: 'route', icon: <Route className="h-4 w-4" />, label: 'Stops & Waypoints', desc: `${validWaypoints.length} locations on your route` },
    { key: 'itinerary', icon: <Calendar className="h-4 w-4" />, label: 'Day-by-Day Plan', desc: aiItinerary?.days?.length ? `${aiItinerary.days.length} days planned` : 'Manual day plans' },
    { key: 'budget', icon: <DollarSign className="h-4 w-4" />, label: 'Budget Breakdown', desc: 'Costs by category + fuel estimate' },
    { key: 'tips', icon: <Lightbulb className="h-4 w-4" />, label: 'Travel Notes', desc: 'Practical tips & reminders' },
  ];

  /* ════════════════ PDF Export ════════════════ */
  const exportAsPDF = async () => {
    setExporting('pdf');
    try {
      const pdf = new jsPDF();
      const margin = 18;
      const pw = pdf.internal.pageSize.getWidth();
      const ph = pdf.internal.pageSize.getHeight();
      let y = 0;

      // ── Cover header ──
      pdf.setFillColor(...brandGreen);
      pdf.rect(0, 0, pw, 46, 'F');
      // Decorative accent line
      pdf.setFillColor(...accentAmber);
      pdf.rect(0, 46, pw, 2, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(24);
      pdf.setFont('helvetica', 'bold');
      pdf.text(tripData.title || 'Trip Itinerary', margin, 22);
      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'normal');
      const subtitle = [
        tripData.startDate && tripData.endDate ? `${tripData.startDate}  →  ${tripData.endDate}` : null,
        `${tripData.travelers} traveler${tripData.travelers > 1 ? 's' : ''}`,
        tripData.vehicleType,
      ].filter(Boolean).join('   •   ');
      pdf.text(subtitle, margin, 32);
      pdf.setFontSize(8);
      pdf.setTextColor(220, 240, 220);
      pdf.text(`Generated on ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}  •  TripWeave`, margin, 41);

      y = 58;
      pdf.setTextColor(...darkText);

      // ── Static map image ──
      if (sections.map && availability.map) {
        try {
          const mapUrl = staticMapUrl(validWaypoints);
          if (mapUrl) {
            const img = await loadImage(mapUrl);
            if (img) {
              const imgW = pw - 2 * margin;
              const imgH = imgW * 0.5;
              // Map border
              pdf.setDrawColor(...brandGreen);
              pdf.setLineWidth(0.5);
              pdf.roundedRect(margin - 1, y - 1, imgW + 2, imgH + 2, 3, 3, 'S');
              pdf.addImage(img, 'PNG', margin, y, imgW, imgH);
              y += imgH + 10;
              // Map legend
              pdf.setFontSize(7);
              pdf.setTextColor(...mutedText);
              pdf.text('🟢 Start     📌 Stops     🔴 Destination     ─── Route path', margin, y);
              y += 8;
            }
          }
        } catch { /* map optional */ }
      }

      // ── Trip details ──
      if (sections.details) {
        y = checkPage(pdf, y, 70);
        y = addSectionTitle(pdf, 'Trip Details', y, margin);
        if (tripData.startDate && tripData.endDate) y = addKeyValue(pdf, 'Dates', `${tripData.startDate}  →  ${tripData.endDate}`, y, margin, pw);
        y = addKeyValue(pdf, 'Travelers', `${tripData.travelers}`, y, margin, pw);
        y = addKeyValue(pdf, 'Budget', fmt(tripData.budget), y, margin, pw);
        y = addKeyValue(pdf, 'Vehicle', `${tripData.vehicleType} (${tripData.fuelType})`, y, margin, pw);
        y = addKeyValue(pdf, 'Mileage', `${tripData.mileage} km/l`, y, margin, pw);
        if (routeData.distance) y = addKeyValue(pdf, 'Distance', `${routeData.distance.toFixed(1)} km`, y, margin, pw);
        if (routeData.duration) {
          const hrs = Math.floor(routeData.duration / 60);
          const mins = Math.round(routeData.duration % 60);
          y = addKeyValue(pdf, 'Est. Time', `${hrs}h ${mins}m`, y, margin, pw);
        }
        if (fuelCost) y = addKeyValue(pdf, 'Fuel Cost', fmt(fuelCost), y, margin, pw);
        if (tripData.description) {
          y += 3;
          pdf.setFont('helvetica', 'italic');
          pdf.setFontSize(9);
          pdf.setTextColor(...mutedText);
          const lines = pdf.splitTextToSize(tripData.description, pw - 2 * margin);
          pdf.text(lines, margin, y);
          y += lines.length * 5 + 4;
          pdf.setTextColor(...darkText);
        }
        y = addDivider(pdf, y + 2, margin);
      }

      // ── Route / Waypoints ──
      if (sections.route && validWaypoints.length > 0) {
        y = checkPage(pdf, y, 40);
        y = addSectionTitle(pdf, 'Route & Stops', y, margin);
        pdf.setFontSize(10);
        validWaypoints.forEach((wp: any, i: number) => {
          y = checkPage(pdf, y, 14);
          const isStart = wp.type === 'start';
          const isEnd = wp.type === 'end';
          // Colored dot
          if (isStart) pdf.setFillColor(34, 163, 85);
          else if (isEnd) pdf.setFillColor(229, 57, 53);
          else pdf.setFillColor(...accentAmber);
          pdf.circle(margin + 3, y - 1.5, 2.5, 'F');

          const label = isStart ? 'Start' : isEnd ? 'Destination' : `Stop ${i}`;
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(10);
          pdf.text(label, margin + 10, y);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(9);
          const nameLines = pdf.splitTextToSize(wp.name || wp.address || 'Unnamed', pw - margin - 60);
          pdf.text(nameLines, margin + 46, y);
          y += Math.max(nameLines.length * 5, 7) + 3;
          // Connector line between stops
          if (i < validWaypoints.length - 1) {
            pdf.setDrawColor(...lightGreen);
            pdf.setLineWidth(0.4);
            pdf.line(margin + 3, y - 2, margin + 3, y + 2);
            y += 2;
          }
        });
        y = addDivider(pdf, y + 4, margin);
      }

      // ── AI Day-by-Day Itinerary ──
      if (sections.itinerary && aiItinerary?.days?.length > 0) {
        y = checkPage(pdf, y, 50);
        y = addSectionTitle(pdf, 'Day-by-Day Itinerary', y, margin);

        aiItinerary.days.forEach((day: any) => {
          y = checkPage(pdf, y, 55);
          // Day header bar
          pdf.setFillColor(245, 247, 250);
          pdf.roundedRect(margin, y - 5, pw - 2 * margin, 11, 2, 2, 'F');
          pdf.setFillColor(...brandGreen);
          pdf.rect(margin, y - 5, 3, 11, 'F'); // left accent bar
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(11);
          pdf.setTextColor(...brandGreen);
          pdf.text(`Day ${day.day_number}`, margin + 7, y + 2);
          pdf.setTextColor(...darkText);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(10);
          pdf.text(day.location || '', margin + 32, y + 2);
          y += 14;

          pdf.setFontSize(9);
          const timeSlots = [
            { label: 'Morning', emoji: '🌅', data: day.morning },
            { label: 'Afternoon', emoji: '☀️', data: day.afternoon },
            { label: 'Evening', emoji: '🌙', data: day.evening },
          ];
          timeSlots.forEach(({ label, emoji, data }) => {
            if (data?.activity) {
              y = checkPage(pdf, y, 16);
              pdf.setFont('helvetica', 'bold');
              pdf.setFontSize(9);
              pdf.text(`${emoji} ${label}`, margin + 6, y);
              pdf.setFont('helvetica', 'normal');
              const actLines = pdf.splitTextToSize(data.activity, pw - 2 * margin - 44);
              pdf.text(actLines, margin + 38, y);
              y += actLines.length * 4.5 + 3;
              if (data.tips) {
                pdf.setTextColor(180, 140, 60);
                pdf.setFontSize(8);
                const tipLines = pdf.splitTextToSize(`💡 ${data.tips}`, pw - 2 * margin - 44);
                pdf.text(tipLines, margin + 38, y);
                y += tipLines.length * 4 + 2;
                pdf.setTextColor(...darkText);
                pdf.setFontSize(9);
              }
            }
          });

          if (day.accommodation) {
            y = checkPage(pdf, y, 10);
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(9);
            pdf.text('🏨 Stay:', margin + 6, y);
            pdf.setFont('helvetica', 'normal');
            pdf.text(typeof day.accommodation === 'string' ? day.accommodation : day.accommodation.name || '', margin + 30, y);
            y += 7;
          }
          if (day.notes) {
            y = checkPage(pdf, y, 10);
            pdf.setTextColor(...mutedText);
            pdf.setFontSize(8);
            const noteLines = pdf.splitTextToSize(`📝 ${day.notes}`, pw - 2 * margin - 12);
            pdf.text(noteLines, margin + 6, y);
            y += noteLines.length * 4 + 2;
            pdf.setTextColor(...darkText);
          }
          y += 5;
        });
        y = addDivider(pdf, y, margin);
      }

      // ── Day Plans (manual) ──
      if (sections.itinerary && dayPlans?.length > 0 && !aiItinerary?.days?.length) {
        y = checkPage(pdf, y, 40);
        y = addSectionTitle(pdf, 'Day Plans', y, margin);
        dayPlans.forEach((dp: any, dIdx: number) => {
          y = checkPage(pdf, y, 22);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(11);
          pdf.text(`Day ${dIdx + 1}${dp.date ? ` — ${dp.date}` : ''}`, margin, y);
          y += 8;
          pdf.setFontSize(9);
          pdf.setFont('helvetica', 'normal');
          (dp.items || []).forEach((item: any) => {
            y = checkPage(pdf, y, 10);
            const icon = item.type === 'leg' ? '🚗' : item.type === 'lodging' ? '🏨' : item.type === 'photo' ? '📸' : '📍';
            pdf.text(`${icon}  ${item.title}${item.details ? ' — ' + item.details : ''}`, margin + 4, y);
            y += 6;
          });
          if (dp.summary) {
            pdf.setTextColor(...mutedText);
            pdf.setFontSize(8);
            pdf.text(`${dp.summary.distanceKm?.toFixed(0) || 0} km  •  ${Math.round((dp.summary.durationMin || 0) / 60)}h  •  ${fmt(dp.summary.estimatedCost)}`, margin + 4, y);
            y += 7;
            pdf.setTextColor(...darkText);
          }
          y += 4;
        });
        y = addDivider(pdf, y, margin);
      }

      // ── Budget Breakdown ──
      if (sections.budget && (aiBudget || fuelCost)) {
        y = checkPage(pdf, y, 60);
        y = addSectionTitle(pdf, 'Budget Breakdown', y, margin);
        pdf.setFontSize(10);

        const cats = aiBudget?.categories || aiBudget?.breakdown || [];
        if (Array.isArray(cats) && cats.length > 0) {
          // Table header
          pdf.setFillColor(245, 247, 250);
          pdf.rect(margin, y - 4, pw - 2 * margin, 8, 'F');
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(9);
          pdf.text('Category', margin + 2, y);
          pdf.text('Amount', pw - margin - 30, y);
          y += 8;
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(10);
          cats.forEach((c: any) => {
            y = checkPage(pdf, y, 8);
            pdf.text(c.name || c.category || '—', margin + 2, y);
            pdf.text(fmt(c.amount || c.estimated_cost), pw - margin - 30, y);
            y += 7;
          });
        }
        if (fuelCost && !cats.some?.((c: any) => (c.name || c.category || '').toLowerCase().includes('fuel'))) {
          y = checkPage(pdf, y, 8);
          pdf.text('Fuel (estimated)', margin + 2, y);
          pdf.text(fmt(fuelCost), pw - margin - 30, y);
          y += 7;
        }
        // Total row
        if (aiBudget?.total || fuelCost) {
          y += 2;
          pdf.setDrawColor(...brandGreen);
          pdf.setLineWidth(0.5);
          pdf.line(margin, y - 1, pw - margin, y - 1);
          y += 4;
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(12);
          pdf.setTextColor(...brandGreen);
          pdf.text('Total Estimated', margin + 2, y);
          pdf.text(fmt(aiBudget?.total || fuelCost), pw - margin - 30, y);
          pdf.setTextColor(...darkText);
          y += 10;
        }
        if (aiBudget?.tips) {
          pdf.setFontSize(8);
          pdf.setFont('helvetica', 'italic');
          pdf.setTextColor(180, 140, 60);
          const tipLines = pdf.splitTextToSize(
            (Array.isArray(aiBudget.tips) ? aiBudget.tips : [aiBudget.tips]).map((t: string) => `💡 ${t}`).join('  •  '),
            pw - 2 * margin
          );
          pdf.text(tipLines, margin, y);
          y += tipLines.length * 4 + 4;
          pdf.setTextColor(...darkText);
        }
        y = addDivider(pdf, y + 2, margin);
      }

      // ── Travel Notes ──
      if (sections.tips) {
        y = checkPage(pdf, y, 45);
        y = addSectionTitle(pdf, 'Travel Notes & Tips', y, margin);
        pdf.setFontSize(9);
        pdf.setFont('helvetica', 'normal');
        const notes = [
          ['📄', 'Keep scanned copies of ID, driving licence & vehicle registration.'],
          ['⛽', 'Hill routes consume more fuel — plan refuelling stops every 80-100 km.'],
          ['💵', 'Carry cash for remote stretches without ATMs or card acceptance.'],
          ['🏔️', 'Check road conditions before travelling through mountain passes, especially during monsoon.'],
          ['🙏', 'Respect local customs — dress modestly near religious sites and tribal areas.'],
          ['📱', 'Download offline maps — mobile network coverage is sparse in NE India interior.'],
          ['🩺', 'Carry a basic first-aid kit and any prescribed medications.'],
        ];
        notes.forEach(([icon, text]) => {
          y = checkPage(pdf, y, 10);
          pdf.setFont('helvetica', 'bold');
          pdf.text(icon as string, margin, y);
          pdf.setFont('helvetica', 'normal');
          pdf.setTextColor(...mutedText);
          const lines = pdf.splitTextToSize(text as string, pw - 2 * margin - 12);
          pdf.text(lines, margin + 10, y);
          y += lines.length * 4.5 + 3;
          pdf.setTextColor(...darkText);
        });
      }

      // ── Footer on every page ──
      const pages = pdf.getNumberOfPages();
      for (let i = 1; i <= pages; i++) {
        pdf.setPage(i);
        // Footer line
        pdf.setDrawColor(...lightGreen);
        pdf.setLineWidth(0.3);
        pdf.line(margin, ph - 14, pw - margin, ph - 14);
        pdf.setFontSize(7);
        pdf.setTextColor(...mutedText);
        pdf.text(
          `TripWeave — Your Northeast India Travel Companion`,
          margin, ph - 9
        );
        pdf.text(`Page ${i} of ${pages}`, pw - margin, ph - 9, { align: 'right' });
      }

      pdf.save(`${tripData.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_itinerary.pdf`);
      toast({ title: '✅ PDF Exported', description: 'Your complete itinerary has been downloaded.' });
    } catch (err) {
      console.error('PDF export error', err);
      toast({ title: 'Export Failed', description: 'Could not generate PDF.', variant: 'destructive' });
    } finally {
      setExporting(null);
      setOpen(false);
    }
  };

  /* ════════════════ Word Export ════════════════ */
  const exportAsWord = () => {
    setExporting('word');
    try {
      const validWps = waypoints.filter((wp: any) => wp.lat !== 0 && wp.lng !== 0);

      let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${tripData.title}</title>
<style>
  @page { margin: 2cm; }
  body { font-family: Calibri, Arial, sans-serif; margin: 0; padding: 0; color: #1e1e1e; line-height: 1.5; }
  h1 { color: #227845; font-size: 26pt; margin-bottom: 2px; border-bottom: 3px solid #227845; padding-bottom: 8px; }
  h2 { color: #227845; font-size: 14pt; margin-top: 24px; border-bottom: 2px solid #e6f5eb; padding-bottom: 4px; }
  h3 { color: #333; font-size: 12pt; margin-top: 12px; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0 16px 0; }
  td, th { padding: 7px 14px; border-bottom: 1px solid #e6f5eb; text-align: left; font-size: 11pt; }
  th { background: #e6f5eb; font-weight: bold; color: #227845; }
  .label { font-weight: bold; width: 140px; color: #555; }
  .muted { color: #888; font-size: 10pt; }
  .day-header { background: #f5f7fa; padding: 8px 14px; border-left: 4px solid #227845; margin-top: 18px; font-size: 12pt; }
  ul { margin: 6px 0; padding-left: 24px; }
  li { margin-bottom: 4px; }
  .notes-box { background: #fffde7; padding: 10px 14px; border-left: 3px solid #ffc107; margin: 12px 0; font-size: 10pt; }
  .badge { display: inline-block; padding: 2px 10px; background: #e6f5eb; border-radius: 4px; font-size: 9pt; margin-right: 6px; color: #227845; }
  .total-row { font-weight: bold; font-size: 12pt; border-top: 2px solid #227845; }
  .footer { color: #aaa; font-size: 9pt; text-align: center; margin-top: 30px; border-top: 1px solid #eee; padding-top: 8px; }
</style>
</head><body>

<h1>${tripData.title || 'Trip Itinerary'}</h1>
<p class="muted">Generated on ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}  •  TripWeave</p>`;

      // Map
      if (sections.map && availability.map) {
        const mapImgUrl = staticMapUrl(validWps, 640, 320);
        if (mapImgUrl) {
          html += `<div style="margin:14px 0;"><img src="${mapImgUrl}" alt="Route Map" style="width:100%;max-width:640px;border-radius:6px;border:1px solid #ddd;" /></div>`;
          html += `<p class="muted">🟢 Start &nbsp;&nbsp; 📌 Stops &nbsp;&nbsp; 🔴 Destination &nbsp;&nbsp; ─── Route path</p>`;
        }
      }

      // Details
      if (sections.details) {
        html += `<h2>📋 Trip Details</h2><table>`;
        if (tripData.startDate && tripData.endDate) html += `<tr><td class="label">Dates</td><td>${tripData.startDate} → ${tripData.endDate}</td></tr>`;
        html += `<tr><td class="label">Travelers</td><td>${tripData.travelers}</td></tr>`;
        html += `<tr><td class="label">Budget</td><td>${fmt(tripData.budget)}</td></tr>`;
        html += `<tr><td class="label">Vehicle</td><td>${tripData.vehicleType} (${tripData.fuelType}, ${tripData.mileage} km/l)</td></tr>`;
        if (routeData.distance) html += `<tr><td class="label">Distance</td><td>${routeData.distance.toFixed(1)} km</td></tr>`;
        if (routeData.duration) {
          const hrs = Math.floor(routeData.duration / 60);
          const mins = Math.round(routeData.duration % 60);
          html += `<tr><td class="label">Est. Time</td><td>${hrs}h ${mins}m</td></tr>`;
        }
        if (fuelCost) html += `<tr><td class="label">Fuel Estimate</td><td>${fmt(fuelCost)}</td></tr>`;
        html += `</table>`;
        if (tripData.description) html += `<p class="muted" style="font-style:italic;">${tripData.description}</p>`;
      }

      // Route
      if (sections.route && validWps.length > 0) {
        html += `<h2>📍 Route & Stops</h2><table><tr><th>#</th><th>Type</th><th>Location</th></tr>`;
        validWps.forEach((wp: any, i: number) => {
          const dot = wp.type === 'start' ? '🟢' : wp.type === 'end' ? '🔴' : '📌';
          const label = wp.type === 'start' ? 'Start' : wp.type === 'end' ? 'Destination' : `Stop ${i}`;
          html += `<tr><td>${i + 1}</td><td>${dot} ${label}</td><td>${wp.name || wp.address || 'Unnamed'}</td></tr>`;
        });
        html += `</table>`;
      }

      // AI Itinerary
      if (sections.itinerary && aiItinerary?.days?.length > 0) {
        html += `<h2>🗓️ Day-by-Day Itinerary</h2>`;
        aiItinerary.days.forEach((day: any) => {
          html += `<div class="day-header"><strong>Day ${day.day_number}:</strong> ${day.location || ''}</div><ul>`;
          if (day.morning?.activity) html += `<li><b>🌅 Morning:</b> ${day.morning.activity}${day.morning.tips ? ` <span class="muted">(💡 ${day.morning.tips})</span>` : ''}</li>`;
          if (day.afternoon?.activity) html += `<li><b>☀️ Afternoon:</b> ${day.afternoon.activity}${day.afternoon.tips ? ` <span class="muted">(💡 ${day.afternoon.tips})</span>` : ''}</li>`;
          if (day.evening?.activity) html += `<li><b>🌙 Evening:</b> ${day.evening.activity}${day.evening.tips ? ` <span class="muted">(💡 ${day.evening.tips})</span>` : ''}</li>`;
          if (day.accommodation) html += `<li><b>🏨 Stay:</b> ${typeof day.accommodation === 'string' ? day.accommodation : day.accommodation.name || ''}</li>`;
          if (day.notes) html += `<li class="muted"><em>📝 ${day.notes}</em></li>`;
          html += `</ul>`;
        });
      }

      // Manual day plans
      if (sections.itinerary && dayPlans?.length > 0 && !aiItinerary?.days?.length) {
        html += `<h2>🗓️ Day Plans</h2>`;
        dayPlans.forEach((dp: any, dIdx: number) => {
          html += `<div class="day-header"><strong>Day ${dIdx + 1}</strong>${dp.date ? ` — ${dp.date}` : ''}</div><ul>`;
          (dp.items || []).forEach((item: any) => {
            const icon = item.type === 'leg' ? '🚗' : item.type === 'lodging' ? '🏨' : item.type === 'photo' ? '📸' : '📍';
            html += `<li>${icon} <b>${item.title}</b>${item.details ? ` — ${item.details}` : ''}</li>`;
          });
          html += `</ul>`;
          if (dp.summary) {
            html += `<p class="muted">${dp.summary.distanceKm?.toFixed(0) || 0} km • ${Math.round((dp.summary.durationMin || 0) / 60)}h • ${fmt(dp.summary.estimatedCost)}</p>`;
          }
        });
      }

      // Budget
      if (sections.budget && (aiBudget || fuelCost)) {
        html += `<h2>💰 Budget Breakdown</h2><table><tr><th>Category</th><th>Amount</th></tr>`;
        const cats = aiBudget?.categories || aiBudget?.breakdown || [];
        if (Array.isArray(cats)) {
          cats.forEach((c: any) => {
            html += `<tr><td>${c.name || c.category || '—'}</td><td>${fmt(c.amount || c.estimated_cost)}</td></tr>`;
          });
        }
        if (fuelCost && !cats.some?.((c: any) => (c.name || c.category || '').toLowerCase().includes('fuel'))) {
          html += `<tr><td>Fuel (estimated)</td><td>${fmt(fuelCost)}</td></tr>`;
        }
        if (aiBudget?.total || fuelCost) {
          html += `<tr class="total-row"><td>Total Estimated</td><td>${fmt(aiBudget?.total || fuelCost)}</td></tr>`;
        }
        html += `</table>`;
        if (aiBudget?.tips) {
          const tips = Array.isArray(aiBudget.tips) ? aiBudget.tips : [aiBudget.tips];
          html += `<div class="notes-box">${tips.map((t: string) => `💡 ${t}`).join('<br>')}</div>`;
        }
      }

      // Tips
      if (sections.tips) {
        html += `<div class="notes-box">
          <strong>🧳 Travel Notes & Tips</strong><br><br>
          📄 Keep scanned copies of ID, driving licence & vehicle registration.<br>
          ⛽ Hill routes consume more fuel — plan refuelling stops every 80-100 km.<br>
          💵 Carry cash for remote stretches without ATMs or card acceptance.<br>
          🏔️ Check road conditions before travelling through mountain passes.<br>
          🙏 Respect local customs — dress modestly near religious sites and tribal areas.<br>
          📱 Download offline maps — network coverage is sparse in NE India interior.<br>
          🩺 Carry a basic first-aid kit and any prescribed medications.
        </div>`;
      }

      html += `<p class="footer">TripWeave — Your Northeast India Travel Companion</p></body></html>`;

      const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${tripData.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_itinerary.doc`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({ title: '✅ Word Exported', description: 'Your complete itinerary has been downloaded.' });
    } catch (err) {
      console.error('Word export error', err);
      toast({ title: 'Export Failed', description: 'Could not generate Word document.', variant: 'destructive' });
    } finally {
      setExporting(null);
      setOpen(false);
    }
  };

  /* ════════════════ UI ════════════════ */
  const enabledCount = Object.entries(sections).filter(([k, v]) => v && availability[k as keyof typeof availability]).length;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled}>
          <Download className="h-4 w-4 mr-2" />
          Export
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md p-0 overflow-hidden">
        {/* Header */}
        <div className="bg-primary/5 border-b px-6 pt-6 pb-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center">
                <Download className="h-5 w-5 text-primary" />
              </div>
              Export Itinerary
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground mt-1">
              Choose format and customize what to include in your exported document.
            </DialogDescription>
          </DialogHeader>

          {/* Quick stats */}
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            {validWaypoints.length > 0 && (
              <Badge variant="secondary" className="text-xs gap-1">
                <MapPin className="h-3 w-3" /> {validWaypoints.length} stops
              </Badge>
            )}
            {aiItinerary?.days?.length > 0 && (
              <Badge variant="secondary" className="text-xs gap-1">
                <Calendar className="h-3 w-3" /> {aiItinerary.days.length} days
              </Badge>
            )}
            {routeData.distance && (
              <Badge variant="secondary" className="text-xs gap-1">
                <Route className="h-3 w-3" /> {routeData.distance.toFixed(0)} km
              </Badge>
            )}
            {(aiBudget || fuelCost > 0) && (
              <Badge variant="secondary" className="text-xs gap-1">
                <DollarSign className="h-3 w-3" /> {fmt(aiBudget?.total || fuelCost)}
              </Badge>
            )}
          </div>
        </div>

        <div className="px-6 py-4 space-y-4 max-h-[60vh] overflow-y-auto">
          {/* Section toggles */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Include in export ({enabledCount} sections)
            </p>
            <div className="space-y-2">
              {sectionMeta.map(({ key, icon, label, desc }) => {
                const available = availability[key];
                return (
                  <div
                    key={key}
                    className={`flex items-center gap-3 p-2.5 rounded-lg border transition-colors ${
                      sections[key] && available
                        ? 'border-primary/20 bg-primary/5'
                        : 'border-transparent bg-muted/30'
                    } ${!available ? 'opacity-50' : ''}`}
                  >
                    <div className={`h-8 w-8 rounded-md flex items-center justify-center shrink-0 ${
                      sections[key] && available ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                    }`}>
                      {icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium leading-tight">{label}</p>
                      <p className="text-xs text-muted-foreground truncate">{available ? desc : 'No data yet — generate it first'}</p>
                    </div>
                    <Switch
                      checked={sections[key] && available}
                      onCheckedChange={() => toggle(key)}
                      disabled={!available}
                      className="shrink-0"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <Separator />

          {/* Export buttons */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Choose format
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Button
                onClick={exportAsPDF}
                disabled={!!exporting || enabledCount === 0}
                variant="outline"
                className="h-auto py-4 flex-col items-center gap-2 hover:border-primary/40 hover:bg-primary/5 transition-all"
              >
                {exporting === 'pdf' ? (
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                ) : (
                  <div className="h-10 w-10 rounded-lg bg-red-50 flex items-center justify-center">
                    <FileText className="h-6 w-6 text-red-500" />
                  </div>
                )}
                <div className="text-center">
                  <p className="font-semibold text-sm">PDF</p>
                  <p className="text-[10px] text-muted-foreground font-normal">Print & share</p>
                </div>
              </Button>
              <Button
                onClick={exportAsWord}
                disabled={!!exporting || enabledCount === 0}
                variant="outline"
                className="h-auto py-4 flex-col items-center gap-2 hover:border-primary/40 hover:bg-primary/5 transition-all"
              >
                {exporting === 'word' ? (
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                ) : (
                  <div className="h-10 w-10 rounded-lg bg-blue-50 flex items-center justify-center">
                    <File className="h-6 w-6 text-blue-500" />
                  </div>
                )}
                <div className="text-center">
                  <p className="font-semibold text-sm">Word</p>
                  <p className="text-[10px] text-muted-foreground font-normal">Editable doc</p>
                </div>
              </Button>
            </div>
          </div>
        </div>

        {/* Footer guidance */}
        <div className="border-t bg-muted/30 px-6 py-3">
          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <CheckCircle className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />
            <span>
              Your document will include all toggled sections with professional formatting, route map, and travel guidance. 
              <strong className="text-foreground"> Tip:</strong> Generate AI itinerary & budget first for the most complete export.
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ExportDialog;
