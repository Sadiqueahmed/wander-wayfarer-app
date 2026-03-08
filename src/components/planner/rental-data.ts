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
  rating: number;
  reviewCount: number;
  type: string;
  address: string;
  phone: string;
  hours: string;
  description: string;
  highlight?: string;
  website?: string;
  category: "car" | "bike" | "both";
  driveType: DriveType;
  state: NEState;
  sponsored?: boolean;
}

export const RENTAL_AGENCIES: RentalAgency[] = [
  { id: "crazy-carz", name: "Crazy Carz", rating: 4.8, reviewCount: 312, type: "Car Rental Service", address: "Uzan Bazar, Jahaz Ghat, Guwahati", phone: "084538 26474", hours: "Open 24 hours", description: "Freedom, flexibility, and fantastic destinations — self-drive car rentals in Guwahati.", website: "#", category: "car", driveType: "self-drive", state: "assam", sponsored: true },
  { id: "copilot", name: "The Copilot Car Rental Service", rating: 4.8, reviewCount: 197, type: "Car Rental Service", address: "Barsajai, Shangrila Towers, 2nd Floor, Guwahati", phone: "084719 59560", hours: "Open 24 hours", description: "Self-drive cars, chauffeur services, and curated tour packages in Guwahati.", highlight: "The vehicle was clean, well-maintained, making my trip stress-free.", website: "#", category: "car", driveType: "both", state: "assam", sponsored: true },
  { id: "zoom-northeast", name: "Zoom Northeast Tours and Travels", rating: 4.9, reviewCount: 62, type: "Van Rental Agency", address: "August Kranti Path, Guwahati", phone: "096783 66356", hours: "Open 24 hours", description: "TT on Rent — includes Tolls, Parking, Fuel, Driver's Night Allowance, and Road Tax. 12–26 Seats.", website: "#", category: "car", driveType: "with-driver", state: "assam", sponsored: true },
  { id: "country-rides", name: "Country Rides", rating: 4.8, reviewCount: 251, type: "Two Wheeler Rental Agency", address: "H.no 5, Udayan Path, Krishnapur-Jayanagar Rd, Guwahati", phone: "099582 97569", hours: "Open 24 hours", description: "Rental bikes and scooties at very affordable prices.", highlight: "You can get rental bikes and scooties in a very affordable price.", category: "bike", driveType: "self-drive", state: "assam" },
  { id: "rk-rentals", name: "RK Rentals", rating: 4.9, reviewCount: 321, type: "Car & Bike Rental", address: "Nilgiri Path, Guwahati", phone: "086388 70746", hours: "Opens 6 am", description: "Self-drive car and bike rental in Guwahati with on-site services.", website: "#", category: "both", driveType: "self-drive", state: "assam" },
  { id: "ri-rides", name: "ri Rides", rating: 4.9, reviewCount: 377, type: "Car Rental Agency", address: "H/No 49, Hatigaon Main Rd, Guwahati", phone: "095555 81581", hours: "Opens 7 am", description: "Self-drive car and bike rental with a large fleet and competitive pricing.", category: "both", driveType: "self-drive", state: "assam" },
  { id: "country-wheels", name: "Country Wheels", rating: 4.9, reviewCount: 372, type: "Car & Bike Rental", address: "Patarkuchi Rd, Guwahati", phone: "098647 08447", hours: "Opens 9 am", description: "Bikes and cars rental with on-site services and website booking.", website: "#", category: "both", driveType: "self-drive", state: "assam" },
  { id: "razzle-rides", name: "Razzle Rides", rating: 4.7, reviewCount: 508, type: "Car Leasing Service", address: "RG Baruah Rd, opp. City Center, Guwahati", phone: "087210 57612", hours: "Open 24 hours", description: "Prompt service and quite reasonable rates for self-drive rentals.", highlight: "Service is prompt and rates are quite reasonable.", category: "car", driveType: "self-drive", state: "assam" },
  { id: "zoomera", name: "Zoomera Self Drive Cars and Bikes", rating: 4.6, reviewCount: 345, type: "Car & Bike Leasing", address: "Guwahati", phone: "080113 15121", hours: "Open 24 hours", description: "Self-drive cars and bikes with on-site services.", website: "#", category: "both", driveType: "self-drive", state: "assam" },
  { id: "brozcars", name: "BrozCars", rating: 5.0, reviewCount: 38, type: "Car / Bike / Scooty Rental", address: "Namghar Path, near Urban Mantra, Guwahati", phone: "070861 00215", hours: "Open 24 hours", description: "Cars, bikes, and scooties for self-drive rental.", highlight: "The vehicle was clean, well-maintained, and ready to go upon my arrival.", website: "#", category: "both", driveType: "self-drive", state: "assam" },
  { id: "gear-up-now", name: "GEAR UP NOW", rating: 4.9, reviewCount: 48, type: "Car Leasing Service", address: "Nilachal Housing Society, Bhetapara, Guwahati", phone: "", hours: "Open 24 hours", description: "Reliable service and well-maintained vehicles for self-drive.", highlight: "Great experience with reliable service and well-maintained vehicles!", website: "#", category: "car", driveType: "self-drive", state: "assam" },
  { id: "happydrive", name: "Happydrive Rentals", rating: 4.8, reviewCount: 155, type: "Car Rental Agency", address: "H.no 49, Basistha Chariali Road, Guwahati", phone: "093959 58055", hours: "Open 24 hours", description: "Reasonable rates and perfect vehicles for your Northeast adventure.", highlight: "Reasonable rates and perfect vehicle.", category: "car", driveType: "both", state: "assam" },
  { id: "nextgear", name: "Nextgear Rentals", rating: 4.9, reviewCount: 117, type: "Car Rental Agency", address: "Guwahati, Assam", phone: "081358 29196", hours: "Open 24 hours", description: "Awesome service and well-maintained vehicles for self-drive trips.", highlight: "Awesome service and well-maintained vehicles!", website: "#", category: "car", driveType: "self-drive", state: "assam" },
  { id: "drive-guwahati", name: "Drive Guwahati Self Drive", rating: 5.0, reviewCount: 56, type: "Car Leasing Service", address: "Royal Path, near Royal Global University, Guwahati", phone: "097073 42770", hours: "Open 24 hours", description: "Affordable rates and well-maintained vehicles.", highlight: "Affordable rates, well maintained vehicles.", website: "#", category: "car", driveType: "self-drive", state: "assam" },
  { id: "get-ride", name: "GET RIDE SELF DRIVE", rating: 5.0, reviewCount: 56, type: "Car Leasing Service", address: "Dargah Rd, near SBI Building, Guwahati", phone: "070020 82310", hours: "Open 24 hours", description: "Well-maintained cars and very good service.", highlight: "Well maintained car and very good service.", website: "#", category: "car", driveType: "self-drive", state: "assam" },
  { id: "bhara-gari", name: "Bhara Gari - Car Rental Guwahati", rating: 4.9, reviewCount: 135, type: "Car Leasing Service", address: "Pub Sarania Rd, Guwahati", phone: "081338 84198", hours: "Open 24 hours", description: "Cars and bikes in great condition at reasonable prices.", highlight: "His bike was in great condition and the price was very reasonable.", website: "#", category: "both", driveType: "both", state: "assam" },
  { id: "am-bike-car", name: "AM Bike and Car Rental", rating: 4.8, reviewCount: 13, type: "Car Leasing Service", address: "Pillingkata Rd, near Pragati Path, Guwahati", phone: "070028 90410", hours: "Open 24 hours", description: "Well-maintained bikes for stress-free trips.", highlight: "Well-maintained bikes made our trip stress-free.", website: "#", category: "both", driveType: "self-drive", state: "assam" },
  { id: "zoom-ride", name: "Zoom Ride Self Drive", rating: 4.8, reviewCount: 44, type: "Car Rental Agency", address: "Charili, Assam", phone: "097061 42843", hours: "Opens 7 am", description: "Good service and good prices for car and bike rentals.", highlight: "Good service and good prices.", category: "both", driveType: "self-drive", state: "assam" },
  { id: "sawari", name: "SAWARI AS-01 CAR / BIKE RENTAL", rating: 3.9, reviewCount: 142, type: "Car Leasing Service", address: "PD Chaliha Rd, Guwahati", phone: "060008 44088", hours: "Open 24 hours", description: "Clean vehicles, well maintained, and low rates.", highlight: "Clean vehicle and well maintained low rates.", website: "#", category: "both", driveType: "both", state: "assam" },
];
