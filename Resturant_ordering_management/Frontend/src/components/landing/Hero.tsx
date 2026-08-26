import { motion, AnimatePresence } from "motion/react";
import { ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import heroBurger from "@/assets/Banner1.jpg";
import heroPizza from "@/assets/Banner2.png";
import heroWings from "@/assets/banner3.png";

const slides = [
  { id: 1, image: heroBurger, title: "Lovin' Every Single Bite" },
  { id: 2, image: heroPizza, title: "Freshly Baked Gourmet Pizzas" },
  { id: 3, image: heroWings, title: "Crispy Korean Spicy Wings" },
];

export function Hero() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [direction, setDirection] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setDirection(1);
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  const nextSlide = () => {
    setDirection(1);
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  const prevSlide = () => {
    setDirection(-1);
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  return (
    <section className="relative pt-[5rem] pb-4 md:pt-[5.5rem] lg:pb-6 overflow-hidden">
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative aspect-[16/9] sm:aspect-[24/9] w-full overflow-hidden rounded-3xl sm:rounded-[2.25rem] bg-card border border-border/60 shadow-xl">
          <AnimatePresence initial={false} custom={direction} mode="wait">
            <motion.div
              key={currentSlide}
              custom={direction}
              initial={{ opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.4 }}
              className="absolute inset-0"
            >
              <img
                src={slides[currentSlide].image}
                alt={slides[currentSlide].title}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
              <p className="absolute bottom-6 left-6 sm:bottom-8 sm:left-8 text-white text-xl sm:text-3xl font-extrabold drop-shadow-md font-display uppercase tracking-wide">
                {slides[currentSlide].title}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Pagination Indicators matching Reference Image 1 */}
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
                  index === currentSlide ? "w-8 bg-primary shadow-glow" : "w-2 bg-white/60 hover:bg-white"
                }`}
              />
            ))}
          </div>

          {/* Slider Navigation Arrows */}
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

          {/* Secure Payments Badge matching Reference Image 1 */}
          <div className="hidden sm:flex absolute bottom-4 right-4 z-10 items-center gap-2 px-3 py-1.5 rounded-2xl bg-background/90 backdrop-blur border border-border/80 text-[11px] font-semibold text-muted-foreground shadow-md">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span>SECURE PAYMENTS</span>
          </div>
        </div>
      </div>
    </section>
  );
}
