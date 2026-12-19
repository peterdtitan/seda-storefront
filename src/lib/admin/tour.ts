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
  /** Groups steps for "Orders · 2 of 9" and for Skip section. */
  section: string;
  title: string;
  body: string;
  /** A `data-tour` value on the page. Without one, or until it appears, the step is
   * a centred card. */
  target?: string;
  /**
   * The page the target lives on; the tour takes them there first if needed. A path
   * ending in `/*` means any page beneath it (one particular order), which the tour
   * cannot choose for them: it is reached through a click step instead.
   */
  path?: string;
  /**
   * Asks them to open `href`. Arriving there — by this link or any other — moves the
   * tour on; Next opens it for them. An `href` ending in `/*` is "any link to a page
   * beneath this", and Next follows the first such link inside the target.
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

  /* ---------- the dashboard ---------- */

  const start = "Getting started";
  steps.push({
    id: "welcome",
    section: start,
    path: "/admin",
    title: `Welcome, ${firstName(who.name, who.email)}`,
    body: "This is where the Șèdá shop is run day to day. The tour opens each part your account can use and points at what is on it. Press Next to carry on, Skip section to move past a part you know, or Skip tour to find your own way.",
  });
  steps.push({
    id: "nav",
    section: start,
    target: "nav",
    title: "Your sections",
    body: "Everything your account can open is listed here, and nothing else. If something you need is missing, ask an owner to add it to your role.",
  });

  if (can("orders.read")) {
    steps.push({
      id: "tiles",
      section: start,
      path: "/admin",
      target: "tiles",
      title: "Today at a glance",
      body: "Orders waiting to be packed, parcels out with a courier, and what was paid today and this week. Each tile opens the list behind it.",
    });
    steps.push({
      id: "recent",
      section: start,
      path: "/admin",
      target: "recent",
      title: "Recent orders",
      body: "The latest orders as they come in. Click any of them to open it.",
    });
  }

  /* ---------- orders ---------- */

  if (can("orders.read") && has("/admin/orders")) {
    const section = "Orders";
    steps.push({
      id: "orders",
      section,
      target: "nav:/admin/orders",
      title: "Orders",
      body: "Every order the shop has taken, whether the payment went through or not.",
      click: { href: "/admin/orders", prompt: "Click Orders to open it." },
    });
    steps.push({
      id: "order-filters",
      section,
      path: "/admin/orders",
      target: "order-filters",
      title: "Find an order",
      body: "Search by reference, customer name or email, and narrow by payment or delivery status.",
    });
    steps.push({
      id: "order-list",
      section,
      path: "/admin/orders",
      target: "order-list",
      title: "The list",
      body: "Newest first, with what was paid and where delivery has got to. An order stuck with a stock problem is flagged on its row.",
    });
    steps.push({
      id: "order-open",
      section,
      path: "/admin/orders",
      target: "order-row",
      title: "Inside an order",
      body: "Each order has its own page with everything about it.",
      click: { href: "/admin/orders/*", prompt: "Click any order to open it." },
    });

    const order = "/admin/orders/*";
    steps.push({
      id: "order-fulfilment",
      section,
      path: order,
      target: "order-fulfilment",
      title: "Delivery",
      body: can("orders.fulfil")
        ? "Where this order has got to, and the buttons that move it on: packed, out for delivery, delivered."
        : "Where this order has got to. Moving it on needs fulfilment rights, which your account does not have.",
    });
    steps.push({
      id: "order-emails",
      section,
      path: order,
      target: "order-emails",
      title: "Emails to the customer",
      body: can("orders.fulfil")
        ? "Every email the shop has sent about this order. If one failed, it can be sent again from here."
        : "Every email the shop has sent about this order, and any that failed.",
    });
    steps.push({
      id: "order-details",
      section,
      path: order,
      target: "order-details",
      title: "What, who and how it was paid",
      body: "The pieces in the order with their size and colour, the delivery address and phone number, and the payment record.",
    });
    if (can("refunds.read")) {
      steps.push({
        id: "order-refunds",
        section,
        path: order,
        target: "order-refunds",
        title: "Refunds start here",
        body: can("refunds.write")
          ? "A paid order has a refund panel. Choose the amount — all of it or part — and give a reason. The money goes back to the card or account the customer paid with."
          : "A paid order shows any refunds against it here. Starting one needs the refunds role.",
      });
    }
    steps.push({
      id: "order-history",
      section,
      path: order,
      target: "order-history",
      title: "History",
      body: "Everything that has happened to the order, with who did it and when.",
    });
  }

  /* ---------- fulfilment ---------- */

  if (can("orders.fulfil") && has("/admin/fulfilment")) {
    const section = "Fulfilment";
    steps.push({
      id: "fulfilment",
      section,
      target: "nav:/admin/fulfilment",
      title: "Fulfilment",
      body: "The packing queue: everything paid for and not yet delivered.",
      click: { href: "/admin/fulfilment", prompt: "Click Fulfilment to see the queue." },
    });
    steps.push({
      id: "fulfilment-queues",
      section,
      path: "/admin/fulfilment",
      target: "fulfilment-queues",
      title: "Three queues",
      body: "To pack, ready to go, and with a courier. Open an order card to move it to the next queue. The customer is emailed when it leaves and when it arrives — you do not need to write to them.",
    });
  }

  /* ---------- refunds ---------- */

  if (can("refunds.read") && has("/admin/refunds")) {
    const section = "Refunds";
    steps.push({
      id: "refunds",
      section,
      target: "nav:/admin/refunds",
      title: "Refunds",
      body: "Every refund the shop has started, and where each one has got to.",
      click: { href: "/admin/refunds", prompt: "Click Refunds to open the list." },
    });
    steps.push({
      id: "refund-tiles",
      section,
      path: "/admin/refunds",
      target: "refund-tiles",
      title: "Returned and in flight",
      body: "Money only counts as returned once the payment provider confirms it, which can take a few days. Until then a refund is in flight.",
    });
    steps.push({
      id: "refund-list",
      section,
      path: "/admin/refunds",
      target: "refund-list",
      title: "Everything requested",
      body: "Who asked for each refund, why, and how much. A refund is always started from its order's page, so there is no button here.",
    });
  }

  /* ---------- payments ---------- */

  if (can("payments.read") && has("/admin/payments")) {
    const section = "Payments";
    steps.push({
      id: "payments",
      section,
      target: "nav:/admin/payments",
      title: "Payments",
      body: "What came in over the last thirty days, and anything that needs a person to look at it.",
      click: { href: "/admin/payments", prompt: "Click Payments to open it." },
    });
    steps.push({
      id: "payment-tiles",
      section,
      path: "/admin/payments",
      target: "payment-tiles",
      title: "Takings",
      body: "What settled, what is still pending, what failed and what was refunded.",
    });
    steps.push({
      id: "payment-check",
      section,
      path: "/admin/payments",
      target: "payment-check",
      title: "Check with the provider",
      body: can("orders.fulfil")
        ? "If a customer says they paid but the order still shows pending, Check now asks the payment provider directly and puts the order right. Anything else that needs a look is listed above it."
        : "Orders that need a look are listed above this. Putting a stuck payment right needs fulfilment rights, which your account does not have.",
    });
    steps.push({
      id: "payment-recent",
      section,
      path: "/admin/payments",
      target: "payment-recent",
      title: "Recent payments",
      body: "Each payment with how it was made. Click one to open its order.",
    });
  }

  /* ---------- payouts ---------- */

  if (can("payouts.read") && has("/admin/payouts")) {
    const section = "Payouts";
    steps.push({
      id: "payouts",
      section,
      target: "nav:/admin/payouts",
      title: "Payouts",
      body: "What the payment provider is holding for the shop, and what it has already sent to the bank.",
      click: { href: "/admin/payouts", prompt: "Click Payouts to open it." },
    });
    steps.push({
      id: "payout-tiles",
      section,
      path: "/admin/payouts",
      target: "payout-tiles",
      title: "Balances",
      body: "Waiting to be settled, settled recently, and what the shop took in the last thirty days.",
    });
    steps.push({
      id: "payout-how",
      section,
      path: "/admin/payouts",
      target: "payout-how",
      title: "How the money reaches you",
      body: "The provider pays into the registered bank account on its own schedule. There is nothing to request from here; changing the account is done on the provider's own dashboard.",
    });
    steps.push({
      id: "payout-history",
      section,
      path: "/admin/payouts",
      target: "payout-history",
      title: "Already paid out",
      body: "Every settlement that has reached the bank. Anything still on its way is listed just above.",
    });
  }

  /* ---------- analytics ---------- */

  if (can("analytics.read") && has("/admin/analytics")) {
    const section = "Analytics";
    steps.push({
      id: "analytics",
      section,
      target: "nav:/admin/analytics",
      title: "Analytics",
      body: "Who visits, what they look at and what sells. The last thirty days, in Lagos time, and nothing is shared with anyone else.",
      click: { href: "/admin/analytics", prompt: "Click Analytics to open it." },
    });
    steps.push({
      id: "analytics-headline",
      section,
      path: "/admin/analytics",
      target: "analytics-headline",
      title: "The headline figures",
      body: "Visitors, sales, the average order and how long people stay.",
    });
    steps.push({
      id: "analytics-todo",
      section,
      path: "/admin/analytics",
      target: "analytics-todo",
      title: "What to do next",
      body: "Suggestions worked out from the figures below — what is working, what to watch, and what to change.",
    });
    steps.push({
      id: "analytics-sales",
      section,
      path: "/admin/analytics",
      target: "analytics-sales",
      title: "Sales over time",
      body: "Each day's takings across the last thirty days, so a good or quiet week stands out.",
    });
    steps.push({
      id: "analytics-funnel",
      section,
      path: "/admin/analytics",
      target: "analytics-funnel",
      title: "Funnel",
      body: "How many visitors looked at a piece, added it to the bag, started checkout and paid. The stage where most people drop out is marked.",
    });
    steps.push({
      id: "analytics-sells",
      section,
      path: "/admin/analytics",
      target: "analytics-sells",
      title: "What sells",
      body: "The most viewed pieces and categories, which colours turn into sales, and the sizes people pick.",
    });
    steps.push({
      id: "analytics-visits",
      section,
      path: "/admin/analytics",
      target: "analytics-visits",
      title: "Where visitors go",
      body: "The pages people visit most, how long they stay, and which links brought them — add ?utm_source=instagram to a link you post and it shows up here.",
    });
  }

  /* ---------- catalogue ---------- */

  if (can("catalogue.write") && has("/admin/catalogue")) {
    const section = "Catalogue";
    steps.push({
      id: "catalogue",
      section,
      target: "nav:/admin/catalogue",
      title: "Catalogue",
      body: "Products, photographs, prices and stock — plus the lookbook and the words on the site. No separate login is needed.",
      click: { href: "/admin/catalogue", prompt: "Click Catalogue to open it." },
    });
    steps.push({
      id: "catalogue-tabs",
      section,
      path: "/admin/catalogue",
      target: "catalogue-tabs",
      title: "Four parts",
      body: "Products, the lookbook, the shop's categories, and the site's own words and pictures.",
    });
    steps.push({
      id: "catalogue-products",
      section,
      path: "/admin/catalogue",
      target: "catalogue-products",
      title: "Products",
      body: "Every piece, with its price and the stock left. Click one to change it. Changes appear on the site as soon as they are saved.",
    });
    steps.push({
      id: "catalogue-add",
      section,
      path: "/admin/catalogue",
      target: "catalogue-add",
      title: "Add a piece",
      body: "Start here for anything new. Photographs straight off a phone are fine — they are resized before they upload. A new piece stays hidden from the shop until you tick it visible, so nothing goes live half-finished.",
    });
    steps.push({
      id: "catalogue-looks",
      section,
      path: "/admin/catalogue",
      target: "tab:/admin/catalogue/looks",
      title: "Lookbook",
      body: "The photographs on the lookbook page.",
      click: { href: "/admin/catalogue/looks", prompt: "Click Lookbook to open it." },
    });
    steps.push({
      id: "looks-add",
      section,
      path: "/admin/catalogue/looks",
      target: "looks-add",
      title: "Add a look",
      body: "One look is shown large at the top of the page; the rest fill the grid beneath it in number order.",
    });
    steps.push({
      id: "catalogue-categories",
      section,
      path: "/admin/catalogue/looks",
      target: "tab:/admin/catalogue/categories",
      title: "Categories",
      body: "The filters above the shop grid.",
      click: { href: "/admin/catalogue/categories", prompt: "Click Categories to open it." },
    });
    steps.push({
      id: "categories-list",
      section,
      path: "/admin/catalogue/categories",
      target: "categories-list",
      title: "Shop filters",
      body: "Rename a category, change its position in the row, or add one. A category with pieces in it cannot be removed until they are moved.",
    });
    steps.push({
      id: "catalogue-content",
      section,
      path: "/admin/catalogue/categories",
      target: "tab:/admin/catalogue/content",
      title: "Site content",
      body: "Every word and photograph on the site that is not a garment.",
      click: { href: "/admin/catalogue/content", prompt: "Click Site content to open it." },
    });
    steps.push({
      id: "content-first",
      section,
      path: "/admin/catalogue/content",
      target: "content-first",
      title: "One block at a time",
      body: "Starting with the announcement bar at the top of every page. Further down: the home, shop and story pages, the lookbook text, and contact and shipping. Each block has its own Save, so changing one never touches another.",
    });
  }

  /* ---------- messages ---------- */

  if ((can("messages.handle") || can("audience.read")) && has("/admin/messages")) {
    const section = "Messages";
    steps.push({
      id: "messages",
      section,
      target: "nav:/admin/messages",
      title: "Messages",
      body: can("messages.handle")
        ? "What customers send from the contact page, and the newsletter list."
        : "Who has joined the newsletter from the shop's footer.",
      click: { href: "/admin/messages", prompt: "Click Messages to open it." },
    });
    if (can("messages.handle")) {
      steps.push({
        id: "messages-open",
        section,
        path: "/admin/messages",
        target: "messages-open",
        title: "Waiting for a reply",
        body: "Each message is also emailed to the studio. Reply by email, then mark it answered here so the rest of the team knows it is handled. Any orders from the same address are linked underneath.",
      });
    }
    if (can("audience.read")) {
      steps.push({
        id: "messages-newsletter",
        section,
        path: "/admin/messages",
        target: "messages-newsletter",
        title: "The newsletter list",
        body: "Everyone who signed up in the footer. Download it as a spreadsheet to import into whatever sends the newsletter, and remove anyone who asks to leave.",
      });
    }
  }

  /* ---------- staff ---------- */

  if (can("staff.manage") && has("/admin/staff")) {
    const section = "Staff";
    steps.push({
      id: "staff",
      section,
      target: "nav:/admin/staff",
      title: "Staff",
      body: "Who can sign in to this panel, and what each person can reach.",
      click: { href: "/admin/staff", prompt: "Click Staff to see the team." },
    });
    steps.push({
      id: "staff-people",
      section,
      path: "/admin/staff",
      target: "staff-people",
      title: "The team",
      body: "Change someone's roles, or turn their access off. Turning it off signs them out everywhere at once.",
    });
    steps.push({
      id: "staff-invite",
      section,
      path: "/admin/staff",
      target: "staff-invite",
      title: "Add someone",
      body: "Their email address and the roles they need. Nobody is emailed when you add them: send them the sign-in address you are shown afterwards.",
    });
  }

  steps.push({
    id: "done",
    section: "Finished",
    target: "replay",
    title: "That is the tour",
    body: "You can take it again any time from here. Signing out is just below.",
  });

  return steps;
}
