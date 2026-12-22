// Gift-card size depends on how many card values the answer has, so 1-2 values get big cards
// and 4 values still fit (design/variant-c2.html, the CARD tiers).
export const CARD_SIZES = {
  one: { basis: "basis-[calc(50%-0.375rem)] lg:basis-[60%]", pad: "p-3 lg:p-5", name: "text-xs lg:text-base", value: "text-3xl lg:text-6xl", label: "text-[11px] lg:text-sm", badge: "text-sm px-2 py-0.5 lg:text-base lg:px-2.5" },
  lg: { basis: "basis-[calc(50%-0.375rem)]", pad: "p-3 lg:p-4", name: "text-xs lg:text-sm", value: "text-3xl lg:text-5xl", label: "text-[11px] lg:text-xs", badge: "text-sm px-2 py-0.5" },
  // 3+ values: 3 per row on a phone, 2 per row in a capped-width grid on desktop.
  sm: { wrap: "lg:max-w-[23rem] lg:mx-auto", basis: "basis-[calc(33.333%-0.5rem)] lg:basis-[calc(50%-0.375rem)]", pad: "px-2 py-1.5 lg:p-3", name: "text-[10px] lg:text-xs", value: "text-xl lg:text-3xl", label: "text-[10px] lg:text-[11px]", badge: "text-xs px-1.5 py-px lg:text-sm lg:px-2" },
};

export function cardSize(distinctValues) {
  return CARD_SIZES[distinctValues === 1 ? "one" : distinctValues === 2 ? "lg" : "sm"];
}
