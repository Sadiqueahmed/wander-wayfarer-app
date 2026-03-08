import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, FileText, File, Loader2 } from 'lucide-react';
import jsPDF from 'jspdf';
import { useToast } from '@/hooks/use-toast';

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
  fuelCost: number;
  disabled?: boolean;
}

const ExportDialog: React.FC<ExportDialogProps> = ({
  tripData, waypoints, routeData, dayPlans, aiItinerary, fuelCost, disabled
}) => {
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);
  const [open, setOpen] = useState(false);

  const validWaypoints = waypoints.filter((wp: any) => wp.lat !== 0 && wp.lng !== 0);

  const exportAsPDF = () => {
    setExporting(true);
    try {
      const pdf = new jsPDF();
      const margin = 20;
      const pageWidth = pdf.internal.pageSize.getWidth();
      let y = margin;

      // Header
      pdf.setFillColor(34, 120, 69);
      pdf.rect(0, 0, pageWidth, 38, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(20);
      pdf.setFont('helvetica', 'bold');
      pdf.text(tripData.title || 'Trip Itinerary', margin, 25);
      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Generated on ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}`, margin, 33);

      y = 50;
      pdf.setTextColor(0, 0, 0);

      // Trip details
      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Trip Details', margin, y);
      y += 10;

      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'normal');
      const details = [
        tripData.startDate && tripData.endDate ? `Dates: ${tripData.startDate} → ${tripData.endDate}` : null,
        `Travelers: ${tripData.travelers}`,
        `Budget: ₹${tripData.budget?.toLocaleString()}`,
        `Vehicle: ${tripData.vehicleType} (${tripData.fuelType})`,
        routeData.distance ? `Distance: ${routeData.distance.toFixed(0)} km` : null,
        fuelCost ? `Estimated Fuel: ₹${fuelCost.toLocaleString()}` : null,
      ].filter(Boolean);

      details.forEach(d => { pdf.text(d!, margin, y); y += 7; });
      y += 8;

      // Waypoints
      if (validWaypoints.length > 0) {
        pdf.setFontSize(14);
        pdf.setFont('helvetica', 'bold');
        pdf.text('Route', margin, y);
        y += 10;

        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'normal');
        validWaypoints.forEach((wp: any, i: number) => {
          const label = wp.type === 'start' ? '🟢 Start' : wp.type === 'end' ? '🔴 End' : `📍 Stop ${i}`;
          pdf.text(`${label}: ${wp.name}`, margin, y);
          y += 7;
          if (y > 270) { pdf.addPage(); y = margin; }
        });
        y += 8;
      }

      // AI Itinerary
      if (aiItinerary?.days?.length > 0) {
        if (y > 200) { pdf.addPage(); y = margin; }
        pdf.setFontSize(14);
        pdf.setFont('helvetica', 'bold');
        pdf.text('Day-by-Day Itinerary', margin, y);
        y += 10;

        aiItinerary.days.forEach((day: any) => {
          if (y > 240) { pdf.addPage(); y = margin; }
          pdf.setFontSize(11);
          pdf.setFont('helvetica', 'bold');
          pdf.text(`Day ${day.day_number}: ${day.location}`, margin, y);
          y += 7;

          pdf.setFontSize(9);
          pdf.setFont('helvetica', 'normal');
          if (day.morning?.activity) { pdf.text(`Morning: ${day.morning.activity}`, margin + 5, y); y += 6; }
          if (day.afternoon?.activity) { pdf.text(`Afternoon: ${day.afternoon.activity}`, margin + 5, y); y += 6; }
          if (day.evening?.activity) { pdf.text(`Evening: ${day.evening.activity}`, margin + 5, y); y += 6; }
          if (day.notes) { pdf.text(`Notes: ${day.notes}`, margin + 5, y); y += 6; }
          y += 4;
        });
      }

      // Footer
      const pageCount = pdf.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        pdf.setPage(i);
        pdf.setFontSize(8);
        pdf.setTextColor(120, 120, 120);
        pdf.text(`TripWeave — Page ${i} of ${pageCount}`, pageWidth / 2, pdf.internal.pageSize.getHeight() - 10, { align: 'center' });
      }

      pdf.save(`${tripData.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_itinerary.pdf`);
      toast({ title: "PDF Exported!", description: "Your itinerary has been saved as PDF." });
    } catch (err) {
      console.error(err);
      toast({ title: "Export Failed", description: "Could not generate PDF", variant: "destructive" });
    } finally {
      setExporting(false);
      setOpen(false);
    }
  };

  const exportAsWord = () => {
    setExporting(true);
    try {
      let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${tripData.title}</title>
<style>body{font-family:Calibri,sans-serif;margin:40px;} h1{color:#227845;} h2{color:#333;margin-top:20px;} table{border-collapse:collapse;width:100%;} td{padding:6px 12px;border-bottom:1px solid #eee;} .label{font-weight:bold;width:140px;}</style>
</head><body>
<h1>${tripData.title || 'Trip Itinerary'}</h1>
<p style="color:#888;">Generated on ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}</p>
<h2>Trip Details</h2>
<table>`;

      if (tripData.startDate && tripData.endDate) html += `<tr><td class="label">Dates</td><td>${tripData.startDate} → ${tripData.endDate}</td></tr>`;
      html += `<tr><td class="label">Travelers</td><td>${tripData.travelers}</td></tr>`;
      html += `<tr><td class="label">Budget</td><td>₹${tripData.budget?.toLocaleString()}</td></tr>`;
      html += `<tr><td class="label">Vehicle</td><td>${tripData.vehicleType} (${tripData.fuelType})</td></tr>`;
      if (routeData.distance) html += `<tr><td class="label">Distance</td><td>${routeData.distance.toFixed(0)} km</td></tr>`;
      if (fuelCost) html += `<tr><td class="label">Fuel Estimate</td><td>₹${fuelCost.toLocaleString()}</td></tr>`;
      html += `</table>`;

      if (validWaypoints.length > 0) {
        html += `<h2>Route</h2><ol>`;
        validWaypoints.forEach((wp: any) => {
          const tag = wp.type === 'start' ? '🟢' : wp.type === 'end' ? '🔴' : '📍';
          html += `<li>${tag} ${wp.name}</li>`;
        });
        html += `</ol>`;
      }

      if (aiItinerary?.days?.length > 0) {
        html += `<h2>Day-by-Day Itinerary</h2>`;
        aiItinerary.days.forEach((day: any) => {
          html += `<h3>Day ${day.day_number}: ${day.location}</h3><ul>`;
          if (day.morning?.activity) html += `<li><b>Morning:</b> ${day.morning.activity}</li>`;
          if (day.afternoon?.activity) html += `<li><b>Afternoon:</b> ${day.afternoon.activity}</li>`;
          if (day.evening?.activity) html += `<li><b>Evening:</b> ${day.evening.activity}</li>`;
          if (day.notes) html += `<li><em>${day.notes}</em></li>`;
          html += `</ul>`;
        });
      }

      html += `<hr><p style="color:#888;font-size:11px;">TripWeave — Your Northeast India Travel Companion</p></body></html>`;

      const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${tripData.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_itinerary.doc`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({ title: "Word Document Exported!", description: "Your itinerary has been saved as .doc file." });
    } catch (err) {
      console.error(err);
      toast({ title: "Export Failed", description: "Could not generate Word document", variant: "destructive" });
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
          <DialogTitle>Export Itinerary</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 pt-2">
          <Button onClick={exportAsPDF} disabled={exporting} className="w-full justify-start" variant="outline">
            {exporting ? <Loader2 className="h-5 w-5 mr-3 animate-spin" /> : <FileText className="h-5 w-5 mr-3 text-red-500" />}
            Export as PDF
            <span className="ml-auto text-xs text-muted-foreground">.pdf</span>
          </Button>
          <Button onClick={exportAsWord} disabled={exporting} className="w-full justify-start" variant="outline">
            {exporting ? <Loader2 className="h-5 w-5 mr-3 animate-spin" /> : <File className="h-5 w-5 mr-3 text-blue-500" />}
            Export as Word
            <span className="ml-auto text-xs text-muted-foreground">.doc</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ExportDialog;
