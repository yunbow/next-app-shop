import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getCartItems, addToCart } from "@/features/cart/services/cart.service";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
    }

    const items = await getCartItems(session.user.id);
    return NextResponse.json(items);
  } catch (error) {
    return NextResponse.json(
      { error: "カートの取得に失敗しました" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
    }

    const { productId, quantity } = await request.json();
    const item = await addToCart(session.user.id, productId, quantity);
    return NextResponse.json(item);
  } catch (error) {
    return NextResponse.json(
      { error: "カートへの追加に失敗しました" },
      { status: 500 },
    );
  }
}
