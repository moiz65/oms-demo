export function Footer() {
  return (
    <footer className="border-t border-border bg-surface/60">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="font-display font-bold text-lg">
            Studio<span className="text-primary">7</span>teas
          </p>
          <p className="text-sm text-muted-foreground mt-1">Order online · Fresh · Fast</p>
        </div>
        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          <a href="#menu" className="hover:text-primary transition-colors">
            Menu
          </a>
          <a href="#deals" className="hover:text-primary transition-colors">
            Deals
          </a>
          <a href="#drinks" className="hover:text-primary transition-colors">
            Drinks
          </a>
          <a href="#addons" className="hover:text-primary transition-colors">
            Add-ons
          </a>
          <a href="tel:02136349898" className="hover:text-primary transition-colors">
            Call us
          </a>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4 text-xs text-muted-foreground">
          © {new Date().getFullYear()} Studio 7teas. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
