export type DriveType = "self-drive" | "with-driver" | "both";

export type NEState = "assam" | "meghalaya" | "arunachal-pradesh" | "nagaland" | "manipur" | "mizoram" | "tripura" | "sikkim";

export const NE_STATES: { value: NEState | "all"; label: string }[] = [
  { value: "all", label: "All States" },
  { value: "assam", label: "Assam" },
  { value: "meghalaya", label: "Meghalaya" },
  { value: "arunachal-pradesh", label: "Arunachal Pradesh" },
  { value: "nagaland", label: "Nagaland" },
  { value: "manipur", label: "Manipur" },
  { value: "mizoram", label: "Mizoram" },
  { value: "tripura", label: "Tripura" },
  { value: "sikkim", label: "Sikkim" },
];

export interface RentalAgency {
  id: string;
  name: string;
  type: string;
  address: string;
  /** Indian number as listed, e.g. "084538 26474". Empty when unknown. */
  phone: string;
  hours: string;
  description: string;
  website?: string;
  category: "car" | "bike" | "both";
  driveType: DriveType;
  state: NEState;
}

export const RENTAL_AGENCIES: RentalAgency[] = [
  { id: "crazy-carz", name: "Crazy Carz", type: "Car Rental Service", address: "Uzan Bazar, Jahaz Ghat, Guwahati", phone: "084538 26474", hours: "Open 24 hours", description: "Freedom, flexibility, and fantastic destinations — self-drive car rentals in Guwahati.", category: "car", driveType: "self-drive", state: "assam" },
  { id: "copilot", name: "The Copilot Car Rental Service", type: "Car Rental Service", address: "Barsajai, Shangrila Towers, 2nd Floor, Guwahati", phone: "084719 59560", hours: "Open 24 hours", description: "Self-drive cars, chauffeur services, and curated tour packages in Guwahati.", category: "car", driveType: "both", state: "assam" },
  { id: "zoom-northeast", name: "Zoom Northeast Tours and Travels", type: "Van Rental Agency", address: "August Kranti Path, Guwahati", phone: "096783 66356", hours: "Open 24 hours", description: "TT on Rent — includes Tolls, Parking, Fuel, Driver's Night Allowance, and Road Tax. 12–26 Seats.", category: "car", driveType: "with-driver", state: "assam" },
  { id: "country-rides", name: "Country Rides", type: "Two Wheeler Rental Agency", address: "H.no 5, Udayan Path, Krishnapur-Jayanagar Rd, Guwahati", phone: "099582 97569", hours: "Open 24 hours", description: "Rental bikes and scooties at very affordable prices.", category: "bike", driveType: "self-drive", state: "assam" },
  { id: "rk-rentals", name: "RK Rentals", type: "Car & Bike Rental", address: "Nilgiri Path, Guwahati", phone: "086388 70746", hours: "Opens 6 am", description: "Self-drive car and bike rental in Guwahati with on-site services.", category: "both", driveType: "self-drive", state: "assam" },
  { id: "ri-rides", name: "ri Rides", type: "Car Rental Agency", address: "H/No 49, Hatigaon Main Rd, Guwahati", phone: "095555 81581", hours: "Opens 7 am", description: "Self-drive car and bike rental with a large fleet and competitive pricing.", category: "both", driveType: "self-drive", state: "assam" },
  { id: "country-wheels", name: "Country Wheels", type: "Car & Bike Rental", address: "Patarkuchi Rd, Guwahati", phone: "098647 08447", hours: "Opens 9 am", description: "Bikes and cars rental with on-site services and website booking.", category: "both", driveType: "self-drive", state: "assam" },
  { id: "razzle-rides", name: "Razzle Rides", type: "Car Leasing Service", address: "RG Baruah Rd, opp. City Center, Guwahati", phone: "087210 57612", hours: "Open 24 hours", description: "Prompt service and quite reasonable rates for self-drive rentals.", category: "car", driveType: "self-drive", state: "assam" },
  { id: "zoomera", name: "Zoomera Self Drive Cars and Bikes", type: "Car & Bike Leasing", address: "Guwahati", phone: "080113 15121", hours: "Open 24 hours", description: "Self-drive cars and bikes with on-site services.", category: "both", driveType: "self-drive", state: "assam" },
  { id: "brozcars", name: "BrozCars", type: "Car / Bike / Scooty Rental", address: "Namghar Path, near Urban Mantra, Guwahati", phone: "070861 00215", hours: "Open 24 hours", description: "Cars, bikes, and scooties for self-drive rental.", category: "both", driveType: "self-drive", state: "assam" },
  { id: "gear-up-now", name: "GEAR UP NOW", type: "Car Leasing Service", address: "Nilachal Housing Society, Bhetapara, Guwahati", phone: "", hours: "Open 24 hours", description: "Reliable service and well-maintained vehicles for self-drive.", category: "car", driveType: "self-drive", state: "assam" },
  { id: "happydrive", name: "Happydrive Rentals", type: "Car Rental Agency", address: "H.no 49, Basistha Chariali Road, Guwahati", phone: "093959 58055", hours: "Open 24 hours", description: "Reasonable rates and perfect vehicles for your Northeast adventure.", category: "car", driveType: "both", state: "assam" },
  { id: "nextgear", name: "Nextgear Rentals", type: "Car Rental Agency", address: "Guwahati, Assam", phone: "081358 29196", hours: "Open 24 hours", description: "Awesome service and well-maintained vehicles for self-drive trips.", category: "car", driveType: "self-drive", state: "assam" },
  { id: "drive-guwahati", name: "Drive Guwahati Self Drive", type: "Car Leasing Service", address: "Royal Path, near Royal Global University, Guwahati", phone: "097073 42770", hours: "Open 24 hours", description: "Affordable rates and well-maintained vehicles.", category: "car", driveType: "self-drive", state: "assam" },
  { id: "get-ride", name: "GET RIDE SELF DRIVE", type: "Car Leasing Service", address: "Dargah Rd, near SBI Building, Guwahati", phone: "070020 82310", hours: "Open 24 hours", description: "Well-maintained cars and very good service.", category: "car", driveType: "self-drive", state: "assam" },
  { id: "bhara-gari", name: "Bhara Gari - Car Rental Guwahati", type: "Car Leasing Service", address: "Pub Sarania Rd, Guwahati", phone: "081338 84198", hours: "Open 24 hours", description: "Cars and bikes in great condition at reasonable prices.", category: "both", driveType: "both", state: "assam" },
  { id: "am-bike-car", name: "AM Bike and Car Rental", type: "Car Leasing Service", address: "Pillingkata Rd, near Pragati Path, Guwahati", phone: "070028 90410", hours: "Open 24 hours", description: "Well-maintained bikes for stress-free trips.", category: "both", driveType: "self-drive", state: "assam" },
  { id: "zoom-ride", name: "Zoom Ride Self Drive", type: "Car Rental Agency", address: "Charili, Assam", phone: "097061 42843", hours: "Opens 7 am", description: "Good service and good prices for car and bike rentals.", category: "both", driveType: "self-drive", state: "assam" },
  { id: "sawari", name: "SAWARI AS-01 CAR / BIKE RENTAL", type: "Car Leasing Service", address: "PD Chaliha Rd, Guwahati", phone: "060008 44088", hours: "Open 24 hours", description: "Clean vehicles, well maintained, and low rates.", category: "both", driveType: "both", state: "assam" },
];

/** "084538 26474" → "918453826474" for wa.me links; null if it isn't a 10-digit Indian number. */
export function toWhatsAppNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, "").replace(/^0+/, "").replace(/^91(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? `91${digits}` : null;
}
