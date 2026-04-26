import { z } from "zod";

// 商品検索・フィルター
export const ProductFilterSchema = z.object({
  query: z.string().optional(),
  categoryIds: z.array(z.string()).optional(),
  tagIds: z.array(z.string()).optional(),
  minPrice: z.number().min(0).optional(),
  maxPrice: z.number().min(0).optional(),
  minRating: z.number().min(1).max(5).optional(),
  inStock: z.boolean().optional(),
  sortBy: z.enum(["newest", "oldest", "price_asc", "price_desc", "rating", "popular"]).default("newest"),
  limit: z.number().int().min(1).max(100).default(20),
  cursor: z.string().optional(),
});

export type ProductFilterInput = z.infer<typeof ProductFilterSchema>;
