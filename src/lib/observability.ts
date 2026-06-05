import { onCLS, onFCP, onINP, onLCP, onTTFB, type Metric } from "web-vitals";

const VITALS_KEY = "tw_web_vitals";
const ERRORS_KEY = "tw_error_log";

export interface StoredMetric {
  name: string;
  value: number;
  rating: string;
  id: string;
  url: string;
  at: string;
}

function push(key: string, entry: unknown, max = 50) {
  try {
    const prev = JSON.parse(localStorage.getItem(key) || "[]");
    prev.push(entry);
    localStorage.setItem(key, JSON.stringify(prev.slice(-max)));
  } catch {
    /* ignore */
  }
}

function record(metric: Metric) {
  const entry: StoredMetric = {
    name: metric.name,
    value: Math.round(metric.value * 100) / 100,
    rating: metric.rating,
    id: metric.id,
    url: window.location.pathname,
    at: new Date().toISOString(),
  };
  push(VITALS_KEY, entry);
  if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.debug(`[web-vitals] ${metric.name}=${entry.value} (${metric.rating})`);
  }
}

let started = false;
export function initObservability() {
  if (started) return;
  started = true;
  onCLS(record);
  onFCP(record);
  onINP(record);
  onLCP(record);
  onTTFB(record);
}

export function getStoredVitals(): StoredMetric[] {
  try { return JSON.parse(localStorage.getItem(VITALS_KEY) || "[]"); } catch { return []; }
}

export function getStoredErrors(): any[] {
  try { return JSON.parse(localStorage.getItem(ERRORS_KEY) || "[]"); } catch { return []; }
}

export function clearObservability() {
  localStorage.removeItem(VITALS_KEY);
  localStorage.removeItem(ERRORS_KEY);
}