import { catalogueAccess } from "@/lib/catalogue/read";
import { requirePermission } from "@/lib/auth/permissions";
import type { SanityAccess } from "@/sanity/lib/writeClient";

import { Tabs } from "@/components/admin/catalogue/Tabs";
import s from "@/components/admin/catalogue/catalogue.module.css";

export const dynamic = "force-dynamic";

// Read by whoever runs the shop, who can do nothing about any of these but pass them
// on — so each says what is wrong in words that survive being forwarded.
const BLOCKED: Record<Exclude<SanityAccess, "ok">, string> = {
  missing:
    "The catalogue is not connected to Sanity on this deployment (SANITY_API_WRITE_TOKEN is not set), so nothing here can be read or saved.",
  rejected:
    "Sanity refused this deployment's catalogue key (SANITY_API_WRITE_TOKEN). It is wrong, revoked, or from another project, so nothing here can be read or saved.",
  "read-only":
    "This deployment's catalogue key (SANITY_API_WRITE_TOKEN) can read from Sanity but not save. It needs the Editor role.",
  unreachable:
    "Sanity did not answer just now. Reload the page in a minute; nothing has been lost.",
};

/**
 * The gate for everything under /admin/catalogue.
 *
 * One check here rather than one per page, and every server action repeats it — a
 * layout guard stops a page rendering but does nothing about a POST aimed straight
 * at an action.
 */
export default async function CatalogueLayout({ children }: { children: React.ReactNode }) {
  await requirePermission("catalogue.write");

  const access = await catalogueAccess();

  if (access !== "ok") {
    return (
      <>
        <h1 className={s.title}>Catalogue</h1>
        <p className={s.emptyState}>{BLOCKED[access]}</p>
      </>
    );
  }

  return (
    <>
      <Tabs />
      {children}
    </>
  );
}
