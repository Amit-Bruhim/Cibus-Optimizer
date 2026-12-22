import { COPY } from "../lib/copy.js";
import { clsx as cx } from "clsx";
import { Money, Times } from "./Money.jsx";
import { StoreIcon } from "./StoreIcon.jsx";

export function GiftCard({ store: s, value, count, size: z }) {
  return (
    <div className={cx("relative pe-1 pb-1 lg:pe-1.5 lg:pb-1.5", z.basis)} data-testid="gift-card" data-value={value} data-count={count}>
      {count > 1 && <div className="brand-grad absolute inset-0 top-1 right-1 rounded-xl opacity-45 lg:top-1.5 lg:right-1.5 lg:rounded-2xl" />}
      <div className={cx("brand-grad relative flex aspect-[1.6] flex-col justify-between overflow-hidden rounded-xl text-white shadow-md shadow-purple/20 lg:rounded-2xl", z.pad)}>
        <div className="absolute -top-5 -left-5 size-16 rounded-full border-[8px] border-white/10 lg:size-24 lg:border-[12px]" />
        <div className={cx("flex items-center gap-1 leading-none font-bold", z.name)}>
          <span className="grid size-3.5 shrink-0 place-items-center rounded-full lg:size-5" style={{ background: s.color }}>
            <StoreIcon name={s.icon} className="size-2.5 lg:size-3" />
          </span>
          <span className="truncate">{s.name}</span>
        </div>
        <div className={cx("leading-none font-black tracking-tight", z.value)} data-testid="gift-card-value">
          <Money value={value} />
        </div>
        <div className={cx("leading-none opacity-85", z.label)}>{COPY.giftCard}</div>
      </div>
      <span className={cx("absolute -top-1.5 -left-1.5 rounded-full bg-mint font-black text-navy shadow ring-2 ring-white", z.badge)} data-testid="gift-card-count">
        <Times count={count} />
      </span>
    </div>
  );
}
