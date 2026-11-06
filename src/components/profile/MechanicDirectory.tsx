/**
 * MechanicDirectory.tsx — Offline Emergency Mechanic & Recovery Directory
 * 50+ curated phone numbers for local mechanics (RE/KTM), 4x4 recovery,
 * welding shops, and tire vulcanizers across all 8 Northeast states.
 *
 * Design: Warm paper canvas (#FAF7F2), deep espresso (#14120F), amber-gold accents (#D97706),
 * tabular telemetry typography (font-mono tabular-nums).
 */

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Wrench,
  Phone,
  MessageCircle,
  MapPin,
  ShieldAlert,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Mountain,
  Compass,
  AlertCircle,
  Copy,
  ExternalLink,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { EMERGENCY_MECHANICS, MECHANICS_ARE_DEMO, type MechanicContact } from "@/data/emergencyMechanics";

const STATES = [
  "All States",
  "Arunachal Pradesh",
  "Assam",
  "Meghalaya",
  "Nagaland",
  "Manipur",
  "Mizoram",
  "Sikkim",
  "Tripura",
] as const;

const SPECIALTY_FILTERS = [
  "All Services",
  "Royal Enfield",
  "KTM / Adv",
  "4x4 Recovery",
  "Tire / Vulcanizing",
  "Welding / Fabrication",
] as const;

export const MechanicDirectory = () => {
  const { toast } = useToast();
  const [selectedState, setSelectedState] = useState<string>("All States");
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>("All Services");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredMechanics = useMemo(() => {
    return EMERGENCY_MECHANICS.filter((mech) => {
      // State filter
      if (selectedState !== "All States" && mech.state !== selectedState) {
        return false;
      }
      // Specialty filter
      if (
        selectedSpecialty !== "All Services" &&
        !mech.specialties.includes(selectedSpecialty as any)
      ) {
        return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesTown = mech.town.toLowerCase().includes(query);
        const matchesName = mech.name.toLowerCase().includes(query);
        const matchesShop = mech.shopName.toLowerCase().includes(query);
        const matchesNotes = mech.locationNotes.toLowerCase().includes(query);
        return matchesTown || matchesName || matchesShop || matchesNotes;
      }
      return true;
    });
  }, [selectedState, selectedSpecialty, searchQuery]);

  const copyNumber = (phone: string, name: string) => {
    navigator.clipboard.writeText(phone);
    toast({
      title: "Number Copied to Clipboard",
      description: `${name}: ${phone}`,
    });
  };

  return (
    <div className="space-y-6">
      {/* ─── Header & Offline Guarantee Banner ─── */}
      <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0">
            <Wrench className="h-5 w-5 text-amber-700 dark:text-amber-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              Emergency Recovery & Mechanic Directory
              {MECHANICS_ARE_DEMO && (
                <Badge className="bg-amber-500 text-stone-900 text-[10px] font-mono">DEMO DATA</Badge>
              )}
            </h3>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              {MECHANICS_ARE_DEMO
                ? "Placeholder listings: names and numbers are not verified, so calling is turned off until real contacts are added. In an emergency, call 112."
                : "Local mechanics (RE/KTM), 4x4 recovery and welding shops across the Northeast."}
            </p>
          </div>
        </div>

        <a
          href="tel:112"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-mono text-xs font-bold shrink-0 shadow-sm transition-all"
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          Emergency Police / Ambulance: 112
        </a>
      </div>

      {/* ─── Search & State Filter Bar ─── */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-600" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search town (Dirang, Kohima, Ziro), mechanic, or landmark..."
              className="pl-9 bg-white border-stone-200 rounded-xl text-xs sm:text-sm"
            />
          </div>

          {/* Service Specialty Filter */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-hide">
            {SPECIALTY_FILTERS.map((spec) => (
              <button
                key={spec}
                onClick={() => setSelectedSpecialty(spec)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  selectedSpecialty === spec
                    ? "bg-[#14120F] text-white shadow-sm"
                    : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-50"
                }`}
              >
                {spec}
              </button>
            ))}
          </div>
        </div>

        {/* State Selection Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
          {STATES.map((st) => (
            <button
              key={st}
              onClick={() => setSelectedState(st)}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                selectedState === st
                  ? "bg-amber-600 text-white font-semibold"
                  : "bg-stone-100 text-stone-600 hover:bg-stone-200"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* ─── Mechanic Cards Grid ─── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredMechanics.map((mech) => (
          <div
            key={mech.id}
            className="p-5 rounded-2xl bg-white border border-stone-200 shadow-sm hover:border-amber-400/50 hover:shadow-md transition-all space-y-3"
          >
            {/* Top row: Shop name, State, Verified badge */}
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono uppercase font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    {mech.state}
                  </span>
                  {mech.open24x7 && (
                    <span className="text-[10px] font-mono uppercase font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" /> 24x7
                    </span>
                  )}
                </div>
                <h4 className="text-base font-bold text-stone-900 mt-1">{mech.shopName}</h4>
                <p className="text-xs text-stone-600 font-medium">Lead: {mech.name}</p>
              </div>

              {mech.elevationFt && (
                <span className="text-[10px] font-mono tabular-nums text-stone-600 bg-stone-100 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                  <Mountain className="h-2.5 w-2.5" />
                  {mech.elevationFt.toLocaleString()} ft
                </span>
              )}
            </div>

            {/* Specialties */}
            <div className="flex flex-wrap gap-1">
              {mech.specialties.map((spec) => (
                <span
                  key={spec}
                  className="text-[10px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 font-medium"
                >
                  {spec}
                </span>
              ))}
            </div>

            {/* Location notes */}
            <div className="flex items-start gap-1.5 text-xs text-stone-600 leading-relaxed bg-stone-50 p-2.5 rounded-xl border border-stone-100">
              <MapPin className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong className="text-stone-800">{mech.town}:</strong> {mech.locationNotes}
              </span>
            </div>

            {/* Action Row: Direct Dial, WhatsApp, Copy (disabled for demo data) */}
            {MECHANICS_ARE_DEMO ? (
              <p className="pt-1 text-[11px] text-stone-500 italic">
                Demo listing: contact unavailable until verified.
              </p>
            ) : (
            <div className="flex items-center gap-2 pt-1">
              <a
                href={`tel:${mech.phone}`}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#14120F] hover:bg-stone-800 text-white font-mono text-xs font-semibold shadow-sm transition-all"
              >
                <Phone className="h-3.5 w-3.5 text-amber-400" />
                Call Now
              </a>

              {mech.whatsapp && (
                <a
                  href={`https://wa.me/${mech.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
                    `Hi ${mech.name}, I am a traveler on TripWeave near ${mech.town} and need mechanical assistance.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-mono text-xs font-semibold shadow-sm transition-all"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => copyNumber(mech.phone, mech.name)}
                className="h-9 w-9 p-0 rounded-xl border-stone-200 hover:bg-stone-50"
                title="Copy phone number"
              >
                <Copy className="h-3.5 w-3.5 text-stone-600" />
              </Button>
            </div>
            )}
          </div>
        ))}
      </div>

      {filteredMechanics.length === 0 && (
        <div className="text-center py-12 p-6 rounded-2xl bg-white border border-stone-200 space-y-2">
          <AlertCircle className="h-8 w-8 text-stone-600 mx-auto" />
          <h4 className="text-sm font-bold text-stone-800">No mechanics found for selected criteria</h4>
          <p className="text-xs text-stone-500">
            Try choosing "All States" or clearing the search query to see other roadside assistance providers.
          </p>
        </div>
      )}
    </div>
  );
};

export default MechanicDirectory;
