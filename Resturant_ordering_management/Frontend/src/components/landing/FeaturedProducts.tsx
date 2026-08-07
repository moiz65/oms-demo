import { useEffect } from "react";
import { Categories } from "./CategoriesBar";
import { ProductSection } from "./ProductSection";
import { useMenuStore } from "@/store/MenuStore";
import { useFeaturedProducts, useMenuLoading } from "@/hooks/useMenuProducts";

export function FeaturedProducts({
  title = "Menu",
  eyebrow = "Order",
  subtitle = "Browse by category or pick a popular item.",
}: {
  title?: string;
  eyebrow?: string;
  subtitle?: string;
}) {
  const loadMenu = useMenuStore((s) => s.loadMenu);
  const { isLoading } = useMenuLoading();
  const products = useFeaturedProducts();

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  return (
    <section id="menu">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6">
        <Categories />
      </div>

      <ProductSection
        title={title}
        eyebrow={eyebrow}
        subtitle={subtitle}
        products={products}
        loading={isLoading}
        emptyMessage="No items available right now."
      />
    </section>
  );
}
