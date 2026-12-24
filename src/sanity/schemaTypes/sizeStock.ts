import { defineField, defineType } from "sanity";

import { ONE_SIZE, SIZES, sizeLabel } from "@/lib/catalogue/sizes";

/**
 * One size's stock inside one colourway. Real counts, not a boolean: the product
 * page's low-stock notice reads "Only 4 left in Teal Adire, M." and has to be true.
 */
export const sizeStock = defineType({
  name: "sizeStock",
  title: "Size",
  type: "object",
  fields: [
    defineField({
      name: "size",
      type: "string",
      options: {
        list: [...SIZES, ONE_SIZE].map((s) => ({ title: sizeLabel(s), value: s })),
        layout: "radio",
        direction: "horizontal",
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "quantity",
      title: "Units in stock",
      type: "number",
      initialValue: 0,
      validation: (rule) => rule.required().integer().min(0),
    }),
  ],
  preview: {
    select: { size: "size", quantity: "quantity" },
    prepare: ({ size, quantity }) => ({
      title: size ? sizeLabel(size) : size,
      subtitle: quantity > 0 ? `${quantity} in stock` : "Sold out",
    }),
  },
});
