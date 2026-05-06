import { z } from "zod";

export const CreateProductSchema = z.object({
  name: z.string().min(1, "Name is required").max(200, "Name too long"),
  description: z.string().min(1, "Description is required").max(2000, "Description too long"),
  price: z.number().positive("Price must be positive").max(1000000, "Price too high"),
  stock: z.number().int().min(0, "Stock cannot be negative").max(100000, "Stock too high"),
  imageUrl: z.string().url().optional(),
});

export const UpdateProductSchema = z.object({
  id: z.string().cuid(),
  name: z.string().min(1, "Name is required").max(200, "Name too long").optional(),
  description: z.string().min(1, "Description is required").max(2000, "Description too long").optional(),
  price: z.number().positive("Price must be positive").max(1000000, "Price too high").optional(),
  stock: z.number().int().min(0, "Stock cannot be negative").max(100000, "Stock too high").optional(),
  imageUrl: z.string().url().optional(),
});

export const CreateReviewSchema = z.object({
  productId: z.string().cuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(1, "Comment is required").max(1000, "Comment too long"),
});

export const CreateOrderSchema = z.object({
  items: z.array(
    z.object({
      productId: z.string().min(1),
      quantity: z.number().int().min(1).max(100),
    })
  ).min(1, "At least one item is required"),
});

export const UpdateOrderStatusSchema = z.object({
  id: z.string().cuid(),
  status: z.enum(["pending", "processing", "shipped", "delivered", "cancelled"]),
});

export type CreateProductInput = z.infer<typeof CreateProductSchema>;
export type UpdateProductInput = z.infer<typeof UpdateProductSchema>;
export type CreateReviewInput = z.infer<typeof CreateReviewSchema>;
export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof UpdateOrderStatusSchema>;
