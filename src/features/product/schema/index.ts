import { z } from "zod";

export const productSchema = z.object({
  name: z.string().min(1, "商品名は必須です"),
  description: z.string().min(1, "説明は必須です"),
  price: z.number().min(0, "価格は0以上である必要があります"),
  stock: z.number().int().min(0, "在庫は0以上である必要があります"),
  imageUrl: z.string().url().optional().nullable(),
});

export type ProductInput = z.infer<typeof productSchema>;
