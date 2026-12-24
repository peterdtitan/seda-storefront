"use client";

import { openConsentSettings } from "@/lib/consent/client";

/** Reopens the cookie banner, so a choice can be changed as easily as it was made. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={openConsentSettings}>
      Cookie settings
    </button>
  );
}
