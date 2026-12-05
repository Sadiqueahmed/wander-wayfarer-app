import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Upload, FileText, Image, Trash2, ShieldCheck, Eye } from "lucide-react";

interface Document {
  id: string;
  document_type: string;
  file_name: string;
  file_path: string;
  file_size: number | null;
  created_at: string;
}

const DOC_TYPES = [
  { value: "aadhaar", label: "Aadhaar Card", icon: ShieldCheck },
  { value: "pan", label: "PAN Card", icon: FileText },
  { value: "passport_photo", label: "Passport Photo", icon: Image },
  { value: "ilp_copy", label: "ILP Copy", icon: FileText },
  { value: "other", label: "Other Document", icon: FileText },
];

interface DocumentVaultProps {
  userId: string;
}

const DocumentVault = ({ userId }: DocumentVaultProps) => {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [uploading, setUploading] = useState(false);
  const [selectedType, setSelectedType] = useState("aadhaar");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchDocuments();
  }, [userId]);

  const fetchDocuments = async () => {
    const { data, error } = await supabase
      .from("permit_documents" as any)
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (data) setDocuments(data as any);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Only PDF, JPG, PNG, or WebP files are allowed.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File must be under 5MB.");
      return;
    }

    setUploading(true);
    const filePath = `${userId}/${Date.now()}_${file.name}`;

    const { error: uploadError } = await supabase.storage
      .from("permit-documents")
      .upload(filePath, file);

    if (uploadError) {
      toast.error("Upload failed: " + uploadError.message);
      setUploading(false);
      return;
    }

    const { error: dbError } = await supabase.from("permit_documents" as any).insert({
      user_id: userId,
      document_type: selectedType,
      file_name: file.name,
      file_path: filePath,
      file_size: file.size,
    } as any);

    if (dbError) {
      toast.error("Failed to save document record.");
    } else {
      toast.success("Document uploaded securely!");
      await fetchDocuments();
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDelete = async (doc: Document) => {
    await supabase.storage.from("permit-documents").remove([doc.file_path]);
    await supabase.from("permit_documents" as any).delete().eq("id", doc.id);
    toast.success("Document deleted.");
    await fetchDocuments();
  };

  const handleView = async (doc: Document) => {
    const { data } = await supabase.storage
      .from("permit-documents")
      .createSignedUrl(doc.file_path, 300);

    if (data?.signedUrl) {
      window.open(data.signedUrl, "_blank");
    } else {
      toast.error("Could not generate download link.");
    }
  };

  const formatSize = (bytes: number | null) => {
    if (!bytes) return "—";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  const getTypeInfo = (type: string) =>
    DOC_TYPES.find((d) => d.value === type) || DOC_TYPES[3];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-accent" />
          Document Vault
        </CardTitle>
        <CardDescription>
          Securely store your Aadhaar card, passport photos, and ILP copies for quick access during travel.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Upload section */}
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
          <div className="flex-1 space-y-1.5">
            <label className="text-sm font-medium">Document Type</label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {DOC_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={handleUpload}
              className="hidden"
            />
            <Button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              variant="outline"
              className="gap-2"
            >
              <Upload className="h-4 w-4" />
              {uploading ? "Uploading…" : "Upload File"}
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Accepted: PDF, JPG, PNG, WebP (max 5MB). Files are stored securely and only visible to you.
        </p>

        {/* Document list */}
        {documents.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground sm:flex-col sm:gap-2 sm:bg-transparent sm:py-8">
            <FileText className="h-5 w-5 shrink-0 opacity-50 sm:h-10 sm:w-10 sm:opacity-40" aria-hidden="true" />
            No documents uploaded yet.
          </div>
        ) : (
          <div className="space-y-2">
            {documents.map((doc) => {
              const typeInfo = getTypeInfo(doc.document_type);
              const Icon = typeInfo.icon;
              return (
                <div
                  key={doc.id}
                  className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50 transition-colors"
                >
                  <Icon className="h-5 w-5 text-primary flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{doc.file_name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Badge variant="secondary" className="text-xs">{typeInfo.label}</Badge>
                      <span className="text-xs text-muted-foreground">{formatSize(doc.file_size)}</span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" onClick={() => handleView(doc)} title="View">
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => handleDelete(doc)} title="Delete" className="text-destructive hover:text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default DocumentVault;
