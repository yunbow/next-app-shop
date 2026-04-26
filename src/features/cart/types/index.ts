export type CartItem = {
  id: string;
  quantity: number;
  userId: string;
  productId: string;
  product: {
    id: string;
    name: string;
    price: number;
    imageUrl: string | null;
  };
};
