import { Flame, Github, Instagram, Twitter } from "lucide-react";

export function Footer() {
  const cols = [
    { title: "Product", links: ["Menu", "Deals", "Catering", "Gift cards"] },
    { title: "Company", links: ["About", "Careers", "Press", "Contact"] },
    { title: "Legal", links: ["Privacy", "Terms", "Cookies", "Refunds"] },
  ];
  return (
    <footer className="border-t border-border bg-surface/60">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 grid gap-10 lg:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {/* <span className="grid place-items-center h-9 w-9 rounded-xl bg-gradient-primary shadow-glow">
              <Flame className="h-5 w-5 text-primary-foreground" />
            </span> */}
            <span className="font-display font-bold text-lg">
              Studio<span className="text-primary">7</span>teas
            </span>
          </div>
          <p className="text-sm text-muted-foreground max-w-xs">
            Premium ordering management for modern restaurants. Built with obsession.
          </p>
          <div className="flex gap-3 pt-2">
            {[Twitter, Instagram, Github].map((Icon, i) => (
              <a
                key={i}
                href="#"
                className="grid place-items-center h-10 w-10 rounded-full border border-border bg-card hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors"
              >
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>

        {cols.map((c) => (
          <div key={c.title}>
            <h4 className="text-sm font-semibold mb-4">{c.title}</h4>
            <ul className="space-y-2.5">
              {c.links.map((l) => (
                <li key={l}>
                  <a
                    href="#"
                    className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  >
                    {l}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} Studio 7teas. All rights reserved.</span>
          <span>Crafted with 🔥 and a lot of espresso.</span>
        </div>
      </div>
    </footer>
  );
}
