import { useEffect } from "react";
import { Categories } from "./CategoriesBar";
import { ProductSection } from "./ProductSection";
import { useMenuStore } from "@/store/MenuStore";
import { useFeaturedProducts, useMenuLoading } from "@/hooks/useMenuProducts";

export function FeaturedProducts({
  title = "Popular Items",
  eyebrow = "Featured",
  subtitle = "Hand-picked favorites trending this week.",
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
    <>
      <section className="">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Categories />
        </div>
      </section>

      <ProductSection
        title={title}
        eyebrow={eyebrow}
        subtitle={subtitle}
        products={products}
        loading={isLoading}
        emptyMessage="No featured items yet. Add products in the admin panel."
      />
    </>
  );
}
