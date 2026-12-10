import { motion, AnimatePresence } from "motion/react";
import { ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { fetchWebsiteSections, resolveMediaUrl, type WebsiteSection } from "@/lib/api";
import { useWebsiteTheme } from "@/components/ThemeProvider";
import { useMenuStore } from "@/store/MenuStore";
import { cn } from "@/lib/utils";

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
  const { layout, theme } = useWebsiteTheme();
  const heroStyle = layout.heroStyle || "inset";
  const fullBleed = heroStyle === "fullBleed" || heroStyle === "cinematic";
  const framed = heroStyle === "framed";
  const compactHero = heroStyle === "compact";
  const cinematic = heroStyle === "cinematic";
  const inset = heroStyle === "inset";
  const framedCinematic = framed;
  const heroMaxWidth = theme.tokens.heroMaxWidth;
  const heroHeight = theme.tokens.heroHeight;
  const heroMobileMaxWidth = theme.tokens.heroMobileMaxWidth;
  const heroMobileHeight = theme.tokens.heroMobileHeight;
  const [remoteSlides, setRemoteSlides] = useState<Slide[] | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [direction, setDirection] = useState(0);
  const [paused, setPaused] = useState(false);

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

  const slides = remoteSlides || [];

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    const timer = setInterval(() => {
      setDirection(1);
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [slides.length, paused]);

  useEffect(() => {
    if (!slides.length) return;
    const preload = slides.slice(0, 4).map((slide) => {
      const image = new Image();
      image.src = slide.image;
      return image;
    });
    return () => {
      preload.forEach((image) => {
        image.onload = null;
        image.onerror = null;
      });
    };
  }, [slides]);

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
      loading={currentSlide === 0 ? "eager" : "lazy"}
      fetchPriority={currentSlide === 0 ? "high" : "low"}
      decoding="async"
      className="h-full w-full object-cover object-center"
    />
  );

  const heroCopy = (
    <div
      className={cn(
        "absolute z-20",
        cinematic
          ? "inset-x-0 bottom-0 flex flex-col items-center px-4 pb-10 text-center sm:pb-12"
          : compactHero
            ? "right-3 bottom-3 max-w-[58%] text-right sm:right-5 sm:bottom-5"
            : framedCinematic
              ? "left-4 bottom-4 max-w-[75%] sm:left-7 sm:bottom-7"
              : fullBleed
                ? "left-5 bottom-5 max-w-[68%] sm:left-10 sm:bottom-10"
                : "left-4 bottom-4 max-w-[72%] sm:left-6 sm:bottom-6",
      )}
    >
      {/* <span className="mb-2 inline-flex rounded-full border border-white/20 bg-black/35 px-2.5 py-1 text-[9px] font-bold tracking-[0.18em] text-white backdrop-blur-md sm:text-[10px]">
        FRESHLY PREPARED
      </span>
      <h2
        className={cn(
          "line-clamp-2 font-display font-black leading-tight text-white drop-shadow-[0_3px_18px_rgba(0,0,0,0.55)]",
          cinematic ? "text-2xl sm:text-4xl" : compactHero ? "text-base sm:text-xl" : "text-xl sm:text-3xl",
        )}
      >
        {active.title}
      </h2> */}
      {active.ctaUrl ? (
        <a
          href={active.ctaUrl}
          className="mt-3 inline-flex h-9 items-center rounded-full bg-gradient-primary px-4 text-xs font-bold text-primary-foreground shadow-glow sm:h-10 sm:px-5"
        >
          Order now
        </a>
      ) : null}
    </div>
  );

  return (
    <section
      className={cn(
        "theme-hero-section relative pb-4 lg:pb-6",
        fullBleed ? "theme-hero-section--flush" : "theme-hero-section--inset",
        compactHero && "theme-hero-section--compact",
      )}
      data-theme-hero-style={heroStyle}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      <div
        className={cn(
          "relative",
          heroMaxWidth || heroMobileMaxWidth ? "mx-auto w-full" : fullBleed ? "mx-0 max-w-none" : framed ? "mx-auto max-w-6xl" : "mx-auto max-w-7xl",
          heroMobileMaxWidth && "[--hero-width:var(--hero-mobile-width)] sm:[--hero-width:var(--hero-desktop-width)]",
          fullBleed ? "px-0" : framed ? "px-5 sm:px-8 lg:px-10" : "px-4 sm:px-6 lg:px-8",
        )}
        style={heroMobileMaxWidth ? {
          "--hero-mobile-width": heroMobileMaxWidth,
          "--hero-desktop-width": heroMaxWidth || (fullBleed ? "100%" : framed ? "72rem" : "80rem"),
          maxWidth: "min(100%, var(--hero-width))",
        } as CSSProperties : heroMaxWidth ? { maxWidth: `min(100%, ${heroMaxWidth})` } : undefined}
      >
        <div
          className={cn(
            "relative w-full overflow-hidden bg-transparent",
            (!heroHeight || heroMobileHeight) && (cinematic
              ? "aspect-[21/9] sm:aspect-[2.4/1]"
              : compactHero
                ? "aspect-[2/1] sm:aspect-[2.6/1]"
                : "aspect-[16/9] sm:aspect-[2/1]"),
            heroMobileHeight && "[--hero-height:var(--hero-mobile-height)] sm:[--hero-height:var(--hero-desktop-height)]",
            fullBleed
              ? "rounded-none border-y border-border/40 shadow-none"
              : framed
                ? "rounded-xl sm:rounded-2xl border-2 border-border/80 shadow-2xl"
                : "rounded-2xl sm:rounded-3xl border border-border/60 shadow-xl",
          )}
          style={heroMobileHeight ? {
            "--hero-mobile-height": `min(${heroMobileHeight}, 80vh)`,
            "--hero-desktop-height": heroHeight ? `min(${heroHeight}, 80vh)` : "auto",
            height: "var(--hero-height)",
          } as CSSProperties : heroHeight ? { height: `min(${heroHeight}, 80vh)` } : undefined}
        >
          <div
            className={cn(
              "pointer-events-none absolute inset-0 z-10",
              cinematic
                ? "bg-black/0"
                : compactHero
                  ? "bg-black/0"
                  : "bg-black/00",
            )}
          />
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

          {heroCopy}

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
