import { z } from "zod";

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(1, "コメントは必須です"),
  productId: z.string(),
});

export type ReviewInput = z.infer<typeof reviewSchema>;
