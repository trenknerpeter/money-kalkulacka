import { useEffect } from "react";
import { isNative } from "./native";
import { SITE_URL } from "./seo";

/**
 * Cloudflare Web Analytics: cookieless page-view counting. The token is public by design.
 * Cloudflare's "automatic setup" does not inject the beacon into HTML rendered by our Worker,
 * so the site loads it itself (dashboard mode: "Enable with JS Snippet installation").
 */
const BEACON_SRC = "https://static.cloudflareinsights.com/beacon.min.js";
const BEACON_TOKEN = "cbc42abab6054c81b9011d4fcc862f25";

/** Count only real visits to the live site: not the iOS app, localhost, previews or lovable.app. */
export function shouldCountVisits(hostname: string, native: boolean): boolean {
  return !native && hostname === new URL(SITE_URL).hostname;
}

/** Loads the beacon once, after hydration. It follows client-side navigation on its own. */
export function useVisitCounter() {
  useEffect(() => {
    if (!shouldCountVisits(window.location.hostname, isNative())) return;
    if (document.querySelector(`script[src="${BEACON_SRC}"]`)) return;
    const script = document.createElement("script");
    script.type = "module";
    script.src = BEACON_SRC;
    script.dataset["cfBeacon"] = JSON.stringify({ token: BEACON_TOKEN });
    document.head.appendChild(script);
  }, []);
}
