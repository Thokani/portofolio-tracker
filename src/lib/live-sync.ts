import { Connection, PublicKey, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { createPublicClient, erc20Abi, formatUnits, getAddress, http, isAddress, parseAbiItem } from "viem";
import { mainnet, base } from "viem/chains";
import { ChainType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { createSnapshot, seedDatabase } from "@/lib/seed";

const coingeckoBase = "https://api.coingecko.com/api/v3";
const evmChains = [
  {
    key: "ethereum",
    chain: mainnet,
    label: "Ethereum",
    nativeSymbol: "ETH",
    nativeName: "Ethereum",
    coingeckoId: "ethereum",
  },
  {
    key: "base",
    chain: base,
    label: "Base",
    nativeSymbol: "ETH",
    nativeName: "Ethereum",
    coingeckoId: "ethereum",
  },
];

const solanaConnection = new Connection(process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com", "confirmed");
const transferEvent = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");

type PriceMap = Record<string, { usd: number; usd_24h_change?: number }>;

type SyncedAsset = {
  symbol: string;
  name: string;
  amount: number;
  priceUsd: number;
  priceChange24: number;
  chain: ChainType;
  contract?: string;
  decimals?: number;
  externalId?: string;
  color?: string;
};

async function fetchPriceMap(ids: string[]) {
  if (!ids.length) return {} as PriceMap;
  const url = `${coingeckoBase}/simple/price?ids=${ids.join(",")}&vs_currencies=usd&include_24hr_change=true`;
  const response = await fetch(url, { next: { revalidate: 300 } });
  if (!response.ok) throw new Error(`Price fetch failed: ${response.status}`);
  return (await response.json()) as PriceMap;
}

async function fetchEvmTokens(address: string) {
  const assets: SyncedAsset[] = [];

  for (const config of evmChains) {
    const rpc =
      config.key === "ethereum"
        ? process.env.ETHEREUM_RPC_URL ?? "https://eth.llamarpc.com"
        : process.env.BASE_RPC_URL ?? "https://mainnet.base.org";

    const client = createPublicClient({ chain: config.chain, transport: http(rpc) });

    const nativeBalance = await client.getBalance({ address: getAddress(address) });
    if (nativeBalance > 0n) {
      assets.push({
        symbol: config.nativeSymbol,
        name: `${config.nativeName} (${config.label})`,
        amount: Number(formatUnits(nativeBalance, 18)),
        priceUsd: 0,
        priceChange24: 0,
        chain: ChainType.EVM,
        externalId: config.coingeckoId,
        color: config.key === "ethereum" ? "#60a5fa" : "#22d3ee",
      });
    }

    try {
      const logs = await client.getLogs({
        event: transferEvent,
        args: { from: getAddress(address) },
        fromBlock: BigInt(Math.max(0, Number(await client.getBlockNumber()) - 200000)),
        toBlock: "latest",
      });
      const inboundLogs = await client.getLogs({
        event: transferEvent,
        args: { to: getAddress(address) },
        fromBlock: BigInt(Math.max(0, Number(await client.getBlockNumber()) - 200000)),
        toBlock: "latest",
      });

      const tokenContracts = [...new Set([...logs, ...inboundLogs].map((log) => log.address.toLowerCase()))].slice(0, 24);

      for (const tokenAddress of tokenContracts) {
        try {
          const [balance, decimals, symbol, name] = await Promise.all([
            client.readContract({ address: getAddress(tokenAddress), abi: erc20Abi, functionName: "balanceOf", args: [getAddress(address)] }),
            client.readContract({ address: getAddress(tokenAddress), abi: erc20Abi, functionName: "decimals" }),
            client.readContract({ address: getAddress(tokenAddress), abi: erc20Abi, functionName: "symbol" }),
            client.readContract({ address: getAddress(tokenAddress), abi: erc20Abi, functionName: "name" }),
          ]);

          if (balance === 0n) continue;

          assets.push({
            symbol,
            name,
            amount: Number(formatUnits(balance, decimals)),
            priceUsd: 0,
            priceChange24: 0,
            chain: ChainType.EVM,
            contract: tokenAddress.toLowerCase(),
            decimals,
            color: "#a855f7",
          });
        } catch {
          continue;
        }
      }
    } catch {
      continue;
    }
  }

  return dedupeAssets(assets);
}

async function fetchSolanaTokens(address: string) {
  const owner = new PublicKey(address);
  const assets: SyncedAsset[] = [];

  const [solBalance, parsed] = await Promise.all([
    solanaConnection.getBalance(owner),
    solanaConnection.getParsedTokenAccountsByOwner(owner, { programId: new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA") }),
  ]);

  if (solBalance > 0) {
    assets.push({
      symbol: "SOL",
      name: "Solana",
      amount: solBalance / LAMPORTS_PER_SOL,
      priceUsd: 0,
      priceChange24: 0,
      chain: ChainType.SOLANA,
      externalId: "solana",
      color: "#c084fc",
    });
  }

  for (const account of parsed.value) {
    const info = account.account.data.parsed.info;
    const tokenAmount = info.tokenAmount;
    const amount = Number(tokenAmount.uiAmount ?? 0);
    if (!amount) continue;

    const mint = info.mint as string;
    assets.push({
      symbol: mint.slice(0, 4),
      name: `SPL ${mint.slice(0, 4)}`,
      amount,
      priceUsd: 0,
      priceChange24: 0,
      chain: ChainType.SOLANA,
      contract: mint,
      decimals: tokenAmount.decimals,
      color: "#8b5cf6",
    });
  }

  return dedupeAssets(assets);
}

function dedupeAssets(assets: SyncedAsset[]) {
  const map = new Map<string, SyncedAsset>();
  for (const asset of assets) {
    const key = `${asset.chain}:${asset.contract ?? asset.symbol}`;
    const existing = map.get(key);
    if (existing) {
      existing.amount += asset.amount;
    } else {
      map.set(key, { ...asset });
    }
  }
  return [...map.values()];
}

async function enrichPrices(assets: SyncedAsset[]) {
  const ids = [...new Set(assets.map((asset) => asset.externalId).filter(Boolean) as string[])];
  const prices = await fetchPriceMap(ids);

  return assets.map((asset) => {
    const priced = asset.externalId ? prices[asset.externalId] : undefined;
    return {
      ...asset,
      priceUsd: priced?.usd ?? asset.priceUsd,
      priceChange24: priced?.usd_24h_change ?? asset.priceChange24,
    };
  });
}

export async function syncLivePortfolio() {
  await seedDatabase();
  const wallets = await prisma.wallet.findMany({ orderBy: { createdAt: "asc" } });

  for (const wallet of wallets) {
    if (wallet.chain === ChainType.MANUAL) continue;

    let syncedAssets: SyncedAsset[] = [];
    try {
      if (wallet.chain === ChainType.EVM && isAddress(wallet.address)) {
        syncedAssets = await fetchEvmTokens(wallet.address);
      }
      if (wallet.chain === ChainType.SOLANA) {
        syncedAssets = await fetchSolanaTokens(wallet.address);
      }
    } catch {
      continue;
    }

    const pricedAssets = await enrichPrices(syncedAssets);

    await prisma.walletHolding.deleteMany({ where: { walletId: wallet.id } });

    for (const asset of pricedAssets.filter((asset) => asset.amount > 0)) {
      const existing = await prisma.asset.findFirst({
        where: {
          OR: [
            asset.contract ? { contract: asset.contract } : undefined,
            { symbol: asset.symbol },
          ].filter(Boolean) as never,
        },
      });

      const dbAsset =
        existing ??
        (await prisma.asset.create({
          data: {
            symbol: asset.symbol,
            name: asset.name,
            chain: asset.chain,
            priceUsd: asset.priceUsd,
            priceChange24: asset.priceChange24,
            color: asset.color ?? "#a855f7",
            externalId: asset.externalId,
            contract: asset.contract,
            decimals: asset.decimals,
          },
        }));

      if (existing) {
        await prisma.asset.update({
          where: { id: dbAsset.id },
          data: {
            name: asset.name,
            chain: asset.chain,
            priceUsd: asset.priceUsd,
            priceChange24: asset.priceChange24,
            externalId: asset.externalId ?? dbAsset.externalId,
            contract: asset.contract ?? dbAsset.contract,
            decimals: asset.decimals ?? dbAsset.decimals,
          },
        });
      }

      await prisma.walletHolding.create({
        data: {
          walletId: wallet.id,
          assetId: dbAsset.id,
          amount: asset.amount,
          costBasis: asset.amount * asset.priceUsd,
        },
      });
    }
  }

  const snapshot = await createSnapshot("Live sync snapshot");
  return { ok: true, snapshotId: snapshot.id, takenAt: snapshot.takenAt };
}
