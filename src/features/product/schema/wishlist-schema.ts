import { z } from "zod";

// ウィッシュリストに追加
export const AddToWishlistSchema = z.object({
  productId: z.string(),
});

export type AddToWishlistInput = z.infer<typeof AddToWishlistSchema>;

// ウィッシュリストから削除
export const RemoveFromWishlistSchema = z.object({
  productId: z.string(),
});

export type RemoveFromWishlistInput = z.infer<typeof RemoveFromWishlistSchema>;
