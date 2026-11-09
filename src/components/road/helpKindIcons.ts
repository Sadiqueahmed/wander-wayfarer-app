import { Banknote, CircleDot, Fuel, Hospital, Truck, Wrench } from "lucide-react";
import type { HelpKind } from "@/lib/helpPoints";

export const KIND_ICONS: Record<HelpKind, typeof Wrench> = {
  mechanic: Wrench,
  puncture: CircleDot,
  towing: Truck,
  fuel: Fuel,
  atm: Banknote,
  hospital: Hospital,
};
