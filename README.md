



# 🌍 Wander Wayfarer

**AI-Powered Travel & Community Platform**

*Intelligent itinerary planning, peer communities, and dedicated expedition tools for Northeast India.*

> [!WARNING]
> 🚧 **Work in Progress:** *Wander Wayfarer is currently in active development and testing. This is not the final version, and features are subject to rapid iteration and improvement.*

---

### ✈️ Live Application Preview

<a href="https://wander-wayfarer-app.vercel.app/">
  <img src="https://api.microlink.io?url=https%3A%2F%2Fwander-wayfarer-app.vercel.app&screenshot=true&meta=false&embed=screenshot.url" alt="Wander Wayfarer Live Preview" width="100%" style="border-radius: 12px; border: 1px solid #eaeaea;" />
</a>

> [!TIP]
> **Ready for an adventure?** [Explore Wander Wayfarer Live](https://wander-wayfarer-app.vercel.app/) 🌍

---

## 📖 Table of Contents

* [Problem Statement](https://www.google.com/search?q=%23-problem-statement)
* [Solution Overview](https://www.google.com/search?q=%23-solution-overview)
* [How It Works](https://www.google.com/search?q=%23-how-it-works)
* [Architecture](https://www.google.com/search?q=%23-architecture)
* [Tech Stack](https://www.google.com/search?q=%23-tech-stack)
* [Features](https://www.google.com/search?q=%23-features)
* [Installation](https://www.google.com/search?q=%23-installation)
* [Usage](https://www.google.com/search?q=%23-usage)
* [API Documentation](https://www.google.com/search?q=%23-api-documentation)
* [Contributing](https://www.google.com/search?q=%23-contributing)
* [Team](https://www.google.com/search?q=%23-team)

---

## 🎯 Problem Statement

### The Fragmentation of Modern Travel

Planning a comprehensive trip, especially in geographically diverse and logistically complex regions like Northeast India, requires juggling multiple disconnected tools:

* **Fragmented Planning**: Travelers switch between maps, spreadsheets, and weather apps to build itineraries.
* **Regional Blind Spots**: Generic travel apps lack critical hyper-local data, such as Inner Line Permit (ILP) requirements, accurate off-road pitstops, and local pilot networks.
* **Safety and Infrastructure**: Real-time road conditions and incident reporting are often unavailable in remote areas.
* **Community Disconnect**: Coordinating group trips, especially specialized expeditions like motorcycle tours, lacks a centralized platform for tracking and communication.

**Real Impact:**

* Travelers waste hours cross-referencing incompatible tools.
* Tourists face unexpected roadblocks due to unverified permit rules or poor road conditions.
* Group riders struggle to track peers and communicate during emergencies.
* Rich local culture and off-the-beaten-path locations are missed.

---

## 💡 Solution Overview

**Wander Wayfarer** is a full-stack, AI-augmented travel community platform that centralizes exploration.

### Core Philosophy

> *"Intelligent routing meets community-driven exploration."*

### Key Innovations

1. **AI Co-Pilot**: Automated itinerary generation, route optimization, and budget breakdowns.
2. **Northeast India Hub**: Specialized regional tools including cultural maps, ILP draft generators, and local pilot directories.
3. **Bikerhood & Community**: Dedicated group ride coordination, trip invites, and reputation scoring.
4. **Real-Time Road Watch**: Live traffic scraping, infrastructure health monitoring, and SOS alerts.
5. **Integrated Ecosystem**: Seamlessly binds Google Maps intelligence with a secure Supabase backend.

---

## ⚙️ How It Works

### System Flow

```text
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  AI Co-Pilot    │────▶│ Route & Budget   │────▶│ Itinerary Gen.  │
│  (Prompt Input) │     │ Optimization     │     │ (PDF Export)    │
└─────────────────┘     └──────────────────┘     └─────────────────┘
                                                          │
                              ┌───────────────────────────┘
                              ▼
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  Northeast Hub  │◀────│ Interactive Map  │◀────│ Document Vault  │
│  (Permits/POIs) │     │ (Google APIs)    │     │ (Gov IDs/ILPs)  │
└─────────────────┘     └──────────────────┘     └─────────────────┘
        │
        ▼
┌─────────────────┐     ┌──────────────────┐
│  Community Feed │────▶│ Bikerhood / SOS  │
│  (Group Trips)  │     │ (Real-time Sync) │
└─────────────────┘     └──────────────────┘

```

### Step-by-Step Process

#### 1. AI-Powered Itinerary Generation

```typescript
// AI Copilot streams an optimized itinerary based on user constraints
const copilotResponse = await streamCopilot({
  destination: 'Meghalaya',
  duration: 5,
  preferences: ['adventure', 'motorcycle']
});

```

#### 2. Regional Discovery & Permit Handling

```typescript
// Access specialized Northeast data and generate ILP drafts
const permitDraft = await generateILPDraft({
  state: 'Arunachal Pradesh',
  travelers: vault.getVerifiedIDs(),
  entryGate: 'Bhalukpong'
});

```

#### 3. Community Group Rides

```typescript
// Create and manage a Bikerhood ride
const ride = await createRidePlan({
  title: 'Tawang Expedition',
  route: computedRoutes,
  participants: groupMembers
});

```

#### 4. Real-Time Road Watch & SOS

```typescript
// Subscribe to live SOS requests and road conditions
const { alerts } = useSosRequests({
  region: 'Northeast',
  radius: '50km'
});

```

---

## 🏗️ Architecture

### Project Structure

```text
wander-wayfarer-app/
│
├── src/
│   ├── components/
│   │   ├── planner/         # AI Co-pilot, MapCanvas, Export
│   │   ├── northeast/       # RoadWatch, PermitGate, LocalPilots
│   │   ├── community/       # Bikerhood, TripInvites, Feeds
│   │   ├── profile/         # DocumentVault, MyGarage, PermitTracker
│   │   └── ui/              # Shadcn UI component library
│   ├── hooks/               # Custom React hooks (useTrips, useCopilot)
│   ├── lib/                 # Utilities (PDF Export, AI Streams, MapsService)
│   ├── store/               # Zustand state management
│   └── pages/               # Route components (AIPlanner, Northeast, Campendium)
│
├── supabase/
│   ├── functions/           # Deno Edge Functions
│   │   ├── ai-copilot/      # LLM integration
│   │   ├── compute-routes/  # Google Routes API logic
│   │   ├── ocr-aadhaar/     # Secure ID processing
│   │   └── road-scrape/     # Live traffic/weather data
│   └── migrations/          # Database schemas
│
└── public/                  # Static assets and PWA service workers

```

---

## 🛠️ Tech Stack

### Frontend (React/Vite)

| Technology | Purpose | Version |
| --- | --- | --- |
| **React** | Core UI framework | 18+ |
| **Vite** | Build tool & dev server | 5+ |
| **TypeScript** | Type safety | 5.0+ |
| **Tailwind CSS** | Styling | Latest |
| **Shadcn UI** | Accessible UI components | Latest |

### Backend (Supabase)

| Technology | Purpose | Version |
| --- | --- | --- |
| **PostgreSQL** | Primary relational database | Latest |
| **Supabase Realtime** | WebSockets for SOS & chat | Latest |
| **Deno** | Edge Functions runtime | Latest |
| **Bun** | Fast package manager | Latest |

---

## ✨ Features

### 🗺️ AI Trip Planner

* **Copilot Assistant**: Natural language processing to build day-by-day itineraries.
* **Budget & Route Optimization**: Calculates estimated costs and plots the most efficient path.
* **Export Ready**: One-click generation of beautifully formatted PDF itineraries.

### ⛰️ Northeast India Specialization

* **Permit Gate**: Tools to draft and track ILPs for restricted states.
* **Local Pilots & Pitstops**: Community-vetted guides and pitstop layers.
* **Road Watch Dashboard**: Infrastructure health tabs, live traffic, and incident reporting.

### 🏍️ Community & Bikerhood

* **Ride Groups**: Create, join, and track motorcycle expeditions via the Bikerhood tab.
* **Reputation System**: "Vibe Scores" and badges to foster a trusted community.
* **SOS Chat Threads**: Emergency broadcasting and real-time support.

### 🔐 Secure Traveler Profile

* **Document Vault**: Encrypted storage for driving licenses and government IDs.
* **My Garage**: Track vehicle details for road trips.

---

## 🚀 Installation

### Prerequisites

* [Bun](https://www.google.com/search?q=https://bun.sh/) 1.0+
* Supabase CLI (for local backend development)

### Quick Start

```bash
# Clone repository
git clone https://github.com/Sadiqueahmed/wander-wayfarer-app.git
cd wander-wayfarer-app

# Install dependencies
bun install

# Setup environment variables
cp .env.example .env

# Start development server
bun run dev

```

---

## 📖 Usage

### For Travelers

1. **Sign Up**: Create an account and set up your secure profile.
2. **Plan with AI**: Use the AI Planner to generate a custom itinerary and export it to PDF.
3. **Explore Northeast**: Check the Road Watch dashboard and generate ILP drafts before heading to restricted areas.
4. **Join the Community**: Access the Bikerhood tab to find group rides or ask local pilots for advice.

### For Developers

```typescript
// Initialize real-time trip presence
const { activeUsers } = useTripPresence(tripId);

// Access AI Copilot streaming
const { streamAIItinerary } = useCopilot();

// Fetch live road conditions
const conditions = await fetchRoadTraffic(regionBounds);

```

---

## 📚 API Documentation

### Supabase Edge Functions

| Endpoint | Method | Description |
| --- | --- | --- |
| `/functions/v1/ai-copilot` | POST | Stream AI itinerary generation |
| `/functions/v1/compute-routes` | POST | Optimize map routing |
| `/functions/v1/road-scrape` | GET | Fetch live infrastructure/weather data |
| `/functions/v1/ocr-aadhaar` | POST | Secure ID document processing |
| `/functions/v1/send-sos-push` | POST | Broadcast emergency alerts |

---

## 🤝 Contributing

We welcome contributions! Please feel free to submit a Pull Request.

### Development Setup

```bash
# Fork and clone
git clone https://github.com/YOUR_USERNAME/wander-wayfarer-app.git

# Create branch
git checkout -b feature/amazing-feature

# Make changes and commit
git commit -m "Add amazing feature"

# Push and create PR
git push origin feature/amazing-feature

```

---

## 👥 Team

**Sadique Ahmed** - Project Lead & Full-Stack Developer

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](https://www.google.com/search?q=LICENSE) file for details.

---

## 🙏 Acknowledgments

* **Northeast India Community** for inspiration and regional insights.
* **Supabase** for providing robust backend infrastructure and edge compute.
* **Google Maps Platform** for powerful routing and geocoding capabilities.

---

## 📞 Contact

For questions or support:

* 📧 Email: [sadiqueahmed40@gmail.com](https://www.google.com/search?q=mailto%3Asadiqueahmed40%40gmail.com)
* 🌐 Portfolio: [https://sadique-ahmed.netlify.app/](https://sadique-ahmed.netlify.app/)
