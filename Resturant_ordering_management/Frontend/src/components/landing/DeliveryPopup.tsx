import { motion, AnimatePresence } from "framer-motion";
import { MapPin, Store, Truck, ChevronDown, Navigation, Check, Search, X } from "lucide-react";
import { useState, useEffect, useRef } from "react";

type Branch = {
  id: string;
  name: string;
  address: string;
  distance?: string;
};

type Area = {
  id: string;
  name: string;
  deliveryTime: string;
  fee: string;
};

const branches: Branch[] = [
  { id: "b1", name: "Gulshan-e-Iqbal", address: "Main University Road, Block 13", distance: "2.5 km" },
  { id: "b2", name: "Clifton", address: "Khayaban-e-Roomi, Block 9", distance: "5.8 km" },
  { id: "b3", name: "Korangi", address: "Industrial Area, Sector 31", distance: "8.2 km" },
  { id: "b4", name: "North Nazimabad", address: "Hyderi Road, Block E", distance: "6.1 km" },
];

const areas: Area[] = [
  { id: "a1", name: "Gulshan-e-Iqbal", deliveryTime: "20-30 min", fee: "Free" },
  { id: "a2", name: "Clifton", deliveryTime: "25-35 min", fee: "Rs 100" },
  { id: "a3", name: "Korangi", deliveryTime: "30-40 min", fee: "Rs 150" },
  { id: "a4", name: "North Nazimabad", deliveryTime: "25-35 min", fee: "Rs 100" },
  { id: "a5", name: "Saddar", deliveryTime: "20-30 min", fee: "Free" },
  { id: "a6", name: "Defence", deliveryTime: "25-35 min", fee: "Rs 150" },
  { id: "a7", name: "Malir", deliveryTime: "35-45 min", fee: "Rs 200" },
  { id: "a8", name: "Shah Faisal", deliveryTime: "25-35 min", fee: "Rs 100" },
];

