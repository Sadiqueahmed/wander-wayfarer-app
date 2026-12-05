/**
 * The on-screen export preview: the same document the PDF and Word files
 * contain. The title and description can be edited in place.
 */
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { AlertTriangle, BedDouble, Calendar, Car, Check, Clock, DollarSign, Edit3, Fuel, Globe, Lightbulb, MapPin, Moon, Navigation, Phone, Route, Shield, Sun, Sunrise, Users } from 'lucide-react';
import { ITEM_META, TRAVEL_TIPS, fmt } from './exportData';
import type { ExportModel } from './model';

export type EditableField = 'title' | 'desc';

/** Click to edit; defined at module level so the input keeps focus while typing. */
function EditableText({ field, editing, onEdit, value, onChange, multiline = false, className = '' }: {
  field: EditableField; editing: EditableField | null; onEdit: (f: EditableField | null) => void; value: string; onChange: (v: string) => void; multiline?: boolean; className?: string;
}) {
  if (editing === field) {
    return (
      <div className="flex items-center gap-2">
        {multiline ? (
          <Textarea value={value} onChange={e => onChange(e.target.value)} className="text-sm min-h-[60px]" autoFocus />
        ) : (
          <Input value={value} onChange={e => onChange(e.target.value)} className={className} autoFocus />
        )}
        <Button size="icon" variant="ghost" className="shrink-0 h-8 w-8" onClick={() => onEdit(null)} aria-label="Done editing">
          <Check className="h-4 w-4 text-primary" />
        </Button>
      </div>
    );
  }
  return (
    <button type="button" className="group flex items-center gap-1.5 text-left" onClick={() => onEdit(field)}>
      <span className={className}>{value || <span className="text-muted-foreground italic">Click to add...</span>}</span>
      <Edit3 className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" aria-hidden="true" />
    </button>
  );
}

function PreviewItem({ item }: { item: any }) {
  const meta = ITEM_META[item.type] || ITEM_META.poi;
  const colorMap: Record<string, string> = {
    leg: 'text-river', poi: 'text-primary', lodging: 'text-river',
    photo: 'text-clay', note: 'text-muted-foreground', fuel: 'text-primary',
    food: 'text-primary', rest: 'text-primary',
  };
  return (
    <div className="flex items-start gap-2.5 py-1.5">
      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-current opacity-70" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium">{item.title}</p>
          <Badge variant="outline" className={`text-[9px] px-1.5 py-0 h-4 ${colorMap[item.type] || ''}`}>
            {meta.label}
          </Badge>
        </div>
        {item.details && <p className="text-xs text-muted-foreground mt-0.5">{item.details}</p>}
        <div className="flex items-center gap-3 mt-0.5">
          {item.time && <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><Clock className="h-2.5 w-2.5" />{item.time}</span>}
          {item.cost && <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><DollarSign className="h-2.5 w-2.5" />{item.cost}</span>}
          {item.distanceKm && <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><Navigation className="h-2.5 w-2.5" />{item.distanceKm.toFixed(0)} km</span>}
        </div>
      </div>
    </div>
  );
}

interface ExportPreviewProps {
  model: ExportModel;
  editingField: EditableField | null;
  onEdit: (f: EditableField | null) => void;
  onTitleChange: (v: string) => void;
  onDescChange: (v: string) => void;
}

