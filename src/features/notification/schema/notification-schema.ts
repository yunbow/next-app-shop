import { z } from "zod";

// 通知を既読にする
export const MarkNotificationReadSchema = z.object({
  notificationId: z.string(),
});

export type MarkNotificationReadInput = z.infer<typeof MarkNotificationReadSchema>;

// 通知を作成（内部用）
export const CreateNotificationSchema = z.object({
  userId: z.string(),
  type: z.enum(["order_created", "order_shipped", "order_delivered", "price_drop", "back_in_stock"]),
  title: z.string().min(1).max(200),
  message: z.string().min(1).max(1000),
  orderId: z.string().optional(),
  productId: z.string().optional(),
});

export type CreateNotificationInput = z.infer<typeof CreateNotificationSchema>;