export function DeliveryPopup() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"delivery" | "pickup">("delivery");
  const [selectedBranch, setSelectedBranch] = useState<string>("");
  const [selectedArea, setSelectedArea] = useState<string>("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isAreaDropdownOpen, setIsAreaDropdownOpen] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [areaSearchTerm, setAreaSearchTerm] = useState("");

  const branchSearchRef = useRef<HTMLInputElement>(null);
  const areaSearchRef = useRef<HTMLInputElement>(null);

  // Filter branches based on search
  const filteredBranches = branches.filter(branch =>
    branch.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    branch.address.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Filter areas based on search
  const filteredAreas = areas.filter(area =>
    area.name.toLowerCase().includes(areaSearchTerm.toLowerCase())
  );

  // Show popup on page load and lock scroll
  useEffect(() => {
    const hasSelectedLocation = localStorage.getItem("deliveryLocation");
    if (!hasSelectedLocation) {
      const timer = setTimeout(() => {
        setIsOpen(true);
        document.body.style.overflow = "hidden";
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  // Handle scroll lock when popup opens/closes
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "auto";
    }
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [isOpen]);

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isDropdownOpen && branchSearchRef.current) {
      setTimeout(() => branchSearchRef.current?.focus(), 100);
    }
  }, [isDropdownOpen]);

  useEffect(() => {
    if (isAreaDropdownOpen && areaSearchRef.current) {
      setTimeout(() => areaSearchRef.current?.focus(), 100);
    }
  }, [isAreaDropdownOpen]);

  const handleGetLocation = () => {
    setIsGettingLocation(true);
    setTimeout(() => {
      setIsGettingLocation(false);
      setSelectedArea("Gulshan-e-Iqbal");
      setIsAreaDropdownOpen(false);
      setAreaSearchTerm("");
    }, 2000);
  };

  const handleConfirm = () => {
    if (activeTab === "pickup" && !selectedBranch) {
      alert("Please select a branch for pickup");
      return;
    }
    if (activeTab === "delivery" && !selectedArea) {
      alert("Please select a delivery area");
      return;
    }
    localStorage.setItem("deliveryLocation", JSON.stringify({
      type: activeTab,
      location: activeTab === "pickup" ? selectedBranch : selectedArea
    }));
    setIsOpen(false);
    document.body.style.overflow = "auto";
  };

  const clearSearch = (type: "branch" | "area") => {
    if (type === "branch") {
      setSearchTerm("");
      if (branchSearchRef.current) branchSearchRef.current.focus();
    } else {
      setAreaSearchTerm("");
      if (areaSearchRef.current) areaSearchRef.current.focus();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="relative bg-card rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto border border-border shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-6 border-b border-border sticky top-0 bg-card/95 backdrop-blur z-10">
              <div className="flex items-center justify-center gap-2 mb-2">
                <Store className="h-6 w-6 text-primary" />
                <h2 className="text-2xl font-bold text-center">Choose Your Option</h2>
              </div>
              <p className="text-sm text-muted-foreground text-center">
                Select how you want to receive your order
              </p>
            </div>

            {/* Tabs */}
            <div className="p-6 pb-0">
              <div className="grid grid-cols-2 gap-2 bg-surface rounded-xl p-1 border border-border">
                <button
                  onClick={() => setActiveTab("delivery")}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-300 cursor-pointer ${
                    activeTab === "delivery"
                      ? "bg-gradient-primary text-primary-foreground shadow-glow"
                      : "text-muted-foreground hover:text-foreground hover:bg-card/50"
                  }`}
                >
                  <Truck className="h-4 w-4" />
                  Delivery
                </button>
                <button
                  onClick={() => setActiveTab("pickup")}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-300 cursor-pointer ${
                    activeTab === "pickup"
                      ? "bg-gradient-primary text-primary-foreground shadow-glow"
                      : "text-muted-foreground hover:text-foreground hover:bg-card/50"
                  }`}
                >
                  <Store className="h-4 w-4" />
                  Pickup
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 space-y-4">
              {activeTab === "delivery" ? (
                <>
                  {/* Delivery Content */}
                  <div>
                    <label className="text-sm font-semibold block mb-2">
                      Select Delivery Area
                    </label>
                    <div className="relative">
                      <button
                        onClick={() => setIsAreaDropdownOpen(!isAreaDropdownOpen)}
                        className="w-full flex items-center justify-between p-3 rounded-xl border border-border bg-surface hover:border-primary/50 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-primary" />
                          <span className="text-sm truncate">
                            {selectedArea || "Select your area"}
                          </span>
                        </div>
                        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${isAreaDropdownOpen ? "rotate-180" : ""}`} />
                      </button>

                      {isAreaDropdownOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 10 }}
                          className="absolute z-20 mb-2 w-full bg-card border border-border rounded-xl shadow-elegant overflow-hidden"
                          style={{ bottom: '100%' }}
                        >
                          {/* Search Input */}
                          <div className="relative p-2 border-b border-border">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <input
                              ref={areaSearchRef}
                              type="text"
                              value={areaSearchTerm}
                              onChange={(e) => setAreaSearchTerm(e.target.value)}
                              placeholder="Search areas..."
                              className="w-full pl-9 pr-8 py-2 rounded-lg bg-surface border border-border focus:outline-none focus:border-primary text-sm transition-colors"
                            />
                            {areaSearchTerm && (
                              <button
                                onClick={() => clearSearch("area")}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            )}
                          </div>

                          {/* Results */}
                          <div className="max-h-40 overflow-y-auto">
                            {filteredAreas.length > 0 ? (
                              filteredAreas.map((area) => (
                                <button
                                  key={area.id}
                                  onClick={() => {
                                    setSelectedArea(area.name);
                                    setIsAreaDropdownOpen(false);
                                    setAreaSearchTerm("");
                                  }}
                                  className="w-full flex items-center justify-between p-2.5 hover:bg-surface/80 transition-colors border-b border-border/50 last:border-0 cursor-pointer"
                                >
                                  <div className="flex flex-col items-start">
                                    <span className="text-sm font-medium">{area.name}</span>
                                    <span className="text-xs text-muted-foreground">
                                      {area.deliveryTime} · {area.fee}
                                    </span>
                                  </div>
                                  {selectedArea === area.name && (
                                    <Check className="h-4 w-4 text-primary" />
                                  )}
                                </button>
                              ))
                            ) : (
                              <div className="p-4 text-center text-sm text-muted-foreground">
                                No areas found
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </div>
                  </div>

                  {/* Current Location Button */}
                  <button
                    onClick={handleGetLocation}
                    disabled={isGettingLocation}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-primary/30 bg-primary/5 hover:bg-primary/10 transition-colors disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isGettingLocation ? (
                      <>
                        <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                        <span className="text-sm font-medium text-primary">Getting location...</span>
                      </>
                    ) : (
                      <>
                        <Navigation className="h-4 w-4 text-primary" />
                        <span className="text-sm font-medium text-primary">Use Current Location</span>
                      </>
                    )}
                  </button>

                  <p className="text-xs text-muted-foreground text-center">
                    Delivery charges may apply based on your location
                  </p>
                </>
              ) : (
                <>
                  {/* Pickup Content */}
                  <div>
                    <label className="text-sm font-semibold block mb-2">
                      Select Branch for Pickup
                    </label>
                    <div className="relative">
                      <button
                        onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                        className="w-full flex items-center justify-between p-3 rounded-xl border border-border bg-surface hover:border-primary/50 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Store className="h-4 w-4 text-primary" />
                          <span className="text-sm truncate">
                            {selectedBranch || "Select a branch"}
                          </span>
                        </div>
                        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${isDropdownOpen ? "rotate-180" : ""}`} />
                      </button>

                      {isDropdownOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 10 }}
                          className="absolute z-20 mb-2 w-full bg-card border border-border rounded-xl shadow-elegant overflow-hidden"
                          style={{ bottom: '100%' }}
                        >
                          {/* Search Input */}
                          <div className="relative p-2 border-b border-border">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <input
                              ref={branchSearchRef}
                              type="text"
                              value={searchTerm}
                              onChange={(e) => setSearchTerm(e.target.value)}
                              placeholder="Search branches..."
                              className="w-full pl-9 pr-8 py-2 rounded-lg bg-surface border border-border focus:outline-none focus:border-primary text-sm transition-colors"
                            />
                            {searchTerm && (
                              <button
                                onClick={() => clearSearch("branch")}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            )}
                          </div>

                          {/* Results */}
                          <div className="max-h-40 overflow-y-auto">
                            {filteredBranches.length > 0 ? (
                              filteredBranches.map((branch) => (
                                <button
                                  key={branch.id}
                                  onClick={() => {
                                    setSelectedBranch(branch.name);
                                    setIsDropdownOpen(false);
                                    setSearchTerm("");
                                  }}
                                  className="w-full flex items-center justify-between p-2.5 hover:bg-surface/80 transition-colors border-b border-border/50 last:border-0 cursor-pointer"
                                >
                                  <div className="flex flex-col items-start">
                                    <span className="text-sm font-medium">{branch.name}</span>
                                    <span className="text-xs text-muted-foreground">
                                      {branch.address}
                                    </span>
                                  </div>
                                  {selectedBranch === branch.name && (
                                    <Check className="h-4 w-4 text-primary" />
                                  )}
                                </button>
                              ))
                            ) : (
                              <div className="p-4 text-center text-sm text-muted-foreground">
                                No branches found
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </div>
                  </div>

                  {/* Branch Distance Info */}
                  {selectedBranch && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center gap-2 p-3 rounded-xl bg-primary/5 border border-primary/20"
                    >
                      <MapPin className="h-4 w-4 text-primary" />
                      <div>
                        <p className="text-sm font-medium text-primary">Branch Selected</p>
                        <p className="text-xs text-muted-foreground">
                          {branches.find(b => b.name === selectedBranch)?.distance} from your location
                        </p>
                      </div>
                    </motion.div>
                  )}

                  <p className="text-xs text-muted-foreground text-center">
                    Pickup is free! Just show your order number at the branch
                  </p>
                </>
              )}
            </div>

            {/* Footer */}
            <div className="p-6 border-t border-border sticky bottom-0 bg-card/95 backdrop-blur">
              <button
                onClick={handleConfirm}
                className="w-full inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-gradient-primary text-primary-foreground font-medium shadow-glow hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
              >
                {activeTab === "delivery" ? "Deliver to Selected Area" : "Pickup from Branch"}
                <ChevronDown className="h-4 w-4 rotate-[-90deg]" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}