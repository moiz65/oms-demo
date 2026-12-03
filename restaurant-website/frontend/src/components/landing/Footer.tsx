import { useEffect, useState, type CSSProperties } from "react";
import {
  Phone,
  Mail,
  MapPin,
  Instagram,
  Facebook,
  Youtube,
  ArrowUpRight,
} from "lucide-react";
import { fetchTrackingSettings, type TrackingSettings } from "@/lib/api";
import { useWebsiteTheme } from "@/components/ThemeProvider";
import { cn } from "@/lib/utils";

const FALLBACK_BRAND = "Studio 7teas";
const FALLBACK_TAGLINE = "Order online · Fresh · Fast";

const NAV_LINKS = [
  { label: "Deals", href: "#deals" },
  { label: "Offers", href: "#offers" },
  { label: "Menu", href: "#menu-products" },
  { label: "Reviews", href: "#reviews" },
];

function TikTokIcon({ className = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M16.5 3a5.5 5.5 0 0 0 4.5 5.3v3.1a8.6 8.6 0 0 1-4.5-1.4v6.5a5.6 5.6 0 1 1-5.6-5.6c.3 0 .6 0 .9.1v3.2a2.5 2.5 0 1 0 1.7 2.3V3h3Z" />
    </svg>
  );
}

const safeHref = (value: string | undefined) =>
  value && /^https?:\/\//i.test(value.trim()) ? value.trim() : "";

export function Footer() {
  const { theme, layout, logoUrl } = useWebsiteTheme();
  const tokens = theme.tokens;
  const [settings, setSettings] = useState<Partial<TrackingSettings>>({});
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () => {
      fetchTrackingSettings()
        .then((s) => active && setSettings(s))
        .catch(() => {});
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    load();
    const timer = window.setInterval(load, 60_000);
    window.addEventListener("focus", load);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", load);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => setLogoFailed(false), [logoUrl]);

  const pick = (themeValue: string | undefined, fallback: string | undefined) =>
    themeValue?.trim() || fallback?.trim() || "";

  const brand = pick(tokens.footerBrand, settings.restaurantName) || FALLBACK_BRAND;
  const tagline = pick(tokens.footerTagline, "") || FALLBACK_TAGLINE;
  const phone = pick(tokens.footerPhone, settings.phone);
  const email = pick(tokens.footerEmail, settings.supportEmail);
  const address = pick(tokens.footerAddress, settings.address);
  const copyright =
    tokens.footerCopyright?.trim() || `© ${new Date().getFullYear()} ${brand}. All rights reserved.`;

  const style = layout.footerStyle || "columns";
  const showLogo = layout.footerLogo !== "hide" && !logoFailed && Boolean(logoUrl);
  const showLinks = layout.footerLinks !== "hide";
  const showContact = layout.footerContact !== "hide";
  const showSocial = layout.footerSocial !== "hide";

  const telHref = phone ? `tel:${phone.replace(/\s+/g, "")}` : undefined;
  const mailHref = email ? `mailto:${email}` : undefined;

  const socialLinks = [
    { key: "instagram", href: safeHref(tokens.footerInstagram), label: "Instagram", Icon: Instagram },
    { key: "facebook", href: safeHref(tokens.footerFacebook), label: "Facebook", Icon: Facebook },
    { key: "tiktok", href: safeHref(tokens.footerTiktok), label: "TikTok", Icon: TikTokIcon },
    { key: "youtube", href: safeHref(tokens.footerYoutube), label: "YouTube", Icon: Youtube },
  ].filter((s) => Boolean(s.href));

  const rootStyle: CSSProperties = {
    background: "var(--footer-background, color-mix(in oklab, var(--surface) 60%, transparent))",
    color: "var(--footer-foreground, var(--foreground))",
  };
  const centered = style === "centered";
  const minimal = style === "minimal";

  const brandBlock = (
    <div className={cn("flex items-center gap-3", centered && "justify-center")}>
      {showLogo ? (
        <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-background">
          <img
            src={logoUrl}
            alt={brand}
            className="h-full w-full object-contain p-1"
            onError={() => setLogoFailed(true)}
          />
        </div>
      ) : null}
      <div className="min-w-0">
        <p className="font-display text-lg font-bold leading-tight">{brand}</p>
        <p className="mt-0.5 text-xs opacity-70">{tagline}</p>
      </div>
    </div>
  );

  const contactItems = showContact && (telHref || mailHref || address) ? (
    <div className={cn("grid gap-2 text-sm opacity-90", centered && "justify-items-center")}>
      {telHref ? (
        <a href={telHref} className="inline-flex items-center gap-2 transition-colors hover:text-primary">
          <Phone className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="truncate">{phone}</span>
        </a>
      ) : null}
      {mailHref ? (
        <a href={mailHref} className="inline-flex items-center gap-2 transition-colors hover:text-primary">
          <Mail className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="truncate">{email}</span>
        </a>
      ) : null}
      {address ? (
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="line-clamp-2">{address}</span>
        </p>
      ) : null}
    </div>
  ) : null;

  const socialRow =
    showSocial && socialLinks.length ? (
      <div className={cn("flex flex-wrap gap-2", centered && "justify-center")}>
        {socialLinks.map(({ key, href, label, Icon }) => (
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noreferrer noopener"
            aria-label={label}
            title={label}
            className="grid h-10 w-10 place-items-center rounded-full border border-border bg-background/40 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
          >
            <Icon className="h-4 w-4" />
          </a>
        ))}
      </div>
    ) : null;

  const linksRow = showLinks ? (
    <ul className={cn("flex flex-wrap gap-x-5 gap-y-2 text-sm", centered && "justify-center")}>
      {NAV_LINKS.map((link) => (
        <li key={link.href}>
          <a
            href={link.href}
            className="inline-flex items-center gap-1 opacity-80 transition-colors hover:text-primary hover:opacity-100"
          >
            {link.label}
            <ArrowUpRight className="h-3 w-3 opacity-50" />
          </a>
        </li>
      ))}
    </ul>
  ) : null;

  return (
    <footer
      className="border-t border-border"
      style={rootStyle}
      data-theme-footer
      data-footer-style={style}
    >
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {style === "columns" ? (
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            <div className="grid gap-4">
              {brandBlock}
              {contactItems}
            </div>
            {linksRow ? (
              <div>
                <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider">Explore</h4>
                {linksRow}
              </div>
            ) : null}
            {socialRow ? (
              <div>
                <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider">Follow</h4>
                {socialRow}
              </div>
            ) : null}
          </div>
        ) : (
          <div
            className={cn(
              "grid gap-5",
              centered ? "justify-items-center text-center" : minimal && "sm:grid-cols-2 sm:items-center",
            )}
          >
            {brandBlock}
            {linksRow}
            {contactItems}
            {socialRow}
          </div>
        )}
      </div>

      {/* ── BOTTOM ── */}
<div className="border-t border-border">
  <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
    <p className="truncate">
      © {new Date().getFullYear()} {brand}. All rights reserved.
    </p>
    <p className="truncate">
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
  </div>
</div>
    </footer>
  );
}
