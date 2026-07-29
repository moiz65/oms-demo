import { create } from "zustand";
import {
  fetchPublicMenu,
  type MenuAddon,
  type MenuCategory,
  type MenuDrink,
  type MenuProduct,
} from "@/lib/api";

type LoadMenuOptions = {
  /** When true, skip if already loading and don't flip loading UI to true. */
  silent?: boolean;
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
  loadMenu: (options?: LoadMenuOptions) => Promise<void>;
  setActiveCategorySlug: (slug: string | null) => void;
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

  loadMenu: async (options = {}) => {
    const silent = Boolean(options.silent);
    if (get().loading) return;
    set(silent ? { error: null } : { loading: true, error: null });
    try {
      const menu = await fetchPublicMenu();
      set({
        categories: menu.categories,
        products: menu.products,
        addons: menu.addons,
        drinks: menu.drinks,
        loading: false,
        loaded: true,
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
}));
