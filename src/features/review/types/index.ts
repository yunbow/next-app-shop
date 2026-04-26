export type Review = {
  id: string;
  rating: number;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  productId: string;
};

export type ReviewWithUser = Review & {
  user: {
    id: string;
    name: string | null;
    image: string | null;
  };
};
