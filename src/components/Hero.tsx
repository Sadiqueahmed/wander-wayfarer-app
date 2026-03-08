import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Search, MapPin, Calendar, Users, Compass, Mountain, ShieldCheck } from "lucide-react";

const Hero = () => {
  const [searchData, setSearchData] = useState({
    from: "",
    to: "",
    startDate: "",
    travelers: "2"
  });

  const handleInputChange = (field: string, value: string) => {
    setSearchData((prev) => ({ ...prev, [field]: value }));
  };

  const navigate = useNavigate();

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (searchData.from) params.set("from", searchData.from);
    if (searchData.to) params.set("to", searchData.to);
    if (searchData.startDate) params.set("date", searchData.startDate);
    if (searchData.travelers) params.set("travelers", searchData.travelers);
    navigate(`/plan?${params.toString()}`);
  };

  return (
    <section className="relative min-h-[85vh] flex items-center justify-center overflow-hidden">
      {/* Northeast Modern background */}
      <div className="absolute inset-0 gradient-ne opacity-90" />
      <div className="absolute inset-0 bg-black/30" />

      {/* Subtle ethnic pattern overlay */}
      <div className="absolute inset-0 opacity-[0.07]"
      style={{
        backgroundImage: `repeating-linear-gradient(60deg, hsl(var(--forest-foreground)) 0px, hsl(var(--forest-foreground)) 1px, transparent 1px, transparent 30px),
                            repeating-linear-gradient(-60deg, hsl(var(--forest-foreground)) 0px, hsl(var(--forest-foreground)) 1px, transparent 1px, transparent 30px)`
      }} />
      

      {/* Floating circle accents */}
      <div className="absolute top-24 left-16 w-72 h-72 border border-white/10 rounded-full hidden sm:block" />
      <div className="absolute bottom-24 right-16 w-56 h-56 border border-white/10 rounded-full hidden sm:block" />
      <div className="absolute top-1/2 left-1/3 w-32 h-32 border border-white/10 rounded-full hidden md:block" />

      <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="max-w-4xl mx-auto">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 text-white/90 text-xs sm:text-sm font-medium mb-6 sm:mb-8 backdrop-blur-sm py-[6px] px-[12px] sm:px-[16px] my-[8px] sm:my-[16px]">
            <Mountain className="h-4 w-4" />
            Northeast India's Premier Travel Intelligence Platform
          </div>

          <div className="flex items-center justify-center mb-4 sm:mb-6">
            <Compass className="h-8 w-8 sm:h-10 sm:w-10 text-white mr-3 sm:mr-4 opacity-90 shrink-0" />
            <h1 className="text-3xl sm:text-5xl md:text-7xl font-bold text-white leading-tight">
              Navigate
              <span className="block text-2xl sm:text-4xl md:text-6xl mt-1 text-white/80 font-light tracking-wide">
                the Unexplored
              </span>
            </h1>
          </div>

          <p className="text-sm sm:text-lg md:text-xl text-white/85 mb-6 sm:mb-10 max-w-2xl mx-auto leading-relaxed font-light px-2">
            AI-powered trip intelligence built for Northeast India — with terrain-aware ETAs, 
            permit detection, and verified local pilots for every mountain road.
          </p>

          {/* Trust badges */}
          <div className="flex items-center justify-center gap-2 sm:gap-4 mb-6 sm:mb-8 flex-wrap px-2">
            <span className="inline-flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs text-white/80 bg-white/10 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full backdrop-blur-sm">
              <ShieldCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> ILP Permit Detection
            </span>
            <span className="inline-flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs text-white/80 bg-white/10 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full backdrop-blur-sm">
              <Mountain className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> 1.5× Mountain Buffer
            </span>
            <span className="inline-flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs text-white/80 bg-white/10 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full backdrop-blur-sm">
              <MapPin className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> Live Road Status
            </span>
          </div>

          {/* Search Card */}
          <Card className="max-w-4xl mx-auto p-4 sm:p-6 md:p-8 bg-white/97 backdrop-blur-sm shadow-2xl border-0">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center">
                  <MapPin className="h-3.5 w-3.5 mr-1.5 text-primary" /> From
                </label>
                <Input placeholder="Delhi, Kolkata, Guwahati…" value={searchData.from}
                onChange={(e) => handleInputChange("from", e.target.value)} className="h-11" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center">
                  <MapPin className="h-3.5 w-3.5 mr-1.5 text-forest" /> To
                </label>
                <Input placeholder="Tawang, Ziro, Kohima…" value={searchData.to}
                onChange={(e) => handleInputChange("to", e.target.value)} className="h-11" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center">
                  <Calendar className="h-3.5 w-3.5 mr-1.5 text-river" /> Departure
                </label>
                <Input type="date" value={searchData.startDate}
                onChange={(e) => handleInputChange("startDate", e.target.value)} className="h-11" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center">
                  <Users className="h-3.5 w-3.5 mr-1.5 text-travel-warning" /> Travellers
                </label>
                <select value={searchData.travelers} onChange={(e) => handleInputChange("travelers", e.target.value)}
                className="h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  {["1", "2", "3", "4", "5+"].map((v) => <option key={v} value={v}>{v} {v === "1" ? "Person" : "People"}</option>)}
                </select>
              </div>
            </div>
            <Button onClick={handleSearch}
            className="w-full h-12 text-base gradient-ne text-white border-0 hover:opacity-90 transition-opacity font-semibold">
              <Search className="h-5 w-5 mr-2" />
              Plan My Bespoke Itinerary
            </Button>
          </Card>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 mt-6 sm:mt-10 max-w-2xl mx-auto">
            {[
            { value: "8", label: "NE States Covered" },
            { value: "3", label: "Permit States" },
            { value: "50K+", label: "Happy Travellers" },
            { value: "24/7", label: "AI Support" }].
            map((stat) =>
            <div key={stat.label} className="text-center">
                <div className="text-2xl sm:text-3xl font-bold text-white">{stat.value}</div>
                <div className="text-white/70 text-xs sm:text-sm mt-0.5">{stat.label}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>);

};

export default Hero;