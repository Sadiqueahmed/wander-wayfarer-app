/**
 * VendorDashboard — Hidden portal for local rental vendors to view and claim leads.
 */
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Car, Bike, Search, Filter, CheckCircle, Clock, XCircle, Eye,
  MapPin, Calendar, DollarSign, User, Loader2, RefreshCw, TrendingUp
} from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

type Lead = {
  id: string;
  booking_id: string;
  vehicle_name: string;
  vehicle_id: string;
  drive_mode: string;
  destination: string | null;
  pickup_date: string | null;
  return_date: string | null;
  price_per_day: number | null;
  status: string;
  user_id: string | null;
  claimed_by: string | null;
  vendor_notes: string | null;
  claimed_at: string | null;
  created_at: string;
};

const statusConfig: Record<string, { label: string; color: string; icon: typeof Clock }> = {
  pending: { label: "New Lead", color: "bg-amber-500/10 text-amber-600 border-amber-500/30", icon: Clock },
  claimed: { label: "Claimed", color: "bg-primary/10 text-primary border-primary/30", icon: Eye },
  confirmed: { label: "Confirmed", color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/30", icon: CheckCircle },
  cancelled: { label: "Cancelled", color: "bg-destructive/10 text-destructive border-destructive/30", icon: XCircle },
};

const VendorDashboard = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [claimNotes, setClaimNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        navigate("/auth");
        return;
      }
      setUserId(data.session.user.id);
    });
  }, []);

  const fetchLeads = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("rental_leads")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && data) setLeads(data as Lead[]);
    setLoading(false);
  };

  useEffect(() => { if (userId) fetchLeads(); }, [userId]);

  // Live updates: refetch when any rental_leads row changes
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel("vendor-rental-leads")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rental_leads" },
        () => fetchLeads()
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  const filteredLeads = leads.filter((l) => {
    const matchStatus = filter === "all" || l.status === filter;
    const matchSearch =
      !search ||
      l.booking_id.toLowerCase().includes(search.toLowerCase()) ||
      l.vehicle_name.toLowerCase().includes(search.toLowerCase()) ||
      l.destination?.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  const handleClaim = async (newStatus: string) => {
    if (!selectedLead) return;
    setSaving(true);
    const updates: any = {
      status: newStatus,
      vendor_notes: claimNotes || null,
    };
    if (newStatus === "claimed" || newStatus === "confirmed") {
      updates.claimed_by = userId;
      updates.claimed_at = new Date().toISOString();
    }
    const { error } = await supabase
      .from("rental_leads")
      .update(updates)
      .eq("id", selectedLead.id);
    if (error) {
      toast({ variant: "destructive", title: "Update failed", description: error.message });
    } else {
      toast({ title: `Lead ${newStatus}!`, description: `Booking ${selectedLead.booking_id} updated.` });
      setSelectedLead(null);
      setClaimNotes("");
      fetchLeads();
    }
    setSaving(false);
  };

  const stats = {
    total: leads.length,
    pending: leads.filter((l) => l.status === "pending").length,
    claimed: leads.filter((l) => l.status === "claimed").length,
    confirmed: leads.filter((l) => l.status === "confirmed").length,
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Hero */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
            <Car className="h-8 w-8 text-primary" />
            Vendor Dashboard
          </h1>
          <p className="text-muted-foreground mt-1">
            View and manage customer rental enquiries from TripWeave travellers
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: "Total Leads", value: stats.total, icon: TrendingUp, color: "text-foreground" },
            { label: "New", value: stats.pending, icon: Clock, color: "text-amber-500" },
            { label: "Claimed", value: stats.claimed, icon: Eye, color: "text-primary" },
            { label: "Confirmed", value: stats.confirmed, icon: CheckCircle, color: "text-emerald-500" },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="p-4 flex items-center gap-3">
                <s.icon className={`h-8 w-8 ${s.color}`} />
                <div>
                  <p className="text-2xl font-bold text-foreground">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="p-4 flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-0 sm:min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by booking ID, vehicle, or destination..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-full sm:w-[160px]">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Leads</SelectItem>
                <SelectItem value="pending">New</SelectItem>
                <SelectItem value="claimed">Claimed</SelectItem>
                <SelectItem value="confirmed">Confirmed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="icon" onClick={fetchLeads} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </CardContent>
        </Card>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredLeads.length === 0 ? (
              <div className="text-center py-20 text-muted-foreground">
                <Car className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="font-medium">No leads found</p>
                <p className="text-sm">Leads will appear here when travellers make rental enquiries.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Booking ID</TableHead>
                      <TableHead>Vehicle</TableHead>
                      <TableHead>Mode</TableHead>
                      <TableHead>Destination</TableHead>
                      <TableHead>Dates</TableHead>
                      <TableHead>Rate</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLeads.map((lead) => {
                      const cfg = statusConfig[lead.status] || statusConfig.pending;
                      return (
                        <TableRow key={lead.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { setSelectedLead(lead); setClaimNotes(lead.vendor_notes || ""); }}>
                          <TableCell className="font-mono text-sm font-medium">{lead.booking_id}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {lead.vehicle_name.toLowerCase().includes("enfield") || lead.vehicle_name.toLowerCase().includes("bike") ? (
                                <Bike className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <Car className="h-4 w-4 text-muted-foreground" />
                              )}
                              {lead.vehicle_name}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs capitalize">{lead.drive_mode}</Badge>
                          </TableCell>
                          <TableCell>
                            {lead.destination ? (
                              <span className="flex items-center gap-1 text-sm">
                                <MapPin className="h-3 w-3" />{lead.destination}
                              </span>
                            ) : "—"}
                          </TableCell>
                          <TableCell className="text-sm">
                            {lead.pickup_date ? (
                              <span className="flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {new Date(lead.pickup_date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                                {lead.return_date && ` – ${new Date(lead.return_date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`}
                              </span>
                            ) : "—"}
                          </TableCell>
                          <TableCell>
                            {lead.price_per_day ? (
                              <span className="flex items-center gap-1">
                                <DollarSign className="h-3 w-3" />₹{lead.price_per_day}/day
                              </span>
                            ) : "—"}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={`text-xs ${cfg.color}`}>
                              <cfg.icon className="h-3 w-3 mr-1" />{cfg.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setSelectedLead(lead); setClaimNotes(lead.vendor_notes || ""); }}>
                              View
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      {/* Lead Detail Dialog */}
      <Dialog open={!!selectedLead} onOpenChange={(o) => { if (!o) setSelectedLead(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Car className="h-5 w-5 text-primary" />
              Lead: {selectedLead?.booking_id}
            </DialogTitle>
          </DialogHeader>
          {selectedLead && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground">Vehicle</p>
                  <p className="font-medium">{selectedLead.vehicle_name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Drive Mode</p>
                  <p className="font-medium capitalize">{selectedLead.drive_mode}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Destination</p>
                  <p className="font-medium">{selectedLead.destination || "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Rate</p>
                  <p className="font-medium">{selectedLead.price_per_day ? `₹${selectedLead.price_per_day}/day` : "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Pickup</p>
                  <p className="font-medium">{selectedLead.pickup_date ? new Date(selectedLead.pickup_date).toLocaleDateString("en-IN") : "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Return</p>
                  <p className="font-medium">{selectedLead.return_date ? new Date(selectedLead.return_date).toLocaleDateString("en-IN") : "—"}</p>
                </div>
              </div>
              <Separator />
              <div>
                <p className="text-sm text-muted-foreground mb-2">Vendor Notes</p>
                <Textarea
                  placeholder="Add notes about availability, pricing, contact info..."
                  value={claimNotes}
                  onChange={(e) => setClaimNotes(e.target.value)}
                  rows={3}
                />
              </div>
              {selectedLead.claimed_by && (
                <p className="text-xs text-muted-foreground">
                  Claimed at: {selectedLead.claimed_at ? new Date(selectedLead.claimed_at).toLocaleString("en-IN") : "—"}
                </p>
              )}
            </div>
          )}
          <DialogFooter className="flex gap-2 sm:gap-2">
            {selectedLead?.status === "pending" && (
              <Button onClick={() => handleClaim("claimed")} disabled={saving} className="flex-1">
                {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Eye className="h-4 w-4 mr-1" />}
                Claim Lead
              </Button>
            )}
            {(selectedLead?.status === "claimed" || selectedLead?.status === "pending") && (
              <Button onClick={() => handleClaim("confirmed")} disabled={saving} variant="default" className="flex-1 bg-emerald-600 hover:bg-emerald-700">
                {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle className="h-4 w-4 mr-1" />}
                Confirm Booking
              </Button>
            )}
            {selectedLead?.status !== "cancelled" && (
              <Button onClick={() => handleClaim("cancelled")} disabled={saving} variant="destructive" size="sm">
                <XCircle className="h-4 w-4 mr-1" /> Cancel
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
};

export default VendorDashboard;
