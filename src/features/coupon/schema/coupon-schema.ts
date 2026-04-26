import { z } from "zod";

/**
 * クーポン作成スキーマ
 */
export const CreateCouponSchema = z.object({
  code: z.string().min(3).max(50).toUpperCase(),
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  type: z.enum(["fixed", "percentage", "free_shipping"]),
  value: z.number().positive(),
  minAmount: z.number().positive().optional(),
  maxDiscount: z.number().positive().optional(),
  usageLimit: z.number().int().positive().optional(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});

export type CreateCouponInput = z.infer<typeof CreateCouponSchema>;

/**
 * クーポン更新スキーマ
 */
export const UpdateCouponSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  isActive: z.boolean().optional(),
  usageLimit: z.number().int().positive().optional(),
  endDate: z.string().datetime().optional(),
});

export type UpdateCouponInput = z.infer<typeof UpdateCouponSchema>;

/**
 * クーポン適用スキーマ
 *
 * applyCoupon は対象注文 ID を必須とする。割引額は order.totalAmount から導出するため
 * ユーザー入力の orderAmount は受け取らない（旧フィールドを削除）。
 */
export const ApplyCouponSchema = z.object({
  orderId: z.string().cuid(),
  code: z.string().min(1),
});

export type ApplyCouponInput = z.infer<typeof ApplyCouponSchema>;

/**
 * クーポン検証スキーマ
 */
export const ValidateCouponSchema = z.object({
  code: z.string().min(1),
  orderAmount: z.number().positive(),
});

export type ValidateCouponInput = z.infer<typeof ValidateCouponSchema>;
