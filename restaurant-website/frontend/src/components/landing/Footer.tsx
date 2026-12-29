import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import {
  Phone,
  Mail,
  MapPin,
  Instagram,
  Facebook,
  Youtube,
  ArrowUpRight,
  ArrowUp,
  ShoppingBag,
} from "lucide-react";
import { useWebsiteTheme } from "@/components/ThemeProvider";
import { useTrackingSettings } from "@/hooks/useTrackingSettings";
import { cn } from "@/lib/utils";

const FALLBACK_BRAND = "Restaurant";
const FALLBACK_TAGLINE = "Order online · Fresh · Fast";

const NAV_LINKS = [
  { label: "Deals", href: "#deals" },
  { label: "Offers", href: "#offers" },
  { label: "Menu", href: "#menu-products" },
  { label: "Reviews", href: "#reviews" },
];

/**
 * Footer layouts (set via layout.footerStyle):
 *  - "columns"  : redesigned default — brand/social, explore, contact columns
 *  - "centered" : everything stacked on the centre axis, contact as pills
 *  - "minimal"  : one slim row (brand · links · social), compact contact line
 *  - "split"    : order-now CTA panel on the left, info on the right
 *  - "card"     : floating rounded card that sits inside the footer
 *  - "wordmark" : info row on top, giant brand name as the closing statement
 */
export const FOOTER_STYLES = ["columns", "centered", "minimal", "split", "card", "wordmark"] as const;
export type FooterStyle = (typeof FOOTER_STYLES)[number];

const isFooterStyle = (v: unknown): v is FooterStyle =>
  typeof v === "string" && (FOOTER_STYLES as readonly string[]).includes(v);

function TikTokIcon({ className = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M16.5 3a5.5 5.5 0 0 0 4.5 5.3v3.1a8.6 8.6 0 0 1-4.5-1.4v6.5a5.6 5.6 0 1 1-5.6-5.6c.3 0 .6 0 .9.1v3.2a2.5 2.5 0 1 0 1.7 2.3V3h3Z" />
    </svg>
  );
}

const safeHref = (value: string | undefined) =>
  value && /^https?:\/\//i.test(value.trim()) ? value.trim() : "";

function SectionHeading({ children, center }: { children: ReactNode; center?: boolean }) {
  return (
    <h4
      className={cn(
        "mb-4 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] opacity-70",
        center && "justify-center",
      )}
    >
      <span className="h-px w-4 bg-primary" aria-hidden />
      {children}
    </h4>
  );
}

