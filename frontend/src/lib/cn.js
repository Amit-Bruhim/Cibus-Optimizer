import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Join class names and let later Tailwind utilities override earlier conflicting ones.
 * Use it only for real overrides (e.g. an error state replacing the normal border). For plain
 * joining use clsx: twMerge treats `text-xs` as also setting line-height and would drop an
 * earlier `leading-none`, which changes the approved design.
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
