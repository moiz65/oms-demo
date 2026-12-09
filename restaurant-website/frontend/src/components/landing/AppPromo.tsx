import { motion } from "motion/react";
import { Apple, Check, Play, ShoppingBag, Smartphone, Star } from "lucide-react";

const PERKS = ["Real-time order tracking", "Saved favorites", "App-only rewards"];

const STORE_CLASS =
  "inline-flex h-14 flex-1 items-center justify-center gap-3 rounded-[var(--radius,1rem)] px-5 transition-transform hover:-translate-y-1 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-none";

export function AppPromo({
  appStoreUrl,
  playStoreUrl,
}: {
  appStoreUrl?: string;
  playStoreUrl?: string;
}) {
  return (
    <section className="theme-section-pad">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative grid items-center gap-12 overflow-hidden rounded-[calc(var(--radius,1rem)*2)] border border-border/60 bg-gradient-to-br from-card via-surface to-card p-6 sm:p-12 lg:grid-cols-[1.15fr_0.85fr] lg:p-16">
          <div
            aria-hidden
            className="absolute -left-32 -top-32 h-[420px] w-[420px] rounded-full bg-primary/25 blur-3xl"
          />
          <div
            aria-hidden
            className="absolute -bottom-40 -right-24 h-[460px] w-[460px] rounded-full bg-primary/20 blur-3xl"
          />

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="relative space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary backdrop-blur">
              <Smartphone className="h-3.5 w-3.5" />
              Mobile app
            </div>
            <h2 className="text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Your kitchen, <br />
              in your <span className="text-gradient-primary">pocket.</span>
            </h2>
            <p className="max-w-md text-base text-muted-foreground sm:text-lg">
              Track orders in real-time, save your favorites, and unlock app-only
              rewards. Free on iOS & Android.
            </p>
            <ul className="flex flex-wrap gap-2">
              {PERKS.map((perk) => (
                <li
                  key={perk}
                  className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/50 py-1.5 pl-1.5 pr-3.5 text-sm backdrop-blur"
                >
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-gradient-primary text-primary-foreground">
                    <Check className="h-3 w-3" />
                  </span>
                  {perk}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={appStoreUrl}
                target="_blank"
                rel="noreferrer"
                className={`${STORE_CLASS} bg-foreground text-background shadow-lg`}
              >
                <Apple className="h-6 w-6" />
                <span className="text-left leading-tight">
                  <span className="block text-[10px] opacity-70">Download on the</span>
                  <span className="block text-sm font-semibold">App Store</span>
                </span>
              </a>
              <a
                href={playStoreUrl}
                target="_blank"
                rel="noreferrer"
                className={`${STORE_CLASS} border border-border bg-background/60 text-foreground backdrop-blur`}
              >
                <Play className="h-6 w-6" />
                <span className="text-left leading-tight">
                  <span className="block text-[10px] opacity-70">Get it on</span>
                  <span className="block text-sm font-semibold">Google Play</span>
                </span>
              </a>
            </div>
          </motion.div>

          <motion.div
            aria-hidden
            initial={{ opacity: 0, y: 40, rotate: 0 }}
            whileInView={{ opacity: 1, y: 0, rotate: 5 }}
            whileHover={{ rotate: 0, y: -8 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="relative mx-auto aspect-[9/19] w-full max-w-[270px]"
          >
            <div className="absolute inset-4 rounded-[2.75rem] bg-gradient-primary opacity-50 blur-3xl" />
            <div className="relative h-full w-full overflow-hidden rounded-[2.75rem] border-[6px] border-foreground/90 bg-background shadow-elegant">
              <div className="absolute left-1/2 top-2 h-5 w-20 -translate-x-1/2 rounded-full bg-foreground/90" />
              <div className="flex h-full flex-col gap-3 bg-gradient-to-b from-surface to-background px-3.5 pb-4 pt-11">
                <div className="flex items-center justify-between">
                  <div className="h-3 w-24 rounded-full bg-foreground/20" />
                  <div className="h-7 w-7 rounded-full bg-primary/25" />
                </div>
                <div className="flex h-28 flex-col justify-end gap-2 rounded-[var(--radius,1rem)] bg-gradient-primary p-3 shadow-glow">
                  <div className="h-2.5 w-2/3 rounded-full bg-primary-foreground/90" />
                  <div className="h-2 w-1/3 rounded-full bg-primary-foreground/50" />
                </div>
                <div className="flex gap-2">
                  <div className="h-5 flex-1 rounded-full bg-primary" />
                  <div className="h-5 flex-1 rounded-full bg-card" />
                  <div className="h-5 flex-1 rounded-full bg-card" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[0, 1].map((i) => (
                    <div key={i} className="space-y-1.5 rounded-xl border border-border/60 bg-card p-2">
                      <div className="h-14 rounded-lg bg-primary/20" />
                      <div className="h-2 w-3/4 rounded-full bg-foreground/20" />
                      <div className="h-2 w-1/2 rounded-full bg-foreground/10" />
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-card p-2">
                  <Star className="h-4 w-4 fill-current text-primary" />
                  <div className="h-2 flex-1 rounded-full bg-foreground/15" />
                </div>
                <div className="mt-auto flex h-11 items-center justify-center gap-2 rounded-full bg-gradient-primary text-xs font-semibold text-primary-foreground">
                  <ShoppingBag className="h-4 w-4" /> View cart
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}