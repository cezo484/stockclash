"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { parseAbiItem } from "viem";
import {
  useAccount,
  usePublicClient,
  useReadContract,
  useReadContracts,
  useSendCalls,
  useWriteContract,
} from "wagmi";
import {
  CLASHBADGE_ADDRESS,
  CONTRACTS_DEPLOYED,
  DEPLOY_BLOCK,
  PAYMASTER_URL,
  PRICEPOSTER_ADDRESS,
  STOCKCLASH_ADDRESS,
  bytes32ToSymbol,
  clashBadgeAbi,
  pricePosterAbi,
  stockClashAbi,
  symbolToBytes32,
} from "./contracts";

export const STATUS_OPEN = 0;
export const STATUS_SETTLED = 1;
export const STATUS_DRAW = 2;
export const SIDE_A = 1;
export const SIDE_B = 2;

/** Typed event ABIs for getLogs (viem infers log args from these). */
const badgeMintedEvent = parseAbiItem(
  "event BadgeMinted(uint256 indexed tokenId, address indexed to, uint8 kind, uint256 battleId, uint256 seasonId)",
);
const badgeClaimedEvent = parseAbiItem(
  "event BadgeClaimed(uint256 indexed battleId, address indexed voter, uint256 tokenId)",
);

export interface Battle {
  id: bigint;
  seasonId: bigint;
  stockA: string;
  stockB: string;
  startPriceA: bigint;
  startPriceB: bigint;
  endPriceA: bigint;
  endPriceB: bigint;
  endTime: bigint;
  status: number;
  winner: number;
  votesA: bigint;
  votesB: bigint;
  settledAt: bigint;
}

function parseBattle(id: bigint, raw: unknown): Battle {
  const r = raw as Record<string, unknown>;
  return {
    id,
    seasonId: r.seasonId as bigint,
    stockA: bytes32ToSymbol(r.stockA as string),
    stockB: bytes32ToSymbol(r.stockB as string),
    startPriceA: r.startPriceA as bigint,
    startPriceB: r.startPriceB as bigint,
    endPriceA: r.endPriceA as bigint,
    endPriceB: r.endPriceB as bigint,
    endTime: r.endTime as bigint,
    status: r.status as number,
    winner: r.winner as number,
    votesA: r.votesA as bigint,
    votesB: r.votesB as bigint,
    settledAt: r.settledAt as bigint,
  };
}

/** All battles, newest first. Empty while contracts are not deployed. */
export function useBattles() {
  const { data: nextId } = useReadContract({
    address: STOCKCLASH_ADDRESS,
    abi: stockClashAbi,
    functionName: "nextBattleId",
    query: { enabled: CONTRACTS_DEPLOYED },
  });
  const count = nextId ? Number(nextId) - 1 : 0;
  const ids = useMemo(
    () => Array.from({ length: count }, (_, i) => BigInt(i + 1)),
    [count],
  );
  const { data, isLoading, refetch } = useReadContracts({
    contracts: ids.map((id) => ({
      address: STOCKCLASH_ADDRESS!,
      abi: stockClashAbi,
      functionName: "getBattle",
      args: [id],
    })),
    query: { enabled: CONTRACTS_DEPLOYED && count > 0 },
  });
  const battles = useMemo(() => {
    if (!data) return [] as Battle[];
    return data
      .map((d, i) => (d.status === "success" ? parseBattle(ids[i], d.result) : null))
      .filter((b): b is Battle => b !== null)
      .sort((a, b) => Number(b.id - a.id));
  }, [data, ids]);
  return { battles, isLoading, refetch, total: count };
}

export function useBattle(id: bigint) {
  const { data, isLoading, refetch } = useReadContract({
    address: STOCKCLASH_ADDRESS,
    abi: stockClashAbi,
    functionName: "getBattle",
    args: [id],
    query: { enabled: CONTRACTS_DEPLOYED },
  });
  return {
    battle: data ? parseBattle(id, data) : undefined,
    isLoading,
    refetch,
  };
}

/** Live quote from PricePoster (8 decimals). Reverts when never posted. */
export function useQuote(symbol: string) {
  const { data, isLoading, error, refetch } = useReadContract({
    address: PRICEPOSTER_ADDRESS,
    abi: pricePosterAbi,
    functionName: "getQuote",
    args: [symbolToBytes32(symbol)],
    query: { enabled: CONTRACTS_DEPLOYED && symbol.length > 0 },
  });
  const quote = data as unknown as
    | [bigint, bigint, string]
    | undefined;
  return {
    price: quote?.[0],
    updatedAt: quote?.[1],
    source: quote?.[2],
    isLoading,
    hasQuote: Boolean(quote) && !error,
    refetch,
  };
}

