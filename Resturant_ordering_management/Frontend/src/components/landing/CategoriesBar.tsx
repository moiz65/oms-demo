import { motion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useMenuStore } from "@/store/MenuStore";

export function Categories() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeft, setShowLeft] = useState(false);
  const [showRight, setShowRight] = useState(true);
  const categories = useMenuStore((s) => s.categories);
  const products = useMenuStore((s) => s.products);
  const activeCategorySlug = useMenuStore((s) => s.activeCategorySlug);
  const setActiveCategorySlug = useMenuStore((s) => s.setActiveCategorySlug);
  const loadMenu = useMenuStore((s) => s.loadMenu);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  const chips = [
    { id: "all", name: "All", slug: null as string | null, count: products.length },
    ...categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      count: products.filter((p) => p.categoryId === c.id || p.categorySlug === c.slug).length,
    })),
  ];

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const scrollAmount = 200;
      const newScrollLeft =
        scrollRef.current.scrollLeft + (direction === "left" ? -scrollAmount : scrollAmount);
      scrollRef.current.scrollTo({ left: newScrollLeft, behavior: "smooth" });
    }
  };

  const handleScroll = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setShowLeft(scrollLeft > 20);
      setShowRight(scrollLeft < scrollWidth - clientWidth - 20);
    }
  };

  if (chips.length <= 1) return null;

  return (
    <div className="relative">
      {showLeft && (
        <button
          onClick={() => scroll("left")}
          className="absolute left-0 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-card border border-border shadow-elegant flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-all duration-300 -translate-x-3"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex gap-2 overflow-x-auto scrollbar-hide py-2"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {chips.map((category) => {
          const isActive =
            category.slug == null
              ? activeCategorySlug == null
              : activeCategorySlug === category.slug;
          return (
            <motion.button
              key={category.id}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setActiveCategorySlug(category.slug)}
              className={`shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 whitespace-nowrap
                ${
                  isActive
                    ? "bg-gradient-primary text-primary-foreground shadow-glow"
                    : "bg-card border border-border text-muted-foreground hover:bg-primary/10 hover:border-primary/50"
                }`}
            >
              {category.name}
              <span
                className={`ml-1.5 text-xs ${
                  isActive ? "text-primary-foreground/70" : "text-muted-foreground/60"
                }`}
              >
                ({category.count})
              </span>
            </motion.button>
          );
        })}
      </div>

      {showRight && (
        <button
          onClick={() => scroll("right")}
          className="absolute right-0 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-card border border-border shadow-elegant flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-all duration-300 translate-x-3"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}

      <style>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
      `}</style>
    </div>
  );
}
