import { motion, AnimatePresence } from "motion/react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Menu, X, Phone, MapPin, ShoppingCart, Search, ChevronDown,
  Flame, Tag, UtensilsCrossed, Star, Home, Sparkles,
  Grid2x2, ArrowRight,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Cart } from "./Cart";
import { DeliveryPopup } from "./DeliveryPopup";
import { useCartStore } from "../../store/CartStore";
import { getStoredDeliveryLocation } from "@/lib/branchSelection";
import { useMenuStore } from "@/store/MenuStore";
import { useWebsiteTheme } from "@/components/ThemeProvider";
import defaultLogo from "@/assets/bunmates.jpg?url";
import { cn } from "@/lib/utils";
import type { NavStyle } from "@/lib/theme";

const LINKS = [
  { label: "Home", href: "#top", icon: Home },
  { label: "Deals", href: "#deals", icon: Flame },
  { label: "Offers", href: "#offers", icon: Tag },
  { label: "Menu", href: "#menu-products", icon: UtensilsCrossed },
  { label: "Reviews", href: "#reviews", icon: Star },
];

const FALLBACK_LOGO = defaultLogo;

// ─────────────────────────────────────────────────────────────
// NAYE NAV LAYOUTS (purane 4 bhi supported hain fallback ke liye)
// ─────────────────────────────────────────────────────────────
const NAV_DESIGNS = {
  // ── PURANE (unchanged, backward compat) ──
  tall:        { header: "border-b border-border/60 bg-background/90 backdrop-blur-xl pt-[15px]" },
  comfortable: { header: "px-2 py-2 sm:px-3 sm:py-2.5" },
  compact:     { header: "border-b border-border bg-card/95 shadow-sm backdrop-blur-md pt-[15px]" },
  minimal:     { header: "border-b border-border/40 bg-background/85 backdrop-blur-md pt-[15px]" },

  // ── NAYE LAYOUTS ──
  split: {
    header: "border-b border-border/50 bg-gradient-to-r from-card via-background to-card pt-[15px]",
  },
  centered: {
    header: "border-b border-border/40 bg-background/95 backdrop-blur-xl pt-[15px]",
  },
  sidebar: {
    header: "border-r border-border/40 bg-card/95 backdrop-blur-md pt-[15px]",
  },
  pill: {
    header: "bg-transparent pt-[15px]", // pill body hi floating hai
  },
} as const satisfies Record<NavStyle, { header: string }>;

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────
function NavLinkItem({
  link,
  active,
  variant,
}: {
  link: (typeof LINKS)[number];
  active: boolean;
  variant: NavStyle;
}) {
  const Icon = link.icon;

  const styles = {
    // Split: underline slide
    split: {
      base: "relative inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition-colors",
      active: "text-primary",
      idle: "text-muted-foreground hover:text-foreground",
      indicator: "inset-x-3 bottom-0 h-0.5 rounded-full bg-primary",
    },
    // Centered: dot under label
    centered: {
      base: "relative inline-flex flex-col items-center gap-1 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors",
      active: "text-primary",
      idle: "text-muted-foreground hover:text-foreground",
      indicator: "left-1/2 top-0 h-1 w-1 -translate-x-1/2 rounded-full bg-primary",
    },
    // Sidebar: left accent bar
    sidebar: {
      base: "relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
      active: "bg-primary/10 text-primary",
      idle: "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
      indicator: "absolute left-0 top-1/2 h-6 w-0.5 -translate-y-1/2 rounded-r bg-primary",
    },
    // Pill: chip
    pill: {
      base: "relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
      active: "text-primary-foreground",
      idle: "text-muted-foreground hover:text-foreground",
      indicator: "absolute inset-0 -z-10 rounded-full bg-gradient-primary",
    },
    // Purane fallback
    tall: {
      base: "relative inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold uppercase tracking-widest transition-colors xl:px-5",
      active: "text-primary",
      idle: "text-muted-foreground hover:text-foreground",
      indicator: "inset-x-3 bottom-0 h-0.5 rounded-full bg-primary",
    },
    compact: {
      base: "relative inline-flex items-center gap-1.5 rounded-md px-3.5 text-sm font-semibold transition-colors h-10",
      active: "text-primary",
      idle: "text-muted-foreground hover:text-foreground",
      indicator: "inset-x-2 bottom-0 h-0.5 rounded-full bg-primary",
    },
    comfortable: {
      base: "relative inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors",
      active: "text-primary-foreground",
      idle: "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
      indicator: "inset-0 -z-10 rounded-full bg-gradient-primary",
    },
    minimal: {
      base: "relative inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
      active: "text-primary",
      idle: "text-muted-foreground hover:text-foreground",
      indicator: "inset-x-3 bottom-0 h-0.5 rounded-full bg-primary",
    },
  };

  const v = styles[variant] || styles.tall;

  return (
    <a
      href={link.href}
      className={cn(v.base, active ? v.active : v.idle)}
    >
      {active && (
        <motion.span
          layoutId={`nav-indicator-${variant}`}
          aria-hidden
          className={cn("absolute", v.indicator)}
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
        />
      )}
      {variant === "compact" && <Icon className="relative h-4 w-4 shrink-0" />}
      {variant === "sidebar" && <Icon className="relative h-4 w-4 shrink-0" />}
      {variant === "centered" && <Icon className="relative h-3.5 w-3.5" />}
      <span className="relative">{link.label}</span>
    </a>
  );
}

