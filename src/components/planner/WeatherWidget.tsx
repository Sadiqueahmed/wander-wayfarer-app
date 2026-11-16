/**
 * WeatherWidget — 5-day forecast using the free Open-Meteo API.
 * Takes lat/lng from waypoints and displays temperature, weather code, wind.
 */
import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { CloudSun, Droplets, Wind, Thermometer, RefreshCw, Sun, Cloud, CloudRain, CloudSnow, CloudLightning, CloudFog, Umbrella, Shirt, Snowflake, Flashlight, Glasses, Footprints, Backpack, type LucideIcon } from "lucide-react";

interface WeatherWidgetProps {
  lat: number;
  lng: number;
  locationName?: string;
}

interface DayForecast {
  date: string;
  dayName: string;
  tempMax: number;
  tempMin: number;
  weatherCode: number;
  precipProbability: number;
  windSpeed: number;
}

const WMO_CODES: Record<number, { label: string; icon: typeof Sun }> = {
  0: { label: "Clear", icon: Sun },
  1: { label: "Mainly Clear", icon: Sun },
  2: { label: "Partly Cloudy", icon: CloudSun },
  3: { label: "Overcast", icon: Cloud },
  45: { label: "Fog", icon: CloudFog },
  48: { label: "Rime Fog", icon: CloudFog },
  51: { label: "Light Drizzle", icon: CloudRain },
  53: { label: "Drizzle", icon: CloudRain },
  55: { label: "Heavy Drizzle", icon: CloudRain },
  61: { label: "Light Rain", icon: CloudRain },
  63: { label: "Rain", icon: CloudRain },
  65: { label: "Heavy Rain", icon: CloudRain },
  66: { label: "Freezing Rain", icon: CloudRain },
  67: { label: "Heavy Freezing Rain", icon: CloudRain },
  71: { label: "Light Snow", icon: CloudSnow },
  73: { label: "Snow", icon: CloudSnow },
  75: { label: "Heavy Snow", icon: CloudSnow },
  77: { label: "Snow Grains", icon: CloudSnow },
  80: { label: "Rain Showers", icon: CloudRain },
  81: { label: "Moderate Showers", icon: CloudRain },
  82: { label: "Heavy Showers", icon: CloudRain },
  85: { label: "Snow Showers", icon: CloudSnow },
  86: { label: "Heavy Snow Showers", icon: CloudSnow },
  95: { label: "Thunderstorm", icon: CloudLightning },
  96: { label: "Thunderstorm + Hail", icon: CloudLightning },
  99: { label: "Heavy T-Storm + Hail", icon: CloudLightning },
};

function getWeatherInfo(code: number) {
  return WMO_CODES[code] || { label: "Unknown", icon: Cloud };
}

interface PackingSuggestion {
  icon: LucideIcon;
  item: string;
  reason: string;
}

function getPackingSuggestions(forecast: DayForecast[]): PackingSuggestion[] {
  if (forecast.length === 0) return [];
  const suggestions: PackingSuggestion[] = [];
  const maxTemp = Math.max(...forecast.map((d) => d.tempMax));
  const minTemp = Math.min(...forecast.map((d) => d.tempMin));
  const maxPrecip = Math.max(...forecast.map((d) => d.precipProbability));
  const maxWind = Math.max(...forecast.map((d) => d.windSpeed));
  const hasSnow = forecast.some((d) => [71, 73, 75, 77, 85, 86].includes(d.weatherCode));
  const hasThunder = forecast.some((d) => [95, 96, 99].includes(d.weatherCode));
  const hasFog = forecast.some((d) => [45, 48].includes(d.weatherCode));

  if (maxPrecip > 40 || hasThunder) {
    suggestions.push({ icon: Umbrella, item: "Umbrella & Rain Jacket", reason: `${maxPrecip}% rain chance` });
  }
  if (maxTemp > 30) {
    suggestions.push({ icon: Sun, item: "Sunscreen & Hat", reason: `Up to ${maxTemp}°C expected` });
  }
  if (minTemp < 15) {
    suggestions.push({ icon: Shirt, item: "Warm Jacket & Layers", reason: `Lows of ${minTemp}°C` });
  }
  if (minTemp < 5 || hasSnow) {
    suggestions.push({ icon: Snowflake, item: "Gloves & Thermals", reason: hasSnow ? "Snowfall expected" : `${minTemp}°C — very cold` });
  }
  if (maxWind > 30) {
    suggestions.push({ icon: Wind, item: "Windbreaker", reason: `Gusts up to ${maxWind} km/h` });
  }
  if (hasFog) {
    suggestions.push({ icon: Flashlight, item: "Torch / Fog Lights", reason: "Foggy conditions ahead" });
  }
  if (maxTemp > 25 && maxPrecip < 30) {
    suggestions.push({ icon: Glasses, item: "Sunglasses", reason: "Bright & clear days" });
  }
  if (maxPrecip > 20) {
    suggestions.push({ icon: Footprints, item: "Waterproof Shoes", reason: "Wet trails likely" });
  }

  return suggestions.slice(0, 5);
}

