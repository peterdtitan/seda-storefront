import type { Permission } from "@/lib/auth/permissions";

/**
 * The welcome tour, as data.
 *
 * Built per person on the server from what their account can actually do, so a
 * delivery driver hears about the packing queue and nothing about payouts. The
 * client component only walks the list; it knows nothing about roles.
 *
 * No server imports here: the tour component imports these types.
 */
export type TourStep = {
  id: string;
  title: string;
  body: string;
  /** A `data-tour` value on the page. Without one the step is a centred card. */
  target?: string;
  /** The page the target lives on. The tour takes them there first if needed. */
  path?: string;
  /**
   * Asks them to click the target. Clicking it moves the tour on; Next does the click
   * for them. `href` is where the click goes.
   */
  click?: { href: string; prompt: string };
};

type Who = {
  name: string | null;
  email: string;
  can: (permission: Permission) => boolean;
  /** The hrefs in this person's nav, so the tour never points at a link they lack. */
  nav: string[];
};

function firstName(name: string | null, email: string) {
  return name?.trim().split(/\s+/)[0] || email.split("@")[0];
}

export function tourFor(who: Who): TourStep[] {
  const { can } = who;
  const has = (href: string) => who.nav.includes(href);
  const steps: TourStep[] = [];

  steps.push({
    id: "welcome",
    path: "/admin",
    title: `Welcome, ${firstName(who.name, who.email)}`,
    body: "This is where the Șèdá shop is run day to day. Here is a quick look at what your account can do — about a minute. Press Next to carry on, or Skip tour to find your own way.",
  });

  steps.push({
    id: "nav",
    target: "nav",
    title: "Your sections",
    body: "Everything your account can open is listed here, and nothing else. If something you need is missing, ask an owner to add it to your role.",
  });

  if (can("orders.read")) {
    steps.push({
      id: "tiles",
      path: "/admin",
      target: "tiles",
      title: "Today at a glance",
      body: "Orders waiting to be packed, parcels out with a courier, and what was paid today and this week. Each tile opens the list behind it.",
    });
  }

  if (can("orders.read") && has("/admin/orders")) {
    steps.push({
      id: "orders",
      target: "nav:/admin/orders",
      title: "Orders",
      body: "Every order the shop has taken, whether the payment went through or not.",
      click: { href: "/admin/orders", prompt: "Click Orders to open it." },
    });
    steps.push({
      id: "order-filters",
      path: "/admin/orders",
      target: "order-filters",
      title: "Find an order",
      body: "Search by reference, customer name or email, and narrow by payment or delivery status. Open any order for its items, the delivery address and everything that has happened to it.",
    });
  }

  if (can("orders.fulfil") && has("/admin/fulfilment")) {
    steps.push({
      id: "fulfilment",
      target: "nav:/admin/fulfilment",
      title: "Fulfilment",
      body: "The packing queue. Move each paid order to packed, then out for delivery, then delivered. The customer is emailed when it leaves and when it arrives — you do not need to write to them.",
      click: { href: "/admin/fulfilment", prompt: "Click Fulfilment to see the queue." },
    });
  }

  if (can("refunds.read") && has("/admin/refunds")) {
    steps.push({
      id: "refunds",
      target: "nav:/admin/refunds",
      title: "Refunds",
      body: can("refunds.write")
        ? "A refund is started from the order's own page. This list follows each one until the payment provider confirms the money is back with the customer, which can take a few days."
        : "Every refund and where it has got to. The money is only back with the customer once the payment provider confirms it.",
      click: { href: "/admin/refunds", prompt: "Click Refunds to open the list." },
    });
  }

  if (can("payments.read") && has("/admin/payments")) {
    steps.push({
      id: "payments",
      target: "nav:/admin/payments",
      title: "Payments",
      body: "What came in, what failed, and anything that needs a person to look at it.",
      click: { href: "/admin/payments", prompt: "Click Payments to open it." },
    });
  }

  if (can("payouts.read") && has("/admin/payouts")) {
    steps.push({
      id: "payouts",
      target: "nav:/admin/payouts",
      title: "Payouts",
      body: "Your balance with the payment provider and what it has already paid into the shop's bank account.",
      click: { href: "/admin/payouts", prompt: "Click Payouts to open it." },
    });
  }

  if (can("analytics.read") && has("/admin/analytics")) {
    steps.push({
      id: "analytics",
      target: "nav:/admin/analytics",
      title: "Analytics",
      body: "Who visits, what they look at, what goes into the bag and what sells. The charts cover the last 30 days, in Lagos time.",
      click: { href: "/admin/analytics", prompt: "Click Analytics to open it." },
    });
  }

  if (can("catalogue.write") && has("/admin/catalogue")) {
    steps.push({
      id: "catalogue",
      target: "nav:/admin/catalogue",
      title: "Catalogue",
      body: "Products, photographs, prices and stock — plus the lookbook and the words on the site.",
      click: { href: "/admin/catalogue", prompt: "Click Catalogue to open it." },
    });
    steps.push({
      id: "catalogue-add",
      path: "/admin/catalogue",
      target: "catalogue-add",
      title: "Add a piece",
      body: "Start here for anything new. Photographs straight off a phone are fine — they are resized before they upload. A new piece stays hidden from the shop until you tick it visible, so nothing goes live half-finished.",
    });
  }

  if (can("staff.manage") && has("/admin/staff")) {
    steps.push({
      id: "staff",
      target: "nav:/admin/staff",
      title: "Staff",
      body: "Add colleagues and choose what each of them can reach. Nobody is emailed when you add them: send them the sign-in address you are shown afterwards.",
      click: { href: "/admin/staff", prompt: "Click Staff to see the team." },
    });
  }

  steps.push({
    id: "done",
    target: "replay",
    title: "That is the tour",
    body: "You can take it again any time from here. Signing out is just below.",
  });

  return steps;
}
