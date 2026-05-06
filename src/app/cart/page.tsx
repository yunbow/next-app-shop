import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getCartItems } from "@/features/cart/services/cart.service";
import { CartContent } from "@/features/cart/components/CartContent";

export const metadata = { title: "カート | Shop" };

export default async function CartPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const cartItems = await getCartItems(session.user.id);

  return (
    <div className="pb-6">
      <CartContent cartItems={cartItems} />
    </div>
  );
}
