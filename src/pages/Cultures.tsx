/**
 * /cultures — interim home (P3.1) for the cultural map and the language &
 * etiquette helper that lived on /northeast. P3.6 rebuilds it as the
 * Tribes & Cultures hub, with sourced, credited community pages.
 */
import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { PageHeader, Section } from "@/components/design";
import LanguageEtiquetteHelper from "@/components/northeast/LanguageEtiquetteHelper";
import { Skeleton } from "@/components/ui/skeleton";

const NortheastCulturalMap = lazy(() => import("@/components/northeast/NortheastCulturalMap"));

const Cultures = () => (
  <div className="min-h-screen bg-background">
    <SEO
      title="Cultures and festivals of Northeast India"
      description="A map of the region's communities and festivals, plus everyday phrases and etiquette for travelling respectfully in Northeast India."
    />
    <Header />
    <div className="pt-16 lg:pt-[4.5rem]">
      <PageHeader
        eyebrow="Explore"
        back={{ to: "/explore", label: "All places" }}
        title="Cultures and festivals"
        description="The Northeast is home to more than 200 communities, each with its own language, food and festivals. Travel slowly, ask before you photograph, and learn a few words."
      />

      <Section id="cultural-map" title="Communities and festivals map" description="Toggle community areas and see this season's festivals across the eight states." tone="muted">
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <Suspense fallback={<Skeleton className="h-[500px] w-full" />}>
            <NortheastCulturalMap className="h-[500px]" />
          </Suspense>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Going for a festival? The <Link to="/festivals" className="font-medium text-primary hover:underline">festival calendar</Link> has dates and a trip planner for each.
        </p>
      </Section>

      <div id="language">
        <LanguageEtiquetteHelper />
      </div>
    </div>
    <Footer />
  </div>
);

export default Cultures;