export function useMyVote(battleId: bigint) {
  const { address } = useAccount();
  const { data, refetch } = useReadContract({
    address: STOCKCLASH_ADDRESS,
    abi: stockClashAbi,
    functionName: "votedSide",
    args: [battleId, address!],
    query: { enabled: CONTRACTS_DEPLOYED && Boolean(address) },
  });
  return { side: (data as number | undefined) ?? 0, refetch };
}

export function useBadgeClaimed(battleId: bigint) {
  const { address } = useAccount();
  const { data, refetch } = useReadContract({
    address: STOCKCLASH_ADDRESS,
    abi: stockClashAbi,
    functionName: "badgeClaimed",
    args: [battleId, address!],
    query: { enabled: CONTRACTS_DEPLOYED && Boolean(address) },
  });
  return { claimed: Boolean(data), refetch };
}

export function useSeason(seasonId: bigint) {
  const { data: season, refetch: refetchSeason } = useReadContract({
    address: STOCKCLASH_ADDRESS,
    abi: stockClashAbi,
    functionName: "seasons",
    args: [seasonId],
    query: { enabled: CONTRACTS_DEPLOYED },
  });
  const { data: leader } = useReadContract({
    address: STOCKCLASH_ADDRESS,
    abi: stockClashAbi,
    functionName: "seasonLeader",
    args: [seasonId],
    query: { enabled: CONTRACTS_DEPLOYED },
  });
  const { data: leaderWins } = useReadContract({
    address: STOCKCLASH_ADDRESS,
    abi: stockClashAbi,
    functionName: "seasonLeaderWins",
    args: [seasonId],
    query: { enabled: CONTRACTS_DEPLOYED },
  });
  const s = season as unknown as [string, bigint, boolean, string, boolean] | undefined;
  return {
    name: s?.[0],
    endTime: s?.[1],
    finalized: s?.[2],
    champion: s?.[3],
    championClaimed: s?.[4],
    leader: leader as string | undefined,
    leaderWins: (leaderWins as bigint | undefined) ?? BigInt(0),
    refetch: refetchSeason,
  };
}

export function useMySeasonWins(seasonId: bigint) {
  const { address } = useAccount();
  const { data } = useReadContract({
    address: STOCKCLASH_ADDRESS,
    abi: stockClashAbi,
    functionName: "seasonWins",
    args: [seasonId, address!],
    query: { enabled: CONTRACTS_DEPLOYED && Boolean(address) },
  });
  return (data as bigint | undefined) ?? BigInt(0);
}

export interface Proposal {
  id: bigint;
  seasonId: bigint;
  stockA: string;
  stockB: string;
  proposer: string;
  votes: bigint;
  executed: boolean;
  iVoted: boolean;
}

export function useProposals() {
  const { address } = useAccount();
  const { data: count } = useReadContract({
    address: STOCKCLASH_ADDRESS,
    abi: stockClashAbi,
    functionName: "getProposalCount",
    query: { enabled: CONTRACTS_DEPLOYED },
  });
  const n = count ? Number(count) : 0;
  const idx = useMemo(() => Array.from({ length: n }, (_, i) => BigInt(i)), [n]);
  const { data, isLoading, refetch } = useReadContracts({
    contracts: idx.flatMap((i) => [
      {
        address: STOCKCLASH_ADDRESS!,
        abi: stockClashAbi,
        functionName: "proposals",
        args: [i],
      },
      ...(address
        ? [
            {
              address: STOCKCLASH_ADDRESS!,
              abi: stockClashAbi,
              functionName: "proposalVoted",
              args: [i, address],
            },
          ]
        : []),
    ]),
    query: { enabled: CONTRACTS_DEPLOYED && n > 0 },
  });
  const proposals = useMemo(() => {
    if (!data) return [] as Proposal[];
    const stride = address ? 2 : 1;
    const out: Proposal[] = [];
    for (let i = 0; i < n; i++) {
      const p = data[i * stride];
      if (p.status !== "success") continue;
      const r = p.result as unknown as [bigint, string, string, string, bigint, boolean];
      const voted = address ? data[i * stride + 1] : undefined;
      out.push({
        id: BigInt(i),
        seasonId: r[0],
        stockA: bytes32ToSymbol(r[1]),
        stockB: bytes32ToSymbol(r[2]),
        proposer: r[3],
        votes: r[4],
        executed: r[5],
        iVoted: voted?.status === "success" ? Boolean(voted.result) : false,
      });
    }
    return out.sort((a, b) => Number(b.votes - a.votes));
  }, [data, n, address]);
  return { proposals, isLoading, refetch };
}

/** Registered stocks from the contract. */
export function useStocks() {
  const { data } = useReadContract({
    address: STOCKCLASH_ADDRESS,
    abi: stockClashAbi,
    functionName: "getStocks",
    query: { enabled: CONTRACTS_DEPLOYED },
  });
  const list = (data as string[] | undefined) ?? [];
  return list.map(bytes32ToSymbol).filter(Boolean);
}

