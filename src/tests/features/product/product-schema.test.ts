import { describe, it, expect } from "vitest";
import {
  CreateProductSchema,
  UpdateProductSchema,
  CreateReviewSchema,
  CreateOrderSchema,
  UpdateOrderStatusSchema,
} from "@/features/product/schema/product-schema";

describe("CreateProductSchema", () => {
  it("should validate valid product data", () => {
    const data = {
      name: "Test Product",
      description: "A great product",
      price: 99.99,
      stock: 10,
    };
    expect(() => CreateProductSchema.parse(data)).not.toThrow();
  });

  it("should reject empty name", () => {
    const data = { name: "", description: "Desc", price: 10, stock: 5 };
    expect(() => CreateProductSchema.parse(data)).toThrow();
  });

  it("should reject name over 200 characters", () => {
    const data = {
      name: "a".repeat(201),
      description: "Desc",
      price: 10,
      stock: 5,
    };
    expect(() => CreateProductSchema.parse(data)).toThrow();
  });

  it("should reject description over 2000 characters", () => {
    const data = {
      name: "Product",
      description: "a".repeat(2001),
      price: 10,
      stock: 5,
    };
    expect(() => CreateProductSchema.parse(data)).toThrow();
  });

  it("should reject negative price", () => {
    const data = { name: "Product", description: "Desc", price: -10, stock: 5 };
    expect(() => CreateProductSchema.parse(data)).toThrow();
  });

  it("should reject negative stock", () => {
    const data = { name: "Product", description: "Desc", price: 10, stock: -1 };
    expect(() => CreateProductSchema.parse(data)).toThrow();
  });

  it("should accept optional imageUrl", () => {
    const data = {
      name: "Product",
      description: "Desc",
      price: 10,
      stock: 5,
      imageUrl: "https://example.com/image.jpg",
    };
    expect(() => CreateProductSchema.parse(data)).not.toThrow();
  });
});

describe("UpdateProductSchema", () => {
  it("should validate valid update data", () => {
    const data = {
      id: "clxyz123456789",
      name: "Updated Product",
      price: 149.99,
    };
    expect(() => UpdateProductSchema.parse(data)).not.toThrow();
  });

  it("should require valid CUID", () => {
    const data = { id: "invalid", name: "Product" };
    expect(() => UpdateProductSchema.parse(data)).toThrow();
  });
});

describe("CreateReviewSchema", () => {
  it("should validate valid review data", () => {
    const data = {
      productId: "clxyz123456789",
      rating: 5,
      comment: "Great product!",
    };
    expect(() => CreateReviewSchema.parse(data)).not.toThrow();
  });

  it("should reject rating below 1", () => {
    const data = { productId: "clxyz123456789", rating: 0, comment: "Bad" };
    expect(() => CreateReviewSchema.parse(data)).toThrow();
  });

  it("should reject rating above 5", () => {
    const data = { productId: "clxyz123456789", rating: 6, comment: "Great" };
    expect(() => CreateReviewSchema.parse(data)).toThrow();
  });

  it("should reject empty comment", () => {
    const data = { productId: "clxyz123456789", rating: 5, comment: "" };
    expect(() => CreateReviewSchema.parse(data)).toThrow();
  });

  it("should reject comment over 1000 characters", () => {
    const data = {
      productId: "clxyz123456789",
      rating: 5,
      comment: "a".repeat(1001),
    };
    expect(() => CreateReviewSchema.parse(data)).toThrow();
  });
});

describe("CreateOrderSchema", () => {
  it("should validate valid order data", () => {
    const data = {
      items: [
        { productId: "clxyz123456789", quantity: 2 },
        { productId: "clxyz987654321", quantity: 1 },
      ],
    };
    expect(() => CreateOrderSchema.parse(data)).not.toThrow();
  });

  it("should reject empty items array", () => {
    const data = { items: [] };
    expect(() => CreateOrderSchema.parse(data)).toThrow();
  });

  it("should reject quantity below 1", () => {
    const data = {
      items: [{ productId: "clxyz123456789", quantity: 0 }],
    };
    expect(() => CreateOrderSchema.parse(data)).toThrow();
  });

  it("should reject quantity above 100", () => {
    const data = {
      items: [{ productId: "clxyz123456789", quantity: 101 }],
    };
    expect(() => CreateOrderSchema.parse(data)).toThrow();
  });
});

describe("UpdateOrderStatusSchema", () => {
  it("should validate valid status update", () => {
    const data = {
      id: "clxyz123456789",
      status: "shipped" as const,
    };
    expect(() => UpdateOrderStatusSchema.parse(data)).not.toThrow();
  });

  it("should validate all valid statuses", () => {
    const statuses = ["pending", "processing", "shipped", "delivered", "cancelled"];
    statuses.forEach((status) => {
      const data = { id: "clxyz123456789", status };
      expect(() => UpdateOrderStatusSchema.parse(data)).not.toThrow();
    });
  });

  it("should reject invalid status", () => {
    const data = { id: "clxyz123456789", status: "invalid" };
    expect(() => UpdateOrderStatusSchema.parse(data)).toThrow();
  });
});
