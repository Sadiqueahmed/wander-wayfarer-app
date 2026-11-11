import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { PageHeader } from "@/components/design";
import { LEGAL_CONTACT_EMAIL, LEGAL_LINKS, LEGAL_UPDATED } from "@/lib/legal";

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

interface LegalPageProps {
  path: string;
  title: string;
  seoTitle: string;
  description: string;
  intro: ReactNode;
  sections: LegalSection[];
}

/**
 * Shared layout for /privacy, /terms and /guidelines: header, an "On this page"
 * list, numbered sections at a readable width, and links to the other two pages.
 */
const LegalPage = ({ path, title, seoTitle, description, intro, sections }: LegalPageProps) => (
  <div className="min-h-screen bg-background">
    <SEO title={seoTitle} description={description} />
    <Header />
    <div className="pt-16 lg:pt-[4.5rem]">
      <PageHeader eyebrow="TripWeave" title={title} description={intro} className="max-w-3xl">
        <p className="text-sm text-muted-foreground">Last updated {LEGAL_UPDATED}</p>
      </PageHeader>

      <div className="mx-auto w-full max-w-3xl px-4 pb-20 sm:px-6">
        <nav aria-label="On this page" className="mb-10 rounded-2xl border border-border bg-muted/50 p-5">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">On this page</p>
          <ol className="grid gap-1.5 text-sm sm:grid-cols-2">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-foreground/80 hover:text-primary hover:underline">
                  {i + 1}. {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div
          className={[
            "space-y-12 text-[15px] leading-relaxed text-foreground/90",
            "[&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5",
            "[&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-foreground",
            "[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2",
            "[&_strong]:font-semibold [&_strong]:text-foreground",
          ].join(" ")}
        >
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="scroll-mt-24">
              <h2 id={`${s.id}-h`} className="font-display text-2xl text-foreground">
                {i + 1}. {s.title}
              </h2>
              {s.body}
            </section>
          ))}
        </div>

        <aside className="mt-16 rounded-2xl border border-border p-5 text-sm text-muted-foreground">
          <p>
            Questions about this page? Write to{" "}
            <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="text-primary underline underline-offset-2">
              {LEGAL_CONTACT_EMAIL}
            </a>
            .
          </p>
          <p className="mt-2">
            Also read:{" "}
            {LEGAL_LINKS.filter((l) => l.href !== path).map((l, i) => (
              <span key={l.href}>
                {i > 0 && " · "}
                <Link to={l.href} className="text-primary underline underline-offset-2">
                  {l.name}
                </Link>
              </span>
            ))}
          </p>
        </aside>
      </div>
    </div>
    <Footer />
  </div>
);

export default LegalPage;
