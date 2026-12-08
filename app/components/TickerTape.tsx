import { STOCKS } from "@/lib/contracts";

/** Scrolling strip of the stocks in the arena. Pure decoration. */
export default function TickerTape() {
  const row = [...STOCKS, ...STOCKS];
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden border-y-2 border-line bg-mat py-2"
    >
      <div className="ticker-track flex w-max gap-8 whitespace-nowrap">
        {[0, 1].map((half) => (
          <span key={half} className="flex gap-8">
            {row.map((s, i) => (
              <span
                key={`${half}-${i}`}
                className="font-display text-lg tracking-wide text-dim"
              >
                {s} <span className="text-volt">◆</span>
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}
