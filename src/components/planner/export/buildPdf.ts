/**
 * The trip as a branded PDF (jsPDF, loaded on demand by createSafePdf).
 */
import type { jsPDF } from 'jspdf';
import { createSafePdf } from '@/lib/pdf/safeText';
import { BRAND, ITEM_META, TRAVEL_TIPS, fmt } from './exportData';
import { exportFileName, type ExportModel } from './model';
import { tollSummary } from '@/lib/route-intel/tolls';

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

export async function downloadTripPdf(x: ExportModel): Promise<void> {
  const { title, desc, tripData, mapUrl, routeData, durationText, fuelCost, mileageTypical, validWps, unifiedDays, tolls, budgetRows, budgetTotal, permits, emergency } = x;
  const pdf = await createSafePdf();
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
  pdf.text(`Generated ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}  •  Ridgeloom`, m, 41);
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
        pdf.text('Start    Stops    Destination    ─── Route', m, y);
        y += 8;
      }
    }
  } catch { /* map optional */ }

  // ── Trip Details ──
  y = pdfSection(pdf, 'Trip Details', y, m);
  if (tripData.startDate && tripData.endDate) y = pdfKV(pdf, 'Dates', `${tripData.startDate} → ${tripData.endDate}`, y, m, pw);
  y = pdfKV(pdf, 'Travelers', `${tripData.travelers}`, y, m, pw);
  y = pdfKV(pdf, 'Budget', fmt(tripData.budget), y, m, pw);
  y = pdfKV(pdf, 'Vehicle', `${tripData.vehicleType} (${tripData.fuelType})`, y, m, pw);
  y = pdfKV(pdf, 'Mileage', `${tripData.mileage} km/l${mileageTypical ? ' (typical)' : ''}`, y, m, pw);
  if (routeData.distance) y = pdfKV(pdf, 'Distance', `${routeData.distance.toFixed(1)} km`, y, m, pw);
  if (durationText) y = pdfKV(pdf, 'Est. Time', durationText, y, m, pw);
  if (fuelCost) y = pdfKV(pdf, 'Fuel Cost', fmt(fuelCost), y, m, pw);
  if (tolls && tolls.count > 0) y = pdfKV(pdf, 'Tolls', tollSummary(tolls), y, m, pw);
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
    y = pdfSection(pdf, 'Route & Stops', y, m);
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
    y = pdfSection(pdf, 'Day-by-Day Itinerary', y, m);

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
          { label: 'Morning', data: day.morning },
          { label: 'Afternoon', data: day.afternoon },
          { label: 'Evening', data: day.evening },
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
              const tl = pdf.splitTextToSize(`${data.tips}`, pw - 2 * m - 44);
              pdf.text(tl, m + 38, y);
              y += tl.length * 4 + 2;
              pdf.setTextColor(...BRAND.dark).setFontSize(9);
            }
          }
        });
        // Accommodation
        if (day.accommodation) {
          y = pdfCheckPage(pdf, y, 10);
          pdf.setFont('helvetica', 'bold').setFontSize(9).text('Stay:', m + 6, y);
          pdf.setFont('helvetica', 'normal');
          const accName = typeof day.accommodation === 'string' ? day.accommodation : day.accommodation.name || '';
          pdf.text(accName, m + 28, y);
          y += 7;
        }
        if (day.notes) {
          y = pdfCheckPage(pdf, y, 10);
          pdf.setTextColor(...BRAND.muted).setFontSize(8);
          const nl = pdf.splitTextToSize(`${day.notes}`, pw - 2 * m - 12);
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
          pdf.text(item.title, m + 10, y);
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
          if (item.cost) metaParts.push(`${item.cost}`);
          if (item.distanceKm) metaParts.push(`${item.distanceKm.toFixed(0)} km`);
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
  if (budgetRows.length) {
    y = pdfCheckPage(pdf, y, 60);
    y = pdfSection(pdf, 'Budget Breakdown', y, m);
    pdf.setFillColor(245, 247, 250);
    pdf.rect(m, y - 4, pw - 2 * m, 8, 'F');
    pdf.setFont('helvetica', 'bold').setFontSize(9);
    pdf.text('Category', m + 2, y); pdf.text('Amount', pw - m - 30, y);
    y += 8;
    budgetRows.forEach((r) => {
      y = pdfCheckPage(pdf, y, 8);
      pdf.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...BRAND.dark);
      pdf.text(r.label, m + 2, y);
      pdf.text(r.shown ?? fmt(r.amount), pw - m - 30, y);
      y += 6;
      if (r.note) {
        pdf.setFontSize(8).setTextColor(...BRAND.muted);
        const nl = pdf.splitTextToSize(r.note, pw - 2 * m - 40);
        y = pdfCheckPage(pdf, y, nl.length * 4);
        pdf.text(nl, m + 4, y);
        y += nl.length * 4 + 1;
        pdf.setTextColor(...BRAND.dark);
      }
      y += 1;
    });
    y += 2;
    pdf.setDrawColor(...BRAND.green).setLineWidth(0.5);
    pdf.line(m, y - 1, pw - m, y - 1);
    y += 4;
    pdf.setFont('helvetica', 'bold').setFontSize(12).setTextColor(...BRAND.green);
    pdf.text('Total Estimated', m + 2, y);
    pdf.text(fmt(budgetTotal), pw - m - 30, y);
    pdf.setTextColor(...BRAND.dark); y += 10;
    y = pdfDivider(pdf, y + 2, m);
  }

  // ── Permits (same data as the state guides) ──
  if (permits.length > 0) {
    y = pdfCheckPage(pdf, y, 60);
    y = pdfSection(pdf, 'Permits for this route', y, m);
    pdf.setFontSize(9);
    pdf.setFont('helvetica', 'bold').setTextColor(...BRAND.red);
    const warnLines = pdf.splitTextToSize(`Your route passes through ${permits.map((p) => p.state).join(', ')}. Check which permit you need and get it before you set out.`, pw - 2 * m);
    pdf.text(warnLines, m, y); y += warnLines.length * 4.5 + 4;
    pdf.setTextColor(...BRAND.dark);

    permits.forEach((info) => {
      y = pdfCheckPage(pdf, y, 40);
      pdf.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...BRAND.green);
      pdf.text(`${info.state}: ${info.permitType}`, m, y); y += 6;
      pdf.setFontSize(9).setTextColor(...BRAND.dark);
      pdf.setFont('helvetica', 'normal');
      y = pdfCheckPage(pdf, y, 7); pdf.text(`Fee: ${info.cost}`, m + 4, y); y += 5;
      y = pdfCheckPage(pdf, y, 7); pdf.text(`Valid for: ${info.validFor}  |  ${info.processingTime}`, m + 4, y); y += 5;
      y = pdfCheckPage(pdf, y, 7); pdf.text(`Apply: ${info.officialLink}`, m + 4, y); y += 6;
      pdf.setFont('helvetica', 'bold'); pdf.text('You need:', m + 4, y); y += 5;
      pdf.setFont('helvetica', 'normal');
      info.requirements.forEach((doc) => { y = pdfCheckPage(pdf, y, 5); pdf.text(`• ${doc}`, m + 8, y); y += 4.5; });
      y += 2;
      pdf.setFont('helvetica', 'bold'); pdf.text('Good to know:', m + 4, y); y += 5;
      pdf.setFont('helvetica', 'normal').setTextColor(...BRAND.muted);
      info.notes.forEach((tip) => {
        y = pdfCheckPage(pdf, y, 7);
        const tl = pdf.splitTextToSize(`• ${tip}`, pw - 2 * m - 12);
        pdf.text(tl, m + 8, y); y += tl.length * 4.5;
      });
      pdf.setTextColor(...BRAND.dark);
      y += 6;
    });
    pdf.setFontSize(8).setTextColor(...BRAND.muted);
    pdf.text('Rules and fees change. Confirm on the official portal before you travel.', m, y);
    pdf.setTextColor(...BRAND.dark); y += 8;
  }

  // ── Travel Tips ──
  y = pdfCheckPage(pdf, y, 60);
  y = pdfSection(pdf, 'Travel Notes & Tips', y, m);
  pdf.setFontSize(9);
  TRAVEL_TIPS.forEach(({ text }) => {
    y = pdfCheckPage(pdf, y, 10);
    pdf.setFont('helvetica', 'bold').text('-', m, y);
    pdf.setFont('helvetica', 'normal').setTextColor(...BRAND.muted);
    const tl = pdf.splitTextToSize(text, pw - 2 * m - 12);
    pdf.text(tl, m + 10, y);
    y += tl.length * 4.5 + 3;
    pdf.setTextColor(...BRAND.dark);
  });

  // ── Emergency Contacts ──
  const emergencyGroups = emergency.groups;
  y = pdfCheckPage(pdf, y, 60);
  y = pdfSection(pdf, 'Emergency Contacts', y, m);
  emergencyGroups.forEach((group) => {
    y = pdfCheckPage(pdf, y, 20);
    pdf.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...BRAND.green);
    pdf.text(group.region, m, y); y += 7;
    pdf.setTextColor(...BRAND.dark).setFontSize(9);
    group.contacts.forEach((c) => {
      y = pdfCheckPage(pdf, y, 7);
      pdf.setFont('helvetica', 'normal');
      pdf.text(c.name, m + 4, y);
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
    pdf.text('Ridgeloom — Your Northeast India Travel Companion', m, ph - 9);
    pdf.text(`Page ${i} of ${pages}`, pw - m, ph - 9, { align: 'right' });
  }

  pdf.save(exportFileName(title, 'pdf'));
}
