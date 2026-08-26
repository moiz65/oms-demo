import { create } from "zustand";
import {
  fetchPublicMenu,
  type MenuAddon,
  type MenuCategory,
  type MenuDrink,
  type MenuProduct,
} from "@/lib/api";
import { getStoredBranchId } from "@/lib/branchSelection";

type LoadMenuOptions = {
  /** When true, skip if already loading and don't flip loading UI to true. */
  silent?: boolean;
  branchId?: string | null;
};

type MenuStore = {
  categories: MenuCategory[];
  products: MenuProduct[];
  addons: MenuAddon[];
  drinks: MenuDrink[];
  loading: boolean;
  error: string | null;
  loaded: boolean;
  activeCategorySlug: string | null;
  selectedBranchId: string | null;
  searchQuery: string;
  onlySale: boolean;
  setSelectedBranchId: (branchId: string | null) => void;
  loadMenu: (options?: LoadMenuOptions) => Promise<void>;
  setActiveCategorySlug: (slug: string | null) => void;
  setSearchQuery: (query: string) => void;
  setOnlySale: (value: boolean) => void;
};

export const useMenuStore = create<MenuStore>((set, get) => ({
  categories: [],
  products: [],
  addons: [],
  drinks: [],
  loading: false,
  error: null,
  loaded: false,
  activeCategorySlug: null,
  selectedBranchId: typeof window !== "undefined" ? getStoredBranchId() : null,
  searchQuery: "",
  onlySale: false,

  setSelectedBranchId: (branchId) => set({ selectedBranchId: branchId }),

  loadMenu: async (options = {}) => {
    const silent = Boolean(options.silent);
    const branchId =
      options.branchId !== undefined ? options.branchId : get().selectedBranchId || getStoredBranchId();
    if (get().loading) return;
    set(silent ? { error: null, selectedBranchId: branchId } : { loading: true, error: null, selectedBranchId: branchId });
    try {
      const menu = await fetchPublicMenu(branchId);
      set({
        categories: menu.categories,
        products: menu.products,
        addons: menu.addons,
        drinks: menu.drinks,
        loading: false,
        loaded: true,
        selectedBranchId: branchId,
      });
    } catch (err) {
      set({
        loading: false,
        loaded: true,
        error: err instanceof Error ? err.message : "Failed to load menu",
      });
    }
  },

  setActiveCategorySlug: (slug) => set({ activeCategorySlug: slug }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setOnlySale: (value) => set({ onlySale: value }),
}));
