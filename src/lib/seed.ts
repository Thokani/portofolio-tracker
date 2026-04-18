import { ChainType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

const walletSeeds = [
  {
    name: "Main EVM",
    address: "0x611dD63e34B580Af70E5029aE050B02Fa91cd10e",
    chain: ChainType.EVM,
    color: "#22d3ee",
  },
  {
    name: "Solana Alpha",
    address: "4Nd1mYywalletAlpha11111111111111111111111111",
    chain: ChainType.SOLANA,
    color: "#a855f7",
  },
  {
    name: "Cold Stack",
    address: "0x9bC61eB84A8DDeADBEEF29aE050B02Fa91cd1022",
    chain: ChainType.EVM,
    color: "#34d399",
  },
  {
    name: "Manual CEX",
    address: "manual-account",
    chain: ChainType.MANUAL,
    color: "#f59e0b",
  },
];

const assetSeeds = [
  {
    symbol: "BTC",
    name: "Bitcoin",
    chain: ChainType.MANUAL,
    priceUsd: 65000,
    priceChange24: 2.4,
    color: "#f97316",
  },
  {
    symbol: "ETH",
    name: "Ethereum",
    chain: ChainType.EVM,
    priceUsd: 3100,
    priceChange24: 4.6,
    color: "#60a5fa",
  },
  {
    symbol: "SOL",
    name: "Solana",
    chain: ChainType.SOLANA,
    priceUsd: 148,
    priceChange24: 6.2,
    color: "#c084fc",
  },
  {
    symbol: "ABS",
    name: "Abstract",
    chain: ChainType.EVM,
    priceUsd: 0.81,
    priceChange24: 12.8,
    color: "#22d3ee",
  },
  {
    symbol: "USDC",
    name: "USD Coin",
    chain: ChainType.EVM,
    priceUsd: 1,
    priceChange24: 0,
    color: "#e5e7eb",
  },
];

const holdingSeeds = [
  { wallet: "Main EVM", asset: "ETH", amount: 3.2, costBasis: 8400 },
  { wallet: "Main EVM", asset: "ABS", amount: 7800, costBasis: 3900 },
  { wallet: "Main EVM", asset: "USDC", amount: 2100, costBasis: 2100 },
  { wallet: "Solana Alpha", asset: "SOL", amount: 63, costBasis: 7056 },
  { wallet: "Cold Stack", asset: "ETH", amount: 1.9, costBasis: 4750 },
  { wallet: "Cold Stack", asset: "BTC", amount: 0.11, costBasis: 5100 },
  { wallet: "Manual CEX", asset: "BTC", amount: 0.08, costBasis: 4400 },
  { wallet: "Manual CEX", asset: "USDC", amount: 4090, costBasis: 4090 },
];

const snapshotSeeds = [
  { takenAt: "2026-04-11T09:00:00.000Z", totalValueUsd: 42150 },
  { takenAt: "2026-04-12T09:00:00.000Z", totalValueUsd: 43820 },
  { takenAt: "2026-04-13T09:00:00.000Z", totalValueUsd: 43110 },
  { takenAt: "2026-04-14T09:00:00.000Z", totalValueUsd: 44780 },
  { takenAt: "2026-04-15T09:00:00.000Z", totalValueUsd: 46990 },
  { takenAt: "2026-04-16T09:00:00.000Z", totalValueUsd: 46220 },
  { takenAt: "2026-04-17T09:00:00.000Z", totalValueUsd: 48840 },
  { takenAt: "2026-04-18T09:00:00.000Z", totalValueUsd: 50260 },
];

export async function seedDatabase() {
  const existingWallets = await prisma.wallet.count();
  if (existingWallets > 0) return;

  await prisma.$transaction(async (tx) => {
    for (const wallet of walletSeeds) {
      await tx.wallet.create({ data: wallet });
    }

    for (const asset of assetSeeds) {
      await tx.asset.create({ data: asset });
    }

    const wallets = await tx.wallet.findMany();
    const assets = await tx.asset.findMany();

    for (const holding of holdingSeeds) {
      const wallet = wallets.find((item) => item.name === holding.wallet)!;
      const asset = assets.find((item) => item.symbol === holding.asset)!;

      await tx.walletHolding.create({
        data: {
          walletId: wallet.id,
          assetId: asset.id,
          amount: holding.amount,
          costBasis: holding.costBasis,
        },
      });
    }

    let previousValue = snapshotSeeds[0].totalValueUsd;

    for (const snapshot of snapshotSeeds) {
      const dailyChangeUsd = snapshot.totalValueUsd - previousValue;
      const dailyChangePct = previousValue ? (dailyChangeUsd / previousValue) * 100 : 0;

      const createdSnapshot = await tx.snapshot.create({
        data: {
          takenAt: new Date(snapshot.takenAt),
          totalValueUsd: snapshot.totalValueUsd,
          dailyChangeUsd: snapshot.takenAt === snapshotSeeds[0].takenAt ? 0 : dailyChangeUsd,
          dailyChangePct: snapshot.takenAt === snapshotSeeds[0].takenAt ? 0 : dailyChangePct,
          note: "Auto-generated daily close",
        },
      });

      const snapshotItems = [
        { symbol: "BTC", valueUsd: snapshot.totalValueUsd * 0.318, allocation: 31.8, change24Pct: 2.4, chain: ChainType.MANUAL },
        { symbol: "ETH", valueUsd: snapshot.totalValueUsd * 0.241, allocation: 24.1, change24Pct: 4.6, chain: ChainType.EVM },
        { symbol: "SOL", valueUsd: snapshot.totalValueUsd * 0.186, allocation: 18.6, change24Pct: 6.2, chain: ChainType.SOLANA },
        { symbol: "ABS", valueUsd: snapshot.totalValueUsd * 0.132, allocation: 13.2, change24Pct: 12.8, chain: ChainType.EVM },
        { symbol: "USDC", valueUsd: snapshot.totalValueUsd * 0.123, allocation: 12.3, change24Pct: 0, chain: ChainType.EVM },
      ];

      for (const item of snapshotItems) {
        const asset = assets.find((asset) => asset.symbol === item.symbol)!;
        await tx.snapshotItem.create({
          data: {
            snapshotId: createdSnapshot.id,
            assetId: asset.id,
            symbol: item.symbol,
            chain: item.chain,
            valueUsd: Number(item.valueUsd.toFixed(2)),
            allocation: item.allocation,
            change24Pct: item.change24Pct,
          },
        });
      }

      previousValue = snapshot.totalValueUsd;
    }
  });
}

export async function createSnapshot(note?: string) {
  const holdings = await prisma.walletHolding.findMany({
    include: {
      asset: true,
    },
  });

  const totalValueUsd = holdings.reduce((sum, holding) => sum + holding.amount * holding.asset.priceUsd, 0);
  const previousSnapshot = await prisma.snapshot.findFirst({
    orderBy: { takenAt: "desc" },
  });

  const dailyChangeUsd = previousSnapshot ? totalValueUsd - previousSnapshot.totalValueUsd : 0;
  const dailyChangePct = previousSnapshot?.totalValueUsd
    ? (dailyChangeUsd / previousSnapshot.totalValueUsd) * 100
    : 0;

  const snapshot = await prisma.snapshot.create({
    data: {
      totalValueUsd,
      dailyChangeUsd,
      dailyChangePct,
      note,
    },
  });

  for (const holding of holdings) {
    const valueUsd = holding.amount * holding.asset.priceUsd;
    await prisma.snapshotItem.create({
      data: {
        snapshotId: snapshot.id,
        assetId: holding.assetId,
        symbol: holding.asset.symbol,
        chain: holding.asset.chain,
        valueUsd,
        allocation: totalValueUsd ? (valueUsd / totalValueUsd) * 100 : 0,
        change24Pct: holding.asset.priceChange24,
      },
    });
  }

  return snapshot;
}
