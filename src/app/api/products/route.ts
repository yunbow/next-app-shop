import { NextResponse } from "next/server";
import { getProducts } from "@/features/product/services/product.service";

export async function GET() {
  try {
    const products = await getProducts();
    return NextResponse.json(products);
  } catch (error) {
    return NextResponse.json(
      { error: "商品の取得に失敗しました" },
      { status: 500 },
    );
  }
}
