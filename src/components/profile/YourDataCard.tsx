/**
 * "Download my data" (P8.4): a copy of everything we hold about you, as one
 * JSON file. A download on the website; the share sheet in the app.
 */
import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { collectExport, saveExport, supabaseFetchRows } from "@/lib/account/exportData";

const YourDataCard = ({ userId, email }: { userId: string; email?: string | null }) => {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const download = async () => {
    setProgress({ done: 0, total: 1 });
    try {
      const file = await collectExport(supabaseFetchRows, userId, email ?? null, new Date(), (done, total) =>
        setProgress({ done, total }),
      );
      const how = await saveExport(file);
      const missed = Object.keys(file.errors).length;
      toast.success(how === "shared" ? "Your data is ready to save" : "Your data is downloading", {
        description: missed ? `${missed} part(s) couldn't be read this time; try again later for those.` : undefined,
      });
    } catch (e) {
      // Closing the share sheet without choosing counts as a cancel, not an error.
      if (!/cancel/i.test((e as Error).message)) toast.error("Couldn't prepare your data. Try again.");
    } finally {
      setProgress(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Your data</CardTitle>
        <CardDescription>
          Download a copy of everything Ridgeloom stores about you: profile, trips, posts, messages, reviews, places you
          added and more, as one file.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" onClick={download} disabled={!!progress}>
          {progress ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              Gathering {Math.round((progress.done / progress.total) * 100)}%
            </>
          ) : (
            <>
              <Download className="mr-2 h-4 w-4" aria-hidden="true" />
              Download my data
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
};

export default YourDataCard;
