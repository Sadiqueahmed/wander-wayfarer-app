import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, FileText, File, Loader2, CheckCircle } from 'lucide-react';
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

/* ── helpers ── */
const brandGreen = [34, 120, 69] as const;
const lightGreen = [230, 245, 235] as const;
const darkText = [30, 30, 30] as const;
const mutedText = [120, 120, 120] as const;
const dividerGray = [210, 210, 210] as const;

const fmt = (n: number | undefined | null) => (n ? `₹${n.toLocaleString('en-IN')}` : '—');

const staticMapUrl = (waypoints: any[], width = 640, height = 300) => {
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
  pdf.text(title, margin, y + 2);
  pdf.setTextColor(...darkText);
  return y + 16;
};

const addKeyValue = (pdf: jsPDF, key: string, value: string, y: number, margin: number): number => {
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text(key, margin, y);
  pdf.setFont('helvetica', 'normal');
  pdf.text(value, margin + 48, y);
  return y + 7;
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

/* ── Component ── */
const ExportDialog: React.FC<ExportDialogProps> = ({
  tripData, waypoints, routeData, dayPlans, aiItinerary, aiBudget, fuelCost, disabled
}) => {
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);
  const [open, setOpen] = useState(false);

  const validWaypoints = waypoints.filter((wp: any) => wp.lat !== 0 && wp.lng !== 0);

  /* ────────── PDF Export ────────── */
  const exportAsPDF = async () => {
    setExporting(true);
    try {
      const pdf = new jsPDF();
      const margin = 18;
      const pw = pdf.internal.pageSize.getWidth();
      let y = 0;

      /* ── Cover header ── */
      pdf.setFillColor(...brandGreen);
      pdf.rect(0, 0, pw, 44, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(22);
      pdf.setFont('helvetica', 'bold');
      pdf.text(tripData.title || 'Trip Itinerary', margin, 20);
      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'normal');
      const subtitle = [
        tripData.startDate && tripData.endDate ? `${tripData.startDate} → ${tripData.endDate}` : null,
        `${tripData.travelers} traveler${tripData.travelers > 1 ? 's' : ''}`,
      ].filter(Boolean).join('  •  ');
      pdf.text(subtitle, margin, 30);
      pdf.setFontSize(8);
      pdf.text(`Generated on ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}`, margin, 38);

      y = 54;
      pdf.setTextColor(...darkText);

      /* ── Static map image ── */
      try {
        const mapUrl = staticMapUrl(validWaypoints);
        if (mapUrl) {
          // Attempt to load map image
          const img = await loadImage(mapUrl);
          if (img) {
            const imgW = pw - 2 * margin;
            const imgH = imgW * 0.47;
            pdf.addImage(img, 'PNG', margin, y, imgW, imgH);
            y += imgH + 8;
          }
        }
      } catch {
        // Map image optional — continue without it
      }

      /* ── Trip details ── */
      y = addSectionTitle(pdf, '📋  Trip Details', y, margin);
      if (tripData.startDate && tripData.endDate) y = addKeyValue(pdf, 'Dates', `${tripData.startDate} → ${tripData.endDate}`, y, margin);
      y = addKeyValue(pdf, 'Travelers', `${tripData.travelers}`, y, margin);
      y = addKeyValue(pdf, 'Budget', fmt(tripData.budget), y, margin);
      y = addKeyValue(pdf, 'Vehicle', `${tripData.vehicleType} (${tripData.fuelType})`, y, margin);
      y = addKeyValue(pdf, 'Mileage', `${tripData.mileage} km/l`, y, margin);
      if (routeData.distance) y = addKeyValue(pdf, 'Distance', `${routeData.distance.toFixed(1)} km`, y, margin);
      if (fuelCost) y = addKeyValue(pdf, 'Fuel Est.', fmt(fuelCost), y, margin);
      if (tripData.description) {
        y += 2;
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(9);
        pdf.setTextColor(...mutedText);
        const lines = pdf.splitTextToSize(tripData.description, pw - 2 * margin);
        pdf.text(lines, margin, y);
        y += lines.length * 5 + 4;
        pdf.setTextColor(...darkText);
      }
      y = addDivider(pdf, y + 2, margin);

      /* ── Route / Waypoints ── */
      if (validWaypoints.length > 0) {
        y = checkPage(pdf, y, 40);
        y = addSectionTitle(pdf, '📍  Route & Stops', y, margin);
        pdf.setFontSize(10);
        validWaypoints.forEach((wp: any, i: number) => {
          y = checkPage(pdf, y, 12);
          const tag = wp.type === 'start' ? '🟢' : wp.type === 'end' ? '🔴' : '📌';
          const label = wp.type === 'start' ? 'Start' : wp.type === 'end' ? 'Destination' : `Stop ${i}`;
          pdf.setFont('helvetica', 'bold');
          pdf.text(`${tag}  ${label}`, margin, y);
          pdf.setFont('helvetica', 'normal');
          const nameLines = pdf.splitTextToSize(wp.name || wp.address || 'Unnamed', pw - 2 * margin - 50);
          pdf.text(nameLines, margin + 50, y);
          y += Math.max(nameLines.length * 5, 7) + 3;
        });
        y = addDivider(pdf, y + 2, margin);
      }

      /* ── AI Day-by-Day Itinerary ── */
      if (aiItinerary?.days?.length > 0) {
        y = checkPage(pdf, y, 50);
        y = addSectionTitle(pdf, '🗓️  Day-by-Day Itinerary', y, margin);

        aiItinerary.days.forEach((day: any) => {
          y = checkPage(pdf, y, 50);
          // Day header
          pdf.setFillColor(245, 245, 245);
          pdf.roundedRect(margin, y - 4, pw - 2 * margin, 9, 1.5, 1.5, 'F');
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(11);
          pdf.setTextColor(...brandGreen);
          pdf.text(`Day ${day.day_number}`, margin + 3, y + 2);
          pdf.setTextColor(...darkText);
          pdf.setFont('helvetica', 'normal');
          pdf.text(day.location || '', margin + 28, y + 2);
          y += 12;

          pdf.setFontSize(9);
          const timeSlots = [
            { label: '🌅 Morning', data: day.morning },
            { label: '☀️ Afternoon', data: day.afternoon },
            { label: '🌙 Evening', data: day.evening },
          ];
          timeSlots.forEach(({ label, data }) => {
            if (data?.activity) {
              y = checkPage(pdf, y, 14);
              pdf.setFont('helvetica', 'bold');
              pdf.text(label, margin + 4, y);
              pdf.setFont('helvetica', 'normal');
              const actLines = pdf.splitTextToSize(data.activity, pw - 2 * margin - 40);
              pdf.text(actLines, margin + 34, y);
              y += actLines.length * 4.5 + 3;
              if (data.tips) {
                pdf.setTextColor(...mutedText);
                pdf.setFontSize(8);
                const tipLines = pdf.splitTextToSize(`💡 ${data.tips}`, pw - 2 * margin - 40);
                pdf.text(tipLines, margin + 34, y);
                y += tipLines.length * 4 + 2;
                pdf.setTextColor(...darkText);
                pdf.setFontSize(9);
              }
            }
          });

          if (day.notes) {
            y = checkPage(pdf, y, 10);
            pdf.setTextColor(...mutedText);
            pdf.setFontSize(8);
            const noteLines = pdf.splitTextToSize(`📝 ${day.notes}`, pw - 2 * margin - 8);
            pdf.text(noteLines, margin + 4, y);
            y += noteLines.length * 4 + 2;
            pdf.setTextColor(...darkText);
          }

          if (day.accommodation) {
            y = checkPage(pdf, y, 8);
            pdf.setFontSize(9);
            pdf.setFont('helvetica', 'bold');
            pdf.text('🏨 Stay:', margin + 4, y);
            pdf.setFont('helvetica', 'normal');
            pdf.text(typeof day.accommodation === 'string' ? day.accommodation : day.accommodation.name || '', margin + 28, y);
            y += 7;
          }

          y += 4;
        });
        y = addDivider(pdf, y, margin);
      }

      /* ── Day Plans (manual) ── */
      if (dayPlans?.length > 0 && !aiItinerary?.days?.length) {
        y = checkPage(pdf, y, 40);
        y = addSectionTitle(pdf, '🗓️  Day Plans', y, margin);
        dayPlans.forEach((dp: any, dIdx: number) => {
          y = checkPage(pdf, y, 20);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(11);
          pdf.text(`Day ${dIdx + 1}${dp.date ? ` — ${dp.date}` : ''}`, margin, y);
          y += 7;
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
          y += 3;
        });
        y = addDivider(pdf, y, margin);
      }

      /* ── Budget Breakdown ── */
      if (aiBudget) {
        y = checkPage(pdf, y, 60);
        y = addSectionTitle(pdf, '💰  Budget Breakdown', y, margin);
        pdf.setFontSize(10);

        const cats = aiBudget.categories || aiBudget.breakdown || [];
        if (Array.isArray(cats)) {
          cats.forEach((c: any) => {
            y = checkPage(pdf, y, 8);
            pdf.setFont('helvetica', 'bold');
            pdf.text(c.name || c.category || '—', margin, y);
            pdf.setFont('helvetica', 'normal');
            pdf.text(fmt(c.amount || c.estimated_cost), margin + 70, y);
            y += 7;
          });
        }
        if (aiBudget.total || fuelCost) {
          y += 2;
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(11);
          pdf.text('Total Estimated:', margin, y);
          pdf.text(fmt(aiBudget.total || fuelCost), margin + 70, y);
          y += 8;
        }
        if (aiBudget.tips) {
          pdf.setFontSize(8);
          pdf.setFont('helvetica', 'italic');
          pdf.setTextColor(...mutedText);
          const tipLines = pdf.splitTextToSize(
            Array.isArray(aiBudget.tips) ? aiBudget.tips.join(' • ') : aiBudget.tips,
            pw - 2 * margin
          );
          pdf.text(tipLines, margin, y);
          y += tipLines.length * 4 + 4;
          pdf.setTextColor(...darkText);
        }
        y = addDivider(pdf, y + 2, margin);
      }

      /* ── Packing / Notes ── */
      y = checkPage(pdf, y, 30);
      pdf.setFontSize(9);
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(...mutedText);
      const notes = [
        '• Keep scanned copies of ID, driving licence & vehicle documents.',
        '• Hill routes may need extra fuel buffer — plan refuelling stops.',
        '• Carry cash for remote stretches without ATMs.',
        '• Respect local customs — dress modestly near religious sites.',
      ];
      notes.forEach(n => { y = checkPage(pdf, y, 6); pdf.text(n, margin, y); y += 6; });

      /* ── Footer on every page ── */
      const pages = pdf.getNumberOfPages();
      for (let i = 1; i <= pages; i++) {
        pdf.setPage(i);
        pdf.setFontSize(7);
        pdf.setTextColor(...mutedText);
        pdf.text(
          `TripWeave — Your Northeast India Travel Companion  •  Page ${i} of ${pages}`,
          pw / 2, pdf.internal.pageSize.getHeight() - 8, { align: 'center' }
        );
      }

      pdf.save(`${tripData.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_itinerary.pdf`);
      toast({ title: '✅ PDF Exported', description: 'Your complete itinerary has been saved.' });
    } catch (err) {
      console.error('PDF export error', err);
      toast({ title: 'Export Failed', description: 'Could not generate PDF.', variant: 'destructive' });
    } finally {
      setExporting(false);
      setOpen(false);
    }
  };

  /* ────────── Word Export ────────── */
  const exportAsWord = () => {
    setExporting(true);
    try {
      const validWps = waypoints.filter((wp: any) => wp.lat !== 0 && wp.lng !== 0);

      let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${tripData.title}</title>
<style>
  body { font-family: Calibri, sans-serif; margin: 40px; color: #1e1e1e; }
  h1 { color: #227845; margin-bottom: 4px; }
  h2 { color: #227845; margin-top: 28px; border-bottom: 2px solid #e6f5eb; padding-bottom: 4px; }
  h3 { color: #333; margin-top: 14px; }
  table { border-collapse: collapse; width: 100%; margin-bottom: 12px; }
  td, th { padding: 6px 12px; border-bottom: 1px solid #e6f5eb; text-align: left; }
  th { background: #e6f5eb; font-weight: bold; }
  .label { font-weight: bold; width: 140px; color: #555; }
  .muted { color: #888; font-size: 11px; }
  .tag { display: inline-block; padding: 2px 8px; background: #e6f5eb; border-radius: 4px; font-size: 11px; margin-right: 6px; }
  .day-header { background: #f5f5f5; padding: 6px 12px; border-left: 4px solid #227845; margin-top: 16px; }
  ul { margin: 4px 0; padding-left: 20px; }
  .notes-box { background: #fffde7; padding: 8px 12px; border-left: 3px solid #ffc107; margin: 8px 0; font-size: 12px; }
</style>
</head><body>

<h1>${tripData.title || 'Trip Itinerary'}</h1>
<p class="muted">Generated on ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}</p>

${(() => {
        const mapImgUrl = staticMapUrl(validWps, 640, 300);
        return mapImgUrl ? `<div style="margin:12px 0;"><img src="${mapImgUrl}" alt="Route Map" style="width:100%;max-width:640px;border-radius:6px;border:1px solid #e0e0e0;" /></div>` : '';
      })()}

<h2>📋 Trip Details</h2>
<table>`;

      if (tripData.startDate && tripData.endDate) html += `<tr><td class="label">Dates</td><td>${tripData.startDate} → ${tripData.endDate}</td></tr>`;
      html += `<tr><td class="label">Travelers</td><td>${tripData.travelers}</td></tr>`;
      html += `<tr><td class="label">Budget</td><td>${fmt(tripData.budget)}</td></tr>`;
      html += `<tr><td class="label">Vehicle</td><td>${tripData.vehicleType} (${tripData.fuelType}, ${tripData.mileage} km/l)</td></tr>`;
      if (routeData.distance) html += `<tr><td class="label">Distance</td><td>${routeData.distance.toFixed(1)} km</td></tr>`;
      if (fuelCost) html += `<tr><td class="label">Fuel Estimate</td><td>${fmt(fuelCost)}</td></tr>`;
      html += `</table>`;
      if (tripData.description) html += `<p class="muted" style="font-style:italic;">${tripData.description}</p>`;

      /* Route */
      if (validWps.length > 0) {
        html += `<h2>📍 Route & Stops</h2><table><tr><th>#</th><th>Type</th><th>Location</th></tr>`;
        validWps.forEach((wp: any, i: number) => {
          const tag = wp.type === 'start' ? '🟢 Start' : wp.type === 'end' ? '🔴 Destination' : `📌 Stop ${i}`;
          html += `<tr><td>${i + 1}</td><td>${tag}</td><td>${wp.name || wp.address || 'Unnamed'}</td></tr>`;
        });
        html += `</table>`;
      }

      /* AI Itinerary */
      if (aiItinerary?.days?.length > 0) {
        html += `<h2>🗓️ Day-by-Day Itinerary</h2>`;
        aiItinerary.days.forEach((day: any) => {
          html += `<div class="day-header"><strong>Day ${day.day_number}:</strong> ${day.location || ''}</div><ul>`;
          if (day.morning?.activity) html += `<li><b>🌅 Morning:</b> ${day.morning.activity}${day.morning.tips ? ` <span class="muted">(${day.morning.tips})</span>` : ''}</li>`;
          if (day.afternoon?.activity) html += `<li><b>☀️ Afternoon:</b> ${day.afternoon.activity}${day.afternoon.tips ? ` <span class="muted">(${day.afternoon.tips})</span>` : ''}</li>`;
          if (day.evening?.activity) html += `<li><b>🌙 Evening:</b> ${day.evening.activity}${day.evening.tips ? ` <span class="muted">(${day.evening.tips})</span>` : ''}</li>`;
          if (day.accommodation) html += `<li><b>🏨 Stay:</b> ${typeof day.accommodation === 'string' ? day.accommodation : day.accommodation.name || ''}</li>`;
          if (day.notes) html += `<li class="muted"><em>📝 ${day.notes}</em></li>`;
          html += `</ul>`;
        });
      }

      /* Day Plans (manual) */
      if (dayPlans?.length > 0 && !aiItinerary?.days?.length) {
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

      /* Budget */
      if (aiBudget) {
        html += `<h2>💰 Budget Breakdown</h2><table><tr><th>Category</th><th>Amount</th></tr>`;
        const cats = aiBudget.categories || aiBudget.breakdown || [];
        if (Array.isArray(cats)) {
          cats.forEach((c: any) => {
            html += `<tr><td>${c.name || c.category || '—'}</td><td>${fmt(c.amount || c.estimated_cost)}</td></tr>`;
          });
        }
        if (aiBudget.total || fuelCost) {
          html += `<tr style="font-weight:bold;border-top:2px solid #227845;"><td>Total Estimated</td><td>${fmt(aiBudget.total || fuelCost)}</td></tr>`;
        }
        html += `</table>`;
        if (aiBudget.tips) {
          const tips = Array.isArray(aiBudget.tips) ? aiBudget.tips : [aiBudget.tips];
          html += `<div class="notes-box">${tips.map((t: string) => `💡 ${t}`).join('<br>')}</div>`;
        }
      }

      /* Footer notes */
      html += `<div class="notes-box">
        <strong>Travel Notes</strong><br>
        • Keep scanned copies of ID, driving licence & vehicle documents.<br>
        • Hill routes may need extra fuel buffer — plan refuelling stops.<br>
        • Carry cash for remote stretches without ATMs.<br>
        • Respect local customs — dress modestly near religious sites.
      </div>`;

      html += `<hr><p class="muted" style="text-align:center;">TripWeave — Your Northeast India Travel Companion</p></body></html>`;

      const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${tripData.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_itinerary.doc`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({ title: '✅ Word Exported', description: 'Your complete itinerary has been saved as .doc.' });
    } catch (err) {
      console.error('Word export error', err);
      toast({ title: 'Export Failed', description: 'Could not generate Word document.', variant: 'destructive' });
    } finally {
      setExporting(false);
      setOpen(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled}>
          <Download className="h-4 w-4 mr-2" />
          Export
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="h-5 w-5 text-primary" />
            Export Itinerary
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            Includes trip details, route, day-by-day plan, budget & travel notes.
          </p>
        </DialogHeader>
        <div className="space-y-3 pt-2">
          <Button onClick={exportAsPDF} disabled={exporting} className="w-full justify-start" variant="outline">
            {exporting ? <Loader2 className="h-5 w-5 mr-3 animate-spin" /> : <FileText className="h-5 w-5 mr-3 text-red-500" />}
            <div className="flex flex-col items-start">
              <span>Export as PDF</span>
              <span className="text-[10px] text-muted-foreground font-normal">Best for printing & sharing</span>
            </div>
            <span className="ml-auto text-xs text-muted-foreground">.pdf</span>
          </Button>
          <Button onClick={exportAsWord} disabled={exporting} className="w-full justify-start" variant="outline">
            {exporting ? <Loader2 className="h-5 w-5 mr-3 animate-spin" /> : <File className="h-5 w-5 mr-3 text-blue-500" />}
            <div className="flex flex-col items-start">
              <span>Export as Word</span>
              <span className="text-[10px] text-muted-foreground font-normal">Editable document format</span>
            </div>
            <span className="ml-auto text-xs text-muted-foreground">.doc</span>
          </Button>
        </div>
        <div className="flex items-center gap-2 pt-2 text-xs text-muted-foreground">
          <CheckCircle className="h-3.5 w-3.5 text-primary" />
          All sections included: details, route, itinerary, budget
        </div>
      </DialogContent>
    </Dialog>
  );
};

/* Helper to load an image as base64 for jsPDF */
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
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export default ExportDialog;
