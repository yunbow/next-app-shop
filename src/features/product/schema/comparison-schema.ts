import { z } from "zod";

// 商品比較リスト作成
export const CreateComparisonSchema = z.object({
  name: z.string().min(1, "名前は必須です").max(100),
  productIds: z.array(z.string()).min(2, "最低2つの商品が必要です").max(5, "最大5つまで比較できます"),
});

export type CreateComparisonInput = z.infer<typeof CreateComparisonSchema>;

// 商品比較リスト更新
export const UpdateComparisonSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(100).optional(),
});

export type UpdateComparisonInput = z.infer<typeof UpdateComparisonSchema>;

// 商品を比較リストに追加
export const AddToComparisonSchema = z.object({
  comparisonId: z.string(),
  productId: z.string(),
});

export type AddToComparisonInput = z.infer<typeof AddToComparisonSchema>;

// 商品を比較リストから削除
export const RemoveFromComparisonSchema = z.object({
  comparisonId: z.string(),
  productId: z.string(),
});

export type RemoveFromComparisonInput = z.infer<typeof RemoveFromComparisonSchema>;
