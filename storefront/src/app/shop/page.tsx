import type { Metadata } from "next";
import { ProductListing } from "@/components/ProductListing";

export const metadata: Metadata = { title: "Shop" };

export default function ShopPage(props: PageProps<"/shop">) {
  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight">All products</h1>
      <ProductListing searchParams={props.searchParams} basePath="/shop" />
    </div>
  );
}
