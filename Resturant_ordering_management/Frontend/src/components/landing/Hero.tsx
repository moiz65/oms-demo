import { motion, AnimatePresence } from "motion/react";
import { Flame, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useState, useEffect } from "react";
import { Skeleton } from "../ui/skeleton";
import heroBurger from "@/assets/Banner1.jpg";
import heroPizza from "@/assets/Banner2.png";
import heroWings from "@/assets/banner3.png";

const slides = [
  {
    id: 1,
    image: heroBurger,
    title: "Lovin' Every Bite",
    subtitle: "From 350 PKR · 4.9 ★",
  },
  {
    id: 2,
    image: heroPizza,
    title: "Perfectly Crafted Pizza",
    subtitle: "From 450 PKR · 4.8 ★",
  },
  {
    id: 3,
    image: heroWings,
    title: "Spicy Korean Wings",
    subtitle: "From 300 PKR · 4.7 ★",
  }
];

export function Hero() {
  const [loaded, setLoaded] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [direction, setDirection] = useState(0);

  useEffect(() => {
    // Simulate loading
    const timer = setTimeout(() => {
      setLoaded(true);
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isPlaying || !loaded) return;
    const timer = setInterval(() => {
      setDirection(1);
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [isPlaying, loaded]);

  const nextSlide = () => {
    setDirection(1);
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  const prevSlide = () => {
    setDirection(-1);
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goToSlide = (index: number) => {
    setDirection(index > currentSlide ? 1 : -1);
    setCurrentSlide(index);
  };

  const slideVariants = {
    enter: (direction: number) => ({
      x: direction > 0 ? 200 : -200,
      opacity: 0,
      scale: 0.95
    }),
    center: {
      x: 0,
      opacity: 1,
      scale: 1,
      transition: {
        duration: 0.6,
        ease: "easeOut"
      }
    },
    exit: (direction: number) => ({
      x: direction > 0 ? -200 : 200,
      opacity: 0,
      scale: 0.95,
      transition: {
        duration: 0.5,
        ease: "easeIn"
      }
    })
  };

  return (
    <section className="relative pt-24 pb-16 lg:pt-20 lg:pb-15 overflow-hidden">
      <div className="absolute inset-0 bg-radial-glow opacity-80 pointer-events-none" />
      <div
        aria-hidden
        className="absolute -top-32 -right-32 h-[480px] w-[480px] rounded-full bg-primary/20 blur-3xl pointer-events-none"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative aspect-[16/9] mx-auto w-full overflow-hidden shadow-elegant">
          {/* Background Glow */}
          <div className="absolute inset-0 bg-gradient-primary blur-3xl opacity-40 -z-10" />
          
          {!loaded ? (
            /* Hero Skeleton - Direct show without animation */
            <div className="absolute inset-0 bg-card">
              {/* Skeleton Image Area */}
              <Skeleton className="absolute inset-0 rounded-none border-0" />
              
              {/* Skeleton Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/10 via-transparent to-transparent" />
              
              {/* Skeleton Bottom Card */}
              <div className="absolute bottom-6 left-6 bg-card/80 backdrop-blur-xl border border-border rounded-2xl p-4 flex items-center gap-3 shadow-elegant">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <div className="min-w-0 space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>

              {/* Skeleton Dots */}
              <div className="absolute inset-x-0 bottom-20 flex justify-center gap-2">
                {[0, 1, 2].map((_, index) => (
                  <div
                    key={index}
                    className={`h-2 rounded-full bg-muted-foreground/20 ${
                      index === 0 ? "w-8" : "w-2"
                    }`}
                  />
                ))}
              </div>

              {/* Skeleton Navigation Buttons */}
              <div className="absolute left-4 top-1/2 -translate-y-1/2">
                <Skeleton className="h-10 w-10 rounded-full" />
              </div>
              <div className="absolute right-4 top-1/2 -translate-y-1/2">
                <Skeleton className="h-10 w-10 rounded-full" />
              </div>

              {/* Skeleton Play Button */}
              <div className="absolute top-4 right-4">
                <Skeleton className="h-8 w-8 rounded-full" />
              </div>
            </div>
          ) : (
            /* Actual Slides */
            <>
              <AnimatePresence initial={false} custom={direction} mode="wait">
                <motion.div
                  key={currentSlide}
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="absolute inset-0"
                >
                  <img
                    src={slides[currentSlide].image}
                    alt={slides[currentSlide].title}
                    width={1920}
                    height={1080}
                    className="h-full w-full object-fill"
                  />
                  {/* Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  
                  {/* Slide Info */}
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="absolute bottom-6 left-6 bg-card/90 backdrop-blur-xl border border-border rounded-2xl p-4 flex items-center gap-3 shadow-elegant"
                  >
                    <div className="grid place-items-center h-10 w-10 rounded-xl bg-gradient-primary shrink-0">
                      <Flame className="h-5 w-5 text-primary-foreground" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{slides[currentSlide].title}</p>
                      <p className="text-xs text-muted-foreground">{slides[currentSlide].subtitle}</p>
                    </div>
                  </motion.div>
                </motion.div>
              </AnimatePresence>

              {/* Dot Indicators */}
              <div className="absolute inset-x-0 bottom-20 flex justify-center gap-2 z-10">
                {slides.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => goToSlide(index)}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      index === currentSlide 
                        ? "w-8 bg-primary" 
                        : "w-2 bg-white/50 hover:bg-white/70"
                    }`}
                  />
                ))}
              </div>

              {/* Navigation Buttons */}
              <button
                onClick={prevSlide}
                className="absolute left-4 top-1/2 -translate-y-1/2 z-10 h-10 w-10 rounded-full bg-background/80 backdrop-blur border border-border flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                onClick={nextSlide}
                className="absolute right-4 top-1/2 -translate-y-1/2 z-10 h-10 w-10 rounded-full bg-background/80 backdrop-blur border border-border flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>

              {/* Play/Pause Button */}
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className="absolute top-4 right-4 z-10 h-8 w-8 rounded-full bg-background/80 backdrop-blur border border-border flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}