import { motion } from "motion/react";
import { Quote, Star } from "lucide-react";
import { SectionHeader } from "./HotDeals";

const reviews = [
  { name: "Sarah K.", role: "Regular customer", quote: "Order arrives hot, app feels like silk. My weekly burger ritual." },
  { name: "Marcus T.", role: "Restaurant owner", quote: "Studio 7teas replaced 3 tools. Our staff loves the kitchen display." },
  { name: "Priya R.", role: "Food blogger", quote: "Cleanest checkout I've used. Five stars, no notes." },
];

export function Reviews() {
  return (
    <section id="reviews" className="py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Reviews"
          title="Loved by foodies & operators"
          subtitle="Thousands of orders served. Here's what people say."
        />
        <div className="mt-12 grid md:grid-cols-3 gap-5">
          {reviews.map((r, i) => (
            <motion.figure
              key={r.name}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="relative rounded-3xl bg-card border border-border p-6 sm:p-8 hover:border-primary/40 transition-colors"
            >
              <Quote className="absolute top-6 right-6 h-8 w-8 text-primary/30" />
              <div className="flex gap-1 text-primary">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star key={idx} className="h-4 w-4 fill-primary" />
                ))}
              </div>
              <blockquote className="mt-4 text-base leading-relaxed">
                "{r.quote}"
              </blockquote>
              <figcaption className="mt-6 flex items-center gap-3">
                <div className="grid place-items-center h-10 w-10 rounded-full bg-gradient-primary text-primary-foreground font-bold">
                  {r.name[0]}
                </div>
                <div>
                  <div className="text-sm font-semibold">{r.name}</div>
                  <div className="text-xs text-muted-foreground">{r.role}</div>
                </div>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  );
}
