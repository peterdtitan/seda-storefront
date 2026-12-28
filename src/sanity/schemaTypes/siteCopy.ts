import { defineArrayMember, defineField, defineType } from "sanity";

/**
 * Every string the design hard-codes in shared.jsx's COPY object, as one editable
 * singleton. Voice: plain, confident, unhurried. Sentence case for body copy, never
 * title case, no full stop on a heading, British/Nigerian spelling, no emoji.
 */
export const siteCopy = defineType({
  name: "siteCopy",
  title: "Site copy",
  type: "document",
  groups: [
    { name: "announcement", title: "Announcement", default: true },
    { name: "home", title: "Home" },
    { name: "shop", title: "Shop" },
    { name: "story", title: "Our story" },
    { name: "lookbook", title: "Lookbook" },
    { name: "contact", title: "Contact" },
    { name: "sizeGuide", title: "Size guide" },
  ],
  fields: [
    defineField({
      name: "announcement",
      title: "Announcement bar",
      description:
        "The line above the header. Leave it switched off between drops rather than deleting the text.",
      type: "object",
      group: "announcement",
      options: { collapsible: true, collapsed: false },
      fields: [
        defineField({
          name: "enabled",
          title: "Show it",
          type: "boolean",
          initialValue: false,
        }),
        defineField({
          name: "message",
          type: "string",
          description: "One line. It sits above everything, so it has to earn the room.",
          validation: (rule) => rule.max(90).warning("Over 90 characters wraps on a phone."),
        }),
        defineField({
          name: "linkLabel",
          title: "Link text",
          type: "string",
          description: "Optional. Leave empty for a message with nothing to click.",
        }),
        defineField({
          name: "linkHref",
          title: "Link target",
          type: "string",
          description: "A path on this site, like /shop, or a full https:// address.",
        }),
        defineField({
          name: "startsAt",
          title: "Show from",
          type: "datetime",
          description: "Optional. Before this it stays hidden even when switched on.",
        }),
        defineField({
          name: "endsAt",
          title: "Hide after",
          type: "datetime",
          description:
            "Optional, and the useful one: a drop announcement that expires by itself is one nobody has to remember to take down.",
        }),
      ],
    }),
    defineField({
      name: "tagline",
      description: "Under the hero headline and in the footer.",
      type: "string",
      group: "home",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "heroEyebrow",
      type: "string",
      group: "home",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "heroHeadline",
      description: "Line break where the design breaks it: Contemporary / Adire.",
      type: "text",
      rows: 2,
      group: "home",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "heroImage",
      type: "productImage",
      group: "home",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "manifestoEyebrow",
      type: "string",
      group: "home",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "manifestoHeadline",
      description: "The oxblood band. Clothing should feel like art you can actually live in.",
      type: "text",
      rows: 3,
      group: "home",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "manifestoBody",
      type: "text",
      rows: 3,
      group: "home",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "manifestoImage",
      type: "productImage",
      group: "home",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "stripImages",
      title: "Image strip",
      description: "Four full-bleed photographs between the manifesto and the design study.",
      type: "array",
      of: [defineArrayMember({ type: "productImage" })],
      group: "home",
      validation: (rule) => rule.required().length(4),
    }),
    defineField({
      name: "designStudyProduct",
      title: "Design study",
      description: "The garment the home page's closing study points at.",
      type: "reference",
      to: [{ type: "product" }],
      group: "home",
    }),

    defineField({
      name: "shopEyebrow",
      type: "string",
      group: "shop",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "shopBannerImage",
      type: "productImage",
      group: "shop",
      validation: (rule) => rule.required(),
    }),

    defineField({
      name: "meaning",
      description: "The story hero. Șèdá is a Yoruba word meaning to create.",
      type: "string",
      group: "story",
      validation: (rule) => rule.required(),
    }),
    defineField({ name: "storyHeroImage", type: "productImage", group: "story" }),
    defineField({
      name: "mission",
      type: "text",
      rows: 4,
      group: "story",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "vision",
      type: "text",
      rows: 3,
      group: "story",
      validation: (rule) => rule.required(),
    }),
    defineField({ name: "missionImage", type: "productImage", group: "story" }),
    defineField({
      name: "values",
      title: "Core values",
      type: "array",
      group: "story",
      of: [
        defineArrayMember({
          type: "object",
          name: "value",
          fields: [
            defineField({ name: "title", type: "string", validation: (rule) => rule.required() }),
            defineField({
              name: "body",
              type: "text",
              rows: 3,
              validation: (rule) => rule.required(),
            }),
          ],
        }),
      ],
      validation: (rule) => rule.required().length(3),
    }),
    defineField({
      name: "processSteps",
      title: "Creative process",
      type: "array",
      group: "story",
      of: [
        defineArrayMember({
          type: "object",
          name: "processStep",
          fields: [
            defineField({ name: "title", type: "string", validation: (rule) => rule.required() }),
            defineField({
              name: "body",
              type: "text",
              rows: 3,
              validation: (rule) => rule.required(),
            }),
            defineField({ name: "image", type: "productImage" }),
          ],
          preview: { select: { title: "title", media: "image.asset" } },
        }),
      ],
      validation: (rule) => rule.required().length(4),
    }),
    defineField({
      name: "people",
      title: "Closing line",
      description: "If you care about what you wear and care about quality…",
      type: "text",
      rows: 3,
      group: "story",
      validation: (rule) => rule.required(),
    }),

    defineField({
      name: "lookbookIntro",
      type: "text",
      rows: 3,
      group: "lookbook",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "lookbookEyebrow",
      type: "string",
      group: "lookbook",
      validation: (rule) => rule.required(),
    }),

    defineField({
      name: "email",
      type: "string",
      group: "contact",
      validation: (rule) => rule.required().email(),
    }),
    defineField({
      name: "phone",
      description: "Unformatted, the way the brand writes it: 08160110390.",
      type: "string",
      group: "contact",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "social",
      type: "string",
      group: "contact",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "studio",
      description: "Lagos · Abuja",
      type: "string",
      group: "contact",
      validation: (rule) => rule.required(),
    }),
    defineField({ name: "contactImage", type: "productImage", group: "contact" }),
    defineField({
      name: "shippingCopy",
      title: "Site-wide shipping copy",
      description: "The product page's Shipping tab when a garment does not override it.",
      type: "text",
      rows: 3,
      group: "contact",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "sizeGuideIntro",
      title: "Size guide introduction",
      description:
        "Above the charts. Leave empty for the default: the measurements are of the garment, in inches.",
      type: "text",
      rows: 4,
      group: "sizeGuide",
      validation: (rule) => rule.max(1200),
    }),
    defineField({
      name: "sizeCharts",
      title: "Size charts",
      description: "One chart per garment, each with its own columns, rows and fit notes.",
      type: "array",
      group: "sizeGuide",
      validation: (rule) => rule.max(10),
      of: [
        defineArrayMember({
          type: "object",
          name: "sizeChart",
          fields: [
            defineField({
              name: "title",
              type: "string",
              description: "Șèdá Dart Cargos",
              validation: (rule) => rule.required().max(80),
            }),
            defineField({
              name: "products",
              description: "The pieces this chart is for. Their pages link straight to it.",
              type: "array",
              of: [defineArrayMember({ type: "reference", to: [{ type: "product" }], weak: true })],
            }),
            defineField({
              name: "columns",
              description: "The header row, left to right: Size, Waist (in), Hip (in)…",
              type: "array",
              of: [defineArrayMember({ type: "string" })],
              validation: (rule) => rule.required().min(2).max(8),
            }),
            defineField({
              name: "rows",
              type: "array",
              validation: (rule) => rule.required().min(1).max(12),
              of: [
                defineArrayMember({
                  type: "object",
                  name: "sizeChartRow",
                  fields: [
                    defineField({
                      name: "cells",
                      description: "One per column, in the same order as the header.",
                      type: "array",
                      of: [defineArrayMember({ type: "string" })],
                    }),
                  ],
                  preview: {
                    select: { cells: "cells" },
                    prepare: ({ cells }: { cells?: string[] }) => ({
                      title: (cells ?? []).join("  ·  ") || "Empty row",
                    }),
                  },
                }),
              ],
            }),
            defineField({
              name: "notes",
              title: "Fit notes",
              type: "array",
              of: [defineArrayMember({ type: "string" })],
              validation: (rule) => rule.max(8),
            }),
          ],
          preview: { select: { title: "title" } },
        }),
      ],
    }),
  ],
  preview: { prepare: () => ({ title: "Site copy" }) },
});
