import { CONTRACTS_DEPLOYED } from "@/lib/contracts";

/**
 * Shown instead of invented data while the contracts are not deployed yet.
 * Nothing on this page fakes a battle, a price or a vote.
 */
export default function NotDeployed() {
  if (CONTRACTS_DEPLOYED) return null;
  return (
    <section className="border-2 border-volt bg-mat px-5 py-8 text-center">
      <p className="font-display text-3xl uppercase tracking-wide text-volt sm:text-4xl">
        Contracts not deployed yet
      </p>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-dim">
        The StockClash contracts are not live on Base Sepolia yet, so there
        are no battles, prices or votes to show. Once the deploy addresses
        are set in the app configuration, the arena opens here.
      </p>
      <p className="mt-4 font-mono text-xs text-dim">
        NEXT_PUBLIC_STOCKCLASH_ADDRESS · NEXT_PUBLIC_CLASHBADGE_ADDRESS ·
        NEXT_PUBLIC_PRICEPOSTER_ADDRESS
      </p>
    </section>
  );
}
