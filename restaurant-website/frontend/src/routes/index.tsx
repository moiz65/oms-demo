import { createFileRoute } from "@tanstack/react-router";
import { Fragment, useEffect } from "react";
import { DEFAULT_SECTION_ORDER } from "@/lib/theme";
import { useWebsiteTheme } from "@/components/ThemeProvider";
import { Navbar } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";
import { PromoPopup } from "@/components/landing/PromoPopup";
import { Categories } from "@/components/landing/CategoriesBar";
import { MenuSearchBar } from "@/components/landing/MenuSearchBar";
import { HotDeals } from "@/components/landing/HotDeals";
import { OffersMenu } from "@/components/landing/OffersMenu";
import { FeaturedProducts } from "@/components/landing/FeaturedProducts";
import { Reviews } from "@/components/landing/Reviews";
import { Footer } from "@/components/landing/Footer";
import { CatalogLiveSync } from "@/components/landing/CatalogLiveSync";
import { useLandingScrollRestoration } from "@/hooks/useLandingScrollRestoration";
import { useTrackingSettings } from "@/hooks/useTrackingSettings";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Restaurant — Online Ordering & Full Menu" },
      {
        name: "description",
        content:
          "Order food and tea online — hot deals, exclusive offers, categorized menu, and fast Karachi delivery.",
      },
    ],
    links: [
      {
        rel: "icon",
        type: "image/png",
        href: "https://psyche.digiouspos.com/wp-content/uploads/2026/12/logo-png-01-scaled.png",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { layout, loading } = useWebsiteTheme();
  const { data: settings } = useTrackingSettings();
  useLandingScrollRestoration(!loading);
  useEffect(() => {
    const name = settings?.restaurantName?.trim();
    if (!name) return;
    document.title = `${name} — Online Ordering & Full Menu`;
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title);
  }, [settings?.restaurantName]);
  const sections = {
    hero: <Hero />,
    categories: <Categories sticky />,
    menuSearch: <MenuSearchBar />,
    hotDeals: <HotDeals />,
    offers: <OffersMenu />,
    featuredProducts: <FeaturedProducts />,
    reviews: (
      <div id="reviews" className="theme-scroll-clear">
        <Reviews />
      </div>
    ),
  };
  const requestedOrder = Array.isArray(layout.sectionOrder)
    ? layout.sectionOrder.filter((id) => Object.prototype.hasOwnProperty.call(sections, id))
    : [];
  const sectionOrder = [
    ...new Set(requestedOrder),
    ...DEFAULT_SECTION_ORDER.filter((id) => !requestedOrder.includes(id)),
  ];

  return (
    <main className="theme-landing-page min-h-screen bg-background text-foreground flex flex-col">
      <CatalogLiveSync />
      <Navbar />
      <PromoPopup />
      {sectionOrder.map((id) => (
        <Fragment key={id}>{sections[id as keyof typeof sections]}</Fragment>
      ))}
      <Footer />
    </main>
  );
}
