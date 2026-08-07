import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";
import { HotDeals } from "@/components/landing/HotDeals";
import { OffersMenu } from "@/components/landing/OffersMenu";
import { FeaturedProducts } from "@/components/landing/FeaturedProducts";
import { Footer } from "@/components/landing/Footer";
import { DrinksMenu } from "@/components/landing/DrinksMenu";
import { AddonsMenu } from "@/components/landing/AddonsMenu";
import { DeliveryPopup } from "@/components/landing/DeliveryPopup";
import { CatalogLiveSync } from "@/components/landing/CatalogLiveSync";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Studio 7teas — Order Online" },
      {
        name: "description",
        content: "Order food online — deals, menu, drinks, and fast checkout.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <CatalogLiveSync />
      <Navbar />
      <Hero />
      <HotDeals />
      <OffersMenu />
      <FeaturedProducts />
      <DrinksMenu />
      <AddonsMenu />
      <DeliveryPopup />
      <Footer />
    </main>
  );
}
