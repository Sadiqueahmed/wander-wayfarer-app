/**
 * SurvivalPDF — Offline "Survival Kit" PDF generator with itinerary + emergency contacts.
 * Generates a downloadable PDF for areas with low connectivity.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, Shield, Loader2, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import jsPDF from "jspdf";
import { withSafeText } from "@/lib/pdf/safeText";

interface SurvivalPDFProps {
  tripTitle: string;
  waypoints: Array<{ name: string; type: string; address?: string }>;
  tripData?: {
    startDate?: string;
    endDate?: string;
    travelers?: number;
    vehicleType?: string;
  };
  detectedStates?: string[];
}

// Northeast emergency contacts — add more states as needed
const EMERGENCY_CONTACTS: Record<string, { label: string; number: string }[]> = {
  default: [
    { label: "National Emergency", number: "112" },
    { label: "Police", number: "100" },
    { label: "Ambulance", number: "108" },
    { label: "Fire", number: "101" },
    { label: "Tourist Helpline", number: "1800-111-363" },
  ],
  "Arunachal Pradesh": [
    { label: "AP Police Control Room", number: "0360-2244400" },
    { label: "Itanagar Hospital", number: "0360-2212546" },
    { label: "ITBP (Border Control)", number: "0360-2292100" },
    { label: "AP Tourism", number: "0360-2217045" },
    { label: "BRO Road Helpline", number: "1800-180-3478" },
  ],
  "Nagaland": [
    { label: "Nagaland Police", number: "0370-2290033" },
    { label: "Kohima Hospital", number: "0370-2290172" },
    { label: "Nagaland Tourism", number: "0370-2221382" },
  ],
  "Meghalaya": [
    { label: "Meghalaya Police", number: "0364-2502011" },
    { label: "NEIGRIHMS Shillong", number: "0364-2538043" },
    { label: "Meghalaya Tourism", number: "0364-2226054" },
  ],
  "Assam": [
    { label: "Assam Police Control", number: "0361-2237826" },
    { label: "GMCH Guwahati", number: "0361-2529457" },
    { label: "Assam Tourism", number: "0361-2737833" },
  ],
  "Mizoram": [
    { label: "Mizoram Police", number: "0389-2322429" },
    { label: "Civil Hospital Aizawl", number: "0389-2342273" },
    { label: "Mizoram Tourism", number: "0389-2341443" },
  ],
};

const SurvivalPDF = ({ tripTitle, waypoints, tripData, detectedStates = [] }: SurvivalPDFProps) => {
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState(false);
  const { toast } = useToast();

  const generatePDF = async () => {
    setGenerating(true);
    try {
      const pdf = withSafeText(new jsPDF());
      const pageW = pdf.internal.pageSize.getWidth();
      const margin = 16;
      let y = margin;

      const addLine = (text: string, size = 11, bold = false, color: [number, number, number] = [30, 30, 30]) => {
        pdf.setFontSize(size);
        pdf.setFont("helvetica", bold ? "bold" : "normal");
        pdf.setTextColor(...color);
        const lines = pdf.splitTextToSize(text, pageW - margin * 2);
        lines.forEach((line: string) => {
          if (y > 270) { pdf.addPage(); y = margin; }
          pdf.text(line, margin, y);
          y += size * 0.5;
        });
        y += 2;
      };

      const addSection = (title: string) => {
        y += 4;
        pdf.setFillColor(39, 103, 73); // forest green
        pdf.rect(margin - 2, y - 6, pageW - margin * 2 + 4, 10, "F");
        pdf.setFontSize(12);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(255, 255, 255);
        pdf.text(title, margin, y);
        y += 8;
        pdf.setTextColor(30, 30, 30);
      };

      // Header
      pdf.setFillColor(22, 101, 52); // deep forest
      pdf.rect(0, 0, pageW, 28, "F");
      pdf.setFontSize(18);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(255, 255, 255);
      pdf.text("🛡️  SURVIVAL KIT — OFFLINE ITINERARY", margin, 12);
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      pdf.text(`TripWeave | Generated: ${new Date().toLocaleDateString("en-IN")}`, margin, 21);
      y = 36;

      // Trip info
      addLine(tripTitle, 16, true);
      if (tripData?.startDate) addLine(`📅 Travel Period: ${tripData.startDate} → ${tripData.endDate || "—"}`, 10);
      if (tripData?.travelers) addLine(`👥 Travellers: ${tripData.travelers}`, 10);
      if (tripData?.vehicleType) addLine(`🚗 Vehicle: ${tripData.vehicleType}`, 10);

      // Permit notice
      if (detectedStates.length > 0) {
        addSection("⚠️  INNER LINE PERMITS REQUIRED");
        detectedStates.forEach(state => {
          addLine(`• ${state}: Inner Line Permit (ILP) mandatory. Carry at all checkpoints.`, 10, false, [180, 60, 10]);
        });
        addLine("Apply online before travel at the respective state government portal.", 9);
      }

      // Route
      addSection("📍  YOUR ROUTE");
      waypoints.forEach((wp, i) => {
        const tag = wp.type === "start" ? "🟢 Start" : wp.type === "end" ? "🔴 End" : `${i}. Stop`;
        addLine(`${tag}: ${wp.name}`, 10);
        if (wp.address && wp.address !== wp.name) addLine(`   ${wp.address}`, 9, false, [100, 100, 100]);
      });

      // NE Mountain Buffer note
      addSection("⛰️  MOUNTAIN DRIVING ADVISORY");
      addLine("A 1.5× Mountain Time Buffer has been applied to all hill-route ETA estimates.", 10);
      addLine("• Sela Pass, Nathu La, and other high-altitude passes: 4WD only", 10);
      addLine("• Keep fuel tank above 50% at all times in hill areas", 10);
      addLine("• Carry spare tyre, emergency toolkit, and warm clothing", 10);
      addLine("• Check BRO road status before departure each morning", 10);

      // Emergency contacts
      addSection("🆘  EMERGENCY CONTACTS");
      const relevantStates = detectedStates.filter(s => EMERGENCY_CONTACTS[s]);
      const allContacts = [
        ...EMERGENCY_CONTACTS.default,
        ...relevantStates.flatMap(s => EMERGENCY_CONTACTS[s] || []),
      ];
      allContacts.forEach(c => {
        addLine(`${c.label.padEnd(30)} ${c.number}`, 10);
      });

      // Footer
      addSection("ℹ️  IMPORTANT REMINDERS");
      addLine("• This document is valid for offline use. Keep it downloaded on your device.", 10);
      addLine("• Share your live location with a trusted contact daily.", 10);
      addLine("• Register with FRRO if visiting restricted areas as a foreign national.", 10);

      pdf.save(`${tripTitle.replace(/[^a-z0-9]/gi, "_")}_SurvivalKit.pdf`);
      setGenerated(true);
      toast({
        title: "✅ Survival PDF Ready",
        description: "Your offline survival kit has been downloaded. Keep it handy!",
      });
      setTimeout(() => setGenerated(false), 4000);
    } catch (err) {
      console.error(err);
      toast({ title: "PDF Error", description: "Failed to generate PDF.", variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Button
      variant="outline"
      onClick={generatePDF}
      disabled={generating}
      className="border-forest text-forest hover:bg-forest/10 gap-2"
    >
      {generating ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : generated ? (
        <CheckCircle2 className="h-4 w-4 text-safe" />
      ) : (
        <Shield className="h-4 w-4" />
      )}
      {generating ? "Generating…" : generated ? "Downloaded!" : "Download Survival PDF"}
      {!generating && !generated && <Download className="h-3.5 w-3.5" />}
    </Button>
  );
};

export default SurvivalPDF;
