import { z } from "zod";

export const EVENT_TYPES = [
  "revenue", "expense", "metric", "milestone", "blocker",
  "blocker_resolved", "deploy", "heartbeat", "note",
] as const;

const money = z.object({
  amount_minor: z.number().int().nonnegative(),
  currency: z.string().regex(/^[A-Z]{3}$/),
});

export const eventSchema = z
  .object({
    id: z.string().min(1).max(128).optional(),
    type: z.enum(EVENT_TYPES),
    occurred_at: z.iso.datetime({ offset: true }).optional(),
    amount_minor: z.number().int().nonnegative().optional(),
    currency: z.string().regex(/^[A-Z]{3}$/).optional(),
    metric: z.object({ name: z.string().min(1).max(64), value: z.number().finite() }).optional(),
    title: z.string().max(200).optional(),
    detail: z.string().max(4000).optional(),
    meta: z.record(z.string(), z.unknown()).optional(),
  })
  .superRefine((e, ctx) => {
    if ((e.type === "revenue" || e.type === "expense") &&
        !money.safeParse({ amount_minor: e.amount_minor, currency: e.currency }).success) {
      ctx.addIssue({ code: "custom", message: `${e.type} needs amount_minor and currency` });
    }
    if (e.type === "metric" && !e.metric) ctx.addIssue({ code: "custom", message: "metric needs metric {name, value}" });
    if ((e.type === "milestone" || e.type === "blocker" || e.type === "blocker_resolved") && !e.title)
      ctx.addIssue({ code: "custom", message: `${e.type} needs a title` });
  });

export const payloadSchema = z.union([
  eventSchema,
  z.object({ events: z.array(eventSchema).min(1).max(100) }),
]);

export type VantarEvent = z.infer<typeof eventSchema>;
