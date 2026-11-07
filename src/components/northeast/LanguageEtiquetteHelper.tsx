/**
 * LanguageEtiquetteHelper — Bridges communication and cultural gaps
 * for travelers in Northeast India with basic phrases and etiquette tips.
 */
import { useState, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Languages,
  Volume2,
  Loader2,
  HandHeart,
  Camera,
  Home,
  ShieldCheck,
  UtensilsCrossed,
  AlertTriangle,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

/* ─── Phrase data ─── */
interface Phrase {
  english: string;
  translation: string;
  pronunciation: string;
}

interface LanguagePack {
  language: string;
  state: string;
  script: string;
  phrases: Phrase[];
}

const LANGUAGE_PACKS: LanguagePack[] = [
  {
    language: 'Assamese',
    state: 'Assam',
    script: 'অসমীয়া',
    phrases: [
      { english: 'Hello', translation: 'নমস্কাৰ', pronunciation: 'Nomoskar' },
      { english: 'Thank you', translation: 'ধন্যবাদ', pronunciation: 'Dhonyobad' },
      { english: 'How much?', translation: 'কিমান?', pronunciation: 'Kiman?' },
      { english: 'Water', translation: 'পানী', pronunciation: 'Paani' },
      { english: 'Yes', translation: 'হয়', pronunciation: 'Hoy' },
      { english: 'No', translation: 'নহয়', pronunciation: 'Nohoy' },
      { english: 'Where is…?', translation: 'ক\'ত…?', pronunciation: 'Kot…?' },
      { english: 'Food / meal', translation: 'ভাত', pronunciation: 'Bhaat' },
      { english: 'Help me', translation: 'মোক সহায় কৰক', pronunciation: 'Muk sohay koruk' },
    ],
  },
  {
    language: 'Khasi',
    state: 'Meghalaya',
    script: 'Ka Ktien Khasi',
    phrases: [
      { english: 'Hello', translation: 'Kumno', pronunciation: 'Kum-no' },
      { english: 'Thank you', translation: 'Khublei', pronunciation: 'Khub-lei' },
      { english: 'How much?', translation: 'Katno ka price?', pronunciation: 'Kat-no ka price?' },
      { english: 'Water', translation: 'Um', pronunciation: 'Oom' },
      { english: 'Yes', translation: 'Hooid', pronunciation: 'Hoo-id' },
      { english: 'No', translation: 'Ym', pronunciation: 'Uhm' },
      { english: 'Where is…?', translation: 'Hangno…?', pronunciation: 'Hang-no…?' },
      { english: 'Food / meal', translation: 'Ja', pronunciation: 'Jah' },
      { english: 'Help me', translation: 'Pynbna ia nga', pronunciation: 'Pyn-bna ia nga' },
    ],
  },
  {
    language: 'Meitei (Manipuri)',
    state: 'Manipur',
    script: 'মৈতৈলোন্',
    phrases: [
      { english: 'Hello', translation: 'ꯍꯤ', pronunciation: 'Hi / Khurumjari' },
      { english: 'Thank you', translation: 'ꯊꯥꯒꯠꯆꯔꯤ', pronunciation: 'Thaagatchari' },
      { english: 'How much?', translation: 'ꯀꯔꯝꯅ?', pronunciation: 'Karomna?' },
      { english: 'Water', translation: 'ꯏꯁꯤꯡ', pronunciation: 'Ishing' },
      { english: 'Yes', translation: 'ꯍꯣꯏ', pronunciation: 'Hoi' },
      { english: 'No', translation: 'ꯅꯠꯇꯦ', pronunciation: 'Natte' },
      { english: 'Where is…?', translation: 'ꯀꯗꯥꯏꯗ…?', pronunciation: 'Kadaida…?' },
      { english: 'Food / meal', translation: 'ꯆꯥꯛ', pronunciation: 'Chaak' },
      { english: 'Help me', translation: 'ꯑꯩꯕꯨ ꯃꯇꯦꯡ ꯄꯤꯌꯨ', pronunciation: 'Eibu mateng piyu' },
    ],
  },
  {
    language: 'Mizo',
    state: 'Mizoram',
    script: 'Mizo ṭawng',
    phrases: [
      { english: 'Hello', translation: 'Chibai', pronunciation: 'Chi-bai' },
      { english: 'Thank you', translation: 'Ka lawm e', pronunciation: 'Ka lawm eh' },
      { english: 'How much?', translation: 'Engzatnge?', pronunciation: 'Eng-zat-nge?' },
      { english: 'Water', translation: 'Tui', pronunciation: 'Too-ee' },
      { english: 'Yes', translation: 'Aw', pronunciation: 'Aw' },
      { english: 'No', translation: 'Aih', pronunciation: 'Aih' },
      { english: 'Where is…?', translation: 'Khawi…?', pronunciation: 'Khaw-ee…?' },
      { english: 'Food / meal', translation: 'Chaw', pronunciation: 'Chaw' },
      { english: 'Help me', translation: 'Min ṭanpui rawh', pronunciation: 'Min tan-pui rawh' },
    ],
  },
];

/* ─── Etiquette data ─── */
interface EtiquetteTip {
  id: string;
  region: string;
  icon: typeof HandHeart;
  title: string;
  description: string;
  severity: 'must' | 'should' | 'nice';
}

const ETIQUETTE_TIPS: EtiquetteTip[] = [
  {
    id: 'e1',
    region: 'Mizoram',
    icon: Home,
    title: 'Remove shoes before entering a Mizo home',
    description:
      'It\'s customary to take off your footwear at the door. Hosts may not ask — do it proactively to show respect.',
    severity: 'must',
  },
  {
    id: 'e2',
    region: 'Nagaland',
    icon: Camera,
    title: 'Ask before photographing in Naga villages',
    description:
      'Many heritage villages and morungs (bachelor dormitories) are sacred. Always seek permission from village elders or the local guide.',
    severity: 'must',
  },
  {
    id: 'e3',
    region: 'Meghalaya',
    icon: HandHeart,
    title: 'Respect matrilineal customs in Khasi society',
    description:
      'The youngest daughter inherits property and children carry the mother\'s surname. Avoid comments about gender roles — it\'s a deeply rooted tradition.',
    severity: 'should',
  },
  {
    id: 'e4',
    region: 'Arunachal Pradesh',
    icon: ShieldCheck,
    title: 'Carry your Inner Line Permit at all times',
    description:
      'ILP is mandatory for non-Arunachali visitors. Keep a printed or digital copy — checkpoints can appear anywhere on mountain roads.',
    severity: 'must',
  },
  {
    id: 'e5',
    region: 'Assam',
    icon: UtensilsCrossed,
    title: 'Accept tea when offered by Assamese hosts',
    description:
      'Assam runs on chai. Declining tea at someone\'s home or a roadside stall is considered impolite. Even a few sips show appreciation.',
    severity: 'nice',
  },
  {
    id: 'e6',
    region: 'Manipur',
    icon: AlertTriangle,
    title: 'Avoid discussing political issues',
    description:
      'The political landscape is complex and sensitive. As a visitor, steer clear of opinions on regional politics and focus on cultural exchange.',
    severity: 'should',
  },
  {
    id: 'e7',
    region: 'Sikkim',
    icon: HandHeart,
    title: 'Don\'t point at monasteries or prayer wheels',
    description:
      'Walk clockwise around prayer wheels and stupas. Pointing fingers at sacred objects is considered disrespectful in Buddhist culture.',
    severity: 'must',
  },
  {
    id: 'e8',
    region: 'All Northeast',
    icon: Camera,
    title: 'Don\'t litter — Northeast is pristine by pride',
    description:
      'Communities actively maintain cleanliness. Mawlynnong in Meghalaya is Asia\'s cleanest village. Carry a bag for your own trash.',
    severity: 'must',
  },
];

const SEVERITY_STYLES: Record<EtiquetteTip['severity'], { label: string; className: string }> = {
  must: { label: 'Must follow', className: 'bg-destructive/10 text-destructive border-destructive/30' },
  should: { label: 'Recommended', className: 'bg-travel-warning/10 text-earth border-earth/30' },
  nice: { label: 'Nice to know', className: 'bg-accent/10 text-accent border-accent/30' },
};

/* ─── TTS state for phrases ─── */
type PlayingKey = string | null;

const LanguageEtiquetteHelper = () => {
  const [playingKey, setPlayingKey] = useState<PlayingKey>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const speakPhrase = useCallback(async (phrase: Phrase, language: string) => {
    const key = `${language}-${phrase.english}`;
    if (playingKey === key) return;

    // Stop previous
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    setPlayingKey(key);

    try {
      // Use browser SpeechSynthesis as fallback (no API key needed)
      if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(phrase.pronunciation);
        utterance.rate = 0.8;
        utterance.onend = () => setPlayingKey(null);
        utterance.onerror = () => setPlayingKey(null);
        window.speechSynthesis.speak(utterance);
      } else {
        setPlayingKey(null);
      }
    } catch {
      setPlayingKey(null);
    }
  }, [playingKey]);

  return (
    <section className="py-16 ne-texture">
      <div className="container mx-auto px-4">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 mb-4">
            <div className="w-10 h-10 rounded-full bg-forest/10 flex items-center justify-center">
              <Languages className="h-5 w-5 text-forest" />
            </div>
            <h2 className="text-3xl font-bold text-foreground">Language & Etiquette Helper</h2>
          </div>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Bridge the communication gap and travel responsibly with essential phrases and cultural etiquette
          </p>
        </div>

        <Tabs defaultValue="phrases" className="max-w-5xl mx-auto">
          <TabsList className="grid w-full grid-cols-2 mb-6 sm:mb-8">
            <TabsTrigger value="phrases" className="gap-2">
              <Languages className="h-4 w-4" />
              Basic Phrases
            </TabsTrigger>
            <TabsTrigger value="etiquette" className="gap-2">
              <HandHeart className="h-4 w-4" />
              Respect & Etiquette
            </TabsTrigger>
          </TabsList>

          {/* ── Phrases Tab ── */}
          <TabsContent value="phrases">
            <div className="grid md:grid-cols-2 gap-6">
              {LANGUAGE_PACKS.map((pack) => (
                <Card key={pack.language} className="overflow-hidden">
                  <CardHeader className="pb-3 bg-forest/5 border-b border-forest/10">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-lg text-foreground">{pack.language}</CardTitle>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {pack.state} · {pack.script}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-xs border-forest/30 text-forest">
                        {pack.phrases.length} phrases
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="divide-y divide-border">
                      {pack.phrases.map((phrase) => {
                        const key = `${pack.language}-${phrase.english}`;
                        const isPlaying = playingKey === key;

                        return (
                          <div
                            key={phrase.english}
                            className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50 transition-colors"
                          >
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 shrink-0 text-river hover:text-river hover:bg-river/10"
                              onClick={() => speakPhrase(phrase, pack.language)}
                              disabled={isPlaying}
                              aria-label={`Hear "${phrase.english}" in ${pack.language}`}
                            >
                              {isPlaying ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Volume2 className="h-3.5 w-3.5" />
                              )}
                            </Button>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-baseline gap-2">
                                <span className="text-xs font-medium text-muted-foreground w-20 shrink-0">
                                  {phrase.english}
                                </span>
                                <span className="text-sm font-semibold text-foreground truncate">
                                  {phrase.translation}
                                </span>
                              </div>
                              <p className="text-[11px] text-muted-foreground italic">
                                {phrase.pronunciation}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* ── Etiquette Tab ── */}
          <TabsContent value="etiquette">
            <div className="grid md:grid-cols-2 gap-4">
              {ETIQUETTE_TIPS.map((tip) => {
                const Icon = tip.icon;
                const severity = SEVERITY_STYLES[tip.severity];

                return (
                  <Card key={tip.id} className="overflow-hidden hover:shadow-md transition-shadow">
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-lg bg-forest/10 flex items-center justify-center shrink-0 mt-0.5">
                          <Icon className="h-4.5 w-4.5 text-forest" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <Badge variant="outline" className={`text-[10px] ${severity.className}`}>
                              {severity.label}
                            </Badge>
                            <Badge variant="secondary" className="text-[10px]">
                              {tip.region}
                            </Badge>
                          </div>
                          <h4 className="font-semibold text-sm text-foreground leading-snug mb-1">
                            {tip.title}
                          </h4>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {tip.description}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </section>
  );
};

export default LanguageEtiquetteHelper;
