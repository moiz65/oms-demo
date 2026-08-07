import { motion } from "motion/react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Menu, X, Phone, MapPin, ShoppingCart, Search } from "lucide-react";
import { useState } from "react";
import logo from "@/assets/main_logo.png";
import { Cart } from "./Cart";
import { useCartStore } from "../../store/CartStore";

export function Navbar() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [trackOrderId, setTrackOrderId] = useState("");
  const { items, updateQuantity, removeItem } = useCartStore();

  const links = [
    { label: "Menu", href: "#menu" },
    { label: "Deals", href: "#deals" },
    { label: "Drinks", href: "#drinks" },
    { label: "Add-ons", href: "#addons" },
  ];

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  const handleCheckout = () => {
    setIsCartOpen(false);
    navigate({ to: "/checkout" });
  };

  const handleTrackOrder = () => {
    const id = trackOrderId.trim();
    if (!id) return;
    setOpen(false);
    navigate({ to: "/track/$orderId", params: { orderId: id } });
  };

  return (
    <>
      <motion.header
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="fixed top-0 inset-x-0 z-50 backdrop-blur-xl bg-background/80 border-b border-border/60"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 relative">
          <div className="hidden md:flex items-center gap-2">
            <a
              href="tel:02136349898"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-primary/10 text-primary text-xs font-medium border border-primary/20"
            >
              <Phone className="h-3.5 w-3.5" />
              021-36349898
            </a>
            <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-surface text-muted-foreground text-xs border border-border">
              <MapPin className="h-3.5 w-3.5" />
              Karachi
            </span>
          </div>

          <div className="absolute left-1/2 -translate-x-1/2">
            <Link to="/" className="flex items-center justify-center">
              <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-black flex items-center justify-center shadow-[0_0_18px_0_#ff0000a0] overflow-hidden">
                <img src={logo} alt="Studio 7teas" className="h-11 w-11 sm:h-12 sm:w-12 object-contain" />
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <div className="hidden lg:flex items-center gap-2 mr-1">
              <input
                type="text"
                placeholder="Order ID"
                value={trackOrderId}
                onChange={(e) => setTrackOrderId(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleTrackOrder()}
                className="h-8 w-32 rounded-full border border-border bg-surface px-3 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                onClick={handleTrackOrder}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-border bg-surface hover:bg-primary/10 text-xs font-medium transition-colors cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
                Track
              </button>
            </div>

            <button
              onClick={() => setIsCartOpen(true)}
              className="relative inline-flex items-center gap-2 h-9 px-3 sm:px-4 rounded-full bg-gradient-primary text-primary-foreground text-sm font-medium shadow-glow hover:scale-[1.02] active:scale-[0.98] transition-transform cursor-pointer"
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden sm:inline">Cart</span>
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {totalItems}
                </span>
              )}
            </button>

            <button
              onClick={() => setOpen((v) => !v)}
              className="md:hidden grid place-items-center h-9 w-9 rounded-full border border-border bg-surface cursor-pointer"
              aria-label="Toggle menu"
            >
              {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="md:hidden border-t border-border bg-background/95 backdrop-blur-xl"
          >
            <nav className="flex flex-col p-4 gap-1">
              {links.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-card hover:text-foreground transition-colors"
                >
                  {l.label}
                </a>
              ))}
              <div className="px-3 py-2 flex gap-2">
                <input
                  type="text"
                  placeholder="Order ID to track"
                  value={trackOrderId}
                  onChange={(e) => setTrackOrderId(e.target.value)}
                  className="flex-1 h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                />
                <button
                  onClick={handleTrackOrder}
                  className="h-10 px-4 rounded-lg bg-primary/10 text-primary text-sm font-medium cursor-pointer"
                >
                  Track
                </button>
              </div>
            </nav>
          </motion.div>
        )}
      </motion.header>

      <Cart
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={items}
        onUpdateQuantity={updateQuantity}
        onRemoveItem={removeItem}
        onCheckout={handleCheckout}
      />
    </>
  );
}
