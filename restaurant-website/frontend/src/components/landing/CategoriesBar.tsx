import { motion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useMenuStore } from "@/store/MenuStore";
import { cn } from "@/lib/utils";

export function Categories({ sticky = false }: { sticky?: boolean }) {
  const barRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeft, setShowLeft] = useState(false);
  const [showRight, setShowRight] = useState(true);
  const categories = useMenuStore((s) => s.categories);
  const selectedBranchId = useMenuStore((s) => s.selectedBranchId);
  const loading = useMenuStore((s) => s.loading);
  const loaded = useMenuStore((s) => s.loaded);
  const error = useMenuStore((s) => s.error);
  const products = useMenuStore((s) => s.products);
  const searchQuery = useMenuStore((s) => s.searchQuery);
  const onlySale = useMenuStore((s) => s.onlySale);
  const activeCategorySlug = useMenuStore((s) => s.activeCategorySlug);
  const setActiveCategorySlug = useMenuStore((s) => s.setActiveCategorySlug);
  const dealsInView = useMenuStore((s) => s.dealsInView);
  const setDealsInView = useMenuStore((s) => s.setDealsInView);
  const clearCategoryFilter = useMenuStore((s) => s.clearCategoryFilter);
  const loadMenu = useMenuStore((s) => s.loadMenu);

  useEffect(() => {
    const bar = barRef.current;
    if (!sticky || !bar) return;
    const update = () => {
      document.documentElement.style.setProperty("--categories-bar-height", `${bar.offsetHeight}px`);
    };
    const observer = new ResizeObserver(update);
    observer.observe(bar);
    update();
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty("--categories-bar-height");
    };
  }, [sticky]);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  useEffect(() => {
    if (!sticky) return;
    let frame = 0;
    const updateActiveCategory = () => {
      frame = 0;
      const menu = document.getElementById("menu-products");
      const deals = document.getElementById("deals");
      const bar = barRef.current;
      let active: string | null = null;
      let dealsVisible = false;
      if (bar) {
        const line = Math.max(0, bar.getBoundingClientRect().bottom) + 10;
        if (deals) {
          const dealsBounds = deals.getBoundingClientRect();
          dealsVisible = dealsBounds.top <= line && dealsBounds.bottom > line;
        }
        const menuBounds = menu?.getBoundingClientRect();
        if (!dealsVisible && menu && menuBounds && menuBounds.top <= line && menuBounds.bottom > line) {
          for (const section of menu.querySelectorAll<HTMLElement>('[id^="category-"]')) {
            if (section.getBoundingClientRect().top <= line) {
              const category = categories.find((item) => section.id === `category-${item.slug || item.id}`);
              active = category?.slug || null;
            }
          }
        }
      }
      if (useMenuStore.getState().dealsInView !== dealsVisible) {
        setDealsInView(dealsVisible);
      }
      if (useMenuStore.getState().activeCategorySlug !== active) {
        setActiveCategorySlug(active);
      }
    };
    const scheduleUpdate = () => {
      if (!frame) frame = requestAnimationFrame(updateActiveCategory);
    };
    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    window.addEventListener("load", scheduleUpdate, true);
    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("load", scheduleUpdate, true);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [sticky, categories, products, loading, searchQuery, onlySale, setActiveCategorySlug, setDealsInView]);

  useEffect(() => {
    const container = scrollRef.current;
    const active = container?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    if (!container || !active) return;
    const containerBounds = container.getBoundingClientRect();
    const activeBounds = active.getBoundingClientRect();
    const inset = parseFloat(window.getComputedStyle(container).paddingLeft) || 0;
    if (activeBounds.left < containerBounds.left + inset) {
      container.scrollBy({ left: activeBounds.left - containerBounds.left - inset, behavior: "smooth" });
    } else if (activeBounds.right > containerBounds.right - inset) {
      container.scrollBy({ left: activeBounds.right - containerBounds.right + inset, behavior: "smooth" });
    }
  }, [activeCategorySlug, categories]);

  const chips = [
    { id: "all", name: "All Menu", slug: null as string | null, count: products.length, target: "menu-products" },
    { id: "deals-nav", name: "Deals", slug: "__deals__" as string | null, count: 0, target: "deals" },
    ...categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      count: products.filter((p) => p.categoryId === c.id || p.categorySlug === c.slug).length,
      target: `category-${c.slug || c.id}`,
    })),
  ];

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const scrollAmount = 250;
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

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    handleScroll();
    const observer = new ResizeObserver(handleScroll);
    observer.observe(container);
    if (container.firstElementChild) observer.observe(container.firstElementChild);
    return () => observer.disconnect();
  }, [chips.length]);

  // Highlight only — do not filter other categories out of the menu.
  const isAllActive = !activeCategorySlug && !dealsInView;

  return (
    <div
      ref={barRef}
      aria-label="Menu categories"
      className={cn(
        "w-full border-y border-border/70 bg-background backdrop-blur-xl shadow-[0_8px_24px_-18px_rgba(0,0,0,0.65)]",
        sticky && "sticky z-40 theme-sticky-under-nav",
      )}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
      <div className="mx-auto max-w-7xl sm:px-6 lg:px-8 relative py-1.5 sm:py-2.5 flex min-w-0 items-center">
        {showLeft && (
          <div className="pointer-events-none absolute left-0 z-10 h-full w-4 bg-gradient-to-r from-background to-transparent sm:hidden" />
        )}
        {showLeft && (
          <button
            onClick={() => scroll("left")}
            aria-label="Scroll Left"
            className="absolute left-2 z-10 h-8 w-8 rounded-full border border-border bg-card text-foreground shadow-md hidden sm:flex items-center justify-center hover:border-primary/40 hover:text-primary transition-all cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="min-w-0 w-full overflow-x-auto overscroll-x-contain scrollbar-hide py-0.5 px-3 sm:px-8"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          <div className="flex w-max min-w-full justify-center items-center gap-2">
          {chips.map((category) => {
            const isActive =
              category.slug === "__deals__"
                ? dealsInView
                : category.slug == null
                  ? isAllActive
                  : activeCategorySlug === category.slug;
            return (
              <motion.button
                key={category.id}
                aria-pressed={isActive}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  if (category.slug === "__deals__") {
                    clearCategoryFilter();
                    const dealsEl = document.getElementById("deals");
                    if (dealsEl) dealsEl.scrollIntoView({ behavior: "smooth" });
                    return;
                  }
                  if (category.slug == null) {
                    clearCategoryFilter();
                    const element = document.getElementById("menu-products");
                    if (element) {
                      element.scrollIntoView({ behavior: "smooth" });
                    }
                    return;
                  }
                  // Highlight + scroll only — keep all menu sections visible/active
                  setActiveCategorySlug(category.slug);
                  setTimeout(() => {
                    const targetId = category.target || `category-${category.slug || category.id}`;
                    const element = document.getElementById(targetId);
                    if (element) {
                      element.scrollIntoView({ behavior: "smooth" });
                    } else {
                      const menuEl = document.getElementById("menu-products");
                      if (menuEl) menuEl.scrollIntoView({ behavior: "smooth" });
                    }
                  }, 60);
                }}
                className={cn(
                  "shrink-0 min-h-10 px-3 sm:px-4 py-2 rounded-full text-[11px] sm:text-xs font-semibold uppercase tracking-wide transition-all duration-200 whitespace-nowrap cursor-pointer border",
                  isActive
                    ? "bg-gradient-primary text-primary-foreground border-transparent shadow-glow"
                    : "bg-card/80 text-muted-foreground border-border hover:text-foreground hover:border-primary/35 hover:bg-primary/5",
                )}
              >
                {category.name}
              </motion.button>
            );
          })}
          {!selectedBranchId ? (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("open-branch-picker"))}
              className="shrink-0 rounded-full border border-border px-4 py-2 text-xs text-muted-foreground hover:text-foreground"
            >
              Select a branch to view categories
            </button>
          ) : error ? (
            <button
              type="button"
              onClick={() => void loadMenu()}
              className="shrink-0 rounded-full border border-destructive/40 px-4 py-2 text-xs text-destructive"
            >
              Unable to load categories. Retry
            </button>
          ) : loaded && !loading && categories.length === 0 ? (
            <span className="shrink-0 px-2 text-xs text-muted-foreground">No categories available for this branch</span>
          ) : null}
          </div>
        </div>

        {showRight && (
          <div className="pointer-events-none absolute right-0 z-10 h-full w-4 bg-gradient-to-l from-background to-transparent sm:hidden" />
        )}
        {showRight && (
          <button
            onClick={() => scroll("right")}
            aria-label="Scroll Right"
            className="absolute right-2 z-10 h-8 w-8 rounded-full border border-border bg-card text-foreground shadow-md hidden sm:flex items-center justify-center hover:border-primary/40 hover:text-primary transition-all cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>

      <style>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
      `}</style>
    </div>
  );
}
