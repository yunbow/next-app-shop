import { prisma } from "@/lib/prisma";

export async function getCartItems(userId: string) {
  return prisma.cartItem.findMany({
    where: { userId },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          price: true,
          imageUrl: true,
          stock: true,
        },
      },
    },
  });
}

export async function addToCart(userId: string, productId: string, quantity: number = 1) {
  const existingItem = await prisma.cartItem.findUnique({
    where: {
      userId_productId: {
        userId,
        productId,
      },
    },
  });

  if (existingItem) {
    return prisma.cartItem.update({
      where: { id: existingItem.id },
      data: {
        quantity: existingItem.quantity + quantity,
      },
    });
  }

  return prisma.cartItem.create({
    data: {
      userId,
      productId,
      quantity,
    },
  });
}

export async function updateCartItemQuantity(id: string, quantity: number) {
  return prisma.cartItem.update({
    where: { id },
    data: { quantity },
  });
}

export async function removeFromCart(id: string) {
  return prisma.cartItem.delete({
    where: { id },
  });
}

export async function clearCart(userId: string) {
  return prisma.cartItem.deleteMany({
    where: { userId },
  });
}
