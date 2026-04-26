export type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ProductWithCategories = Product & {
  categories: {
    category: {
      id: string;
      name: string;
      slug: string;
    };
  }[];
};
