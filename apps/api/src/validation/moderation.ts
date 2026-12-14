import { z } from "zod";

export const decideApplicationSchema = z.object({
  decisionNote: z.string().max(1000).optional(),
});

export const decidePropertySchema = z.object({
  reason: z.string().max(1000).optional(),
});

const imageInputSchema = z.object({
  url: z
    .string()
    .min(1)
    .max(2000)
    .refine(
      (value) => value.startsWith("/images/") || /^https?:\/\//i.test(value),
      "Image URL must be a local /images/ path or an http(s) URL",
    ),
  alt: z.string().min(1).max(300),
  sortOrder: z.number().int().min(0).max(50).optional(),
});

export const createPropertySchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(20).max(5000),
  addressLine1: z.string().trim().min(3).max(200),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(100),
  postcode: z.string().trim().min(2).max(20),
  neighbourhood: z.string().trim().min(2).max(100),
  country: z.string().trim().min(2).max(100).optional(),
  pricingUnit: z.enum(["MONTHLY", "DAILY", "NIGHTLY", "EVENT"]),
  pricePence: z.number().int().min(100).max(100_000_000),
  bedrooms: z.number().int().min(0).max(30).default(1),
  bathrooms: z.number().int().min(0).max(30).default(1),
  maxGuests: z.number().int().min(1).max(100).optional(),
  amenities: z.array(z.string().trim().min(1).max(80)).max(40).default([]),
  categoryId: z.string().cuid().optional(),
  categorySlug: z.string().trim().min(2).max(80).optional(),
  images: z.array(imageInputSchema).min(1).max(12),
  submitForApproval: z.boolean().optional().default(false),
});

export const addPropertyImagesSchema = z.object({
  images: z.array(imageInputSchema).min(1).max(12),
});
