/**
 * ILPDraftGenerator — Generates a pre-filled ILP application draft PDF
 * using the user's profile data and uploaded documents.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { FileDown, CheckCircle2, AlertCircle, Loader2, ExternalLink, ScanSearch, Upload, ClipboardEdit, Download, Send, PartyPopper } from "lucide-react";
import ConfettiBurst from "@/components/ui/confetti-burst";
import { PERMIT_DATA, type PermitInfo } from "@/components/northeast/PermitGate";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import jsPDF from "jspdf";
import { withSafeText } from "@/lib/pdf/safeText";

interface UserDetails {
  fullName: string;
  fatherName: string;
  address: string;
  phone: string;
  aadhaarNumber: string;
  panNumber: string;
  purpose: string;
  travelDates: string;
  placeToVisit: string;
}

interface ILPDraftGeneratorProps {
  state: string;
  profileName?: string;
  hasAadhaar: boolean;
  hasPhoto: boolean;
  hasPAN: boolean;
  tripDate?: string | null;
  aadhaarFilePath?: string | null;
  panFilePath?: string | null;
}

/** Show only the last 4 characters of an ID number on screen. */
const maskId = (id: string) => `•••• ${String(id).replace(/\s/g, "").slice(-4)}`;

const PROGRESS_STEPS = [
  { label: "Upload Docs", icon: Upload },
  { label: "Fill Form", icon: ClipboardEdit },
  { label: "Download Draft", icon: Download },
  { label: "Submit Online", icon: Send },
] as const;

