import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, BookOpen, Plus, X } from "lucide-react";

const categories = [
  { key: "bike-expeditions", label: "Bike Expeditions" },
  { key: "bike-maintenance", label: "Bike Maintenance" },
  { key: "itinerary", label: "Itineraries" },
  { key: "permits-logistics", label: "Permits & Logistics" },
  { key: "food-culture", label: "Food & Culture" },
  { key: "photography", label: "Photography" },
];

const neStates = [
  "Assam", "Meghalaya", "Arunachal Pradesh", "Nagaland",
  "Manipur", "Mizoram", "Tripura", "Sikkim",
];

const WriteGuide = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("bike-expeditions");
  const [state, setState] = useState("");
  const [difficulty, setDifficulty] = useState("beginner");
  const [coverImage, setCoverImage] = useState("");
  const [destinationPreload, setDestinationPreload] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);

  const addTag = () => {
    const tag = tagInput.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
    if (tag && !tags.includes(tag) && tags.length < 8) {
      setTags([...tags, tag]);
      setTagInput("");
    }
  };

  const publish = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const slug = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
        .slice(0, 80);

      const readTime = Math.max(3, Math.ceil(content.split(/\s+/).length / 200));

      const { error } = await (supabase as any).from("guides").insert({
        author_id: user.id,
        title,
        slug: slug + "-" + Date.now().toString(36),
        excerpt: excerpt || null,
        content,
        cover_image: coverImage || null,
        category,
        tags,
        state: state || null,
        difficulty,
        read_time_min: readTime,
        is_published: true,
        destination_preload: destinationPreload || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Guide published!", description: "Your guide is now live." });
      navigate("/guides");
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const isValid = title.length >= 5 && content.length >= 100;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8 max-w-3xl">
        <Button variant="ghost" size="sm" className="mb-6" onClick={() => navigate("/guides")}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back to Guides
        </Button>

        <div className="flex items-center gap-3 mb-8">
          <BookOpen className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-3xl font-bold text-foreground">Write a Guide</h1>
            <p className="text-muted-foreground">Share your knowledge with the TripWeave community</p>
          </div>
        </div>

        <div className="space-y-6">
          {/* Title */}
          <div>
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Ultimate Guide to Dawki River Crossing"
              className="mt-1"
            />
          </div>

          {/* Excerpt */}
          <div>
            <Label htmlFor="excerpt">Short Description</Label>
            <Textarea
              id="excerpt"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="A brief summary that appears on the guide card..."
              rows={2}
              className="mt-1"
            />
          </div>

          {/* Category + State + Difficulty */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>State (optional)</Label>
              <Select value={state} onValueChange={setState}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select state" /></SelectTrigger>
                <SelectContent>
                  {neStates.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Difficulty</Label>
              <Select value={difficulty} onValueChange={setDifficulty}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="beginner">Beginner</SelectItem>
                  <SelectItem value="intermediate">Intermediate</SelectItem>
                  <SelectItem value="expert">Expert</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Cover Image */}
          <div>
            <Label htmlFor="cover">Cover Image URL</Label>
            <Input
              id="cover"
              value={coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
              placeholder="https://..."
              className="mt-1"
            />
          </div>

          {/* Destination preload */}
          <div>
            <Label htmlFor="dest">Destination for AI Planner (optional)</Label>
            <Input
              id="dest"
              value={destinationPreload}
              onChange={(e) => setDestinationPreload(e.target.value)}
              placeholder="e.g. Tawang, Arunachal Pradesh"
              className="mt-1"
            />
            <p className="text-xs text-muted-foreground mt-1">Readers can load this into the AI trip planner.</p>
          </div>

          {/* Tags */}
          <div>
            <Label>Tags</Label>
            <div className="flex gap-2 mt-1">
              <Input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="Add a tag..."
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addTag())}
              />
              <Button type="button" variant="outline" size="sm" onClick={addTag}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="gap-1 text-xs">
                    #{tag}
                    <button onClick={() => setTags(tags.filter((t) => t !== tag))}>
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Content */}
          <div>
            <Label htmlFor="content">Guide Content * (Markdown supported)</Label>
            <Textarea
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={"## Day 1: Getting Started\n\nWrite your guide content here...\n\n### Tips\n- Use **bold** for emphasis\n- Use ## for headings\n- Use ### for subheadings"}
              rows={20}
              className="mt-1 font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground mt-1">
              {content.split(/\s+/).filter(Boolean).length} words · ~{Math.max(1, Math.ceil(content.split(/\s+/).filter(Boolean).length / 200))} min read
            </p>
          </div>

          {/* Publish */}
          <div className="flex gap-3 pt-4">
            <Button
              className="flex-1"
              disabled={!isValid || publish.isPending}
              onClick={() => publish.mutate()}
            >
              {publish.isPending ? "Publishing..." : "Publish Guide"}
            </Button>
            <Button variant="outline" onClick={() => navigate("/guides")}>Cancel</Button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default WriteGuide;
