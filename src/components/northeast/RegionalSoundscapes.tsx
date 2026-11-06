/**
 * RegionalSoundscapes — Ambient audio player for each NE state.
 * Uses Web Audio API to generate atmospheric ambient sounds.
 */
import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Volume2, VolumeX, Music, Pause, Play } from "lucide-react";

interface Soundscape {
  state: string;
  title: string;
  description: string;
  emoji: string;
  gradient: string;
}

const soundscapes: Soundscape[] = [
  { state: "Assam", title: "Brahmaputra Dawn", description: "Morning mist over the river, distant temple bells, and the call of the Greater Adjutant", emoji: "🌊", gradient: "from-blue-500/10 to-teal-500/10" },
  { state: "Meghalaya", title: "Cherrapunji Rain", description: "The world's wettest place — rain on tin roofs, flowing streams, and dripping living root bridges", emoji: "🌧️", gradient: "from-cyan-500/10 to-green-500/10" },
  { state: "Arunachal Pradesh", title: "Tawang Monastery", description: "Monastery bells, chanting monks, and the howling wind over Sela Pass at 13,700ft", emoji: "🔔", gradient: "from-amber-500/10 to-orange-500/10" },
  { state: "Nagaland", title: "Hornbill Drums", description: "War drums, traditional log-drum rhythms, and the forest ambience of Dzükou Valley", emoji: "🥁", gradient: "from-red-500/10 to-rose-500/10" },
  { state: "Manipur", title: "Loktak Lake", description: "Gentle waters of the floating lake, rustling phumdi reeds, and Sangai deer calls at dusk", emoji: "🦌", gradient: "from-emerald-500/10 to-lime-500/10" },
  { state: "Mizoram", title: "Bamboo Forest", description: "Wind through bamboo groves, bird songs of the Blue Mountains, and distant village hymns", emoji: "🎋", gradient: "from-green-500/10 to-emerald-500/10" },
  { state: "Tripura", title: "Neermahal Palace", description: "Water palace ambience — lapping waves, egrets, and the echoes of Tripuri folk music", emoji: "🏯", gradient: "from-purple-500/10 to-indigo-500/10" },
  { state: "Sikkim", title: "Kanchenjunga Winds", description: "High-altitude winds, prayer flags fluttering, and the resonance of monastery horns", emoji: "🏔️", gradient: "from-sky-500/10 to-blue-500/10" },
];

// Simple ambient noise generator using Web Audio API
function createAmbientSound(
  ctx: AudioContext,
  type: "rain" | "wind" | "bells" | "forest"
): { nodes: AudioNode[]; stop: () => void } {
  const nodes: AudioNode[] = [];
  const gains: GainNode[] = [];

  // White/brown noise for rain/wind
  const bufferSize = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (type === "rain" ? 0.3 : 0.15);
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = type === "rain" ? "highpass" : "lowpass";
  filter.frequency.value = type === "rain" ? 2000 : 400;

  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 1);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();

  nodes.push(source, filter, gain);
  gains.push(gain);

  // Add subtle tonal layer
  if (type === "bells" || type === "forest") {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = type === "bells" ? 880 : 220;
    const oscGain = ctx.createGain();
    oscGain.gain.value = 0;
    oscGain.gain.linearRampToValueAtTime(0.02, ctx.currentTime + 1);

    const lfo = ctx.createOscillator();
    lfo.frequency.value = type === "bells" ? 2 : 0.5;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = type === "bells" ? 50 : 10;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start();

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start();
    nodes.push(osc, oscGain, lfo, lfoGain);
    gains.push(oscGain);
  }

  return {
    nodes,
    stop: () => {
      gains.forEach((g) => {
        g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);
      });
      setTimeout(() => {
        nodes.forEach((n) => {
          try { (n as any).stop?.(); } catch { /* already stopped */ }
          try { n.disconnect(); } catch { /* already disconnected */ }
        });
      }, 600);
    },
  };
}

const stateToSoundType = (state: string): "rain" | "wind" | "bells" | "forest" => {
  const map: Record<string, "rain" | "wind" | "bells" | "forest"> = {
    Meghalaya: "rain", "Arunachal Pradesh": "bells", Sikkim: "wind",
    Nagaland: "forest", Mizoram: "forest", Manipur: "rain",
    Assam: "rain", Tripura: "rain",
  };
  return map[state] || "forest";
};

const RegionalSoundscapes = () => {
  const [playing, setPlaying] = useState<string | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const soundRef = useRef<{ stop: () => void } | null>(null);

  const toggleSound = useCallback((state: string) => {
    // Stop current
    if (soundRef.current) {
      soundRef.current.stop();
      soundRef.current = null;
    }

    if (playing === state) {
      setPlaying(null);
      return;
    }

    if (!ctxRef.current) {
      ctxRef.current = new AudioContext();
    }

    const sound = createAmbientSound(ctxRef.current, stateToSoundType(state));
    soundRef.current = sound;
    setPlaying(state);

    // Auto-stop after 30s
    setTimeout(() => {
      if (soundRef.current === sound) {
        sound.stop();
        soundRef.current = null;
        setPlaying(null);
      }
    }, 30000);
  }, [playing]);

  return (
    <section className="py-16 bg-gradient-to-b from-background to-muted/30">
      <div className="container mx-auto px-4">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 mb-4">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Music className="h-5 w-5 text-primary" />
            </div>
            <h2 className="text-3xl font-bold">Sound of the Seven Sisters</h2>
          </div>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Close your eyes and listen — each state has its own acoustic soul. Click to immerse yourself in 30 seconds of ambient Northeast.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-5xl mx-auto">
          {soundscapes.map((s) => {
            const isPlaying = playing === s.state;
            return (
              <Card
                key={s.state}
                className={`cursor-pointer transition-all hover:shadow-lg group overflow-hidden ${
                  isPlaying ? "ring-2 ring-primary shadow-lg" : ""
                }`}
                onClick={() => toggleSound(s.state)}
              >
                <CardContent className={`p-4 bg-gradient-to-br ${s.gradient} relative`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-2xl">{s.emoji}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      className={`h-8 w-8 ${isPlaying ? "text-primary animate-pulse" : "text-muted-foreground"}`}
                    >
                      {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </Button>
                  </div>
                  <h3 className="font-bold text-sm mb-0.5">{s.state}</h3>
                  <p className="text-xs font-medium text-primary/80 mb-1">{s.title}</p>
                  <p className="text-[11px] text-muted-foreground line-clamp-2">{s.description}</p>
                  {isPlaying && (
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary/20">
                      <div className="h-full bg-primary animate-[shrink_30s_linear]" style={{ animation: "shrink 30s linear forwards" }} />
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      <style>{`
        @keyframes shrink {
          from { width: 100%; }
          to { width: 0%; }
        }
      `}</style>
    </section>
  );
};

export default RegionalSoundscapes;
