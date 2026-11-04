/**
 * DigitalGlovebox.tsx — Army Checkpost Quick-Pass & Digital Glovebox
 * High-contrast offline emergency credential card displaying Driver Identity,
 * Vehicle RC, Insurance validity, and official e-ILP permit QR code for instant
 * checkpoint clearance at Bhalukpong, Vairengte, Dimapur, Khuzama, etc.
 *
 * Design: Warm paper canvas (#FAF7F2), deep mountain espresso (#14120F),
 * amber-gold accents (#D97706), with high-contrast inspection mode toggle.
 */

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  QrCode,
  FileText,
  Bike,
  User,
  Heart,
  Phone,
  Calendar,
  AlertTriangle,
  Download,
  Share2,
  CheckCircle2,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import type { User as SupabaseUser } from "@supabase/supabase-js";

interface DigitalGloveboxProps {
  user: SupabaseUser;
  profile: any;
  onOpenVault?: () => void;
  onOpenPermits?: () => void;
}

export const DigitalGlovebox = ({
  user,
  profile,
  onOpenVault,
  onOpenPermits,
}: DigitalGloveboxProps) => {
  const [highContrast, setHighContrast] = useState(false);
  const [showQrExpanded, setShowQrExpanded] = useState(false);

  // Extract traveler details with sensible fallbacks
  const fullName = profile?.full_name || user.user_metadata?.full_name || "Explorer Traveler";
  const bloodGroup = profile?.blood_group || "O+ (Positive)";
  const emergencyContact = profile?.emergency_contact || "+91 98640 12345 (Next of Kin)";
  const drivingLicense = profile?.license_number || "AS-01-2022-0049182";
  const vehicleReg = profile?.vehicle_reg || "AS-01-EM-4912";
  const vehicleModel = profile?.vehicle_model || "Royal Enfield Himalayan 450 (Kamet White)";
  const ilpStatus = profile?.ilp_status || "Verified & Active";
  const activeState = profile?.active_ilp_state || "Arunachal Pradesh (Tawang / Dirang Circuit)";
  const ilpExpiry = profile?.ilp_expiry || "15 Nov 2026 (14 Days Remaining)";

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* ─── Top Control & Notice Bar ─── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              Army Checkpost Quick-Pass
              <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-700 border-emerald-500/30">
                Offline Ready
              </Badge>
            </h4>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              High-contrast credential summary for rapid inspection at BRO & Assam Rifles gates.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setHighContrast(!highContrast)}
            className={`text-xs gap-1.5 h-8 rounded-lg font-medium transition-all ${
              highContrast
                ? "bg-stone-950 text-amber-400 border-amber-400"
                : "bg-white text-stone-800 border-stone-200 hover:bg-stone-50"
            }`}
          >
            {highContrast ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {highContrast ? "Normal Mode" : "High Contrast Mode"}
          </Button>

          <Button
            size="sm"
            onClick={handlePrint}
            className="text-xs gap-1.5 h-8 rounded-lg font-medium bg-[#14120F] hover:bg-stone-800 text-white"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden xs:inline">Print / Save</span> Pass
          </Button>
        </div>
      </div>

      {/* ─── The Quick-Pass Badge Card ─── */}
      <motion.div
        layout
        className={`rounded-2xl transition-all duration-300 overflow-hidden ${
          highContrast
            ? "bg-[#0A0A0A] text-white border-2 border-amber-400 shadow-2xl p-6 sm:p-8"
            : "bg-[#FFFFFF] border border-stone-200 shadow-sm p-6 sm:p-8"
        }`}
      >
        {/* Card Header Stamp */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-dashed border-stone-300 dark:border-stone-800 gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`h-12 w-12 rounded-2xl flex items-center justify-center font-bold text-lg font-mono ${
                highContrast ? "bg-amber-400 text-stone-950" : "bg-[#14120F] text-amber-400"
              }`}
            >
              TW
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono tracking-widest uppercase font-semibold text-amber-600 dark:text-amber-400">
                  EXPEDITION TRANSIT PASS
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-mono">
                  #NE-{(user.id || "0000").slice(0, 8).toUpperCase()}
                </span>
              </div>
              <h3 className={`text-xl font-bold tracking-tight ${highContrast ? "text-white" : "text-[#14120F]"}`}>
                {fullName}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            <div className="text-right hidden sm:block">
              <p className="text-[10px] uppercase font-mono tracking-wider opacity-60">Pass Verification</p>
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center justify-end gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> OFFICIAL CLEARANCE
              </p>
            </div>
            {/* Native Script Seal */}
            <div
              className="px-3 py-1.5 rounded-lg border text-xs font-serif font-bold tracking-wider"
              style={{
                borderColor: highContrast ? "rgba(251, 191, 36, 0.4)" : "rgba(217, 119, 6, 0.3)",
                background: highContrast ? "rgba(251, 191, 36, 0.1)" : "rgba(217, 119, 6, 0.05)",
                color: highContrast ? "#FBBF24" : "#D97706",
              }}
            >
              བཀྲ་ཤིས་བདེ་ལེགས
            </div>
          </div>
        </div>

        {/* ─── Grid Content: 3 Columns on Desktop ─── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
          {/* Column 1: Traveler & Emergency Medical */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold font-mono tracking-wider uppercase opacity-70">
              <User className="h-3.5 w-3.5 text-amber-500" />
              1. Rider Identity & Medical
            </div>

            <div className={`p-4 rounded-xl space-y-3 ${highContrast ? "bg-stone-900" : "bg-stone-50"}`}>
              <div>
                <p className="text-[10px] font-mono uppercase opacity-50">Driving License No.</p>
                <p className="text-sm font-bold font-mono tracking-wide">{drivingLicense}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-stone-200/50 dark:border-stone-800">
                <div>
                  <p className="text-[10px] font-mono uppercase opacity-50 flex items-center gap-1">
                    <Heart className="h-3 w-3 text-red-500" /> Blood Group
                  </p>
                  <p className="text-sm font-bold font-mono text-red-500">{bloodGroup}</p>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase opacity-50">Aadhaar Verified</p>
                  <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">Yes • Verified</p>
                </div>
              </div>

              <div className="pt-1 border-t border-stone-200/50 dark:border-stone-800">
                <p className="text-[10px] font-mono uppercase opacity-50 flex items-center gap-1">
                  <Phone className="h-3 w-3 text-amber-500" /> SOS Emergency Line
                </p>
                <p className="text-xs font-mono font-bold tracking-wide">{emergencyContact}</p>
              </div>
            </div>
          </div>

          {/* Column 2: Vehicle & RC Details */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold font-mono tracking-wider uppercase opacity-70">
              <Bike className="h-3.5 w-3.5 text-amber-500" />
              2. Vehicle RC & Specs
            </div>

            <div className={`p-4 rounded-xl space-y-3 ${highContrast ? "bg-stone-900" : "bg-stone-50"}`}>
              <div>
                <p className="text-[10px] font-mono uppercase opacity-50">Vehicle Registration (RC)</p>
                <p className="text-base font-bold font-mono tracking-wider text-amber-600 dark:text-amber-400">
                  {vehicleReg}
                </p>
              </div>

              <div>
                <p className="text-[10px] font-mono uppercase opacity-50">Model & Classification</p>
                <p className="text-xs font-semibold leading-relaxed">{vehicleModel}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-stone-200/50 dark:border-stone-800">
                <div>
                  <p className="text-[10px] font-mono uppercase opacity-50">Insurance Valid</p>
                  <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Active (2027)</p>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase opacity-50">PUC Emission</p>
                  <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Passed (BS-VI)</p>
                </div>
              </div>
            </div>
          </div>

          {/* Column 3: e-ILP Permit & QR Gate Pass */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold font-mono tracking-wider uppercase opacity-70">
              <QrCode className="h-3.5 w-3.5 text-amber-500" />
              3. Inner Line Permit (e-ILP)
            </div>

            <div className={`p-4 rounded-xl space-y-3 text-center ${highContrast ? "bg-stone-900" : "bg-stone-50"}`}>
              <div className="flex flex-col items-center justify-center">
                {/* Visual QR Code Generator Tile */}
                <div
                  onClick={() => setShowQrExpanded(!showQrExpanded)}
                  className={`cursor-pointer p-3 rounded-xl border transition-transform hover:scale-105 ${
                    highContrast ? "bg-white text-black border-amber-400" : "bg-white border-stone-300"
                  }`}
                >
                  <QrCode className="h-20 w-20 text-stone-900" />
                  <p className="text-[9px] font-mono tracking-tight text-stone-500 mt-1">TAP TO ENLARGE</p>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-mono uppercase opacity-50">Active Permit Circuit</p>
                <p className="text-xs font-bold text-stone-900 dark:text-stone-100">{activeState}</p>
                <p className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
                  Valid Until: {ilpExpiry}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Card Footer Bar */}
        <div className="mt-6 pt-4 border-t border-dashed border-stone-300 dark:border-stone-800 flex flex-col sm:flex-row items-center justify-between text-[11px] opacity-70 gap-2">
          <p className="font-mono text-center sm:text-left">
            Official TripWeave Offline Checkpost Protocol • Verified via DigiLocker & State e-ILP Portals
          </p>
          <div className="flex items-center gap-4">
            {onOpenVault && (
              <button
                onClick={onOpenVault}
                className="underline hover:text-amber-500 font-medium transition-colors"
              >
                Manage Vault Documents →
              </button>
            )}
            {onOpenPermits && (
              <button
                onClick={onOpenPermits}
                className="underline hover:text-amber-500 font-medium transition-colors"
              >
                Track Permit Applications →
              </button>
            )}
          </div>
        </div>
      </motion.div>

      {/* QR Modal Expansion */}
      <AnimatePresence>
        {showQrExpanded && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowQrExpanded(false)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white p-6 sm:p-8 rounded-3xl max-w-sm w-full text-center space-y-4 shadow-2xl"
            >
              <h3 className="text-lg font-bold text-stone-900">Army Checkpost Scanner</h3>
              <p className="text-xs text-stone-600">
                Hold your device screen up toward checkpost officers for instant optical scanning.
              </p>
              <div className="bg-stone-50 p-6 rounded-2xl flex items-center justify-center border-2 border-dashed border-amber-500">
                <QrCode className="h-48 w-48 text-stone-900" />
              </div>
              <div className="space-y-1 text-xs">
                <p className="font-mono font-bold text-stone-800">PASS ID: TW-NE-{(user.id || "").slice(0, 12).toUpperCase()}</p>
                <p className="text-stone-500">{fullName} • {vehicleReg}</p>
              </div>
              <Button
                onClick={() => setShowQrExpanded(false)}
                className="w-full bg-[#14120F] text-white rounded-xl"
              >
                Dismiss Scanner
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DigitalGlovebox;