// ─────────────────────────────────────────────────────────────
// MAIN NAVBAR
// ─────────────────────────────────────────────────────────────
export function Navbar() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [trackOrderId, setTrackOrderId] = useState("");
  const [activeHash, setActiveHash] = useState("");
  const [branchLabel, setBranchLabel] = useState("Select branch");
  const [phone, setPhone] = useState("");
  const [brandName, setBrandName] = useState("Bun Mates");
  const headerRef = useRef<HTMLElement>(null);
  const { items, updateQuantity, removeItem } = useCartStore();
  const selectedBranchId = useMenuStore((s) => s.selectedBranchId);

  const { layout, logoUrl, isPreview } = useWebsiteTheme();
  const navStyle = layout.navStyle;
  const design = NAV_DESIGNS[navStyle];

  // Sticky offset
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const update = () => {
      document.documentElement.style.setProperty(
        "--nav-sticky-offset",
        navStyle === "pill" || (navStyle === "sidebar" && desktop.matches)
          ? "0px"
          : `${header.offsetHeight}px`,
      );
    };
    const ro = new ResizeObserver(update);
    ro.observe(header);
    desktop.addEventListener("change", update);
    const raf = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      desktop.removeEventListener("change", update);
      document.documentElement.style.removeProperty("--nav-sticky-offset");
    };
  }, [navStyle]);

  // Logo fallback
  const [logoSrc, setLogoSrc] = useState(logoUrl || FALLBACK_LOGO);
  useEffect(() => setLogoSrc(logoUrl || FALLBACK_LOGO), [logoUrl]);
  const totalItems = items.reduce((s, i) => s + i.quantity, 0);

  // Active hash
  useEffect(() => {
    const sync = () => setActiveHash(window.location.hash || "");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  // Branch
  useEffect(() => {
    const sync = () => {
      const stored = getStoredDeliveryLocation();
      setBranchLabel(
        isPreview && selectedBranchId && selectedBranchId !== stored?.branchId
          ? "Preview branch"
          : stored?.type === "delivery" && stored.areaName
          ? stored.areaName
          : stored?.branchName || "Select branch",
      );
    };
    sync();
    window.addEventListener("branch-selected", sync);
    return () => window.removeEventListener("branch-selected", sync);
  }, [selectedBranchId, isPreview]);

  // Phone + brand name
  useEffect(() => {
    let active = true;
    fetchTrackingSettings()
      .then((s) => {
        if (!active) return;
        if (s.phone?.trim()) setPhone(s.phone.trim());
        if (s.restaurantName?.trim()) setBrandName(s.restaurantName.trim());
      })
      .catch((error) => {
        if (active) console.error("Unable to load contact number", error);
      });
    return () => { active = false; };
  }, []);

  // Drawer scroll lock
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  // Outside + Esc
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (e.target instanceof Node && headerRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open || navStyle === "minimal" || navStyle === "pill") return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [open, navStyle]);

  // Actions
  const openBranchPicker = () => {
    setOpen(false);
    window.dispatchEvent(new Event("open-branch-picker"));
  };
  const handleCheckout = () => {
    setIsCartOpen(false);
    navigate({ to: "/checkout" });
  };
  const handleTrackOrder = () => {
    const id = trackOrderId.trim().replace(/^#/, "").toUpperCase();
    if (!id) return;
    setOpen(false);
    navigate({ to: "/track/$orderId", params: { orderId: id }, search: { phone: undefined } });
  };

  // ── Shared UI ──
  const logo = (size = "default") => (
    <Link
      to="/"
      className="flex shrink-0 items-center justify-center"
      aria-label={`${brandName} home`}
    >
      <div
        className={cn(
          "theme-navbar-logo flex items-center justify-center overflow-hidden",
          size === "large" && "scale-110",
        )}
        data-theme-navbar-logo
      >
        {logoSrc ? (
          <img
            src={logoSrc}
            alt={brandName}
            className="h-full w-full object-contain"
            data-theme-logo-image
            onError={() => {
              if (logoSrc !== FALLBACK_LOGO && FALLBACK_LOGO) setLogoSrc(FALLBACK_LOGO);
            }}
          />
        ) : null}
      </div>
    </Link>
  );

  const branchButton = (
    <button
      type="button"
      onClick={openBranchPicker}
      className="inline-flex h-9 min-w-0 max-w-[9rem] items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 text-xs text-foreground transition hover:border-primary/40 hover:bg-primary/5 sm:max-w-[13rem] sm:px-3 sm:text-sm"
      title="Change branch"
    >
      <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
      <span className="truncate font-medium">{branchLabel}</span>
      <ChevronDown className="h-3 w-3 shrink-0 opacity-60" />
    </button>
  );

  const phoneLink = phone ? (
    <a
      href={`tel:${phone.replace(/\s+/g, "")}`}
      className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-primary hover:underline"
    >
      <Phone className="h-3.5 w-3.5" />
      {phone}
    </a>
  ) : null;

  const trackBox = (cls?: string) => (
    <div className={cn("relative items-center", cls)}>
      <input
        type="text"
        placeholder="Track order: K7M2XP"
        aria-label="Order ID"
        value={trackOrderId}
        onChange={(e) => setTrackOrderId(e.target.value.toUpperCase())}
        onKeyDown={(e) => e.key === "Enter" && handleTrackOrder()}
        className="h-9 w-full rounded-full border border-border bg-surface pl-3.5 pr-10 text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
      />
      <button
        type="button"
        onClick={handleTrackOrder}
        aria-label="Track order"
        className="absolute right-1 grid h-7 w-7 place-items-center rounded-full text-primary hover:bg-primary/10"
      >
        <Search className="h-3.5 w-3.5" />
      </button>
    </div>
  );

  const cartButton = (
    <button
      type="button"
      onClick={() => setIsCartOpen(true)}
      className="relative inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full bg-gradient-primary px-2.5 text-sm font-semibold text-primary-foreground shadow-glow transition hover:scale-[1.03] active:scale-[0.97] sm:h-10 sm:min-w-10 sm:px-4"
      aria-label={`Open cart (${totalItems} items)`}
    >
      <ShoppingCart className="h-4 w-4" />
      <span className="hidden sm:inline">Cart</span>
      {totalItems > 0 && (
        <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-foreground px-1 text-[10px] font-bold text-background sm:-right-1.5 sm:-top-1.5 sm:h-5 sm:min-w-5">
          {totalItems > 99 ? "99+" : totalItems}
        </span>
      )}
    </button>
  );

  const menuButton = (cls?: string) => (
    <button
      type="button"
      onClick={() => setOpen((v) => !v)}
      className={cn(
        "grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-surface transition hover:border-primary/40 sm:h-10 sm:w-10",
        cls,
      )}
      aria-label="Toggle menu"
      aria-expanded={open}
      aria-controls="theme-nav-drawer"
    >
      {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
    </button>
  );

  const island =
    "flex h-14 items-center gap-1.5 rounded-full border border-border/60 bg-[color-mix(in_oklab,var(--navbar-background)_92%,transparent)] px-2 shadow-lg shadow-black/10 backdrop-blur-xl sm:h-16 sm:gap-2 sm:px-2.5";

  // ═════════════════════════════════════════════════════════
  // NAYE LAYOUTS
  // ═════════════════════════════════════════════════════════
  const newLayouts = {
    // ─────────────────────────────────────────────
    // SPLIT — diagonal gradient header, logo left, nav right
    // ─────────────────────────────────────────────
    split: (
      <div className="theme-navbar-inner mx-auto max-w-7xl px-3 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-2 sm:h-[4.5rem]">
          {/* Left: logo + branch */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {logo("large")}
            <div className="hidden min-w-0 sm:block">{branchButton}</div>
          </div>

          {/* Center: nav (lg+) — diagonal accent underline */}
          <nav
            className="hidden items-center gap-0.5 rounded-full border border-border/60 bg-card/60 p-1 shadow-sm backdrop-blur-md lg:flex"
            aria-label="Main"
          >
            {LINKS.map((l) => (
              <NavLinkItem
                key={l.href}
                link={l}
                active={activeHash === l.href}
                variant="split"
              />
            ))}
          </nav>

          {/* Right: track + cart + menu */}
          <div className="flex shrink-0 items-center gap-2">
            {trackBox("hidden w-44 xl:flex")}
            {phoneLink && (
              <div className="hidden 2xl:block">{phoneLink}</div>
            )}
            {cartButton}
            {menuButton("lg:hidden")}
          </div>
        </div>
        {/* Diagonal accent strip */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-r from-transparent via-primary/60 to-transparent"
        />
      </div>
    ),

    // ─────────────────────────────────────────────
    // CENTERED — logo top, nav below, magazine style
    // ─────────────────────────────────────────────
    centered: (
      <div className="theme-navbar-inner mx-auto max-w-7xl">
        {/* Row 1: utility + logo centered */}
        <div className="relative flex h-14 items-center justify-between px-3 sm:h-16 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            {menuButton("lg:hidden")}
            <div className="hidden min-w-0 sm:block">{branchButton}</div>
            <div className="hidden md:block">{phoneLink}</div>
          </div>
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            {logo("large")}
          </div>
          <div className="flex items-center gap-2">
            {trackBox("hidden w-40 lg:flex")}
            {cartButton}
          </div>
        </div>
        {/* Row 2: nav centered (lg+) */}
        <div className="hidden border-t border-border/40 lg:block">
          <nav
            className="flex items-center justify-center gap-1 py-2"
            aria-label="Main"
          >
            {LINKS.map((l) => (
              <NavLinkItem
                key={l.href}
                link={l}
                active={activeHash === l.href}
                variant="centered"
              />
            ))}
          </nav>
        </div>
      </div>
    ),

    // ─────────────────────────────────────────────
    // SIDEBAR — vertical left rail (desktop), top bar (mobile)
    // ─────────────────────────────────────────────
    sidebar: (
      <>
        {/* ── Desktop: vertical rail ── */}
        <div className="theme-navbar-inner hidden h-screen w-64 flex-col border-r border-border/40 bg-[color-mix(in_oklab,var(--navbar-background)_96%,transparent)] px-3 py-4 lg:flex">
          {/* Logo */}
          <div className="mb-4 flex items-center justify-center">
            {logo("large")}
          </div>

          {/* Branch + phone */}
          <div className="mb-3 flex flex-col gap-2">
            {branchButton}
            {phoneLink && (
              <div className="px-2 text-center">{phoneLink}</div>
            )}
          </div>

          <div className="my-2 h-px bg-border/60" />

          {/* Nav links (vertical) */}
          <nav className="flex flex-1 flex-col gap-1" aria-label="Main">
            {LINKS.map((l) => (
              <NavLinkItem
                key={l.href}
                link={l}
                active={activeHash === l.href}
                variant="sidebar"
              />
            ))}
          </nav>

          {/* Track + cart at bottom */}
          <div className="mt-3 flex flex-col gap-2">
            {trackBox("w-full")}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow"
              aria-label={`Open cart (${totalItems} items)`}
            >
              <ShoppingCart className="h-4 w-4" />
              Cart
              {totalItems > 0 && (
                <span className="ml-1 rounded-full bg-foreground px-1.5 text-[10px] font-bold text-background">
                  {totalItems > 99 ? "99+" : totalItems}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* ── Mobile: compact top bar ── */}
        <div className="flex h-16 items-center justify-between gap-2 px-3 sm:px-6 lg:hidden">
          <div className="flex min-w-0 items-center gap-2">
            {menuButton()}
            {logo()}
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block">{branchButton}</div>
            {cartButton}
          </div>
        </div>
      </>
    ),

    // ─────────────────────────────────────────────
    // PILL — floating capsule at the BOTTOM
    // ─────────────────────────────────────────────
    pill: (
      <>
        {/* Spacer so content isn't hidden behind pill */}
        <div className="h-2" />

        {/* Floating pill */}
        <div className="theme-navbar-inner pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-3 sm:bottom-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-auto flex w-full max-w-2xl items-center gap-1 rounded-full border border-border/70 bg-[color-mix(in_oklab,var(--navbar-background)_96%,transparent)] px-1.5 py-1.5 shadow-2xl shadow-black/20 backdrop-blur-xl"
          >
            {/* Logo (clickable) */}
            <Link
              to="/"
              className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface"
              aria-label="Home"
            >
              {logoSrc ? (
                <img
                  src={logoSrc}
                  alt={brandName}
                  className="h-full w-full object-contain"
                  data-theme-logo-image
                  onError={() => {
                    if (logoSrc !== FALLBACK_LOGO && FALLBACK_LOGO) setLogoSrc(FALLBACK_LOGO);
                  }}
                />
              ) : null}
            </Link>

            {/* Nav chips (md+) */}
            <nav className="hidden flex-1 items-center justify-center gap-0.5 md:flex" aria-label="Main">
              {LINKS.map((l) => (
                <NavLinkItem
                  key={l.href}
                  link={l}
                  active={activeHash === l.href}
                  variant="pill"
                />
              ))}
            </nav>

            {/* Mobile: just "Menu" button */}
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium text-muted-foreground md:hidden"
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="theme-nav-drawer"
            >
              <Menu className="h-4 w-4" />
              Menu
            </button>

            {/* Branch (md+) */}
            <div className="hidden md:block">
              <button
                type="button"
                onClick={openBranchPicker}
                className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                title={branchLabel}
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="hidden max-w-[8rem] truncate lg:inline">{branchLabel}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted/50 hover:text-foreground md:flex"
              aria-label="Open order tracking"
              aria-expanded={open}
              aria-controls="theme-nav-drawer"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Cart */}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full bg-gradient-primary px-3 text-sm font-semibold text-primary-foreground shadow-glow"
              aria-label={`Open cart (${totalItems} items)`}
            >
              <ShoppingCart className="h-4 w-4" />
              {totalItems > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1 text-[10px] font-bold text-background">
                  {totalItems > 99 ? "99+" : totalItems}
                </span>
              )}
            </button>
          </motion.div>
        </div>
      </>
    ),
  };

  // ═════════════════════════════════════════════════════════
  // PURANE LAYOUTS (fallback — touch nahi kiya)
  // ═════════════════════════════════════════════════════════
  const oldLayouts = {
    tall: (
      <>
        <div className="hidden border-b border-border/40 lg:block">
          <div className="mx-auto flex h-11 max-w-7xl items-center justify-between px-6 xl:px-8">
            <div className="flex items-center gap-4">{branchButton}{phoneLink}</div>
            <div className="flex items-center gap-3">{trackBox("flex w-56")}{cartButton}</div>
          </div>
        </div>
        <div className="mx-auto grid h-16 max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:h-[4.5rem] sm:px-6 lg:h-20">
          <div className="min-w-0">
            <nav className="hidden justify-end gap-1 lg:flex" aria-label="Primary">
              {LINKS.slice(0, 2).map((l) => <NavLinkItem key={l.href} link={l} active={activeHash === l.href} variant="tall" />)}
            </nav>
            <div className="flex items-center gap-2 lg:hidden">{menuButton()}{branchButton}</div>
          </div>
          <div className="lg:px-6">{logo()}</div>
          <div className="flex items-center justify-end gap-2">
            <nav className="hidden gap-1 lg:flex" aria-label="Secondary">
              {LINKS.slice(2).map((l) => <NavLinkItem key={l.href} link={l} active={activeHash === l.href} variant="tall" />)}
            </nav>
            {cartButton}
          </div>
        </div>
      </>
    ),
    comfortable: (
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-2 py-2 sm:px-3 sm:py-2.5">
        <div className={cn(island, "min-w-0")}>{logo()}<div className="hidden min-w-0 sm:block">{branchButton}</div></div>
        <nav className={cn(island, "hidden lg:flex lg:gap-1")} aria-label="Main">
          {LINKS.map((l) => <NavLinkItem key={l.href} link={l} active={activeHash === l.href} variant="comfortable" />)}
        </nav>
        <div className={island}>{trackBox("hidden w-48 2xl:flex")}{cartButton}{menuButton("lg:hidden")}</div>
      </div>
    ),
    compact: (
      <>
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-3 sm:h-[4.5rem] sm:gap-4 sm:px-6">
          {logo()}<div className="hidden min-w-0 sm:block">{branchButton}</div>
          <div className="flex min-w-0 flex-1 justify-center">{trackBox("hidden w-full max-w-xl md:flex")}</div>
          {cartButton}{menuButton("lg:hidden")}
        </div>
        <div className="hidden border-t border-border/60 lg:block">
          <div className="mx-auto flex h-11 max-w-7xl items-center justify-between px-6">
            <nav className="flex" aria-label="Main">
              {LINKS.map((l) => <NavLinkItem key={l.href} link={l} active={activeHash === l.href} variant="compact" />)}
            </nav>
            {phoneLink}
          </div>
        </div>
      </>
    ),
    minimal: (
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:h-[4.5rem] sm:px-6">
        <div className="flex min-w-0 items-center gap-2">{menuButton()}<div className="hidden min-w-0 sm:block">{branchButton}</div></div>
        {logo()}
        <div className="flex items-center justify-end gap-2">{cartButton}</div>
      </div>
    ),
  };

  const layouts = { ...oldLayouts, ...newLayouts };
  const isSidebar = navStyle === "sidebar";
  const isPill = navStyle === "pill";

  // Sidebar drawer hiding
  const drawerHidden = {
    tall: "lg:hidden",
    comfortable: "lg:hidden",
    compact: "lg:hidden",
    minimal: "",
    split: "lg:hidden",
    centered: "lg:hidden",
    sidebar: "lg:hidden",
    pill: "",
  }[navStyle];

  const isSideDrawer = navStyle === "minimal" || navStyle === "sidebar";

  return (
    <>
      <motion.header
        ref={headerRef}
        initial={{ y: isPill ? 24 : -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        data-theme-navbar
        data-nav-style={navStyle}
        data-nav-design={navStyle}
        className={cn(
          "theme-navbar z-50 ",
          isSidebar && "fixed inset-x-0 top-0 lg:inset-x-auto lg:left-0 lg:h-screen lg:w-64",
          isPill && "pointer-events-none fixed inset-0",
          !isSidebar && !isPill && "fixed inset-x-0 top-0",
          design.header,
        )}
      >
        {layouts[navStyle]}

        {/* ── Drawer ── */}
        <AnimatePresence>
          {open && (
            <>
              {isSideDrawer && (
                <motion.div
                  key="nav-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]"
                  onClick={() => setOpen(false)}
                  aria-hidden
                />
              )}

              <motion.div
                key={`drawer-${navStyle}`}
                id="theme-nav-drawer"
                role="dialog"
                aria-modal="true"
                aria-label="Navigation menu"
                initial={isSideDrawer ? { x: "-100%" } : { opacity: 0, y: -8 }}
                animate={isSideDrawer ? { x: 0 } : { opacity: 1, y: 0 }}
                exit={isSideDrawer ? { x: "-100%" } : { opacity: 0, y: -8 }}
                transition={{ type: "spring", stiffness: 380, damping: 34 }}
                className={cn(
                  "pointer-events-auto overflow-y-auto overscroll-contain border-border bg-background backdrop-blur-xl",
                  isSideDrawer
                    ? cn(
                        "fixed left-0 z-50 h-screen w-80 max-w-[85vw] border-r shadow-2xl",
                        isSidebar ? "lg:hidden" : "top-[150px]",
                      )
                    : isPill
                      ? "absolute inset-x-3 bottom-24 z-50 max-h-[calc(100dvh-7rem)] rounded-2xl border shadow-xl"
                      : "absolute inset-x-0 top-full z-50 max-h-[calc(100dvh-var(--nav-sticky-offset))] border-t shadow-xl",
                  !isSideDrawer && navStyle === "comfortable" && "mx-2 mt-2 rounded-[1.75rem] border",
                  drawerHidden,
                )}
              >
                <nav className="flex flex-col gap-1 p-3 sm:p-4">
                  <button
                    type="button"
                    onClick={openBranchPicker}
                    className="flex items-center gap-2 rounded-lg bg-primary/5 px-3 py-2.5 text-left text-sm font-medium text-primary"
                  >
                    <MapPin className="h-4 w-4 shrink-0" />
                    <span className="truncate">Change branch · {branchLabel}</span>
                  </button>

                  {LINKS.map((l) => {
                    const Icon = l.icon;
                    const active = activeHash === l.href;
                    return (
                      <a
                        key={l.href}
                        href={l.href}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                          active
                            ? "bg-primary/10 font-medium text-primary"
                            : "text-muted-foreground hover:bg-card hover:text-foreground",
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{l.label}</span>
                      </a>
                    );
                  })}

                  <div className="mt-1 flex gap-2 px-1 py-2">
                    <input
                      type="text"
                      placeholder="Order ID e.g. K7M2XP"
                      aria-label="Order ID"
                      value={trackOrderId}
                      onChange={(e) => setTrackOrderId(e.target.value.toUpperCase())}
                      onKeyDown={(e) => e.key === "Enter" && handleTrackOrder()}
                      className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                    />
                    <button
                      type="button"
                      onClick={handleTrackOrder}
                      className="h-10 shrink-0 rounded-lg bg-primary/10 px-4 text-sm font-medium text-primary hover:bg-primary/15"
                    >
                      Track
                    </button>
                  </div>

                  {phone ? (
                    <a
                      href={`tel:${phone.replace(/\s+/g, "")}`}
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-card hover:text-foreground"
                    >
                      <Phone className="h-4 w-4 shrink-0" />
                      <span className="truncate">{phone}</span>
                    </a>
                  ) : null}

                  <div className="mt-1 flex items-center gap-2 px-3 py-2 text-[11px] text-muted-foreground">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    Freshly baked, delivered with love.
                  </div>
                </nav>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </motion.header>

      <Cart
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={items}
        onUpdateQuantity={updateQuantity}
        onRemoveItem={removeItem}
        onCheckout={handleCheckout}
      />
      <DeliveryPopup />
    </>
  );
}