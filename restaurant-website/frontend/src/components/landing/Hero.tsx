import { motion, AnimatePresence } from "motion/react";
import { ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import bannerSteak from "@/assets/Banner2.png";
import bannerHandi from "@/assets/Banner4.png";
import bannerSizzler from "@/assets/banner3.png";
import { fetchWebsiteSections, resolveMediaUrl, type WebsiteSection } from "@/lib/api";
import { useWebsiteTheme } from "@/components/ThemeProvider";
import { useMenuStore } from "@/store/MenuStore";
import { cn } from "@/lib/utils";

const FALLBACK_SLIDES = [
  { id: "fallback-1", image: bannerSteak, title: "7Tea's Special Chicken Steak", ctaUrl: "" },
  { id: "fallback-2", image: bannerHandi, title: "7Tea's Special Makhni Handi", ctaUrl: "" },
  { id: "fallback-3", image: bannerSizzler, title: "7Tea's Special Chicken Sizzler", ctaUrl: "" },
];

type Slide = {
  id: string;
  image: string;
  title: string;
  ctaUrl?: string;
};

function toSlides(banners: WebsiteSection[]): Slide[] {
  return banners
    .filter((b) => b.image)
    .map((b) => ({
      id: b.id,
      image: resolveMediaUrl(b.image),
      title: b.title || "Promotion",
      ctaUrl: b.ctaUrl || "",
    }))
    .filter((b) => b.image);
}

export function Hero() {
  const selectedBranchId = useMenuStore((s) => s.selectedBranchId);
  const { layout } = useWebsiteTheme();
  const heroStyle = layout.heroStyle || "inset";
  const fullBleed = heroStyle === "fullBleed" || heroStyle === "cinematic";
  const framed = heroStyle === "framed";
  const compactHero = heroStyle === "compact";
  const cinematic = heroStyle === "cinematic";
  const [remoteSlides, setRemoteSlides] = useState<Slide[] | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [direction, setDirection] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await fetchWebsiteSections(selectedBranchId);
        if (!active) return;
        const slides = toSlides(data.heroBanners || []);
        setRemoteSlides(slides);
        setCurrentSlide(0);
      } catch {
        if (active) setRemoteSlides([]);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [selectedBranchId]);

  const slides = useMemo(() => {
    if (remoteSlides && remoteSlides.length > 0) return remoteSlides;
    return FALLBACK_SLIDES;
  }, [remoteSlides]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setDirection(1);
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  useEffect(() => {
    if (currentSlide >= slides.length) setCurrentSlide(0);
  }, [currentSlide, slides.length]);

  const nextSlide = () => {
    setDirection(1);
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  const prevSlide = () => {
    setDirection(-1);
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const active = slides[currentSlide] || slides[0];
  if (!active) return null;

  const image = (
    <img
      src={active.image}
      alt={active.title}
      className="h-full w-full object-cover object-top"
    />
  );

  return (
    <section
      className={cn(
        "relative pb-4 lg:pb-6",
        fullBleed
          ? "pt-20 sm:pt-24 md:pt-24 lg:pt-24"
          : compactHero
            ? "pt-24 sm:pt-28 md:pt-28 lg:pt-32"
            : "pt-28 sm:pt-32 md:pt-36 lg:pt-40",
      )}
    >
      <div
        className={cn(
          "relative",
          fullBleed
            ? "mx-0 max-w-none px-0"
            : framed
              ? "mx-auto max-w-6xl px-5 sm:px-8 lg:px-10"
              : "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8",
        )}
      >
        <div
          className={cn(
            "relative w-full overflow-hidden bg-card",
            cinematic
              ? "aspect-[21/9] sm:aspect-[2.4/1]"
              : compactHero
                ? "aspect-[2/1] sm:aspect-[2.6/1]"
                : "aspect-[16/9] sm:aspect-[2/1]",
            fullBleed
              ? "rounded-none border-y border-border/40 shadow-none"
              : framed
                ? "rounded-xl sm:rounded-2xl border-2 border-border/80 shadow-2xl ring-1 ring-primary/15"
                : "rounded-2xl sm:rounded-3xl border border-border/60 shadow-xl",
          )}
        >
          <AnimatePresence initial={false} custom={direction} mode="wait">
            <motion.div
              key={active.id}
              custom={direction}
              initial={{ opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.4 }}
              className="absolute inset-0"
            >
              {active.ctaUrl ? (
                <a href={active.ctaUrl} className="absolute inset-0 block" aria-label={active.title}>
                  {image}
                </a>
              ) : (
                image
              )}
            </motion.div>
          </AnimatePresence>

          {slides.length > 1 ? (
            <div className="absolute inset-x-0 bottom-4 flex justify-center items-center gap-2 z-10">
              {slides.map((s, index) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setDirection(index > currentSlide ? 1 : -1);
                    setCurrentSlide(index);
                  }}
                  aria-label={`Go to slide ${index + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    index === currentSlide
                      ? "w-8 bg-primary shadow-glow"
                      : "w-2 bg-white/60 hover:bg-white"
                  }`}
                />
              ))}
            </div>
          ) : null}

          {slides.length > 1 ? (
            <>
              <button
                onClick={prevSlide}
                aria-label="Previous slide"
                className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-10 h-10 w-10 rounded-full bg-background/80 backdrop-blur border border-border/80 flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer shadow-md"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                onClick={nextSlide}
                aria-label="Next slide"
                className="absolute right-3 sm:left-auto sm:right-5 top-1/2 -translate-y-1/2 z-10 h-10 w-10 rounded-full bg-background/80 backdrop-blur border border-border/80 flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer shadow-md"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          ) : null}

          <div className="hidden sm:flex absolute bottom-4 right-4 z-10 items-center gap-2 px-3 py-1.5 rounded-2xl bg-background/90 backdrop-blur border border-border/80 text-[11px] font-semibold text-muted-foreground shadow-md">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span>SECURE PAYMENTS</span>
          </div>
        </div>
      </div>
    </section>
  );
}
