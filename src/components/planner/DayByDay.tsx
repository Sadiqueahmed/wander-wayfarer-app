import React, { useState, useEffect, useCallback, useRef } from 'react';
import { hoursMinutes, isHillRoute, ridingMinutes } from '@/lib/planner/ridingTime';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { 
  Clock, 
  MapPin, 
  Navigation, 
  DollarSign, 
  Plus, 
  GripVertical,
  Trash2,
  Calendar,
  Bed,
  Camera,
  Edit,
  Save,
  X,
  Fuel,
  Coffee
} from 'lucide-react';
import type { DayItem, DayPlan } from '@/types';
import { estimateDayCost } from '@/lib/planner/estimateDayCost';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';

// Shared with the planner state, the AI importer and the Co-Pilot day split.

interface Waypoint {
  id: string;
  name: string;
  lat: number;
  lng: number;
  type: 'start' | 'end' | 'waypoint';
}

interface RouteData {
  distance?: number;
  duration?: number;
  steps?: any[];
}

interface DayByDayProps {
  waypoints: Waypoint[];
  routeData: RouteData;
  onDaysChange?: (days: DayPlan[]) => void;
  /** Days imported from the AI plan — when set, they replace the auto-generated days. */
  importedDays?: DayPlan[] | null;
}

const DayByDay: React.FC<DayByDayProps> = ({ waypoints, routeData, onDaysChange, importedDays }) => {
  const [days, setDays] = useState<DayPlan[]>([]);
  const [editingItem, setEditingItem] = useState<string | null>(null);

  // Fingerprint of the stops, so an imported plan (a template or the AI's days)
  // is kept until the rider changes the stops. Not the road distance: a
  // template is imported before the route has drawn.
  const inputsFingerprint = JSON.stringify(waypoints.map((wp) => [wp.name, wp.lat, wp.lng]));
  const importedFingerprintRef = useRef<string>('');

  useEffect(() => {
    if (importedDays && importedDays.length > 0) {
      setDays(importedDays);
      importedFingerprintRef.current = inputsFingerprint;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importedDays]);

  // Auto-generate days from route data
  useEffect(() => {
    if (importedFingerprintRef.current === inputsFingerprint) {
      return;
    }
    if (!routeData.distance || waypoints.length < 2) {
      return;
    }

    const validWaypoints = waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);
    
    if (validWaypoints.length < 2) {
      return;
    }

    const newDays: DayPlan[] = [];
    const totalDistance = routeData.distance;
    const avgDailyDistance = 400; // km per day
    const numDays = Math.max(1, Math.ceil(totalDistance / avgDailyDistance));

    for (let i = 0; i < numDays; i++) {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() + i);
      
      const dayDistance = i === numDays - 1 
        ? totalDistance - (i * avgDailyDistance)
        : avgDailyDistance;
      
      // Riding time, with the same hill buffer as the trip summary.
      const dayDuration = (dayDistance / totalDistance) * ridingMinutes(routeData.duration || 0, isHillRoute(waypoints));
      
      const dayItems: DayItem[] = [];

      // Add route leg for the day
      const fromWaypoint = i < validWaypoints.length ? validWaypoints[i] : validWaypoints[validWaypoints.length - 1];
      const toWaypoint = i + 1 < validWaypoints.length ? validWaypoints[i + 1] : null;
      
      if (toWaypoint) {
        dayItems.push({
          id: `leg-${i}`,
          type: 'leg',
          title: `${fromWaypoint?.name || 'Start'} to ${toWaypoint?.name || 'Next Stop'}`,
          details: `Drive ${dayDistance.toFixed(0)} km`,
          time: hoursMinutes(dayDuration),
          distanceKm: dayDistance,
          durationMin: dayDuration,
          lat: toWaypoint.lat,
          lng: toWaypoint.lng
        });
      }

      // Add arrival at destination
      const destinationWaypoint = i + 1 < validWaypoints.length ? validWaypoints[i + 1] : validWaypoints[validWaypoints.length - 1];
      
      dayItems.push({
        id: `arrival-${i}`,
        type: 'poi',
        title: `Explore ${destinationWaypoint?.name || 'Destination'}`,
        details: 'Visit local attractions and landmarks',
        time: '2-3 hours',
        lat: destinationWaypoint.lat,
        lng: destinationWaypoint.lng
      });

      // Add lodging suggestion
      dayItems.push({
        id: `lodging-${i}`,
        type: 'lodging',
        title: 'Find accommodation',
        details: 'Hotel or guesthouse',
        cost: '₹2,000 - ₹4,000'
      });

      newDays.push({
        id: `day-${i}`,
        date: startDate.toISOString().split('T')[0],
        items: dayItems,
        summary: {
          distanceKm: dayDistance,
          durationMin: dayDuration,
          estimatedCost: estimateDayCost(dayDistance)
        }
      });
    }

    setDays(newDays);
  }, [waypoints, routeData]);

  // Auto-fetch nearby POIs (fuel, food, lodging) for each day's destination
  const poiFetchedRef = useRef<string>('');
  useEffect(() => {
    if (days.length === 0) return;
    // Build a fingerprint to avoid re-fetching
    const fp = days.map(d => d.id).join(',');
    if (poiFetchedRef.current === fp) return;
    poiFetchedRef.current = fp;

    const fetchPOIs = async () => {
      const validWaypoints = waypoints.filter(wp => wp.lat !== 0 && wp.lng !== 0);
      if (validWaypoints.length < 2) return;

      const updatedDays = [...days];
      let changed = false;

      for (let i = 0; i < updatedDays.length; i++) {
        const day = updatedDays[i];
        // Skip if POIs already added
        if (day.items.some(it => it.type === 'fuel' || it.type === 'food')) continue;

        // Use the destination waypoint for this day
        const wp = (i + 1 < validWaypoints.length) ? validWaypoints[i + 1] : validWaypoints[validWaypoints.length - 1];
        if (!wp?.lat || !wp?.lng) continue;

        try {
          const poiTypes = [
            { type: 'gas_station', itemType: 'fuel' as const, label: 'Fuel Station' },
            { type: 'restaurant', itemType: 'food' as const, label: 'Restaurant' },
            { type: 'lodging', itemType: 'lodging' as const, label: 'Hotel/Stay' },
          ];

          for (const pt of poiTypes) {
            try {
              const { data } = await supabase.functions.invoke('places-nearby', {
                body: { location: `${wp.lat},${wp.lng}`, radius: '5000', type: pt.type }
              });

              if (data?.results?.length > 0) {
                // Take top 1-2 results
                const topResults = data.results.slice(0, pt.itemType === 'lodging' ? 1 : 2);
                topResults.forEach((place: any, pi: number) => {
                  const existsAlready = day.items.some(it => it.title === place.name);
                  if (!existsAlready) {
                    day.items.push({
                      id: `${pt.itemType}-auto-${i}-${pi}`,
                      type: pt.itemType,
                      title: place.name,
                      details: place.vicinity || place.formatted_address || '',
                      lat: place.geometry?.location?.lat,
                      lng: place.geometry?.location?.lng,
                      cost: place.price_level ? `₹${'₹'.repeat(place.price_level)}` : undefined,
                    });
                    changed = true;
                  }
                });
              }
            } catch { /* ignore individual POI fetch failures */ }
          }
        } catch { /* ignore day-level failures */ }
      }

      if (changed) {
        setDays(updatedDays);
      }
    };

    fetchPOIs();
  }, [days, waypoints]);

  // Notify parent of changes
  useEffect(() => {
    if (onDaysChange) {
      onDaysChange(days);
    }
  }, [days, onDaysChange]);

  const addItemToDay = (dayId: string, type: DayItem['type']) => {
    const newItem: DayItem = {
      id: `${type}-${Date.now()}`,
      type,
      title: '',
      details: '',
      time: ''
    };

    setDays(prev => prev.map(day => 
      day.id === dayId 
        ? { ...day, items: [...day.items, newItem] }
        : day
    ));

    setEditingItem(newItem.id);
  };

  const updateItem = (dayId: string, itemId: string, updates: Partial<DayItem>) => {
    setDays(prev => prev.map(day => 
      day.id === dayId 
        ? {
            ...day,
            items: day.items.map(item => 
              item.id === itemId ? { ...item, ...updates } : item
            )
          }
        : day
    ));
  };

  const removeItem = (dayId: string, itemId: string) => {
    setDays(prev => prev.map(day => 
      day.id === dayId 
        ? { ...day, items: day.items.filter(item => item.id !== itemId) }
        : day
    ));
  };

  const handleDragEnd = (result: any) => {
    if (!result.destination) return;

    const sourceDayId = result.source.droppableId;
    const destDayId = result.destination.droppableId;
    const sourceIndex = result.source.index;
    const destIndex = result.destination.index;

    if (sourceDayId === destDayId) {
      // Reorder within same day
      setDays(prev => prev.map(day => {
        if (day.id === sourceDayId) {
          const newItems = Array.from(day.items);
          const [removed] = newItems.splice(sourceIndex, 1);
          newItems.splice(destIndex, 0, removed);
          return { ...day, items: newItems };
        }
        return day;
      }));
    } else {
      // Move between days
      setDays(prev => {
        const newDays = prev.map(day => ({ ...day, items: [...day.items] }));
        const sourceDay = newDays.find(d => d.id === sourceDayId)!;
        const destDay = newDays.find(d => d.id === destDayId)!;
        
        const [movedItem] = sourceDay.items.splice(sourceIndex, 1);
        destDay.items.splice(destIndex, 0, movedItem);
        
        return newDays;
      });
    }
  };

  const splitDay = (dayId: string) => {
    const dayIndex = days.findIndex(d => d.id === dayId);
    if (dayIndex === -1) return;

    const day = days[dayIndex];
    const midPoint = Math.floor(day.items.length / 2);
    
    const firstHalf = {
      ...day,
      id: `${day.id}-a`,
      items: day.items.slice(0, midPoint),
      summary: {
        ...day.summary,
        distanceKm: day.summary.distanceKm / 2,
        durationMin: day.summary.durationMin / 2,
        estimatedCost: estimateDayCost(day.summary.distanceKm / 2)
      }
    };

    const secondHalf = {
      ...day,
      id: `${day.id}-b`,
      date: new Date(new Date(day.date!).getTime() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      items: day.items.slice(midPoint),
      summary: {
        ...day.summary,
        distanceKm: day.summary.distanceKm / 2,
        durationMin: day.summary.durationMin / 2,
        estimatedCost: estimateDayCost(day.summary.distanceKm / 2)
      }
    };

    const newDays = [...days];
    newDays.splice(dayIndex, 1, firstHalf, secondHalf);
    setDays(newDays);
  };

  const mergeDays = (dayId: string) => {
    const dayIndex = days.findIndex(d => d.id === dayId);
    if (dayIndex === -1 || dayIndex === days.length - 1) return;

    const currentDay = days[dayIndex];
    const nextDay = days[dayIndex + 1];
    
    const mergedDay = {
      ...currentDay,
      items: [...currentDay.items, ...nextDay.items],
      summary: {
        distanceKm: currentDay.summary.distanceKm + nextDay.summary.distanceKm,
        durationMin: currentDay.summary.durationMin + nextDay.summary.durationMin,
        estimatedCost: estimateDayCost(currentDay.summary.distanceKm + nextDay.summary.distanceKm)
      }
    };

    const newDays = [...days];
    newDays.splice(dayIndex, 2, mergedDay);
    setDays(newDays);
  };

  const getItemIcon = (type: DayItem['type']) => {
    switch (type) {
      case 'leg': return Navigation;
      case 'poi': return MapPin;
      case 'note': return Edit;
      case 'lodging': return Bed;
      case 'photo': return Camera;
      case 'fuel': return Fuel;
      case 'food': return Coffee;
      default: return Clock;
    }
  };

  const getItemColor = (type: DayItem['type']) => {
    switch (type) {
      case 'leg': return 'text-river';
      case 'poi': return 'text-safe';
      case 'note': return 'text-muted-foreground';
      case 'lodging': return 'text-river';
      case 'photo': return 'text-clay';
      case 'fuel': return 'text-primary';
      case 'food': return 'text-primary';
      default: return 'text-muted-foreground';
    }
  };

  if (days.length === 0) {
    return (
      <Card className="p-12">
        <div className="text-center space-y-4">
          <MapPin className="h-16 w-16 mx-auto text-muted-foreground opacity-50" />
          <div>
            <h3 className="text-lg font-semibold mb-2">No Itinerary Yet</h3>
            <p className="text-muted-foreground">
              Plan your route first, and we'll automatically generate a day-by-day itinerary for you.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
            Day-by-Day Itinerary
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Your personalized travel schedule
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <Badge variant="outline" className="gap-1 whitespace-nowrap">
            <Calendar className="h-3 w-3" />
            {days.length} {days.length === 1 ? 'day' : 'days'}
          </Badge>
          <Badge variant="outline" className="gap-1 whitespace-nowrap">
            <Navigation className="h-3 w-3" />
            {days.reduce((acc, day) => acc + day.summary.distanceKm, 0).toFixed(0)} km
          </Badge>
          <Badge variant="outline" className="gap-1 whitespace-nowrap">
            <DollarSign className="h-3 w-3" />
            approx. ₹{days.reduce((acc, day) => acc + day.summary.estimatedCost, 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </Badge>
        </div>
      </div>

      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="space-y-6">
          {days.map((day, dayIndex) => (
            <Card key={day.id} className="overflow-hidden border-l-4 border-l-primary/30 hover:border-l-primary transition-colors animate-fade-in">
              <CardHeader className="pb-3 bg-gradient-to-r from-primary/5 to-transparent">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-3">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Calendar className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-lg flex items-center gap-2">
                        Day {dayIndex + 1}
                        {day.date && (
                          <span className="text-sm font-normal text-muted-foreground whitespace-nowrap">
                            • {new Date(day.date).toLocaleDateString('en-US', { 
                              weekday: 'short', 
                              month: 'short', 
                              day: 'numeric' 
                            })}
                          </span>
                        )}
                      </CardTitle>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => splitDay(day.id)}
                      className="text-xs"
                    >
                      Split Day
                    </Button>
                    {dayIndex < days.length - 1 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => mergeDays(day.id)}
                        className="text-xs"
                      >
                        Merge
                      </Button>
                    )}
                  </div>
                </div>

                {/* Day Summary Stats */}
                <div className="flex flex-wrap items-center gap-2 mt-3 text-sm">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-background rounded-full">
                    <Navigation className="h-4 w-4 text-river" />
                    <span className="font-medium">{day.summary.distanceKm.toFixed(0)}</span>
                    <span className="text-muted-foreground">km</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-background rounded-full">
                    <Clock className="h-4 w-4 text-primary" />
                    <span className="font-medium">{hoursMinutes(day.summary.durationMin)}</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-background rounded-full">
                    <DollarSign className="h-4 w-4 text-safe" />
                    <span className="font-medium" title="Approximate: fuel at about ₹4/km plus stay and food">approx. ₹{day.summary.estimatedCost.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-4">
                <Droppable droppableId={day.id}>
                  {(provided) => (
                    <div
                      {...provided.droppableProps}
                      ref={provided.innerRef}
                      className="space-y-3"
                    >
                      {day.items.map((item, index) => (
                        <Draggable key={item.id} draggableId={item.id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              className={`group relative pl-7 ${
                                snapshot.isDragging ? 'z-50' : ''
                              }`}
                            >
                              {/* Timeline connector */}
                              {index < day.items.length - 1 && (
                                <div className="absolute left-2.5 top-8 h-full w-0.5 bg-border" />
                              )}
                              
                              {/* Timeline dot */}
                              <div className="absolute left-0 top-2 h-5 w-5 rounded-full border-2 border-background bg-primary/20 flex items-center justify-center">
                                {React.createElement(getItemIcon(item.type), {
                                  className: `h-3 w-3 ${getItemColor(item.type)}`
                                })}
                              </div>

                              <div
                                className={`p-3 sm:p-4 rounded-lg border transition-all ${
                                  snapshot.isDragging 
                                    ? 'shadow-lg bg-background border-primary scale-105' 
                                    : 'hover:bg-muted/50 hover:border-primary/30'
                                }`}
                              >
                                <div className="flex items-start gap-2 sm:gap-3">
                                  <div {...provided.dragHandleProps} className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center desk:ml-0 desk:mt-1 desk:block desk:h-auto desk:w-auto">
                                    <GripVertical className="h-4 w-4 text-muted-foreground opacity-50 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 transition-opacity cursor-move" />
                                  </div>

                                  <div className="flex-1 min-w-0">
                                    {editingItem === item.id ? (
                                      <div className="space-y-3">
                                        <Input
                                          value={item.title}
                                          onChange={(e) => updateItem(day.id, item.id, { title: e.target.value })}
                                          placeholder="Title"
                                          className="font-medium"
                                        />
                                        <Textarea
                                          value={item.details || ''}
                                          onChange={(e) => updateItem(day.id, item.id, { details: e.target.value })}
                                          placeholder="Add details..."
                                          rows={2}
                                        />
                                        <div className="flex gap-2">
                                          <Input
                                            value={item.time || ''}
                                            onChange={(e) => updateItem(day.id, item.id, { time: e.target.value })}
                                            placeholder="Duration"
                                            className="w-32"
                                          />
                                          <Input
                                            value={item.cost || ''}
                                            onChange={(e) => updateItem(day.id, item.id, { cost: e.target.value })}
                                            placeholder="Cost"
                                            className="w-32"
                                          />
                                        </div>
                                        <div className="flex gap-2">
                                          <Button
                                            size="sm"
                                            onClick={() => setEditingItem(null)}
                                          >
                                            <Save className="h-4 w-4 mr-1" />
                                            Save
                                          </Button>
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setEditingItem(null)}
                                          >
                                            <X className="h-4 w-4" />
                                          </Button>
                                        </div>
                                      </div>
                                    ) : (
                                      <div>
                                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                          <div className="flex-1 min-w-0 break-words">
                                            <h4 className="font-medium text-sm leading-tight mb-1">
                                              {item.title || 'Untitled'}
                                            </h4>
                                            {item.details && (
                                              <p className="text-sm text-muted-foreground leading-relaxed">
                                                {item.details}
                                              </p>
                                            )}
                                          </div>
                                          <div className="flex flex-wrap gap-1.5 items-start sm:shrink-0">
                                            {item.time && (
                                              <Badge variant="secondary" className="text-xs whitespace-nowrap">
                                                <Clock className="h-3 w-3 mr-1" />
                                                {item.time}
                                              </Badge>
                                            )}
                                            {item.cost && (
                                              <Badge variant="outline" className="text-xs whitespace-nowrap">
                                                <DollarSign className="h-3 w-3 mr-1" />
                                                {item.cost}
                                              </Badge>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex shrink-0 flex-col sm:flex-row items-center gap-1 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 transition-opacity">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => setEditingItem(item.id)}
                                      className="h-10 w-10 p-0 desk:h-8 desk:w-8"
                                    >
                                      <Edit className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => removeItem(day.id, item.id)}
                                      className="h-10 w-10 p-0 text-destructive hover:text-destructive desk:h-8 desk:w-8"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>

                {/* Add Item Buttons */}
                <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => addItemToDay(day.id, 'poi')}
                    className="text-xs"
                  >
                    <MapPin className="h-3 w-3 mr-1" />
                    Add Stop
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => addItemToDay(day.id, 'note')}
                    className="text-xs"
                  >
                    <Edit className="h-3 w-3 mr-1" />
                    Add Note
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => addItemToDay(day.id, 'lodging')}
                    className="text-xs"
                  >
                    <Bed className="h-3 w-3 mr-1" />
                    Add Stay
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => addItemToDay(day.id, 'photo')}
                    className="text-xs"
                  >
                    <Camera className="h-3 w-3 mr-1" />
                    Add Photo Spot
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </DragDropContext>
    </div>
  );
};

export default DayByDay;