const ExportPreview = ({ model, editingField, onEdit, onTitleChange, onDescChange }: ExportPreviewProps) => {
  const { title, desc, tripData, mapUrl, routeData, durationText, fuelCost, mileageTypical, validWps, unifiedDays, aiBudget, permits, emergency } = model;
  return (
  <div className="bg-background rounded-xl shadow-xl border overflow-hidden">

    {/* ── Branded Header ── */}
    <div className="bg-gradient-to-br from-[hsl(var(--forest))] via-[hsl(var(--forest-light))] to-[hsl(var(--accent))] p-6 sm:p-8 text-white relative overflow-hidden">
      <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'40\' height=\'40\' viewBox=\'0 0 40 40\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cpath d=\'M20 20l20 20H0z\' fill=\'%23fff\' fill-opacity=\'0.1\'/%3E%3C/svg%3E")' }} />
      <div className="relative z-10">
        <div className="flex items-center gap-2 mb-4">
          <Globe className="h-8 w-8 text-white drop-shadow" />
          <span className="text-lg font-bold tracking-wide">Ridgeloom</span>
        </div>
        <EditableText field="title" editing={editingField} onEdit={onEdit} value={title} onChange={onTitleChange} className="text-2xl sm:text-3xl font-bold text-white leading-tight" />
        <div className="flex flex-wrap items-center gap-3 mt-3 text-sm opacity-90">
          {tripData.startDate && tripData.endDate && (
            <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{tripData.startDate} → {tripData.endDate}</span>
          )}
          <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{tripData.travelers} traveler{tripData.travelers > 1 ? 's' : ''}</span>
          <span className="flex items-center gap-1"><Car className="h-3.5 w-3.5" />{tripData.vehicleType}</span>
        </div>
        <p className="text-xs opacity-60 mt-3">Generated on {new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}</p>
      </div>
    </div>

    <div className="p-5 sm:p-8 space-y-8">

      {/* ── Map ── */}
      {mapUrl && (
        <section>
          <img src={mapUrl} alt="Route Map" className="w-full rounded-xl border shadow-sm" />
          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground px-1">
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-safe" />Start</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" />Stops</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-danger" />Destination</span>
          </div>
        </section>
      )}

      {/* ── Trip Details ── */}
      <section>
        <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
          <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center"><Route className="h-3.5 w-3.5 text-primary" /></div>
          Trip Details
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[
            tripData.startDate && tripData.endDate && { icon: <Calendar className="h-4 w-4" />, label: 'Dates', value: `${tripData.startDate} → ${tripData.endDate}` },
            { icon: <Users className="h-4 w-4" />, label: 'Travelers', value: `${tripData.travelers}` },
            { icon: <DollarSign className="h-4 w-4" />, label: 'Budget', value: fmt(tripData.budget) },
            { icon: <Car className="h-4 w-4" />, label: 'Vehicle', value: `${tripData.vehicleType} (${tripData.fuelType})` },
            { icon: <Fuel className="h-4 w-4" />, label: 'Mileage', value: `${tripData.mileage} km/l${mileageTypical ? ' (typical)' : ''}` },
            routeData.distance && { icon: <Route className="h-4 w-4" />, label: 'Distance', value: `${routeData.distance.toFixed(1)} km` },
            durationText && { icon: <Clock className="h-4 w-4" />, label: 'Est. Time', value: durationText },
            fuelCost > 0 && { icon: <Fuel className="h-4 w-4" />, label: 'Fuel Cost', value: fmt(fuelCost) },
          ].filter(Boolean).map((item: any, i) => (
            <div key={i} className="flex items-start gap-2 p-3 rounded-lg bg-muted/50 border border-transparent hover:border-border transition-colors">
              <div className="text-muted-foreground mt-0.5">{item.icon}</div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{item.label}</p>
                <p className="text-sm font-semibold">{item.value}</p>
              </div>
            </div>
          ))}
        </div>
        {(
          <div className="mt-3">
            <EditableText field="desc" editing={editingField} onEdit={onEdit} value={desc} onChange={onDescChange} multiline className="text-sm text-muted-foreground italic" />
          </div>
        )}
      </section>

      <Separator />

      {/* ── Route & Stops ── */}
      {validWps.length > 0 && (
        <>
          <section>
            <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
              <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center"><MapPin className="h-3.5 w-3.5 text-primary" /></div>
              Route & Stops
            </h2>
            <div className="space-y-0 relative">
              {validWps.map((wp: any, i: number) => {
                const isS = wp.type === 'start', isE = wp.type === 'end';
                return (
                  <div key={i} className="flex items-start gap-3 relative">
                    {i < validWps.length - 1 && (
                      <div className="absolute left-[11px] top-[24px] bottom-0 w-0.5 bg-border" />
                    )}
                    <div className={`relative z-10 mt-1 h-6 w-6 rounded-full border-2 flex items-center justify-center shrink-0 text-[10px] font-bold ${
                      isS ? 'border-safe bg-safe/10 text-safe' :
                      isE ? 'border-danger bg-danger/10 text-danger' :
                      'border-primary bg-primary/10 text-primary'
                    }`}>
                      {isS ? 'S' : isE ? 'E' : i}
                    </div>
                    <div className="pb-5">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        {isS ? 'Start' : isE ? 'Destination' : `Stop ${i}`}
                      </p>
                      <p className="text-sm font-medium">{wp.name || wp.address || 'Unnamed'}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          <Separator />
        </>
      )}

      {/* ── Unified Day-by-Day Itinerary ── */}
      {unifiedDays.length > 0 && (
        <>
          <section>
            <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
              <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center"><Calendar className="h-3.5 w-3.5 text-primary" /></div>
              Day-by-Day Itinerary
            </h2>
            <div className="space-y-4">
              {unifiedDays.map((day, di) => (
                <div key={di} className="rounded-lg border overflow-hidden">
                  {/* Day header */}
                  <div className="bg-muted/60 px-4 py-2.5 flex items-center justify-between border-b border-l-4 border-l-primary">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-primary">Day {day.dayNumber}</span>
                      {day.location && <span className="text-sm font-medium">{day.location}</span>}
                      {day.date && <span className="text-xs text-muted-foreground">{new Date(day.date).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' })}</span>}
                    </div>
                    {day.summary && (
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Navigation className="h-3 w-3" />{day.summary.distanceKm?.toFixed(0) || 0} km</span>
                        <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{Math.floor((day.summary.durationMin || 0) / 60)}h {Math.round((day.summary.durationMin || 0) % 60)}m</span>
                        <span className="flex items-center gap-1"><DollarSign className="h-3 w-3" />{fmt(day.summary.estimatedCost)}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-4 space-y-1">
                    {/* AI itinerary sections */}
                    {day.type === 'ai' && (
                      <div className="space-y-2.5">
                        {[
                          { e: Sunrise, l: 'Morning', d: day.morning },
                          { e: Sun, l: 'Afternoon', d: day.afternoon },
                          { e: Moon, l: 'Evening', d: day.evening },
                        ].map(({ e, l, d }) => d?.activity && (
                          <div key={l} className="flex items-start gap-2">
                            {(() => { const PartIcon = e; return <PartIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />; })()}
                            <div>
                              <span className="text-xs font-semibold text-muted-foreground uppercase">{l}</span>
                              <p className="text-sm">{d.activity}</p>
                              {d.tips && <p className="text-xs text-primary mt-0.5">{d.tips}</p>}
                            </div>
                          </div>
                        ))}
                        {day.accommodation && (
                          <div className="flex items-center gap-2 pt-1 text-sm border-t border-dashed mt-2">
                            <BedDouble className="h-4 w-4 text-primary" aria-hidden="true" />
                            <span className="font-medium">Stay:</span>
                            <span>{typeof day.accommodation === 'string' ? day.accommodation : day.accommodation.name}</span>
                          </div>
                        )}
                        {day.notes && <p className="text-xs text-muted-foreground italic mt-1">{day.notes}</p>}
                      </div>
                    )}

                    {/* Manual items (legs, POIs, fuel, food, lodging, etc.) */}
                    {day.type === 'manual' && day.items.length > 0 && (
                      <div className="divide-y divide-dashed">
                        {day.items.map((item: any, ii: number) => (
                          <PreviewItem key={ii} item={item} />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
          <Separator />
        </>
      )}

      {/* ── Budget ── */}
      {(aiBudget || fuelCost > 0) && (
        <>
          <section>
            <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
              <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center"><DollarSign className="h-3.5 w-3.5 text-primary" /></div>
              Budget Breakdown
            </h2>
            <div className="rounded-lg border overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/60">
                    <th className="text-left px-4 py-2 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Category</th>
                    <th className="text-right px-4 py-2 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(aiBudget?.categories || aiBudget?.breakdown || []).map((c: any, i: number) => (
                    <tr key={i} className="border-t">
                      <td className="px-4 py-2.5">{c.name || c.category || '—'}</td>
                      <td className="px-4 py-2.5 text-right font-medium">{fmt(c.amount || c.estimated_cost)}</td>
                    </tr>
                  ))}
                  {fuelCost > 0 && (
                    <tr className="border-t">
                      <td className="px-4 py-2.5">Fuel (estimated)</td>
                      <td className="px-4 py-2.5 text-right font-medium">{fmt(fuelCost)}</td>
                    </tr>
                  )}
                </tbody>
                {(aiBudget?.total || fuelCost > 0) && (
                  <tfoot>
                    <tr className="border-t-2 border-primary/30 bg-primary/5">
                      <td className="px-4 py-3 font-bold">Total Estimated</td>
                      <td className="px-4 py-3 text-right font-bold text-primary text-base">{fmt(aiBudget?.total || fuelCost)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            {aiBudget?.tips && (
              <div className="mt-3 p-3 rounded-lg bg-primary/10 border border-primary/30 text-xs text-primary">
                {(Array.isArray(aiBudget.tips) ? aiBudget.tips : [aiBudget.tips]).map((t: string, i: number) => (
                  <p key={i} className="mb-1 last:mb-0">{t}</p>
                ))}
              </div>
            )}
          </section>
          <Separator />
        </>
      )}

      {/* ── Permits (same data as the state guides) ── */}
      {permits.length > 0 && (
        <>
          <section className="rounded-xl border-2 border-destructive/30 bg-destructive/5 p-5">
            <h2 className="text-base font-bold text-destructive flex items-center gap-2 mb-3">
              <div className="h-6 w-6 rounded bg-destructive/10 flex items-center justify-center"><Shield className="h-3.5 w-3.5 text-destructive" /></div>
              Permits for this route
              <Badge variant="destructive" className="text-[10px] ml-2">{permits.length} {permits.length === 1 ? 'state' : 'states'}</Badge>
            </h2>
            <p className="text-xs text-destructive/80 font-medium mb-4">
              Your route passes through <strong>{permits.map((p) => p.state).join(', ')}</strong>. Check which permit you need and get it before you set out.
            </p>
            <div className="space-y-4">
              {permits.map((info) => (
                <div key={info.state} className="rounded-lg bg-background border p-4 space-y-3">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <Shield className="h-4 w-4 text-primary" />
                    {info.state}: {info.permitType}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      ['Fee', info.cost],
                      ['Valid for', info.validFor],
                      ['How', info.processingTime],
                    ].map(([k, v]) => (
                      <div key={k} className="p-2 rounded bg-muted/50">
                        <p className="text-[10px] text-muted-foreground uppercase">{k}</p>
                        <p className="text-xs font-semibold">{v}</p>
                      </div>
                    ))}
                    <div className="p-2 rounded bg-muted/50">
                      <p className="text-[10px] text-muted-foreground uppercase">Apply</p>
                      <a href={info.officialLink} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-primary hover:underline truncate block">{info.officialLink.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')}</a>
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase mb-1.5">You need</p>
                    <div className="flex flex-wrap gap-1.5">
                      {info.requirements.map((doc) => (
                        <Badge key={doc} variant="outline" className="text-[10px]">{doc}</Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase mb-1.5">Good to know</p>
                    <ul className="space-y-1">
                      {info.notes.map((tip) => (
                        <li key={tip} className="text-xs text-muted-foreground flex items-start gap-1.5">
                          <AlertTriangle className="h-3 w-3 text-primary mt-0.5 shrink-0" />
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Rules and fees change. Confirm on the official portal before you travel.</p>
          </section>
          <Separator />
        </>
      )}

      {/* ── Travel Tips ── */}
      <section>
        <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
          <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center"><Lightbulb className="h-3.5 w-3.5 text-primary" /></div>
          Travel Notes & Tips
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {TRAVEL_TIPS.map((tip, i) => (
            <div key={i} className="flex items-start gap-2 p-2.5 rounded-lg bg-muted/40 text-sm">
              <Check className="h-4 w-4 shrink-0 text-primary mt-0.5" aria-hidden="true" />
              <span className="text-muted-foreground text-xs leading-relaxed">{tip.text}</span>
            </div>
          ))}
        </div>
      </section>

      <Separator />

      {/* ── Emergency Contacts ── */}
      {(() => {
        const { groups: uiEmergencyGroups, detectedStates } = emergency;
        return (
      <section>
        <h2 className="text-base font-bold text-foreground flex items-center gap-2 mb-4">
          <div className="h-6 w-6 rounded bg-destructive/10 flex items-center justify-center"><Phone className="h-3.5 w-3.5 text-destructive" /></div>
          Emergency Contacts
          {detectedStates.length > 0 && (
            <Badge variant="outline" className="ml-2 text-[10px]">
              {detectedStates.join(', ')} detected
            </Badge>
          )}
        </h2>
        <div className="space-y-4">
          {uiEmergencyGroups.map((group, gi) => (
            <div key={gi}>
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">{group.region}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {group.contacts.map((c, ci) => (
                  <div key={ci} className="flex items-center gap-2 p-2 rounded-lg bg-muted/40 border border-transparent hover:border-border">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[10px] text-muted-foreground truncate">{c.name}</p>
                      <p className="text-xs font-bold text-foreground">{c.number}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
       </section>
        );
      })()}

      {/* ── Footer ── */}
      <div className="pt-6 pb-2 border-t mt-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="h-7 w-7 text-primary" />
            <div>
              <p className="text-xs font-bold text-foreground">Ridgeloom</p>
              <p className="text-[10px] text-muted-foreground">Your Northeast India Travel Companion</p>
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground">ridgeloom.in</p>
        </div>
      </div>
    </div>
    </div>
  );
};

export default ExportPreview;
