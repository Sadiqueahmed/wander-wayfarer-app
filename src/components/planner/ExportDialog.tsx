/**
 * Export the trip: a preview of the document (title and description editable
 * in place), then download it as PDF or Word. The pieces live in ./export/.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, Download, Edit3, Eye, File, FileText, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import ExportPreview, { type EditableField } from './export/ExportPreview';
import { buildExportModel, type ExportInput } from './export/model';
import { tripTitle } from '@/lib/planner/tripTitle';
import { useTollEstimate } from '@/hooks/useTollEstimate';

interface ExportDialogProps extends ExportInput {
  disabled?: boolean;
}

const ExportDialog = ({ disabled, ...input }: ExportDialogProps) => {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'word' | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editingField, setEditingField] = useState<EditableField | null>(null);

  const { tripData, waypoints, routeData, dayPlans, aiItinerary, aiBudget, fuelCost } = input;
  // RR3b: the same toll estimate the Budget tab shows.
  const tolls = useTollEstimate(routeData?.distance ? routeData.tolls : undefined, tripData.vehicleType);
  const model = useMemo(
    () => buildExportModel({ tripData, waypoints, routeData, dayPlans, aiItinerary, aiBudget, fuelCost, tolls }, { title: editTitle, desc: editDesc }),
    [tripData, waypoints, routeData, dayPlans, aiItinerary, aiBudget, fuelCost, tolls, editTitle, editDesc],
  );

  const handleOpen = () => {
    setEditTitle(tripTitle(tripData.title, waypoints));
    setEditDesc(tripData.description);
    setEditingField(null);
    setOpen(true);
  };

  const download = async (kind: 'pdf' | 'word') => {
    setExporting(kind);
    try {
      if (kind === 'pdf') {
        const { downloadTripPdf } = await import('./export/buildPdf');
        await downloadTripPdf(model);
      } else {
        const { downloadTripWord } = await import('./export/buildWord');
        downloadTripWord(model);
      }
      toast({ title: kind === 'pdf' ? 'PDF Downloaded' : 'Word Downloaded', description: 'Your itinerary has been saved.' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Export Failed', variant: 'destructive' });
    } finally {
      setExporting(null);
    }
  };

  const wordButton = (className = '') => (
    <Button size="sm" variant="outline" onClick={() => download('word')} disabled={!!exporting} className={`gap-1.5 ${className}`}>
      {exporting === 'word' ? <Loader2 className="h-4 w-4 animate-spin" /> : <File className="h-4 w-4" />}
      Word
    </Button>
  );

  const pdfButton = (label: ReactNode) => (
    <Button size="sm" onClick={() => download('pdf')} disabled={!!exporting} className="gap-1.5">
      {exporting === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
      {label}
    </Button>
  );

  return (
    <>
      <Button variant="outline" size="sm" disabled={disabled} onClick={handleOpen}>
        <Download className="h-4 w-4 mr-2" />
        Export
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent appSheet={false} className="max-w-4xl h-[92vh] p-0 flex flex-col overflow-hidden gap-0">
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
              {wordButton('hidden sm:flex')}
              {pdfButton(<><span className="hidden sm:inline">Download</span> PDF</>)}
            </div>
          </div>

          {/* ── Document Preview ── */}
          <div className="flex-1 overflow-y-auto bg-muted/40">
            <div className="max-w-[720px] mx-auto my-4 sm:my-8">
              <ExportPreview
                model={model}
                editingField={editingField}
                onEdit={setEditingField}
                onTitleChange={setEditTitle}
                onDescChange={setEditDesc}
              />
            </div>
          </div>

          {/* ── Bottom Bar ── */}
          <div className="shrink-0 border-t bg-background px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Edit3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Click the title or description to edit before downloading</span>
              <span className="sm:hidden">Tap the title to edit</span>
            </div>
            <div className="flex items-center gap-2">
              {wordButton()}
              {pdfButton('PDF')}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ExportDialog;
