/**
 * The trip as a Word-compatible .doc (HTML that Word opens). Text from the
 * trip and the AI is escaped so it can't break the document.
 */
import { ITEM_META, TRAVEL_TIPS, fmt } from './exportData';
import { exportFileName, type ExportModel } from './model';
import { tollSummary } from '@/lib/route-intel/tolls';

const e = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function downloadTripWord(x: ExportModel): void {
  const { title, desc, tripData, mapUrl, routeData, durationText, fuelCost, mileageTypical, validWps, unifiedDays, tolls, budgetRows, budgetTotal, permits, emergency } = x;
  let h = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${e(title)}</title>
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
<h1>${e(title)}</h1>
<p class="muted">Generated on ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })} • Ridgeloom</p>`;

  if (mapUrl) h += `<div style="margin:14px 0"><img src="${e(mapUrl)}" alt="Route Map" style="width:100%;max-width:640px;border-radius:6px;border:1px solid #ddd"/></div>`;

  // Trip details
  h += `<h2>Trip Details</h2><table>`;
  if (tripData.startDate && tripData.endDate) h += `<tr><td class="label">Dates</td><td>${e(tripData.startDate)} → ${e(tripData.endDate)}</td></tr>`;
  h += `<tr><td class="label">Travelers</td><td>${tripData.travelers}</td></tr>`;
  h += `<tr><td class="label">Budget</td><td>${fmt(tripData.budget)}</td></tr>`;
  h += `<tr><td class="label">Vehicle</td><td>${e(tripData.vehicleType)} (${e(tripData.fuelType)}, ${tripData.mileage} km/l${mileageTypical ? ' (typical)' : ''})</td></tr>`;
  if (routeData.distance) h += `<tr><td class="label">Distance</td><td>${routeData.distance.toFixed(1)} km</td></tr>`;
  if (durationText) h += `<tr><td class="label">Est. Time</td><td>${durationText}</td></tr>`;
  if (fuelCost) h += `<tr><td class="label">Fuel</td><td>${fmt(fuelCost)}</td></tr>`;
  if (tolls && tolls.count > 0) h += `<tr><td class="label">Tolls</td><td>${e(tollSummary(tolls))}</td></tr>`;
  h += `</table>`;
  if (desc) h += `<p class="muted" style="font-style:italic">${e(desc)}</p>`;

  // Route
  if (validWps.length) {
    h += `<h2>Route & Stops</h2><table><tr><th>#</th><th>Type</th><th>Location</th></tr>`;
    validWps.forEach((wp: any, i: number) => {
      const dot = wp.type === 'start' ? 'Start' : wp.type === 'end' ? 'Destination' : `Stop ${i}`;
      h += `<tr><td>${i + 1}</td><td>${dot}</td><td>${e(wp.name || wp.address || 'Unnamed')}</td></tr>`;
    });
    h += `</table>`;
  }

  // Unified Day-by-Day
  if (unifiedDays.length > 0) {
    h += `<h2>Day-by-Day Itinerary</h2>`;
    unifiedDays.forEach((day) => {
      const summaryStr = day.summary
        ? ` <span class="muted" style="float:right">${day.summary.distanceKm?.toFixed(0) || 0} km • ${Math.floor((day.summary.durationMin || 0) / 60)}h${Math.round((day.summary.durationMin || 0) % 60)}m • ${fmt(day.summary.estimatedCost)}</span>`
        : '';
      h += `<h3>Day ${day.dayNumber}${day.location ? ': ' + e(day.location) : ''}${day.date ? ' — ' + new Date(day.date).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' }) : ''}${summaryStr}</h3>`;

      if (day.type === 'ai') {
        h += '<ul>';
        if (day.morning?.activity) h += `<li><b>Morning:</b> ${e(day.morning.activity)}${day.morning.tips ? ` <span class="muted">(${e(day.morning.tips)})</span>` : ''}</li>`;
        if (day.afternoon?.activity) h += `<li><b>Afternoon:</b> ${e(day.afternoon.activity)}${day.afternoon.tips ? ` <span class="muted">(${e(day.afternoon.tips)})</span>` : ''}</li>`;
        if (day.evening?.activity) h += `<li><b>Evening:</b> ${e(day.evening.activity)}${day.evening.tips ? ` <span class="muted">(${e(day.evening.tips)})</span>` : ''}</li>`;
        if (day.accommodation) h += `<li><b>Stay:</b> ${e(typeof day.accommodation === 'string' ? day.accommodation : day.accommodation.name || '')}</li>`;
        if (day.notes) h += `<li class="muted"><em>${e(day.notes)}</em></li>`;
        h += '</ul>';
      }

      if (day.type === 'manual' && day.items.length > 0) {
        day.items.forEach((item: any) => {
          const meta = ITEM_META[item.type] || ITEM_META.poi;
          h += `<div class="item">`;
          h += `<span class="item-type">${meta.label}</span><br>`;
          h += `<span class="item-title">${e(item.title)}</span>`;
          if (item.details) h += `<br><span class="muted">${e(item.details)}</span>`;
          const metaParts: string[] = [];
          if (item.time) metaParts.push(`⏱ ${e(item.time)}`);
          if (item.cost) metaParts.push(e(item.cost));
          if (item.distanceKm) metaParts.push(`${item.distanceKm.toFixed(0)} km`);
          if (metaParts.length) h += `<div class="item-meta">${metaParts.join(' &bull; ')}</div>`;
          h += `</div>`;
        });
      }
    });
  }

  // Budget
  if (budgetRows.length) {
    h += `<h2>Budget Breakdown</h2><table><tr><th>Category</th><th>Amount</th></tr>`;
    budgetRows.forEach((r) => {
      const note = r.note ? `<br><span class="muted" style="font-size:9pt">${e(r.note)}</span>` : '';
      h += `<tr><td>${e(r.label)}${note}</td><td>${r.shown ?? fmt(r.amount)}</td></tr>`;
    });
    h += `<tr class="total-row"><td>Total Estimated</td><td>${fmt(budgetTotal)}</td></tr>`;
    h += `</table>`;
  }
  // Permits (same data as the state guides)
  if (permits.length > 0) {
    h += `<h2 style="color:#dc2626;">Permits for this route</h2>`;
    h += `<p style="color:#dc2626;font-weight:600;">Your route passes through ${e(permits.map((p) => p.state).join(', '))}. Check which permit you need and get it before you set out.</p>`;
    permits.forEach((info) => {
      h += `<h3>${e(info.state)}: ${e(info.permitType)}</h3>`;
      h += `<table><tr><th>Detail</th><th>Info</th></tr>`;
      h += `<tr><td>Fee</td><td>${e(info.cost)}</td></tr>`;
      h += `<tr><td>Valid for</td><td>${e(info.validFor)}</td></tr>`;
      h += `<tr><td>How</td><td>${e(info.processingTime)}</td></tr>`;
      h += `<tr><td>Apply</td><td><a href="${e(info.officialLink)}">${e(info.officialLink)}</a></td></tr>`;
      h += `</table>`;
      h += `<p><strong>You need:</strong> ${info.requirements.map(e).join(' • ')}</p>`;
      h += `<p><strong>Good to know:</strong><br>${info.notes.map((t) => `• ${e(t)}`).join('<br>')}</p>`;
    });
    h += `<p class="muted">Rules and fees change. Confirm on the official portal before you travel.</p>`;
  }

  // Tips
  h += `<div class="notes-box"><strong>Travel Notes</strong><br><br>${TRAVEL_TIPS.map(t => t.text).join('<br>')}</div>`;

  const wordEmergencyGroups = emergency.groups;
  h += `<h2>Emergency Contacts</h2>`;
  wordEmergencyGroups.forEach((group) => {
    h += `<p><strong>${group.region}</strong></p><table><tr><th>Service</th><th>Number</th></tr>`;
    group.contacts.forEach((c) => { h += `<tr><td>${c.name}</td><td><strong>${c.number}</strong></td></tr>`; });
    h += `</table>`;
  });

  h += `<p class="footer">Ridgeloom — Your Northeast India Travel Companion</p></body></html>`;

  const blob = new Blob(['\ufeff', h], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = exportFileName(title, 'doc');
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