const WeatherWidget = ({ lat, lng, locationName }: WeatherWidgetProps) => {
  const [forecast, setForecast] = useState<DayForecast[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchWeather = useCallback(async () => {
    if (!lat || !lng) return;
    setLoading(true);
    setError(null);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=temperature_2m_max,temperature_2m_min,weathercode,precipitation_probability_max,windspeed_10m_max&timezone=auto&forecast_days=5`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Weather API error");
      const data = await res.json();

      const days: DayForecast[] = data.daily.time.map((date: string, i: number) => {
        const d = new Date(date + "T00:00:00");
        return {
          date,
          dayName: i === 0 ? "Today" : d.toLocaleDateString("en-IN", { weekday: "short" }),
          tempMax: Math.round(data.daily.temperature_2m_max[i]),
          tempMin: Math.round(data.daily.temperature_2m_min[i]),
          weatherCode: data.daily.weathercode[i],
          precipProbability: data.daily.precipitation_probability_max[i] ?? 0,
          windSpeed: Math.round(data.daily.windspeed_10m_max[i]),
        };
      });
      setForecast(days);
    } catch (err) {
      console.error("Weather fetch failed:", err);
      setError("Could not load weather data.");
    } finally {
      setLoading(false);
    }
  }, [lat, lng]);

  useEffect(() => {
    fetchWeather();
  }, [fetchWeather]);

  if (!lat || !lng) return null;

  return (
    <Card className="border-border">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <CloudSun className="h-4 w-4 text-travel-info" />
            <span>5-Day Forecast</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0"
            onClick={fetchWeather}
            disabled={loading}
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </CardTitle>
        {locationName && (
          <p className="text-xs text-muted-foreground truncate">{locationName}</p>
        )}
      </CardHeader>
      <CardContent className="pt-0">
        {loading && forecast.length === 0 ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : error ? (
          <p className="text-xs text-muted-foreground text-center py-3">{error}</p>
        ) : (
          <div className="space-y-1.5">
            {forecast.map((day) => {
              const weather = getWeatherInfo(day.weatherCode);
              const WeatherIcon = weather.icon;
              return (
                <div
                  key={day.date}
                  className="flex items-center gap-2 p-2 rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <span className="text-xs font-medium w-10 flex-shrink-0 text-muted-foreground">
                    {day.dayName}
                  </span>
                  <WeatherIcon className="h-4 w-4 text-travel-info flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{weather.label}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {day.precipProbability > 20 && (
                      <span className="flex items-center gap-0.5 text-xs text-travel-info">
                        <Droplets className="h-3 w-3" />
                        {day.precipProbability}%
                      </span>
                    )}
                    <span className="flex items-center gap-0.5 text-xs text-muted-foreground">
                      <Wind className="h-3 w-3" />
                      {day.windSpeed}
                    </span>
                    <span className="text-xs font-semibold w-14 text-right">
                      {day.tempMin}° / {day.tempMax}°
                    </span>
                  </div>
                </div>
              );
            })}
            {/* Packing Suggestions */}
            {(() => {
              const suggestions = getPackingSuggestions(forecast);
              if (suggestions.length === 0) return null;
              return (
                <div className="mt-3 pt-3 border-t border-border">
                  <p className="text-xs font-semibold text-foreground mb-2 flex items-center gap-1.5">
                    <Backpack className="inline h-4 w-4 mr-1.5" aria-hidden="true" />Pack this
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestions.map((s, i) => (
                      <Badge
                        key={i}
                        variant="outline"
                        className="text-[11px] py-1 gap-1 bg-muted/50 border-border"
                        title={s.reason}
                      >
                        <s.icon className="inline h-3.5 w-3.5 mr-1.5 text-primary" aria-hidden="true" />{s.item}
                      </Badge>
                    ))}
                  </div>
                </div>
              );
            })()}
            <p className="text-[11px] text-muted-foreground text-center pt-1">
              Powered by Open-Meteo • No API key required
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default WeatherWidget;
