/**
 * InterestTagsEditor — Manage interest tags on user profile for matchmaking.
 */
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, X, Sparkles, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const SUGGESTED_INTERESTS = [
  "Off-roading", "Local Cuisine", "Photography", "Camping", "Solo Travel",
  "Group Rides", "Mountain Roads", "River Crossings", "Cultural Heritage",
  "Wildlife", "Night Riding", "Long Distance", "Budget Travel", "Luxury Travel",
  "Monsoon Riding", "Winter Rides", "Temple Trails", "Waterfall Hunting",
];

interface InterestTagsEditorProps {
  userId: string;
  initialTags: string[];
  onUpdate: () => void;
}

const InterestTagsEditor = ({ userId, initialTags, onUpdate }: InterestTagsEditorProps) => {
  const { toast } = useToast();
  const [tags, setTags] = useState<string[]>(initialTags);
  const [newTag, setNewTag] = useState("");
  const [saving, setSaving] = useState(false);

  const addTag = (tag: string) => {
    const cleaned = tag.trim();
    if (!cleaned || tags.includes(cleaned) || tags.length >= 10) return;
    setTags([...tags, cleaned]);
    setNewTag("");
  };

  const removeTag = (tag: string) => {
    setTags(tags.filter((t) => t !== tag));
  };

  const handleSave = async () => {
    setSaving(true);
    const { error } = await (supabase as any)
      .from("profiles")
      .update({ interest_tags: tags, updated_at: new Date().toISOString() })
      .eq("user_id", userId);

    if (error) {
      toast({ variant: "destructive", title: "Failed to save", description: error.message });
    } else {
      toast({ title: "Interests updated!", description: "Your matchmaking profile is now active." });
      onUpdate();
    }
    setSaving(false);
  };

  const suggestionsAvailable = SUGGESTED_INTERESTS.filter((s) => !tags.includes(s));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          Travel Interests
        </CardTitle>
        <CardDescription>
          Pick interests to get matched with compatible travel buddies (max 10)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current tags */}
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <Badge key={tag} variant="default" className="gap-1 pr-1">
              {tag}
              <button onClick={() => removeTag(tag)} className="ml-0.5 hover:bg-primary-foreground/20 rounded-full p-0.5">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
          {tags.length === 0 && (
            <p className="text-sm text-muted-foreground">No interests added yet</p>
          )}
        </div>

        {/* Add custom */}
        <div className="flex gap-2">
          <Input
            placeholder="Add custom interest..."
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTag(newTag)}
            maxLength={30}
            className="flex-1"
          />
          <Button size="sm" variant="outline" onClick={() => addTag(newTag)} disabled={!newTag.trim()}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        {/* Suggestions */}
        {suggestionsAvailable.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground mb-2">Suggestions:</p>
            <div className="flex flex-wrap gap-1">
              {suggestionsAvailable.slice(0, 12).map((tag) => (
                <Badge
                  key={tag}
                  variant="outline"
                  className="text-xs cursor-pointer hover:bg-primary/10 transition-colors"
                  onClick={() => addTag(tag)}
                >
                  + {tag}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <Button onClick={handleSave} disabled={saving} className="w-full">
          {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
          Save Interests
        </Button>
      </CardContent>
    </Card>
  );
};

export default InterestTagsEditor;
