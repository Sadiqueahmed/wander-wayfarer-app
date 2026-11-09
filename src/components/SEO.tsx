import { useEffect } from "react";

interface SEOProps {
  title: string;
  description?: string;
  canonical?: string;
  image?: string;
  type?: "website" | "article";
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
  /**
   * Private pages (a family watch link, an invite): ask search engines not to
   * index them, and keep the page's own URL (which holds a secret) out of the
   * canonical and og:url tags.
   */
  noindex?: boolean;
}

function setMeta(attr: "name" | "property", key: string, value?: string) {
  if (!value) return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", value);
}

function setLink(rel: string, href?: string) {
  if (!href) return;
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

const JSONLD_ID = "seo-jsonld";

/**
 * Lightweight head manager — sets title, description, canonical, OG/Twitter,
 * and an optional JSON-LD block. Avoids react-helmet dependency.
 */
export default function SEO({
  title,
  description,
  canonical,
  image,
  type = "website",
  jsonLd,
  noindex = false,
}: SEOProps) {
  useEffect(() => {
    const trimmedTitle = title.length > 60 ? `${title.slice(0, 57)}...` : title;
    document.title = trimmedTitle;

    const desc = description && description.length > 160
      ? `${description.slice(0, 157)}...`
      : description;

    setMeta("name", "description", desc);
    setMeta("property", "og:title", trimmedTitle);
    setMeta("property", "og:description", desc);
    setMeta("property", "og:type", type);
    setMeta("property", "og:image", image);
    setMeta("name", "twitter:title", trimmedTitle);
    setMeta("name", "twitter:description", desc);
    setMeta("name", "twitter:image", image);

    const here = typeof window !== "undefined" ? (noindex ? `${window.location.origin}/` : window.location.href) : undefined;
    const url = canonical || here;
    if (noindex) setMeta("name", "robots", "noindex, nofollow");
    setLink("canonical", url);
    setMeta("property", "og:url", url);

    let script = document.getElementById(JSONLD_ID) as HTMLScriptElement | null;
    if (jsonLd) {
      if (!script) {
        script = document.createElement("script");
        script.type = "application/ld+json";
        script.id = JSONLD_ID;
        document.head.appendChild(script);
      }
      script.text = JSON.stringify(jsonLd);
    } else if (script) {
      script.remove();
    }

    return () => {
      const s = document.getElementById(JSONLD_ID);
      if (s) s.remove();
      if (noindex) document.head.querySelector('meta[name="robots"]')?.remove();
    };
  }, [title, description, canonical, image, type, JSON.stringify(jsonLd), noindex]);

  return null;
}