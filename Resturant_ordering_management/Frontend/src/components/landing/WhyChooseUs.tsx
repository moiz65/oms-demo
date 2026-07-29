import { motion } from "motion/react";
import { CreditCard, Headset, ShieldCheck, Zap } from "lucide-react";
import { SectionHeader } from "./HotDeals";

const items = [
  { icon: Zap, title: "Lightning fast", desc: "Sub-second page loads, optimistic cart, skeleton everything." },
  { icon: ShieldCheck, title: "Bank-grade security", desc: "JWT auth, RBAC, audit logs, and rate limiting baked in." },
  { icon: CreditCard, title: "Pay your way", desc: "Card, wallet, COD, bank transfer — fully PCI compliant." },
  { icon: Headset, title: "24/7 support", desc: "Real humans on call, plus a CRM that never forgets a ticket." },
];

export function WhyChooseUs() {
  return (
    <section className="py-20 lg:py-28 bg-surface/40">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Why Studio 7teas"
          title="Built for restaurants that don't compromise"
          subtitle="Every detail engineered to convert hungry visitors into loyal regulars."
        />
        <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {items.map((it, i) => (
            <motion.div
              key={it.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: i * 0.07 }}
              className="rounded-3xl bg-card border border-border p-6 hover:border-primary/40 transition-colors"
            >
              <div className="grid place-items-center h-12 w-12 rounded-2xl bg-primary/15 border border-primary/30 text-primary">
                <it.icon className="h-6 w-6" />
              </div>
              <h3 className="mt-5 font-bold text-lg">{it.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{it.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
