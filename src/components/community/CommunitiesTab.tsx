import { useState, useRef } from "react";
import { useCommunities, type Community } from "@/hooks/useCommunities";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Users, Plus, Lock, Globe, Image, Crown } from "lucide-react";

const CATEGORIES = ["Biking", "Trekking", "Cultural", "Wildlife", "Solo Travel", "Photography", "Food & Culture", "General"];

const CommunitiesTab = () => {
  const { communitiesQuery, createCommunity, joinCommunity, leaveCommunity } = useCommunities();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("General");
  const [isPrivate, setIsPrivate] = useState(false);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState("all");

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCoverFile(file);
      const reader = new FileReader();
      reader.onload = (ev) => setCoverPreview(ev.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleCreate = () => {
    if (!name.trim()) return;
    createCommunity.mutate(
      { name, description, category, is_private: isPrivate, coverFile: coverFile || undefined },
      {
        onSuccess: () => {
          setOpen(false);
          setName("");
          setDescription("");
          setCoverFile(null);
          setCoverPreview(null);
        },
      }
    );
  };

  const communities = communitiesQuery.data || [];
  const filtered = filter === "all" ? communities : communities.filter((c) => c.category === filter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Communities</h2>
          <p className="text-muted-foreground">Find your tribe of fellow travelers</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Create Community
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Create a Community</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {coverPreview ? (
                <div className="relative h-32 rounded-lg overflow-hidden">
                  <img src={coverPreview} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" />
                  <Button
                    variant="secondary"
                    size="sm"
                    className="absolute bottom-2 right-2"
                    onClick={() => { setCoverFile(null); setCoverPreview(null); }}
                  >
                    Remove
                  </Button>
                </div>
              ) : (
                <button
                  onClick={() => fileRef.current?.click()}
                  className="w-full h-32 border-2 border-dashed rounded-lg flex items-center justify-center gap-2 text-muted-foreground hover:border-primary transition-colors"
                >
                  <Image className="h-5 w-5" />
                  Add Cover Photo
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleCoverChange} />

              <div>
                <Label>Community Name</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Assam Bikers" />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What's this community about?" />
              </div>
              <div>
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3">
                <Switch checked={isPrivate} onCheckedChange={setIsPrivate} />
                <div>
                  <Label className="flex items-center gap-1.5">
                    {isPrivate ? <Lock className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
                    {isPrivate ? "Private" : "Public"} Community
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {isPrivate ? "Members must request to join" : "Anyone can join freely"}
                  </p>
                </div>
              </div>
              <Button onClick={handleCreate} disabled={!name.trim() || createCommunity.isPending} className="w-full">
                {createCommunity.isPending ? "Creating..." : "Create Community"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Category Filter */}
      <div className="flex gap-2 flex-wrap">
        <Button variant={filter === "all" ? "default" : "outline"} size="sm" onClick={() => setFilter("all")}>All</Button>
        {CATEGORIES.map((c) => (
          <Button key={c} variant={filter === c ? "default" : "outline"} size="sm" onClick={() => setFilter(c)}>
            {c}
          </Button>
        ))}
      </div>

      {/* Communities Grid */}
      {communitiesQuery.isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}><CardContent className="p-6 space-y-3">
              <Skeleton className="h-32 w-full rounded-lg" />
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-full" />
            </CardContent></Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p className="text-lg font-medium">No communities yet</p>
          <p>Be the first to create one!</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((community) => (
            <CommunityCard
              key={community.id}
              community={community}
              onJoin={() => joinCommunity.mutate(community.id)}
              onLeave={() => leaveCommunity.mutate(community.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

function CommunityCard({
  community,
  onJoin,
  onLeave,
}: {
  community: Community;
  onJoin: () => void;
  onLeave: () => void;
}) {
  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow group">
      <div className="h-32 bg-gradient-to-br from-primary/20 to-accent/20 relative">
        {community.cover_image_url && (
          <img src={community.cover_image_url} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" />
        )}
        <div className="absolute top-2 right-2 flex gap-1.5">
          <Badge variant="secondary" className="text-xs">
            {community.is_private ? <Lock className="h-3 w-3 mr-1" /> : <Globe className="h-3 w-3 mr-1" />}
            {community.is_private ? "Private" : "Public"}
          </Badge>
        </div>
      </div>
      <CardContent className="p-4 space-y-3">
        <div>
          <h3 className="font-semibold text-lg flex items-center gap-2">
            {community.name}
            {community.member_count >= 50 && <Crown className="h-4 w-4 text-primary" />}
          </h3>
          <Badge variant="outline" className="text-xs mt-1">{community.category}</Badge>
        </div>
        {community.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">{community.description}</p>
        )}
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            {community.member_count} member{community.member_count !== 1 ? "s" : ""}
          </span>
          {community.is_member ? (
            <Button variant="outline" size="sm" onClick={onLeave}>Leave</Button>
          ) : (
            <Button size="sm" onClick={onJoin}>
              {community.is_private ? "Request to Join" : "Join"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default CommunitiesTab;
