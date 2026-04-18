import { ChainType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

export async function getDashboardData() {
  const [wallets, assets, holdings, snapshots] = await Promise.all([
    prisma.wallet.findMany({
      orderBy: { createdAt: "asc" },
    }),
    prisma.asset.findMany({
      orderBy: { priceUsd: "desc" },
    }),
    prisma.walletHolding.findMany({
      include: {
        wallet: true,
        asset: true,
      },
    }),
    prisma.snapshot.findMany({
      include: {
        items: {
          orderBy: { valueUsd: "desc" },
        },
      },
      orderBy: { takenAt: "asc" },
    }),
  ]);

  const history = snapshots.map((snapshot) => ({
    date: snapshot.takenAt.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }),
    value: snapshot.totalValueUsd,
  }));

  const latestSnapshot = snapshots.at(-1) ?? null;
  const previousSnapshot = snapshots.at(-2) ?? null;

  const totalValue = latestSnapshot?.totalValueUsd ?? 0;
  const dailyChangeUsd = latestSnapshot?.dailyChangeUsd ?? 0;
  const dailyChangePct = latestSnapshot?.dailyChangePct ?? 0;

  const walletTotals = wallets.map((wallet) => {
    const walletHoldings = holdings.filter((holding) => holding.walletId === wallet.id);
    const totalUsd = walletHoldings.reduce(
      (sum, holding) => sum + holding.amount * holding.asset.priceUsd,
      0,
    );

    return {
      id: wallet.id,
      name: wallet.name,
      address: wallet.address,
      chain: wallet.chain,
      color: wallet.color,
      totalUsd,
    };
  });

  const totalWalletValue = walletTotals.reduce((sum, wallet) => sum + wallet.totalUsd, 0) || 1;

  const topHoldings = holdings
    .map((holding) => {
      const valueUsd = holding.amount * holding.asset.priceUsd;
      const costBasis = holding.costBasis ?? valueUsd;
      const pnl = valueUsd - costBasis;

      return {
        id: holding.id,
        symbol: holding.asset.symbol,
        name: holding.asset.name,
        chain: holding.asset.chain,
        amount: holding.amount,
        valueUsd,
        allocation: (valueUsd / totalWalletValue) * 100,
        pnl,
        change24Pct: holding.asset.priceChange24,
        color: holding.asset.color,
      };
    })
    .sort((a, b) => b.valueUsd - a.valueUsd);

  const chainTotals = Object.values(ChainType).map((chain) => {
    const valueUsd = topHoldings
      .filter((holding) => holding.chain === chain)
      .reduce((sum, holding) => sum + holding.valueUsd, 0);

    return {
      chain,
      valueUsd,
      allocation: totalWalletValue ? (valueUsd / totalWalletValue) * 100 : 0,
    };
  });

  const metrics = {
    totalValue,
    dailyChangeUsd,
    dailyChangePct,
    wallets: wallets.length,
    trackedAssets: assets.length,
    snapshots: snapshots.length,
    bestWallet:
      walletTotals.sort((a, b) => b.totalUsd - a.totalUsd)[0]?.name ?? "No wallets yet",
    weeklyChangePct:
      history.length > 1
        ? ((history.at(-1)!.value - history[0].value) / history[0].value) * 100
        : 0,
    previousSnapshotValue: previousSnapshot?.totalValueUsd ?? null,
  };

  const activity = [
    latestSnapshot
      ? `Daily snapshot saved at ${latestSnapshot.takenAt.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        })} UTC`
      : "No snapshots yet",
    walletTotals[0]
      ? `${walletTotals[0].name} is currently your biggest wallet`
      : "Add your first wallet to start tracking",
    topHoldings[0]
      ? `${topHoldings[0].symbol} is your largest holding by value`
      : "No holdings yet",
    previousSnapshot && latestSnapshot
      ? `Portfolio moved ${latestSnapshot.dailyChangePct >= 0 ? "up" : "down"} ${Math.abs(latestSnapshot.dailyChangePct).toFixed(1)}% since the previous snapshot`
      : "Take another snapshot to unlock trend insights",
  ];

  return {
    metrics,
    history,
    wallets: walletTotals,
    holdings: topHoldings,
    chainTotals,
    activity,
    latestSnapshotTakenAt: latestSnapshot?.takenAt.toISOString() ?? null,
  };
}