export function Footer() {
  const { theme, layout, logoUrl } = useWebsiteTheme();
  const tokens = theme.tokens;
  const { data: settings } = useTrackingSettings();
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => setLogoFailed(false), [logoUrl]);

  const pick = (themeValue: string | undefined, fallback: string | undefined) =>
    themeValue?.trim() || fallback?.trim() || "";

  const brand = pick(tokens.footerBrand, settings?.restaurantName) || FALLBACK_BRAND;
  const tagline = pick(tokens.footerTagline, "") || FALLBACK_TAGLINE;
  const phone = pick(tokens.footerPhone, settings?.phone);
  const email = pick(tokens.footerEmail, settings?.supportEmail);
  const address = pick(tokens.footerAddress, settings?.address);
  const year = new Date().getFullYear();
  const copyright = tokens.footerCopyright?.trim() || `© ${year} ${brand}. All rights reserved.`;

  const style: FooterStyle = isFooterStyle(layout.footerStyle) ? layout.footerStyle : "columns";
  const showLogo = layout.footerLogo !== "hide" && !logoFailed && Boolean(logoUrl);
  const showLinks = layout.footerLinks !== "hide";
  const showContact = layout.footerContact !== "hide";
  const showSocial = layout.footerSocial !== "hide";

  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : undefined;
  const mailHref = email ? `mailto:${email}` : undefined;
  const mapHref = address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
    : undefined;

  const socialLinks = [
    { key: "instagram", href: safeHref(tokens.footerInstagram), label: "Instagram", Icon: Instagram },
    { key: "facebook", href: safeHref(tokens.footerFacebook), label: "Facebook", Icon: Facebook },
    { key: "tiktok", href: safeHref(tokens.footerTiktok), label: "TikTok", Icon: TikTokIcon },
    { key: "youtube", href: safeHref(tokens.footerYoutube), label: "YouTube", Icon: Youtube },
  ].filter((s) => Boolean(s.href));

  const hasContact = showContact && Boolean(telHref || mailHref || address);
  const hasSocial = showSocial && socialLinks.length > 0;

  const rootStyle: CSSProperties = {
    background: "var(--footer-background, color-mix(in oklab, var(--surface) 60%, transparent))",
    color: "var(--footer-foreground, var(--foreground))",
  };

  /* ───────────────────────── building blocks ───────────────────────── */

  const renderLogo = (size: "sm" | "lg" = "sm") =>
    showLogo ? (
      <div
        className={cn(
          "grid max-w-[40vw] shrink-0 place-items-center overflow-hidden border border-border bg-background",
          size === "lg" ? "h-16 w-16 rounded-2xl" : "h-12 w-12 rounded-xl",
          layout.footerLogoStyle === "soft" && "border-transparent shadow-md",
          layout.footerLogoStyle === "bare" && "border-transparent bg-transparent",
          layout.footerLogoStyle === "circle" && "rounded-full",
        )}
        style={{ width: tokens.footerLogoWidth || undefined, height: tokens.footerLogoHeight || undefined, maxHeight: "50vh" }}
      >
        <img
          src={logoUrl}
          alt={brand}
          className={cn(
            "h-full w-full",
            layout.footerLogoFit === "auto" ? "h-auto w-auto max-h-full max-w-full" :
              layout.footerLogoFit === "cover" ? "object-cover" : "object-contain",
            layout.footerLogoPadding === "none" ? "p-0" :
              layout.footerLogoPadding === "medium" ? "p-2.5" : "p-1",
          )}
          loading="lazy"
          onError={() => setLogoFailed(true)}
        />
      </div>
    ) : null;

  const renderBrand = (opts: { center?: boolean; size?: "sm" | "lg" } = {}) => (
    <div
      className={cn(
        "flex items-center gap-3",
        opts.center && "flex-col text-center sm:flex-col",
      )}
    >
      {renderLogo(opts.size)}
      <div className="min-w-0">
        <p
          className={cn(
            "font-display font-bold leading-tight break-words",
            opts.size === "lg" ? "text-2xl" : "text-lg",
          )}
        >
          {brand}
        </p>
        <p className="mt-0.5 text-xs opacity-70">{tagline}</p>
      </div>
    </div>
  );

  const renderLinks = (variant: "grid" | "inline" | "dots" = "grid", center = false) =>
    showLinks ? (
      <ul
        className={cn(
          "text-sm",
          variant === "grid" && "grid grid-cols-2 gap-x-6 gap-y-3",
          variant === "inline" && "flex flex-wrap gap-x-5 gap-y-2",
          variant === "dots" && "flex flex-wrap items-center gap-x-1 gap-y-2",
          center && "justify-center",
        )}
      >
        {NAV_LINKS.map((link, i) => (
          <li key={link.href} className="flex items-center">
            {variant === "dots" && i > 0 ? (
              <span className="mx-2 h-1 w-1 rounded-full bg-current opacity-30" aria-hidden />
            ) : null}
            <a
              href={link.href}
              className="group inline-flex min-h-[32px] items-center gap-1 opacity-80 transition-colors hover:text-primary hover:opacity-100"
            >
              {link.label}
              {variant !== "dots" ? (
                <ArrowUpRight className="h-3 w-3 opacity-40 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100" />
              ) : null}
            </a>
          </li>
        ))}
      </ul>
    ) : null;

  const renderContact = (variant: "stack" | "pills" | "inline" = "stack", center = false) => {
    if (!hasContact) return null;
    const items = [
      telHref && { key: "phone", href: telHref, Icon: Phone, text: phone, external: false },
      mailHref && { key: "mail", href: mailHref, Icon: Mail, text: email, external: false },
      mapHref && { key: "map", href: mapHref, Icon: MapPin, text: address, external: true },
    ].filter(Boolean) as { key: string; href: string; Icon: typeof Phone; text: string; external: boolean }[];

    if (variant === "pills") {
      return (
        <div className={cn("flex flex-wrap gap-2", center && "justify-center")}>
          {items.map(({ key, href, Icon, text, external }) => (
            <a
              key={key}
              href={href}
              {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}
              className="inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-background/50 px-3.5 py-2 text-xs transition-colors hover:border-primary/40 hover:text-primary sm:text-sm"
            >
              <Icon className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="line-clamp-1 break-all text-left">{text}</span>
            </a>
          ))}
        </div>
      );
    }

    return (
      <ul
        className={cn(
          "text-sm",
          variant === "stack" ? "grid gap-3" : "flex flex-wrap gap-x-6 gap-y-2",
          center && "justify-center justify-items-center",
        )}
      >
        {items.map(({ key, href, Icon, text, external }) => (
          <li key={key} className="min-w-0">
            <a
              href={href}
              {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}
              className="inline-flex max-w-full items-start gap-2.5 opacity-90 transition-colors hover:text-primary hover:opacity-100"
            >
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-primary/10">
                <Icon className="h-3.5 w-3.5 text-primary" />
              </span>
              <span className={cn("min-w-0 break-words", key === "map" ? "line-clamp-2" : "break-all")}>
                {text}
              </span>
            </a>
          </li>
        ))}
      </ul>
    );
  };

  const renderSocial = (center = false, size: "sm" | "md" = "md") =>
    hasSocial ? (
      <div className={cn("flex flex-wrap gap-2", center && "justify-center")}>
        {socialLinks.map(({ key, href, label, Icon }) => (
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noreferrer noopener"
            aria-label={label}
            title={label}
            className={cn(
              "grid place-items-center rounded-full border border-border bg-background/40 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/10 hover:text-primary",
              size === "sm" ? "h-9 w-9" : "h-11 w-11",
            )}
          >
            <Icon className="h-4 w-4" />
          </a>
        ))}
      </div>
    ) : null;

  const orderButton = (
    <a
      href="#menu-products"
      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-transform hover:-translate-y-0.5"
    >
      <ShoppingBag className="h-4 w-4" />
      Order now
    </a>
  );

  const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  const bottomBar = (center = false) => (
    <div className="border-t border-border">
      <div
        className={cn(
          "mx-auto flex max-w-7xl flex-col items-center gap-3 px-4 py-5 text-center text-xs text-muted-foreground sm:px-6 lg:px-8",
          !center && "md:flex-row md:justify-between md:text-left",
        )}
      >
        <p>{copyright}</p>
        <div className="flex items-center gap-4">
          <p>
            Powered by{" "}
            <a
              href="https://digioussolutions.com"
              target="_blank"
              rel="noreferrer noopener"
              className="font-medium text-foreground underline-offset-2 transition-colors hover:text-primary hover:underline"
            >
              Digious Solutions
            </a>
          </p>
          {/* <button
            type="button"
            onClick={scrollTop}
            aria-label="Back to top"
            title="Back to top"
            className="grid h-8 w-8 place-items-center rounded-full border border-border transition-colors hover:border-primary/40 hover:text-primary"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button> */}
        </div>
      </div>
    </div>
  );

  const container = "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";

  /* ───────────────────────────── layouts ───────────────────────────── */

  let body: ReactNode;
  let centeredBottom = false;

  switch (style) {
    case "centered": {
      centeredBottom = true;
      body = (
        <div className={cn(container, "py-12 sm:py-14")}>
          <div className="mx-auto flex max-w-2xl flex-col items-center gap-7 text-center">
            {renderBrand({ center: true, size: "lg" })}
            {renderLinks("dots", true)}
            {hasSocial || hasContact ? <div className="h-px w-16 bg-border" aria-hidden /> : null}
            {renderContact("pills", true)}
            {renderSocial(true)}
          </div>
        </div>
      );
      break;
    }

    case "minimal": {
      body = (
        <div className={cn(container, "py-6 sm:py-8")}>
          <div className="flex flex-col items-center gap-5 text-center md:flex-row md:justify-between md:text-left">
            {renderBrand()}
            {renderLinks("inline", true)}
            {renderSocial(true, "sm")}
          </div>
          {hasContact ? (
            <div className="mt-5 flex justify-center border-t border-dashed border-border pt-5 md:justify-start">
              {renderContact("inline", true)}
            </div>
          ) : null}
        </div>
      );
      break;
    }

    case "split": {
      body = (
        <div className={cn(container, "py-10 sm:py-12")}>
          <div className="grid gap-8 lg:grid-cols-5 lg:gap-12">
            <div className="flex flex-col justify-between gap-6 rounded-3xl border border-primary/20 bg-primary/10 p-6 sm:p-8 lg:col-span-2">
              <div className="grid gap-4">
                {renderBrand({ size: "lg" })}
                <p className="font-display text-2xl font-bold leading-snug sm:text-3xl">
                  Hungry? Your next order is a tap away.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                {orderButton}
                {telHref ? (
                  <a
                    href={telHref}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-border bg-background px-5 text-sm font-semibold transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <Phone className="h-4 w-4" />
                    Call us
                  </a>
                ) : null}
              </div>
            </div>

            <div className="grid gap-8 sm:grid-cols-2 lg:col-span-3 lg:py-4">
              {showLinks ? (
                <div>
                  <SectionHeading>Explore</SectionHeading>
                  {renderLinks("grid")}
                </div>
              ) : null}
              {hasContact ? (
                <div>
                  <SectionHeading>Visit & contact</SectionHeading>
                  {renderContact("stack")}
                </div>
              ) : null}
              {hasSocial ? (
                <div className="sm:col-span-2">
                  <SectionHeading>Follow along</SectionHeading>
                  {renderSocial()}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      );
      break;
    }

    case "card": {
      body = (
        <div className={cn(container, "py-8 sm:py-12")}>
          <div className="overflow-hidden rounded-3xl border border-border bg-background shadow-[0_20px_60px_-30px_rgba(0,0,0,0.35)]">
            <div className="flex flex-col gap-5 border-b border-border p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
              {renderBrand({ size: "lg" })}
              {orderButton}
            </div>
            <div className="grid gap-8 p-6 sm:grid-cols-2 sm:p-8 lg:grid-cols-3">
              {showLinks ? (
                <div>
                  <SectionHeading>Explore</SectionHeading>
                  {renderLinks("grid")}
                </div>
              ) : null}
              {hasContact ? (
                <div>
                  <SectionHeading>Contact</SectionHeading>
                  {renderContact("stack")}
                </div>
              ) : null}
              {hasSocial ? (
                <div className="sm:col-span-2 lg:col-span-1">
                  <SectionHeading>Follow</SectionHeading>
                  {renderSocial()}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      );
      break;
    }

    case "wordmark": {
      body = (
        <div className={cn(container, "pt-10 sm:pt-14")}>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="grid content-start gap-4 sm:col-span-2 lg:col-span-1">
              {renderLogo("lg")}
              <p className="max-w-xs text-sm opacity-75">{tagline}</p>
            </div>
            {showLinks ? (
              <div>
                <SectionHeading>Explore</SectionHeading>
                {renderLinks("grid")}
              </div>
            ) : null}
            {hasContact ? (
              <div>
                <SectionHeading>Contact</SectionHeading>
                {renderContact("stack")}
              </div>
            ) : null}
            {hasSocial ? (
              <div>
                <SectionHeading>Follow</SectionHeading>
                {renderSocial()}
              </div>
            ) : null}
          </div>
          <p
            aria-hidden
            className="mt-10 select-none break-words pb-2 font-display font-black uppercase leading-[0.85] tracking-tight text-primary/90 text-[clamp(2.75rem,13vw,10rem)] sm:mt-14"
          >
            {brand}
          </p>
        </div>
      );
      break;
    }

    case "columns":
    default: {
      body = (
        <div className={cn(container, "py-10 sm:py-14")}>
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
            <div className="grid content-start gap-5 sm:col-span-2 lg:col-span-5">
              {renderBrand({ size: "lg" })}
              <p className="max-w-sm text-sm opacity-75">
                Freshly made, packed with care and delivered fast. Browse the menu and order in a few taps.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {/* {orderButton} */}
                {renderSocial(false, "sm")}
              </div>
            </div>
            {showLinks ? (
              <div className="lg:col-span-3">
                <SectionHeading>Explore</SectionHeading>
                {renderLinks("grid")}
              </div>
            ) : null}
            {hasContact ? (
              <div className="lg:col-span-4">
                <SectionHeading>Get in touch</SectionHeading>
                {renderContact("stack")}
              </div>
            ) : null}
          </div>
        </div>
      );
    }
  }

  return (
    <footer
      className="border-t border-border"
      style={rootStyle}
      data-theme-footer
      data-footer-style={style}
    >
      {body}
      {bottomBar(centeredBottom)}
    </footer>
  );
}