import { z } from "zod";

/**
 * ポイント使用スキーマ
 */
export const RedeemPointsSchema = z.object({
  points: z.number().int().positive(),
  orderId: z.string().optional(),
});

export type RedeemPointsInput = z.infer<typeof RedeemPointsSchema>;

/**
 * ポイント付与スキーマ
 */
export const EarnPointsSchema = z.object({
  userId: z.string(),
  amount: z.number().int().positive(),
  description: z.string(),
  orderId: z.string().optional(),
  expiresAt: z.string().datetime().optional(),
});

export type EarnPointsInput = z.infer<typeof EarnPointsSchema>;

/**
 * ボーナスポイント付与スキーマ
 */
export const GrantBonusPointsSchema = z.object({
  userId: z.string(),
  amount: z.number().int().positive(),
  description: z.string(),
});

export type GrantBonusPointsInput = z.infer<typeof GrantBonusPointsSchema>;

/**
 * 会員ランク更新スキーマ
 */
export const UpdateMembershipTierSchema = z.object({
  userId: z.string(),
});

export type UpdateMembershipTierInput = z.infer<typeof UpdateMembershipTierSchema>;
