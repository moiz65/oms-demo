import { motion } from "motion/react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Flame, Menu, ShoppingBag, X, Phone, MapPin, ShoppingCart, Search } from "lucide-react";
import { useState } from "react";
import logo from "@/assets/main_logo.png";
import { Cart } from "./Cart";
import { useCartStore } from "../../store/CartStore";

export function Navbar() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [trackOrderId, setTrackOrderId] = useState("");
  const { items, addItem, updateQuantity, removeItem } = useCartStore();
  
  const links = [
    { label: "Menu", href: "#categories" },
    { label: "Deals", href: "#deals" },
    { label: "Reviews", href: "#reviews" },
    { label: "FAQ", href: "#faq" },
    { label: "Contact", href: "#contact" },
  ];

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  // ✅ Added handleAddSuggestion function
  const handleAddSuggestion = (product: any) => {
    addItem({
      productId: product.id,
      name: product.name,
      desc: product.desc,
      price: product.price,
      currency: product.currency,
      src: product.src,
      quantity: 1,
    });
  };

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
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="fixed top-0 inset-x-0 z-50 backdrop-blur-xl bg-background/70 border-b border-border/60"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4 relative">
          {/* Left Side - Phone & Address Buttons */}
          <div className="hidden md:flex items-center gap-3">
            <button className="inline-flex items-center gap-2 h-9 px-3 rounded-full bg-gradient-primary text-primary-foreground text-primary text-sm font-medium transition-colors border border-primary/20">
              <Phone className="h-3.5 w-3.5" />
              <span>021-36349898</span>
            </button>
            <button className="inline-flex items-center gap-2 h-9 px-3 rounded-full bg-gradient-primary text-primary-foreground text-primary text-sm font-medium transition-colors border border-primary/20">
              <MapPin className="h-3.5 w-3.5" />
              <span>123 Food St, NYC</span>
            </button>
          </div>

          {/* Center - Logo with Overflow Circle */}
          <div className="absolute left-1/2 -translate-x-1/2 top-2/2 -translate-y-1/2">
            <Link to="/" className="flex items-center justify-center group">
              <div className="relative">
                {/* Outer Glow Ring - Soft Gray */}
                <div className="absolute -inset-4 rounded-full bg-gray-800/10 blur-xl group-hover:bg-gray-800/20 transition-all duration-500" />
                
                {/* Main Circle - Soft Black/Dark Gray */}
                <div className="relative h-30 w-30 rounded-full bg-black flex items-center justify-center transition-all duration-300 group-hover:scale-105 shadow-[0_0_22px_0_#ff0000e0]">
                  <img 
                    src={logo} 
                    alt="Logo" 
                    className="h-25 w-25 object-contain" 
                  />
                </div>
              </div>
            </Link>
          </div>

          {/* Right Side - Cart & Menu */}
          <div className="flex items-center gap-2 ml-auto">
            <div className="hidden lg:flex items-center gap-2 mr-1">
              <input
                type="text"
                placeholder="Order ID"
                value={trackOrderId}
                onChange={(e) => setTrackOrderId(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleTrackOrder()}
                className="h-9 w-36 rounded-full border border-border bg-surface px-3 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                onClick={handleTrackOrder}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-border bg-surface hover:bg-primary/10 text-xs font-medium transition-colors"
              >
                <Search className="h-3.5 w-3.5" />
                Track
              </button>
            </div>
            {/* Cart Button with Badge */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="relative hidden sm:inline-flex items-center gap-2 h-10 px-4 rounded-full bg-gradient-primary text-primary-foreground text-sm font-medium shadow-glow hover:scale-[1.03] active:scale-[0.98] transition-transform cursor-pointer"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>Cart</span>
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center shadow-lg">
                  {totalItems}
                </span>
              )}
            </button>
            
            {/* Mobile Cart Icon */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="sm:hidden relative grid place-items-center h-10 w-10 rounded-full border border-border bg-surface hover:bg-primary/10 transition-colors cursor-pointer"
              aria-label="Open cart"
            >
              <ShoppingCart className="h-4 w-4" />
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center shadow-lg">
                  {totalItems}
                </span>
              )}
            </button>

            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setOpen((v) => !v)}
              className="md:hidden grid place-items-center h-10 w-10 rounded-full border border-border bg-surface"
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
              {/* Mobile Phone & Address Buttons */}
              <div className="flex flex-col gap-2 px-3 py-2.5 border-b border-border/50 mb-2">
                <button className="inline-flex items-center justify-center gap-2 h-10 rounded-full bg-primary/10 hover:bg-primary/20 text-primary text-sm font-medium transition-colors border border-primary/20">
                  <Phone className="h-4 w-4" />
                  <span>+92 300 1234567</span>
                </button>
                <button className="inline-flex items-center justify-center gap-2 h-10 rounded-full bg-primary/10 hover:bg-primary/20 text-primary text-sm font-medium transition-colors border border-primary/20">
                  <MapPin className="h-4 w-4" />
                  <span>123 Food St, NYC</span>
                </button>
              </div>
              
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
                  className="h-10 px-4 rounded-lg bg-primary/10 text-primary text-sm font-medium"
                >
                  Track
                </button>
              </div>
              <button 
                onClick={() => {
                  setOpen(false);
                  setIsCartOpen(true);
                }}
                className="mt-2 inline-flex items-center justify-center gap-2 h-11 rounded-full bg-gradient-primary text-primary-foreground text-sm font-medium"
              >
                <ShoppingBag className="h-4 w-4" /> View Cart ({totalItems})
              </button>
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
        onAddSuggestion={handleAddSuggestion}
      />
    </>
  );
}