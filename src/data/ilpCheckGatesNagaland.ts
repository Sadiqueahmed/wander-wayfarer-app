// Nagaland Inner Line Permit reference data.
// Compiled from the Government of Nagaland ILP portal (ilp.nagaland.gov.in),
// Nagaland Tourism (tourism.nagaland.gov.in/entry-permits) and Nagaland Police
// tourist advisories. Coordinates are approximate town/gate locations meant for
// orientation and navigation — always confirm timings locally.

import type { IlpCheckGate, IlpTouristPlace } from "./ilpCheckGates";

/** Road / rail / air entry checkposts where ILP is verified on arrival. */
export const NAGALAND_CHECK_GATES: IlpCheckGate[] = [
  { district: "Dimapur", name: "Khatkhati Gate (NH-29, Assam border)", lat: 25.9163, lng: 93.7486 },
  { district: "Dimapur", name: "Dimapur Railway Station", lat: 25.9091, lng: 93.7276 },
  { district: "Dimapur", name: "Dimapur Airport", lat: 25.8839, lng: 93.7711 },
  { district: "Chumoukedima", name: "Chumoukedima Checkpost (NH-29)", lat: 25.7614, lng: 93.8331 },
  { district: "Niuland", name: "Niuland Checkpost", lat: 25.8006, lng: 93.9231 },
  { district: "Peren", name: "Jalukie Gate (NH-129A)", lat: 25.5561, lng: 93.5389 },
  { district: "Peren", name: "Peren Checkpost", lat: 25.5167, lng: 93.7333 },
  { district: "Wokha", name: "Merapani Gate (Assam border)", lat: 26.3567, lng: 94.0778 },
  { district: "Wokha", name: "Bhandari Checkpost", lat: 26.1728, lng: 94.1042 },
  { district: "Mokokchung", name: "Tuli Checkpost (Assam border)", lat: 26.6392, lng: 94.5211 },
  { district: "Mokokchung", name: "Mokokchung Town Checkpost", lat: 26.3225, lng: 94.5136 },
  { district: "Mon", name: "Naginimora Gate (Assam border)", lat: 26.9497, lng: 94.9611 },
  { district: "Mon", name: "Tizit Checkpost", lat: 26.9036, lng: 95.0736 },
  { district: "Phek", name: "Meluri Checkpost", lat: 25.5333, lng: 94.6167 },
  { district: "Kohima", name: "Kohima Entry Checkpost (NH-2)", lat: 25.6747, lng: 94.1086 },
  { district: "Kohima", name: "Khuzama Gate (Manipur border, NH-2)", lat: 25.4711, lng: 94.1483 },
  { district: "Noklak", name: "Noklak Checkpost", lat: 26.1836, lng: 95.0164 },
];

/** Offices authorised to issue Nagaland ILP (state + outside-state houses). */
export const NAGALAND_ILP_OFFICES: IlpTouristPlace[] = [
  { name: "Commissioner, Nagaland — Kohima", entryPoint: null, lat: 25.6721, lng: 94.1053 },
  { name: "Deputy Commissioner, Kohima", entryPoint: null, lat: 25.6747, lng: 94.1086 },
  { name: "Deputy Commissioner, Dimapur", entryPoint: null, lat: 25.9027, lng: 93.7266 },
  { name: "Deputy Commissioner, Mokokchung", entryPoint: null, lat: 26.3225, lng: 94.5136 },
  { name: "Deputy Commissioner, Wokha", entryPoint: null, lat: 26.0964, lng: 94.2669 },
  { name: "Deputy Commissioner, Zunheboto", entryPoint: null, lat: 26.0086, lng: 94.5194 },
  { name: "Deputy Commissioner, Phek", entryPoint: null, lat: 25.6667, lng: 94.4667 },
  { name: "Deputy Commissioner, Tuensang", entryPoint: null, lat: 26.2686, lng: 94.8264 },
  { name: "Deputy Commissioner, Mon", entryPoint: null, lat: 26.7511, lng: 95.0086 },
  { name: "Deputy Commissioner, Longleng", entryPoint: null, lat: 26.5061, lng: 94.8153 },
  { name: "Deputy Commissioner, Kiphire", entryPoint: null, lat: 25.9022, lng: 94.7842 },
  { name: "Deputy Commissioner, Peren", entryPoint: null, lat: 25.5167, lng: 93.7333 },
  { name: "Nagaland House, Guwahati", entryPoint: null, lat: 26.1631, lng: 91.7702 },
  { name: "Nagaland House, Shillong", entryPoint: null, lat: 25.5747, lng: 91.8869 },
  { name: "Nagaland House, Kolkata", entryPoint: null, lat: 22.5416, lng: 88.3486 },
  { name: "Nagaland House, New Delhi", entryPoint: null, lat: 28.5906, lng: 77.1901 },
];

export const NAGALAND_DISTRICTS = Array.from(
  new Set(NAGALAND_CHECK_GATES.map((gate) => gate.district))
).sort();
