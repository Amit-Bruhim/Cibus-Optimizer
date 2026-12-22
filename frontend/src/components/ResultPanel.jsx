import * as m from "motion/react-m";
import { CircleCheckBig, Gift, Layers, PartyPopper, Trash2, TriangleAlert, WifiOff } from "lucide-react";
import { COPY } from "../lib/copy.js";
import { cardSize } from "../lib/cardSize.js";
import { cardsWord, inStore } from "../lib/format.js";
import { clsx as cx } from "clsx";
import { GiftCard } from "./GiftCard.jsx";
import { Money } from "./Money.jsx";

// A short opacity fade when the result area changes state. Opacity only, so layout and
// measurements (no-scroll checks, scroll-into-view) are never affected.
const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.18, ease: "easeOut" } };
const Fade = m.div; // needs <LazyMotion> (main.jsx)

/**
 * The result area. `outcome.kind` is one of: empty | loading | ok | below | error.
 * Each state's root is the direct grid child of #result so it stretches to the form column on desktop.
 */
export function ResultPanel({ outcome }) {
  switch (outcome.kind) {
    case "loading":
      return <Loading />;
    case "ok":
      return <Result data={outcome.data} store={outcome.store} />;
    case "below":
      return <Below data={outcome.data} store={outcome.store} />;
    case "error":
      return <ServerError message={outcome.message} />;
    default:
      return <Empty />;
  }
}

function Empty() {
  return (
    <Fade {...fade} data-testid="result-empty" className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-line bg-white/60 p-3 lg:flex-col lg:justify-center lg:gap-4 lg:p-8 lg:text-center">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lavender text-purple lg:size-20 lg:rounded-3xl">
        <Gift className="size-5 lg:size-10" />
      </span>
      <div>
        <p className="text-sm font-bold lg:text-2xl lg:font-black">{COPY.emptyTitle}</p>
        <p className="text-xs text-muted lg:mt-1.5 lg:text-base">{COPY.emptyHint}</p>
      </div>
    </Fade>
  );
}

function Loading() {
  return (
    <Fade {...fade} data-testid="result-loading" aria-busy="true" className="flex flex-col rounded-2xl border border-line bg-white p-3 shadow-sm lg:p-5">
      <div className="mb-2.5 h-5 w-36 animate-pulse rounded-md bg-lavender lg:mb-4 lg:h-7 lg:w-56" />
      <div className="flex flex-1 items-center">
        <div className="grid w-full grid-cols-2 gap-3">
          <div className="aspect-[1.6] animate-pulse rounded-xl bg-lavender lg:rounded-2xl" />
          <div className="aspect-[1.6] animate-pulse rounded-xl bg-lavender lg:rounded-2xl" />
        </div>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-1.5 lg:mt-4 lg:gap-2.5">
        <div className="h-14 animate-pulse rounded-xl bg-mist lg:h-20" />
        <div className="h-14 animate-pulse rounded-xl bg-mist lg:h-20" />
        <div className="h-14 animate-pulse rounded-xl bg-mist lg:h-20" />
      </div>
    </Fade>
  );
}

function Result({ data, store }) {
  const items = data.cards; // API v3: ordered array, largest value first (render as is)
  const z = cardSize(items.length);
  const perfect = data.wasted === 0;
  return (
    <Fade {...fade} data-testid="result-ok" className="flex flex-col rounded-2xl border border-line bg-white p-3 shadow-sm lg:p-5">
      <p className="mb-2.5 flex items-center gap-1.5 text-base font-black lg:text-2xl" data-testid="result-heading">
        <CircleCheckBig className="size-5 text-[#15803D] lg:size-6" />
        {`מה לקנות ${inStore(store.name)}`}
      </p>
      <div className="flex flex-1 items-center">
        <div className={cx("flex w-full flex-wrap justify-center gap-x-3 gap-y-2.5 lg:gap-y-3", z.wrap)}>
          {items.map(({ value, count }) => (
            <GiftCard key={value} store={store} value={value} count={count} size={z} />
          ))}
        </div>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center lg:mt-4 lg:gap-2.5">
        <div className="flex flex-col justify-center rounded-xl bg-mist px-1 py-1.5 lg:py-3" data-testid="summary-used">
          <p className="text-[11px] text-muted lg:text-sm">{COPY.used}</p>
          <p className="text-lg leading-tight font-black lg:text-3xl"><Money value={data.used} /></p>
        </div>
        <div
          data-testid="summary-wasted"
          data-zero={perfect}
          className={cx("flex flex-col justify-center rounded-xl px-1 py-1.5 text-navy shadow-md lg:py-3", perfect ? "bg-mint shadow-mint/40" : "bg-coral shadow-coral/40")}
        >
          <p className="flex items-center justify-center gap-1 text-[11px] font-black lg:text-sm">
            {perfect ? <PartyPopper className="size-3 lg:size-4" /> : <Trash2 className="size-3 lg:size-4" />}
            {COPY.wasted}
          </p>
          <p className="text-lg leading-tight font-black lg:text-3xl"><Money value={data.wasted} /></p>
          {perfect && <p className="text-[10px] leading-tight font-black lg:text-xs" data-testid="no-waste">{COPY.noWaste}</p>}
        </div>
        <div className="flex flex-col items-center justify-center gap-0.5 rounded-xl bg-mist px-1 py-1.5 lg:gap-1 lg:py-3">
          <Layers className="size-3.5 text-muted lg:size-5" />
          <p className="text-sm leading-tight font-black lg:text-xl" data-testid="summary-count">{cardsWord(data.numCards)}</p>
        </div>
      </div>
    </Fade>
  );
}

function Below({ data, store }) {
  return (
    <Fade {...fade} data-testid="result-below-min" className="flex flex-col justify-center rounded-2xl bg-amber p-3 text-navy shadow-md shadow-[#B45309]/15 lg:items-center lg:p-8 lg:text-center">
      <div className="flex items-start gap-2.5 lg:flex-col lg:items-center lg:gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy text-amber lg:size-16 lg:rounded-2xl">
          <TriangleAlert className="size-5 lg:size-8" />
        </span>
        <div>
          <p className="text-base leading-tight font-black lg:text-3xl">{COPY.belowTitle}</p>
          <p className="mt-1 text-sm lg:mt-3 lg:text-lg" data-testid="below-min-body">
            {`הכרטיס הקטן ביותר ${inStore(store.name)} הוא `}
            <Money value={data.minCard} />
            {", ונשארו לך "}
            <Money value={data.amount} />
            {"."}
          </p>
          <p className="mt-2 inline-flex items-center gap-1 rounded-lg bg-navy px-2 py-1 text-xs font-black text-amber lg:mt-5 lg:gap-1.5 lg:rounded-xl lg:px-4 lg:py-2 lg:text-lg" data-testid="below-min-wasted">
            <Trash2 className="size-3.5 lg:size-5" />
            {`${COPY.wasted} `}
            <Money value={data.wasted} />
          </p>
        </div>
      </div>
    </Fade>
  );
}

function ServerError({ message }) {
  return (
    <Fade {...fade} data-testid="result-server-error" role="alert" className="flex items-center gap-2.5 rounded-2xl border-2 border-red/50 bg-[#FFF0F1] p-3 text-coral-dark lg:flex-col lg:justify-center lg:gap-4 lg:p-8 lg:text-center">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-red text-white lg:size-16 lg:rounded-2xl">
        <WifiOff className="size-5 lg:size-8" />
      </span>
      <p className="font-bold lg:text-2xl lg:font-black">{message}</p>
    </Fade>
  );
}
