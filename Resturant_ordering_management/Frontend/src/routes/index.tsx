import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";
import { HotDeals } from "@/components/landing/HotDeals";
import { Categories } from "@/components/landing/Categories";
import { FeaturedProducts } from "@/components/landing/FeaturedProducts";
import { WhyChooseUs } from "@/components/landing/WhyChooseUs";
import { Reviews } from "@/components/landing/Reviews";
import { Stats } from "@/components/landing/Stats";
import { AppPromo } from "@/components/landing/AppPromo";
import { FAQ } from "@/components/landing/FAQ";
import { Contact } from "@/components/landing/Contact";
import { Footer } from "@/components/landing/Footer";
import { BreakfastProducts } from "@/components/landing/BreakFast";
import { Burgers } from "@/components/landing/Bugers";
import { Deals } from "@/components/landing/Deals";
import { DrinksMenu } from "@/components/landing/DrinksMenu";
import { AddonsMenu } from "@/components/landing/AddonsMenu";
import { DeliveryPopup } from "@/components/landing/DeliveryPopup";
import { CatalogLiveSync } from "@/components/landing/CatalogLiveSync";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Studio 7teas — Premium Ordering Management System" },
      {
        name: "description",
        content:
          "Order from premium restaurants in 30 minutes or free. Studio 7teas powers the smoothest food ordering experience — catalog, cart, checkout, and live tracking.",
      },
      { property: "og:title", content: "Studio 7teas — Premium Ordering Management" },
      {
        property: "og:description",
        content:
          "Order from premium restaurants in 30 minutes or free. The smoothest food ordering experience.",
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
      {/* <Categories /> */}
      <FeaturedProducts />
      <BreakfastProducts />
      <Burgers />
      <Deals />
      <DrinksMenu />
      <AddonsMenu />
      <DeliveryPopup />
      {/* <WhyChooseUs /> */}
      {/* <Reviews /> */}
      {/* <Stats /> */}
      {/* <AppPromo /> */}
      {/* <FAQ />
      <Contact /> */}
      <Footer />
    </main>
  );
}
