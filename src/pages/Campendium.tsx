import { useState, useEffect } from "react";
import { MAPBOX_TOKEN } from "@/config/mapbox";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import Header from "@/components/Header";
import MapCanvas from "@/components/planner/MapCanvas";
import RoutePlanner from "@/components/planner/RoutePlanner";
import DayByDay from "@/components/planner/DayByDay";
import ShareButton from "@/components/planner/ShareButton";
import ExportPdfButton from "@/components/planner/ExportPdfButton";
import { useItineraryStore } from "@/store/itineraryStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { useTrips } from "@/hooks/useTrips";
import { useToast } from "@/hooks/use-toast";
import SEO from "@/components/SEO";
import { 
  Search, 
  Filter, 
  Star, 
  MapPin, 
  Tent, 
  Car, 
  Wifi, 
  Zap, 
  Droplets,
  Trees,
  Mountain,
  Camera,
  Phone,
  Settings,
  List,
  Grid,
  Heart,
  Compass,
  Route,
  Calendar,
  Plus,
  Save,
  Share,
  Download,
  Navigation,
  Fuel,
  Utensils,
  Menu
} from "lucide-react";

/* ─── Animation presets ─── */
const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.05, duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] as const },
  }),
};

const Campendium = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { trips, createTrip } = useTrips();
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilters, setSelectedFilters] = useState<string[]>([]);
  const [activeSection, setActiveSection] = useState('explore');
  const [selectedCampground, setSelectedCampground] = useState(null);
  const [currentTrip, setCurrentTrip] = useState(null);
  const [tripWaypoints, setTripWaypoints] = useState([]);
  
  // Itinerary store
  const {
    currentItinerary,
    filters: storeFilters,
    updateWaypoints,
    updateRouteData,
    updateDays,
    updateFilters,
    saveItinerary,
    createNewItinerary,
    updateShareSettings
  } = useItineraryStore();

  // Mapbox token passed to PDF export for static map generation
  const mapboxToken = MAPBOX_TOKEN;

  // Initialize new itinerary when route planner is accessed
  useEffect(() => {
    if (activeSection === 'route-planner' && !currentItinerary) {
      createNewItinerary();
    }
  }, [activeSection, currentItinerary, createNewItinerary]);

  const campgrounds = [
    {
      id: 1,
      name: "Rishikesh River Camp",
      location: "Rishikesh, Uttarakhand",
      rating: 4.8,
      reviews: 156,
      price: "₹2,500/night",
      image: "/placeholder.svg",
      amenities: ["wifi", "power", "water", "restrooms"],
      type: "RV Park",
      coordinates: [78.2676, 30.0869]
    },
    {
      id: 2,
      name: "Spiti Valley Base Camp",
      location: "Spiti Valley, Himachal Pradesh",
      rating: 4.9,
      reviews: 89,
      price: "₹1,800/night",
      image: "/placeholder.svg",
      amenities: ["mountain-view", "photography", "trekking"],
      type: "Wilderness",
      coordinates: [78.0322, 32.2466]
    },
    {
      id: 3,
      name: "Kaziranga Eco Camp",
      location: "Kaziranga, Assam",
      rating: 4.7,
      reviews: 234,
      price: "₹3,200/night",
      image: "/placeholder.svg",
      amenities: ["wildlife", "nature", "guided-tours"],
      type: "National Park",
      coordinates: [93.3712, 26.5775]
    }
  ];

  const filters = [
    { label: "RV Parks", value: "rv-parks", icon: Car },
    { label: "Tent Camping", value: "tent-camping", icon: Tent },
    { label: "National Parks", value: "national-parks", icon: Trees },
    { label: "Mountain Views", value: "mountain-views", icon: Mountain },
    { label: "WiFi Available", value: "wifi", icon: Wifi },
    { label: "Electric Hookup", value: "electric", icon: Zap },
    { label: "Water Access", value: "water", icon: Droplets },
    { label: "Photography", value: "photography", icon: Camera }
  ];

  const amenityIcons = {
    wifi: Wifi,
    power: Zap,
    water: Droplets,
    restrooms: MapPin,
    "mountain-view": Mountain,
    photography: Camera,
    trekking: Mountain,
    wildlife: Trees,
    nature: Trees,
    "guided-tours": MapPin
  };

  const toggleFilter = (filterValue: string) => {
    setSelectedFilters(prev => 
      prev.includes(filterValue) 
        ? prev.filter(f => f !== filterValue)
        : [...prev, filterValue]
    );
  };

  const sidebarItems = [
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'route-planner', label: 'Route Planner', icon: Route },
    { id: 'itinerary', label: 'Itinerary', icon: Calendar },
    { id: 'my-trips', label: 'My Trips', icon: List },
    { id: 'start-trip', label: 'Start Trip', icon: Plus }
  ];

  const startNewTrip = async () => {
    try {
      const newTrip = await createTrip({
        title: "New Camping Trip",
        start_location: "",
        end_location: "",
        travelers: 2,
        status: 'draft'
      });
      
      setCurrentTrip(newTrip);
      setActiveSection('itinerary');
      toast({
        title: "Trip Started!",
        description: "Begin planning your camping adventure",
      });
    } catch (error) {
      console.error('Error starting trip:', error);
    }
  };

  const addStopToTrip = (campground: any) => {
    if (!currentTrip) {
      startNewTrip();
      return;
    }

    const newWaypoint = {
      name: campground.name,
      description: campground.location,
      coordinates: campground.coordinates,
      stop_order: tripWaypoints.length,
      waypoint_type: 'destination',
      estimated_cost: campground.price
    };

    setTripWaypoints(prev => [...prev, newWaypoint]);
    toast({
      title: "Stop Added!",
      description: `${campground.name} added to your trip`,
    });
  };

  const filteredCampgrounds = campgrounds.filter(campground => {
    const matchesSearch = campground.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         campground.location.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  const renderSidebarContent = () => {
    switch (activeSection) {
      case 'explore':
        return (
          <div className="p-5 space-y-5">
            <motion.div initial="hidden" animate="visible" variants={{ visible: { transition: { staggerChildren: 0.05 } } }}>
              <motion.h2
                variants={fadeUp}
                className="text-lg font-bold mb-1"
                style={{ fontFamily: "'DM Serif Display', serif", color: "hsl(35, 25%, 18%)" }}
              >
                Explore Campgrounds
              </motion.h2>

              {/* Search */}
              <motion.div variants={fadeUp} className="relative mt-3">
                <Search
                  className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4"
                  style={{ color: "hsl(35, 15%, 55%)" }}
                />
                <Input
                  placeholder="Search campgrounds..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 rounded-xl border-0 h-10"
                  style={{ background: "hsl(35, 20%, 95%)", color: "hsl(35, 20%, 20%)" }}
                />
              </motion.div>

              {/* View Controls */}
              <motion.div variants={fadeUp} className="flex items-center justify-between mt-4">
                <div className="flex gap-1.5 p-1 rounded-lg" style={{ background: "hsl(35, 20%, 94%)" }}>
                  <button
                    onClick={() => setViewMode('map')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-200"
                    style={{
                      background: viewMode === 'map' ? "#fff" : "transparent",
                      color: viewMode === 'map' ? "hsl(35, 25%, 18%)" : "hsl(35, 15%, 50%)",
                      boxShadow: viewMode === 'map' ? "0 1px 3px hsla(35, 20%, 40%, 0.1)" : "none",
                    }}
                  >
                    <MapPin className="h-3.5 w-3.5" /> Map
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-200"
                    style={{
                      background: viewMode === 'list' ? "#fff" : "transparent",
                      color: viewMode === 'list' ? "hsl(35, 25%, 18%)" : "hsl(35, 15%, 50%)",
                      boxShadow: viewMode === 'list' ? "0 1px 3px hsla(35, 20%, 40%, 0.1)" : "none",
                    }}
                  >
                    <List className="h-3.5 w-3.5" /> List
                  </button>
                </div>
              </motion.div>

              {/* Filters */}
              <motion.div variants={fadeUp} className="mt-4">
                <h3 className="font-semibold text-sm mb-2.5" style={{ color: "hsl(35, 20%, 30%)" }}>Filters</h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {filters.map((filter) => {
                    const Icon = filter.icon;
                    const isSelected = selectedFilters.includes(filter.value);
                    return (
                      <button
                        key={filter.value}
                        onClick={() => toggleFilter(filter.value)}
                        className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-all duration-200"
                        style={{
                          background: isSelected
                            ? "linear-gradient(135deg, hsl(145, 50%, 38%), hsl(155, 45%, 32%))"
                            : "hsl(35, 20%, 95%)",
                          color: isSelected ? "#fff" : "hsl(35, 15%, 40%)",
                          boxShadow: isSelected ? "0 2px 8px hsla(145, 50%, 38%, 0.25)" : "none",
                        }}
                      >
                        <Icon className="h-3 w-3" />
                        {filter.label}
                      </button>
                    );
                  })}
                </div>
              </motion.div>

              {/* Campground List */}
              <motion.div variants={fadeUp} className="space-y-2.5 mt-4">
                <h3 className="font-semibold text-sm" style={{ color: "hsl(35, 20%, 30%)" }}>
                  Campgrounds ({filteredCampgrounds.length})
                </h3>
                <AnimatePresence>
                  {filteredCampgrounds.map((campground, i) => (
                    <motion.div
                      key={campground.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -12 }}
                      transition={{ delay: i * 0.05, duration: 0.35 }}
                    >
                      <div
                        className="rounded-xl p-3 cursor-pointer transition-all duration-200"
                        style={{
                          background: "#fff",
                          border: "1px solid hsl(35, 20%, 92%)",
                          boxShadow: "0 1px 4px hsla(35, 20%, 40%, 0.05)",
                        }}
                        onClick={() => setSelectedCampground(campground)}
                        onMouseEnter={(e) => {
                          (e.currentTarget as HTMLElement).style.boxShadow = "0 4px 16px hsla(35, 20%, 40%, 0.12)";
                          (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)";
                        }}
                        onMouseLeave={(e) => {
                          (e.currentTarget as HTMLElement).style.boxShadow = "0 1px 4px hsla(35, 20%, 40%, 0.05)";
                          (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
                        }}
                      >
                        <div className="flex gap-3">
                          <div
                            className="w-14 h-14 rounded-lg flex-shrink-0 flex items-center justify-center"
                            style={{ background: "hsl(35, 20%, 94%)" }}
                          >
                            <Tent className="h-6 w-6" style={{ color: "hsl(145, 40%, 40%)" }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between">
                              <div>
                                <h4 className="font-semibold text-sm truncate" style={{ color: "hsl(35, 25%, 18%)" }}>
                                  {campground.name}
                                </h4>
                                <p className="text-xs" style={{ color: "hsl(35, 15%, 50%)" }}>{campground.location}</p>
                              </div>
                              <button
                                className="p-1.5 rounded-lg transition-colors"
                                style={{ background: "hsl(35, 20%, 95%)" }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  addStopToTrip(campground);
                                }}
                              >
                                <Plus className="h-3.5 w-3.5" style={{ color: "hsl(145, 45%, 38%)" }} />
                              </button>
                            </div>
                            
                            <div className="flex items-center gap-1 my-1">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              <span className="text-xs font-medium" style={{ color: "hsl(35, 25%, 25%)" }}>
                                {campground.rating}
                              </span>
                              <span className="text-xs" style={{ color: "hsl(35, 15%, 55%)" }}>
                                ({campground.reviews})
                              </span>
                            </div>
                            
                            <div className="flex items-center justify-between">
                              <span
                                className="text-xs px-2 py-0.5 rounded-md font-medium"
                                style={{
                                  background: "hsl(145, 35%, 92%)",
                                  color: "hsl(145, 45%, 32%)",
                                }}
                              >
                                {campground.type}
                              </span>
                              <span className="text-sm font-bold" style={{ color: "hsl(38, 75%, 45%)" }}>
                                {campground.price}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            </motion.div>
          </div>
        );

      case 'route-planner':
        return (
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2
                className="text-lg font-bold"
                style={{ fontFamily: "'DM Serif Display', serif", color: "hsl(35, 25%, 18%)" }}
              >
                Route Planner
              </h2>
              <div className="flex gap-2">
                {currentItinerary && (
                  <ShareButton 
                    itinerary={currentItinerary}
                    onShare={async (shareData) => {
                      updateShareSettings(shareData.isPublic, shareData.shareSlug);
                    }}
                  />
                )}
                {currentItinerary && (
                  <ExportPdfButton 
                    itinerary={currentItinerary}
                    mapboxToken={mapboxToken}
                  />
                )}
              </div>
            </div>
            
            <RoutePlanner 
              onRouteChange={(waypoints, routeData) => {
                updateWaypoints(waypoints);
                updateRouteData(routeData);
              }}
            />
            
            <Button 
              onClick={saveItinerary}
              className="w-full h-11 rounded-xl font-semibold border-0"
              style={{
                background: "linear-gradient(135deg, hsl(145, 50%, 38%), hsl(155, 45%, 32%))",
                color: "#fff",
                boxShadow: "0 4px 14px hsla(145, 50%, 38%, 0.3)",
              }}
              disabled={!currentItinerary?.waypoints?.length}
            >
              <Save className="h-4 w-4 mr-2" />
              Save Route
            </Button>
          </div>
        );

      case 'itinerary':
        return (
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2
                className="text-lg font-bold"
                style={{ fontFamily: "'DM Serif Display', serif", color: "hsl(35, 25%, 18%)" }}
              >
                Day-by-Day Itinerary
              </h2>
              <div className="flex gap-2">
                {currentItinerary && (
                  <ShareButton 
                    itinerary={currentItinerary}
                    onShare={async (shareData) => {
                      updateShareSettings(shareData.isPublic, shareData.shareSlug);
                    }}
                  />
                )}
                {currentItinerary && (
                  <ExportPdfButton 
                    itinerary={currentItinerary}
                    mapboxToken={mapboxToken}
                  />
                )}
              </div>
            </div>

            {currentItinerary && currentItinerary.waypoints.length > 1 ? (
              <DayByDay
                waypoints={currentItinerary.waypoints}
                routeData={currentItinerary.routeData}
                onDaysChange={updateDays}
              />
            ) : (
              <motion.div
                className="text-center py-10 rounded-xl"
                style={{ background: "hsl(35, 20%, 97%)" }}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4 }}
              >
                <div
                  className="w-14 h-14 rounded-xl flex items-center justify-center mx-auto mb-4"
                  style={{ background: "hsla(38, 80%, 55%, 0.1)" }}
                >
                  <Calendar className="h-7 w-7" style={{ color: "hsl(38, 75%, 48%)" }} />
                </div>
                <p className="text-sm mb-4" style={{ color: "hsl(35, 15%, 50%)" }}>
                  No route planned yet. Create a route first to generate your itinerary.
                </p>
                <Button
                  onClick={() => setActiveSection('route-planner')}
                  className="h-10 rounded-xl font-medium border-0"
                  style={{
                    background: "linear-gradient(135deg, hsl(38, 85%, 52%), hsl(25, 80%, 48%))",
                    color: "#fff",
                  }}
                >
                  Plan Route
                </Button>
              </motion.div>
            )}
          </div>
        );

      case 'my-trips':
        return (
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2
                className="text-lg font-bold"
                style={{ fontFamily: "'DM Serif Display', serif", color: "hsl(35, 25%, 18%)" }}
              >
                My Trips
              </h2>
              <Button
                size="sm"
                onClick={() => navigate('/plan-trip')}
                className="rounded-lg font-medium border-0 text-xs"
                style={{
                  background: "linear-gradient(135deg, hsl(38, 85%, 52%), hsl(25, 80%, 48%))",
                  color: "#fff",
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Plan New
              </Button>
            </div>

            <div className="space-y-2.5">
              {trips.length === 0 ? (
                <motion.div
                  className="text-center py-10 rounded-xl"
                  style={{ background: "hsl(35, 20%, 97%)" }}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4 }}
                >
                  <div
                    className="w-14 h-14 rounded-xl flex items-center justify-center mx-auto mb-4"
                    style={{ background: "hsla(145, 50%, 38%, 0.1)" }}
                  >
                    <Route className="h-7 w-7" style={{ color: "hsl(145, 45%, 38%)" }} />
                  </div>
                  <p className="text-sm mb-4" style={{ color: "hsl(35, 15%, 50%)" }}>No saved trips yet</p>
                  <Button
                    onClick={() => navigate('/plan-trip')}
                    variant="outline"
                    className="rounded-xl font-medium"
                    style={{ borderColor: "hsl(35, 20%, 85%)", color: "hsl(35, 20%, 30%)" }}
                  >
                    Create Your First Trip
                  </Button>
                </motion.div>
              ) : (
                trips.map((trip, i) => (
                  <motion.div
                    key={trip.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05, duration: 0.35 }}
                  >
                    <div
                      className="rounded-xl p-3.5 cursor-pointer transition-all duration-200"
                      style={{
                        background: "#fff",
                        border: "1px solid hsl(35, 20%, 92%)",
                        boxShadow: "0 1px 4px hsla(35, 20%, 40%, 0.05)",
                      }}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-semibold text-sm" style={{ color: "hsl(35, 25%, 18%)" }}>
                            {trip.title}
                          </h4>
                          <p className="text-xs mt-0.5" style={{ color: "hsl(35, 15%, 50%)" }}>
                            {trip.start_location} → {trip.end_location}
                          </p>
                          <p className="text-xs mt-0.5" style={{ color: "hsl(35, 15%, 60%)" }}>
                            Created: {new Date(trip.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <span
                          className="text-xs px-2 py-0.5 rounded-md font-medium"
                          style={{
                            background: trip.status === 'completed'
                              ? "hsl(145, 35%, 92%)"
                              : "hsl(35, 20%, 94%)",
                            color: trip.status === 'completed'
                              ? "hsl(145, 45%, 32%)"
                              : "hsl(35, 15%, 45%)",
                          }}
                        >
                          {trip.status}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </div>
        );

      default:
        return (
          <div className="p-5">
            <h2
              className="text-lg font-bold mb-4"
              style={{ fontFamily: "'DM Serif Display', serif", color: "hsl(35, 25%, 18%)" }}
            >
              {activeSection}
            </h2>
            <p style={{ color: "hsl(35, 15%, 50%)" }}>Content for {activeSection} section</p>
          </div>
        );
    }
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen w-full" style={{ background: "#FAF7F2" }}>
        <SEO
          title="Campendium — Campsite & Route Planner for Northeast India"
          description="Plan your Northeast India camping route: explore campsites, biker pit stops, and overlanding routes with a split-screen map and itinerary."
        />
        <Header />
        
        <div className="flex min-h-[calc(100vh-4rem)] lg:h-[calc(100vh-4rem)]">
          {/* Enhanced Sidebar */}
          <Sidebar className="w-48">
            <SidebarContent style={{ background: "hsl(35, 20%, 97%)" }}>
              <SidebarGroup>
                <SidebarGroupLabel className="px-4 py-3">
                  <div className="flex items-center justify-between w-full">
                    <span
                      className="font-bold text-sm"
                      style={{
                        fontFamily: "'DM Serif Display', serif",
                        color: "hsl(35, 25%, 18%)",
                      }}
                    >
                      Campendium
                    </span>
                    <SidebarTrigger />
                  </div>
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu className="px-2 space-y-0.5">
                    {sidebarItems.map((item) => {
                      const isActive = activeSection === item.id;
                      return (
                        <SidebarMenuItem key={item.id}>
                          <SidebarMenuButton asChild>
                            <button 
                              onClick={() => {
                                if (item.id === 'start-trip') {
                                  startNewTrip();
                                } else {
                                  setActiveSection(item.id);
                                }
                              }}
                              className="flex items-center w-full rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200"
                              style={{
                                background: isActive
                                  ? "linear-gradient(135deg, hsla(145, 50%, 38%, 0.1), hsla(155, 45%, 32%, 0.06))"
                                  : "transparent",
                                color: isActive ? "hsl(145, 50%, 32%)" : "hsl(35, 15%, 45%)",
                                borderLeft: isActive ? "3px solid hsl(145, 50%, 38%)" : "3px solid transparent",
                              }}
                            >
                              <item.icon className="h-4 w-4 mr-3" />
                              {item.label}
                            </button>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>
          </Sidebar>

          {/* Content Area */}
          <div className="flex flex-1 min-w-0 flex-col lg:flex-row">
            {/* Dynamic Sidebar Content */}
            <div
              className="w-full min-w-0 max-h-[48vh] overflow-y-auto border-b bg-background lg:max-h-none lg:w-96 lg:border-b-0 lg:border-r"
              style={{
                background: "#FAF7F2",
                borderColor: "hsl(35, 20%, 90%)",
              }}
            >
              {renderSidebarContent()}
            </div>

            {/* Map Area */}
            <div className="relative min-h-[55vh] flex-1 min-w-0 lg:min-h-[400px]">
              {activeSection === 'route-planner' ? (
                <MapCanvas
                  waypoints={currentItinerary?.waypoints || []}
                  routeData={currentItinerary?.routeData || {}}
                  onWaypointDrag={(waypointId, lat, lng) => {
                    const updatedWaypoints = (currentItinerary?.waypoints || []).map(wp =>
                      wp.id === waypointId ? { ...wp, lat, lng } : wp
                    );
                    updateWaypoints(updatedWaypoints);
                  }}
                  showPOIs={true}
                  poiFilters={storeFilters}
                  className="h-full"
                />
              ) : (
                <MapCanvas
                  waypoints={[]}
                  routeData={{}}
                  className="h-full"
                />
              )}
              
              {/* Map Overlay Controls */}
              {selectedCampground && (
                <motion.div
                  className="absolute bottom-4 left-4 right-4 z-10"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
                >
                  <div
                    className="rounded-xl p-4"
                    style={{
                      background: "rgba(250, 247, 242, 0.95)",
                      backdropFilter: "blur(16px) saturate(1.6)",
                      WebkitBackdropFilter: "blur(16px) saturate(1.6)",
                      boxShadow: "0 8px 32px hsla(35, 30%, 30%, 0.15), 0 1px 4px hsla(35, 20%, 40%, 0.08)",
                      border: "1px solid hsla(35, 20%, 80%, 0.5)",
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <h3 className="font-bold" style={{ color: "hsl(35, 25%, 18%)" }}>
                          {selectedCampground.name}
                        </h3>
                        <p className="text-sm" style={{ color: "hsl(35, 15%, 50%)" }}>
                          {selectedCampground.location}
                        </p>
                        <div className="flex items-center gap-4 mt-2">
                          <div className="flex items-center gap-1">
                            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                            <span className="text-sm font-medium" style={{ color: "hsl(35, 25%, 25%)" }}>
                              {selectedCampground.rating}
                            </span>
                          </div>
                          <span className="text-sm font-bold" style={{ color: "hsl(38, 75%, 45%)" }}>
                            {selectedCampground.price}
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-lg"
                          style={{ borderColor: "hsl(35, 20%, 85%)", color: "hsl(35, 20%, 30%)" }}
                        >
                          <Phone className="h-4 w-4 mr-1" />
                          Call
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-lg"
                          style={{ borderColor: "hsl(35, 20%, 85%)", color: "hsl(35, 20%, 30%)" }}
                        >
                          <Navigation className="h-4 w-4 mr-1" />
                          Directions
                        </Button>
                        <Button
                          size="sm"
                          className="rounded-lg font-semibold border-0"
                          style={{
                            background: "linear-gradient(135deg, hsl(145, 50%, 38%), hsl(155, 45%, 32%))",
                            color: "#fff",
                            boxShadow: "0 3px 10px hsla(145, 50%, 38%, 0.3)",
                          }}
                          onClick={() => addStopToTrip(selectedCampground)}
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Add to Trip
                        </Button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default Campendium;