export interface MyBadge {
  tokenId: bigint;
  kind: number;
  battleId: bigint;
  seasonId: bigint;
  stockA: string;
  stockB: string;
  side: number;
}

/**
 * My badges. ClashBadge is NOT ERC721Enumerable, so the token list is built
 * from BadgeMinted events (viem getLogs) instead of tokenOfOwnerByIndex.
 */
export function useMyBadges() {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const [badges, setBadges] = useState<MyBadge[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!address || !publicClient || !CLASHBADGE_ADDRESS) {
      setBadges([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      const logs = await publicClient.getLogs({
        address: CLASHBADGE_ADDRESS,
        event: badgeMintedEvent,
        args: { to: address },
        fromBlock: DEPLOY_BLOCK,
        toBlock: "latest",
      });
      const out: MyBadge[] = [];
      for (const log of logs) {
        const tokenId = log.args.tokenId;
        if (tokenId === undefined) continue;
        const data = (await publicClient.readContract({
          address: CLASHBADGE_ADDRESS,
          abi: clashBadgeAbi,
          functionName: "badges",
          args: [tokenId],
        })) as unknown as [number, bigint, bigint, string, string, number];
        out.push({
          tokenId,
          kind: data[0],
          battleId: data[1],
          seasonId: data[2],
          stockA: bytes32ToSymbol(data[3]),
          stockB: bytes32ToSymbol(data[4]),
          side: data[5],
        });
      }
      if (!cancelled) setBadges(out.sort((a, b) => Number(b.tokenId - a.tokenId)));
    })()
      .catch(() => {
        if (!cancelled) setBadges([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [address, publicClient]);
  return { badges, loading };
}

export interface LeaderRow {
  voter: string;
  wins: number;
}

/** Leaderboard from BadgeClaimed events (wins per voter). */
export function useLeaderboard(seasonId: bigint) {
  const publicClient = usePublicClient();
  const [rows, setRows] = useState<LeaderRow[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!publicClient || !STOCKCLASH_ADDRESS) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      const logs = await publicClient.getLogs({
        address: STOCKCLASH_ADDRESS,
        event: badgeClaimedEvent,
        fromBlock: DEPLOY_BLOCK,
        toBlock: "latest",
      });
      const wins = new Map<string, number>();
      for (const log of logs) {
        const battleId = log.args.battleId;
        const voter = log.args.voter;
        if (battleId === undefined || voter === undefined) continue;
        const battle = (await publicClient.readContract({
          address: STOCKCLASH_ADDRESS,
          abi: stockClashAbi,
          functionName: "getBattle",
          args: [battleId],
        })) as unknown as Record<string, unknown>;
        if (battle.seasonId !== seasonId) continue;
        wins.set(voter, (wins.get(voter) ?? 0) + 1);
      }
      if (!cancelled) {
        setRows(
          [...wins.entries()]
            .map(([voter, w]) => ({ voter, wins: w }))
            .sort((a, b) => b.wins - a.wins)
            .slice(0, 20),
        );
      }
    })()
      .catch(() => {
        if (!cancelled) setRows([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [publicClient, seasonId]);
  return { rows, loading };
}

/**
 * Write helper with CDP Paymaster gasless support.
 * When NEXT_PUBLIC_CDP_PAYMASTER_URL is set, votes go through wagmi
 * `useSendCalls` (EIP-5792 wallet_sendCalls) with the paymaster capability.
 * If the wallet does not support it, the hook falls back to a normal
 * transaction (user pays gas) and reports the error. No silent failure:
 * the error is returned to the caller.
 */
export function useClashWrite() {
  const { writeContractAsync, isPending: pendingA } = useWriteContract();
  const { sendCallsAsync, isPending: pendingB } = useSendCalls();
  const [error, setError] = useState<Error | null>(null);
  const [gasless, setGasless] = useState(false);

  const write = useCallback(
    async (functionName: string, args: unknown[]) => {
      setError(null);
      setGasless(false);
      if (PAYMASTER_URL) {
        try {
          const res = await sendCallsAsync({
            calls: [
              {
                to: STOCKCLASH_ADDRESS!,
                abi: stockClashAbi,
                functionName,
                args,
              },
            ],
            capabilities: {
              paymasterService: { url: PAYMASTER_URL },
            },
          } as never);
          setGasless(true);
          return res;
        } catch (e) {
          // Wallet/paymaster did not take it — fall back to a normal tx.
          setError(e as Error);
        }
      }
      try {
        return await writeContractAsync({
          address: STOCKCLASH_ADDRESS!,
          abi: stockClashAbi,
          functionName,
          args,
        } as never);
      } catch (e) {
        setError(e as Error);
        throw e;
      }
    },
    [writeContractAsync, sendCallsAsync],
  );

  return { write, isPending: pendingA || pendingB, error, gasless };
}
