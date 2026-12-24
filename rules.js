import { z } from "zod";
import { ObjectId } from "mongodb";
export const id = (value) =>
  new ObjectId(
    z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .parse(value),
  );
export const text = z.string().trim().min(1).max(1000);
export const image = z
  .string()
  .max(2000)
  .regex(/^(https?:\/\/|\/[\w-]).+/);
const count = z.coerce.number().int().positive().max(100000);
export const category = z.object({ name: text, description: text, image });
export const offer = category.extend({
  price: count,
  min: count,
  category: text,
  extra: z.string().max(1500),
  visible: z.boolean(),
  menu: z
    .array(
      z.object({
        name: text,
        description: text,
        category: text,
        image: z.union([image, z.literal("")]).default(""),
      }),
    )
    .min(1)
    .max(60),
});
export function quote(input, p) {
  const event = z
    .object({
      date: z.iso
        .date()
        .refine(
          (v) =>
            v >= new Date(Date.now() + 21600000).toISOString().slice(0, 10),
          "Choose today or later",
        ),
      guests: count.min(p.min),
      location: text,
      type: text,
      notes: z.string().max(2000),
    })
    .parse(input);
  return {
    ...event,
    package: p,
    manager: p.manager,
    total: p.price * event.guests,
    status: "Pending",
    payment: "Pending",
    created: new Date(),
  };
}
export const transitions = {
  customer: { Pending: ["Cancelled"] },
  manager: {
    Pending: ["Confirmed", "Rejected"],
    Confirmed: ["Preparation"],
    Preparation: ["In Progress"],
    "In Progress": ["Completed"],
  },
};