const PermitProgressBar = ({
  hasDocuments,
  hasFormFilled,
  hasDownloaded,
}: {
  hasDocuments: boolean;
  hasFormFilled: boolean;
  hasDownloaded: boolean;
}) => {
  // Determine completed step count
  let completedSteps = 0;
  if (hasDocuments) completedSteps = 1;
  if (hasDocuments && hasFormFilled) completedSteps = 2;
  if (hasDocuments && hasFormFilled && hasDownloaded) completedSteps = 3;

  const allDone = completedSteps >= 3;

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3 relative overflow-hidden">
      <ConfettiBurst trigger={allDone} />

      {allDone && (
        <div className="flex items-center gap-2 mb-3 px-2 py-1.5 rounded-md bg-primary/10 text-primary text-xs font-semibold animate-fade-in">
          <PartyPopper className="h-4 w-4" />
          All steps complete! Submit your application online.
        </div>
      )}

      <div className="flex items-center justify-between relative">
        {/* Connector line */}
        <div className="absolute top-4 left-6 right-6 h-0.5 bg-border" />
        <div
          className={`absolute top-4 left-6 h-0.5 transition-all duration-500 ${
            allDone ? "bg-primary animate-pulse" : "bg-primary"
          }`}
          style={{ width: `calc(${(completedSteps / (PROGRESS_STEPS.length - 1)) * 100}% - 48px)` }}
        />

        {PROGRESS_STEPS.map((step, i) => {
          const isCompleted = i < completedSteps;
          const isCurrent = i === completedSteps;
          const StepIcon = step.icon;

          return (
            <div key={step.label} className="flex flex-col items-center gap-1.5 relative z-10">
              <div
                className={`h-8 w-8 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                  isCompleted
                    ? "bg-primary border-primary text-primary-foreground"
                    : isCurrent
                    ? "bg-background border-primary text-primary"
                    : "bg-background border-border text-muted-foreground"
                } ${allDone && i === PROGRESS_STEPS.length - 1 ? "ring-2 ring-primary/30 ring-offset-1" : ""}`}
              >
                {isCompleted ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <StepIcon className="h-3.5 w-3.5" />
                )}
              </div>
              <span
                className={`text-[10px] font-medium text-center leading-tight ${
                  isCompleted
                    ? "text-primary"
                    : isCurrent
                    ? "text-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const ILPDraftGenerator = ({
  state,
  profileName,
  hasAadhaar,
  hasPhoto,
  hasPAN,
  tripDate,
  aadhaarFilePath,
  panFilePath,
}: ILPDraftGeneratorProps) => {
  const [open, setOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [hasDownloaded, setHasDownloaded] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanningPAN, setScanningPAN] = useState(false);
  const [details, setDetails] = useState<UserDetails>({
    fullName: profileName || "",
    fatherName: "",
    address: "",
    phone: "",
    aadhaarNumber: "",
    panNumber: "",
    purpose: "Tourism",
    travelDates: tripDate || "",
    placeToVisit: "",
  });

  const runOCR = async () => {
    if (!aadhaarFilePath) {
      toast.error("No Aadhaar document found in your vault. Please upload one first.");
      return;
    }
    setScanning(true);
    try {
      const { data, error } = await supabase.functions.invoke("ocr-aadhaar", {
        body: { filePath: aadhaarFilePath },
      });
      if (error) throw error;
      if (data?.aadhaarNumber) {
        setDetails((prev) => ({
          ...prev,
          aadhaarNumber: data.aadhaarNumber,
          ...(data.fullName && !prev.fullName ? { fullName: data.fullName } : {}),
          ...(data.address && !prev.address ? { address: data.address } : {}),
        }));
        toast.success("Aadhaar details extracted!", {
          description: `Number: ${maskId(data.aadhaarNumber)}`,
        });
      } else {
        toast.info("Could not detect an Aadhaar number. Please enter it manually.");
      }
    } catch (err: any) {
      console.error("OCR error:", err);
      toast.error(err?.message || "OCR scan failed. Please enter details manually.");
    } finally {
      setScanning(false);
    }
  };

  const runPANOCR = async () => {
    if (!panFilePath) {
      toast.error("No PAN card found in your vault. Please upload one first.");
      return;
    }
    setScanningPAN(true);
    try {
      const { data, error } = await supabase.functions.invoke("ocr-aadhaar", {
        body: { filePath: panFilePath, docType: "pan" },
      });
      if (error) throw error;
      if (data?.panNumber) {
        setDetails((prev) => ({
          ...prev,
          panNumber: data.panNumber,
          ...(data.fullName && !prev.fullName ? { fullName: data.fullName } : {}),
          ...(data.fatherName && !prev.fatherName ? { fatherName: data.fatherName } : {}),
        }));
        toast.success("PAN details extracted!", {
          description: `PAN: ${maskId(data.panNumber)}`,
        });
      } else {
        toast.info("Could not detect a PAN number. Please enter it manually.");
      }
    } catch (err: any) {
      console.error("PAN OCR error:", err);
      toast.error(err?.message || "PAN scan failed. Please enter details manually.");
    } finally {
      setScanningPAN(false);
    }
  };

  const [scanningAll, setScanningAll] = useState(false);
  const hasAnyDoc = hasAadhaar || hasPAN;

  const runBulkScan = async () => {
    if (!hasAnyDoc) {
      toast.error("No documents in your vault to scan.");
      return;
    }
    setScanningAll(true);
    const results: string[] = [];

    try {
      // Run both scans in parallel
      const promises: Promise<void>[] = [];

      if (aadhaarFilePath) {
        promises.push(
          supabase.functions.invoke("ocr-aadhaar", {
            body: { filePath: aadhaarFilePath, docType: "aadhaar" },
          }).then(({ data, error }) => {
            if (error) throw error;
            if (data?.aadhaarNumber) {
              setDetails((prev) => ({
                ...prev,
                aadhaarNumber: data.aadhaarNumber,
                ...(data.fullName && !prev.fullName ? { fullName: data.fullName } : {}),
                ...(data.address && !prev.address ? { address: data.address } : {}),
              }));
              results.push(`Aadhaar: ${maskId(data.aadhaarNumber)}`);
            }
          })
        );
      }

      if (panFilePath) {
        promises.push(
          supabase.functions.invoke("ocr-aadhaar", {
            body: { filePath: panFilePath, docType: "pan" },
          }).then(({ data, error }) => {
            if (error) throw error;
            if (data?.panNumber) {
              setDetails((prev) => ({
                ...prev,
                panNumber: data.panNumber,
                ...(data.fullName && !prev.fullName ? { fullName: data.fullName } : {}),
                ...(data.fatherName && !prev.fatherName ? { fatherName: data.fatherName } : {}),
              }));
              results.push(`PAN: ${maskId(data.panNumber)}`);
            }
          })
        );
      }

      await Promise.all(promises);

      if (results.length > 0) {
        toast.success("Documents scanned!", {
          description: results.join(" • "),
        });
      } else {
        toast.info("Could not extract details from your documents. Please fill manually.");
      }
    } catch (err: any) {
      console.error("Bulk OCR error:", err);
      toast.error(err?.message || "Scan failed. Please try individual scans or enter manually.");
    } finally {
      setScanningAll(false);
    }
  };

  const permit = PERMIT_DATA[state];
  if (!permit) return null;

  const docChecklist = [
    { label: "Aadhaar Card", uploaded: hasAadhaar },
    { label: "Passport Photo", uploaded: hasPhoto },
    { label: "PAN Card", uploaded: hasPAN },
  ];

  const canGenerate = details.fullName && details.address && details.phone;

  const generateDraft = async () => {
    setGenerating(true);
    try {
      const pdf = withSafeText(new jsPDF());
      const pageW = pdf.internal.pageSize.getWidth();
      const margin = 18;
      let y = margin;

      // Header
      pdf.setFillColor(22, 101, 52);
      pdf.rect(0, 0, pageW, 32, "F");
      pdf.setFontSize(16);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(255, 255, 255);
      pdf.text(`INNER LINE PERMIT APPLICATION — ${state.toUpperCase()}`, margin, 14);
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      pdf.text(`Auto-filled draft generated by TripWeave | ${new Date().toLocaleDateString("en-IN")}`, margin, 24);
      y = 42;
      pdf.setTextColor(30, 30, 30);

      const addField = (label: string, value: string) => {
        if (y > 270) { pdf.addPage(); y = margin; }
        pdf.setFontSize(9);
        pdf.setFont("helvetica", "normal");
        pdf.setTextColor(100, 100, 100);
        pdf.text(label, margin, y);
        y += 5;
        pdf.setFontSize(11);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(30, 30, 30);
        pdf.text(value || "___________________________", margin, y);
        // Underline
        pdf.setDrawColor(200, 200, 200);
        pdf.line(margin, y + 2, pageW - margin, y + 2);
        y += 10;
      };

      const addSection = (title: string) => {
        if (y > 250) { pdf.addPage(); y = margin; }
        y += 4;
        pdf.setFontSize(12);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(22, 101, 52);
        pdf.text(title, margin, y);
        y += 8;
        pdf.setTextColor(30, 30, 30);
      };

      // To section
      addSection("TO");
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text(`The Deputy Commissioner / District Magistrate`, margin, y); y += 5;
      pdf.text(`${permit.issuedBy}`, margin, y); y += 5;
      pdf.text(`State: ${state}`, margin, y); y += 10;

      addSection("APPLICANT DETAILS");
      addField("Full Name (as per Aadhaar)", details.fullName);
      addField("Father's / Husband's Name", details.fatherName);
      addField("Permanent Address", details.address);
      addField("Phone Number", details.phone);
      addField("Aadhaar Number", details.aadhaarNumber);
      addField("PAN Number", details.panNumber);
      
      addSection("TRAVEL DETAILS");
      addField("Purpose of Visit", details.purpose);
      addField("Place(s) to Visit in " + state, details.placeToVisit);
      addField("Travel Date(s)", details.travelDates);
      addField("Duration of Stay", permit.validFor.split("(")[0].trim());
      addField("Permit Fee", permit.cost);

      addSection("DOCUMENTS ATTACHED");
      const docs = [
        `[${hasAadhaar ? "✓" : " "}] Aadhaar Card (self-attested copy)`,
        `[${hasPhoto ? "✓" : " "}] 2 Passport-size Photographs`,
        `[${hasPAN ? "✓" : " "}] PAN Card (if available)`,
        `[ ] Address Proof (Voter ID / Driving License)`,
      ];
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      docs.forEach((doc) => {
        if (y > 270) { pdf.addPage(); y = margin; }
        pdf.text(doc, margin, y);
        y += 6;
      });

      // Declaration
      y += 6;
      addSection("DECLARATION");
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      const declaration = `I hereby declare that the information provided above is true to the best of my knowledge. I understand that the Inner Line Permit is required for entry into ${state} and I shall abide by all rules and regulations governing the permit.`;
      const lines = pdf.splitTextToSize(declaration, pageW - margin * 2);
      lines.forEach((line: string) => {
        if (y > 270) { pdf.addPage(); y = margin; }
        pdf.text(line, margin, y);
        y += 5;
      });

      y += 12;
      pdf.text("Date: _______________", margin, y);
      pdf.text("Signature: _______________", pageW / 2, y);

      // Footer with official link
      y += 20;
      if (y > 260) { pdf.addPage(); y = margin; }
      pdf.setFillColor(245, 245, 245);
      pdf.rect(margin - 2, y - 4, pageW - margin * 2 + 4, 24, "F");
      pdf.setFontSize(8);
      pdf.setTextColor(100, 100, 100);
      pdf.text("IMPORTANT: This is a PRE-FILLED DRAFT for your convenience.", margin, y);
      y += 5;
      pdf.text(`Submit your official application at: ${permit.officialLink}`, margin, y);
      y += 5;
      pdf.text(`Processing time: ${permit.processingTime}`, margin, y);

      pdf.save(`ILP_Draft_${state.replace(/\s/g, "_")}_${details.fullName.replace(/\s/g, "_")}.pdf`);
      setHasDownloaded(true);
      toast.success(`ILP draft for ${state} downloaded!`, {
        description: "Review, sign, and submit via the official portal.",
      });
      setOpen(false);
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate PDF.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="gap-1.5 text-xs border-forest/30 text-forest hover:bg-forest/10"
        onClick={() => setOpen(true)}
      >
        <FileDown className="h-3.5 w-3.5" />
        Draft ILP
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileDown className="h-5 w-5 text-forest" />
              Draft {state} ILP Application
            </DialogTitle>
            <DialogDescription>
              Auto-fill your details from your profile. Review and download as PDF.
            </DialogDescription>
          </DialogHeader>

          {/* Progress Steps */}
          <PermitProgressBar
            hasDocuments={hasAadhaar || hasPhoto || hasPAN}
            hasFormFilled={!!details.fullName && !!details.address && !!details.phone}
            hasDownloaded={hasDownloaded}
          />

          <div className="space-y-4">
            {/* Document checklist */}
            <div className="rounded-lg bg-muted/50 p-3 space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground mb-2">Document Vault Status</p>
              {docChecklist.map((d) => (
                <div key={d.label} className="flex items-center gap-2 text-xs">
                  {d.uploaded ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                  <span className={d.uploaded ? "text-foreground" : "text-muted-foreground"}>
                    {d.label}
                  </span>
                  {d.uploaded && (
                    <Badge variant="secondary" className="text-xs px-1.5 py-0 ml-auto">Uploaded</Badge>
                  )}
                </div>
              ))}
              {hasAnyDoc && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full mt-2 gap-1.5 text-xs border-primary/30 text-primary hover:bg-primary/10"
                  onClick={runBulkScan}
                  disabled={scanningAll}
                >
                  {scanningAll ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ScanSearch className="h-3.5 w-3.5" />
                  )}
                  {scanningAll ? "Scanning all documents…" : "Scan All Documents & Auto-fill"}
                </Button>
              )}
            </div>

            {/* Form fields */}
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Full Name *</Label>
                <Input
                  value={details.fullName}
                  onChange={(e) => setDetails({ ...details, fullName: e.target.value })}
                  placeholder="As per Aadhaar card"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Father's / Husband's Name</Label>
                <Input
                  value={details.fatherName}
                  onChange={(e) => setDetails({ ...details, fatherName: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Permanent Address *</Label>
                <Input
                  value={details.address}
                  onChange={(e) => setDetails({ ...details, address: e.target.value })}
                  placeholder="Full address"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Phone *</Label>
                  <Input
                    value={details.phone}
                    onChange={(e) => setDetails({ ...details, phone: e.target.value })}
                    placeholder="+91..."
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs flex items-center gap-1.5">
                    Aadhaar Number
                    {hasAadhaar && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-5 px-1.5 text-xs gap-1 text-primary hover:text-primary/80"
                        onClick={runOCR}
                        disabled={scanning}
                      >
                        {scanning ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <ScanSearch className="h-3 w-3" />
                        )}
                        {scanning ? "Scanning…" : "Auto-detect"}
                      </Button>
                    )}
                  </Label>
                  <Input
                    value={details.aadhaarNumber}
                    onChange={(e) => setDetails({ ...details, aadhaarNumber: e.target.value })}
                    placeholder={hasAadhaar ? "Click Auto-detect or type manually" : "XXXX XXXX XXXX"}
                    maxLength={14}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs flex items-center gap-1.5">
                    PAN Number
                    {hasPAN && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-5 px-1.5 text-xs gap-1 text-primary hover:text-primary/80"
                        onClick={runPANOCR}
                        disabled={scanningPAN}
                      >
                        {scanningPAN ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <ScanSearch className="h-3 w-3" />
                        )}
                        {scanningPAN ? "Scanning…" : "Auto-detect"}
                      </Button>
                    )}
                  </Label>
                  <Input
                    value={details.panNumber}
                    onChange={(e) => setDetails({ ...details, panNumber: e.target.value.toUpperCase() })}
                    placeholder={hasPAN ? "Click Auto-detect or type" : "ABCDE1234F"}
                    maxLength={10}
                  />
                </div>
                <div className="space-y-1" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Purpose of Visit</Label>
                  <Input
                    value={details.purpose}
                    onChange={(e) => setDetails({ ...details, purpose: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Travel Date</Label>
                  <Input
                    type="date"
                    value={details.travelDates}
                    onChange={(e) => setDetails({ ...details, travelDates: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Place(s) to Visit</Label>
                <Input
                  value={details.placeToVisit}
                  onChange={(e) => setDetails({ ...details, placeToVisit: e.target.value })}
                  placeholder={state === "Arunachal Pradesh" ? "e.g. Tawang, Ziro Valley" : state === "Nagaland" ? "e.g. Kohima, Dimapur" : "e.g. Aizawl"}
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <Button
                className="flex-1 bg-forest hover:bg-forest/90 text-white"
                onClick={generateDraft}
                disabled={!canGenerate || generating}
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <FileDown className="h-4 w-4 mr-2" />
                )}
                {generating ? "Generating…" : "Download Draft PDF"}
              </Button>
            </div>

            <Button variant="link" className="w-full text-xs gap-1 text-forest" asChild>
              <a href={permit.officialLink} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3 w-3" />
                Submit official application at {permit.officialLink}
              </a>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ILPDraftGenerator;
