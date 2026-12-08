"use client";

import { useEffect, useState } from "react";
import { formatCountdown } from "@/lib/contracts";

/** Live countdown, ticks once a second. */
export default function Countdown({ endTime }: { endTime: bigint }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="font-mono tabular-nums">{formatCountdown(endTime)}</span>
  );
}
