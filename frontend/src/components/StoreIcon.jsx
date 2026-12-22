import { createElement } from "react";
import { Cherry, Cookie, Crown, Pill, ShoppingCart, Store, Trophy, Wheat } from "lucide-react";

// GET /brands sends a kebab-case lucide icon name per store (docs/API.md). Only the icons we
// bundle are mapped (importing all of lucide would bloat the build). A new store whose icon
// isn't listed here still works and gets the generic store icon.
const ICONS = {
  cherry: Cherry,
  cookie: Cookie,
  crown: Crown,
  pill: Pill,
  "shopping-cart": ShoppingCart,
  trophy: Trophy,
  wheat: Wheat,
};

export function StoreIcon({ name, className }) {
  return createElement(ICONS[name] ?? Store, { className, "aria-hidden": true });
}
