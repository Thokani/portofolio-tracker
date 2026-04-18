"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Bitcoin,
  CandlestickChart,
  Coins,
  Flame,
  Layers3,
  Plus,
  RefreshCcw,
  Wallet,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChainType } from "@/generated/prisma/enums";
import { cn, formatCurrency, formatPercent, shortenAddress } from "@/lib/utils";

type DashboardData = {
  metrics: {
    totalValue: number;
    dailyChangeUsd: number;
    dailyChangePct: number;
    wallets: number;
    trackedAssets: number;
    snapshots: number;
    bestWallet: string;
    weeklyChangePct: number;
    previousSnapshotValue: number | null;
  };
  history: { date: string; value: number }[];
  wallets: {
    id: string;
    name: string;
    address: string;
    chain: ChainType;
    color: string;
    totalUsd: number;
  }[];
  holdings: {
    id: string;
    symbol: string;
    name: string;
    chain: ChainType;
    amount: number;
    valueUsd: number;
    allocation: number;
    pnl: number;
    change24Pct: number;
    color: string;
  }[];
  chainTotals: {
    chain: ChainType;
    valueUsd: number;
    allocation: number;
  }[];
  activity: string[];
  latestSnapshotTakenAt: string | null;
};

const chainLabel: Record<ChainType, string> = {
  EVM: "EVM",
  SOLANA: "Solana",
  MANUAL: "Manual",
};

function MetricCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-5 shadow-xl shadow-black/20 backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <span className="text-sm text-zinc-400">{label}</span>
        <div className="rounded-full border border-white/10 bg-white/5 p-2 text-cyan-300">{icon}</div>
      </div>
      <div className="mt-6 text-3xl font-semibold tracking-tight text-white">{value}</div>
      <div className="mt-2 text-sm text-zinc-400">{sub}</div>
    </div>
  );
}

export function DashboardClient({ initialData }: { initialData: DashboardData }) {
  const [data, setData] = useState(initialData);
  const [isCreatingSnapshot, setIsCreatingSnapshot] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isAddingWallet, setIsAddingWallet] = useState(false);
  const [walletForm, setWalletForm] = useState({
    name: "",
    address: "",
    chain: "EVM" as ChainType,
    color: "#22d3ee",
  });

  const pieData = useMemo(
    () => data.chainTotals.filter((item) => item.valueUsd > 0),
    [data.chainTotals],
  );

  async function refreshDashboard() {
    const response = await fetch("/api/dashboard", { cache: "no-store" });
    const next = (await response.json()) as DashboardData;
    setData(next);
  }

  async function handleCreateSnapshot() {
    setIsCreatingSnapshot(true);
    try {
      await fetch("/api/snapshots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: "Manual snapshot from dashboard" }),
      });
      await refreshDashboard();
    } finally {
      setIsCreatingSnapshot(false);
    }
  }

  async function handleSyncNow() {
    setIsSyncing(true);
    try {
      await fetch("/api/sync", {
        method: "POST",
      });
      await refreshDashboard();
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleAddWallet(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsAddingWallet(true);
    try {
      await fetch("/api/wallets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(walletForm),
      });
      setWalletForm({ name: "", address: "", chain: "EVM", color: "#22d3ee" });
      await refreshDashboard();
    } finally {
      setIsAddingWallet(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#050816] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.18),transparent_28%),radial-gradient(circle_at_top_right,rgba(168,85,247,0.16),transparent_30%),linear-gradient(to_bottom,rgba(255,255,255,0.03),transparent_20%)]" />
      <div className="relative mx-auto flex w-full max-w-7xl flex-col px-6 py-8 lg:px-10">
        <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.03] p-6 shadow-2xl shadow-cyan-950/20 backdrop-blur-2xl lg:p-8">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-4 py-2 text-xs font-medium uppercase tracking-[0.3em] text-cyan-300">
                <Flame className="h-4 w-4" />
                Cyclops Portfolio OS
              </div>
              <h1 className="mt-6 text-5xl font-semibold tracking-tight text-white lg:text-7xl">
                Track every wallet.
                <span className="block bg-gradient-to-r from-cyan-300 via-white to-fuchsia-300 bg-clip-text text-transparent">
                  See your whole bag.
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-zinc-300 lg:text-lg">
                Multi-wallet tracking, daily net worth snapshots, token allocation breakdowns, and beautiful charts.
                This MVP is now backed by SQLite + Prisma + API routes, so it actually has memory.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  onClick={handleSyncNow}
                  disabled={isSyncing}
                  className="rounded-full bg-white px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:scale-[1.02] disabled:opacity-60"
                >
                  {isSyncing ? "Syncing live wallets..." : "Sync live wallets"}
                </button>
                <button
                  onClick={handleCreateSnapshot}
                  disabled={isCreatingSnapshot}
                  className="rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-60"
                >
                  {isCreatingSnapshot ? "Saving snapshot..." : "Save daily snapshot"}
                </button>
                <button
                  onClick={refreshDashboard}
                  className="rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Refresh data
                </button>
              </div>
            </div>

            <div className="grid w-full max-w-sm grid-cols-2 gap-4">
              <MetricCard label="Total Value" value={formatCurrency(data.metrics.totalValue)} sub={`${data.metrics.wallets} wallets tracked`} icon={<Wallet className="h-4 w-4" />} />
              <MetricCard label="24H Change" value={formatCurrency(data.metrics.dailyChangeUsd)} sub={formatPercent(data.metrics.dailyChangePct)} icon={<CandlestickChart className="h-4 w-4" />} />
              <MetricCard label="Tracked Assets" value={String(data.metrics.trackedAssets)} sub={`${data.metrics.snapshots} snapshots saved`} icon={<Coins className="h-4 w-4" />} />
              <MetricCard label="Best Wallet" value={data.metrics.bestWallet} sub={`${formatPercent(data.metrics.weeklyChangePct)} this week`} icon={<Layers3 className="h-4 w-4" />} />
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-8 lg:grid-cols-[1.45fr_0.95fr]">
          <div className="relative h-[26rem] overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.03] p-4 shadow-2xl shadow-cyan-500/10 backdrop-blur-xl">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.18),transparent_42%),radial-gradient(circle_at_right,rgba(168,85,247,0.14),transparent_35%)]" />
            <div className="relative flex h-full flex-col">
              <div className="flex items-start justify-between gap-4 px-2 pt-2">
                <div>
                  <p className="text-xs uppercase tracking-[0.35em] text-zinc-400">Net worth</p>
                  <h3 className="mt-3 text-4xl font-semibold tracking-tight text-white">{formatCurrency(data.metrics.totalValue)}</h3>
                  <p className="mt-2 flex items-center gap-2 text-sm text-emerald-300">
                    <ArrowUpRight className="h-4 w-4" />
                    {formatPercent(data.metrics.weeklyChangePct)} over the visible range
                  </p>
                </div>
                <div className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-sm font-medium text-emerald-300">
                  {formatCurrency(data.metrics.dailyChangeUsd)}
                </div>
              </div>

              <div className="mt-8 h-full w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.history}>
                    <defs>
                      <linearGradient id="historyFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: "#a1a1aa", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fill: "#71717a", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) => `$${Math.round(value / 1000)}k`}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "rgba(5,8,22,0.95)",
                        border: "1px solid rgba(255,255,255,0.1)",
                        borderRadius: 16,
                        color: "white",
                      }}
                      formatter={(value) => [formatCurrency(Number(value ?? 0)), "Portfolio"]}
                    />
                    <Area type="monotone" dataKey="value" stroke="#22d3ee" strokeWidth={3} fill="url(#historyFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-fuchsia-950/10 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-zinc-400">Live activity</p>
                <h2 className="mt-3 text-2xl font-semibold text-white">Daily pulse</h2>
              </div>
              <div className="rounded-full border border-white/10 bg-white/5 p-3 text-fuchsia-300">
                <Bitcoin className="h-5 w-5" />
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {data.activity.map((item) => (
                <div key={item} className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3 text-sm text-zinc-300">
                  {item}
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-[1.5rem] border border-emerald-400/15 bg-emerald-400/10 p-4">
              <div className="text-xs uppercase tracking-[0.3em] text-emerald-300">Latest snapshot</div>
              <div className="mt-2 text-lg font-semibold text-white">
                {data.latestSnapshotTakenAt ? new Date(data.latestSnapshotTakenAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "Not yet created"}
              </div>
              <p className="mt-1 text-sm text-emerald-100/70">Hook a cron job into POST /api/snapshots and the history stays fresh automatically.</p>
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-8 lg:grid-cols-[1fr_1fr]">
          <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-zinc-400">Wallets</p>
                <h2 className="mt-3 text-2xl font-semibold text-white">Tracked accounts</h2>
              </div>
              <span className="rounded-full border border-cyan-400/15 bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-300">
                {data.wallets.length} connected
              </span>
            </div>

            <form onSubmit={handleAddWallet} className="mt-6 grid gap-3 rounded-[1.5rem] border border-white/8 bg-black/20 p-4 md:grid-cols-2">
              <input
                className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none placeholder:text-zinc-500"
                placeholder="Wallet name"
                value={walletForm.name}
                onChange={(event) => setWalletForm((prev) => ({ ...prev, name: event.target.value }))}
              />
              <select
                className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none"
                value={walletForm.chain}
                onChange={(event) => setWalletForm((prev) => ({ ...prev, chain: event.target.value as ChainType }))}
              >
                <option value="EVM">EVM</option>
                <option value="SOLANA">Solana</option>
                <option value="MANUAL">Manual</option>
              </select>
              <input
                className="md:col-span-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none placeholder:text-zinc-500"
                placeholder="Wallet address or account label"
                value={walletForm.address}
                onChange={(event) => setWalletForm((prev) => ({ ...prev, address: event.target.value }))}
              />
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  className="h-11 w-14 rounded-xl border border-white/10 bg-transparent"
                  value={walletForm.color}
                  onChange={(event) => setWalletForm((prev) => ({ ...prev, color: event.target.value }))}
                />
                <span className="text-sm text-zinc-400">Accent color</span>
              </div>
              <button
                type="submit"
                disabled={isAddingWallet}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:scale-[1.01] disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {isAddingWallet ? "Adding..." : "Add wallet"}
              </button>
            </form>

            <div className="mt-6 space-y-4">
              {data.wallets.map((wallet) => (
                <div key={wallet.id} className="group relative overflow-hidden rounded-[1.5rem] border border-white/8 bg-black/20 p-5 transition hover:border-white/15 hover:bg-white/[0.06]">
                  <div className="absolute inset-y-0 left-0 w-1" style={{ background: wallet.color }} />
                  <div className="flex items-center justify-between gap-4 pl-3">
                    <div>
                      <div className="text-lg font-medium text-white">{wallet.name}</div>
                      <div className="mt-1 text-sm text-zinc-400">{chainLabel[wallet.chain]} · {shortenAddress(wallet.address)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-semibold text-white">{formatCurrency(wallet.totalUsd)}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-8">
            <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.35em] text-zinc-400">Holdings</p>
                  <h2 className="mt-3 text-2xl font-semibold text-white">Top allocations</h2>
                </div>
                <span className="rounded-full border border-fuchsia-400/15 bg-fuchsia-400/10 px-3 py-1 text-xs font-medium text-fuchsia-300">
                  Live from DB
                </span>
              </div>

              <div className="mt-6 space-y-4">
                {data.holdings.map((holding) => (
                  <div key={holding.id} className="rounded-[1.5rem] border border-white/8 bg-black/20 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-sm font-semibold text-white">
                            {holding.symbol}
                          </div>
                          <div>
                            <div className="font-medium text-white">{holding.name}</div>
                            <div className="text-sm text-zinc-400">
                              {holding.amount} · {holding.allocation.toFixed(1)}% of portfolio
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-white">{formatCurrency(holding.valueUsd)}</div>
                        <div className={cn("text-sm", holding.pnl >= 0 ? "text-emerald-300" : "text-red-300")}>
                          {holding.pnl >= 0 ? "+" : ""}{formatCurrency(holding.pnl)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.35em] text-zinc-400">Chain split</p>
                  <h2 className="mt-3 text-2xl font-semibold text-white">Allocation radar</h2>
                </div>
                <button onClick={refreshDashboard} className="rounded-full border border-white/10 bg-white/5 p-3 text-zinc-300 transition hover:bg-white/10">
                  <RefreshCcw className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-6 grid gap-6 md:grid-cols-[1fr_0.9fr] md:items-center">
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pieData} dataKey="valueUsd" nameKey="chain" innerRadius={58} outerRadius={86} paddingAngle={3}>
                        {pieData.map((entry) => (
                          <Cell key={entry.chain} fill={entry.chain === "EVM" ? "#22d3ee" : entry.chain === "SOLANA" ? "#a855f7" : "#f59e0b"} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          background: "rgba(5,8,22,0.95)",
                          border: "1px solid rgba(255,255,255,0.1)",
                          borderRadius: 16,
                          color: "white",
                        }}
                        formatter={(value) => [formatCurrency(Number(value ?? 0)), "Value"]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-3">
                  {data.chainTotals.map((item) => (
                    <div key={item.chain} className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-zinc-300">{chainLabel[item.chain]}</span>
                        <span className="font-medium text-white">{formatCurrency(item.valueUsd)}</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/5">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            item.chain === "EVM" && "bg-cyan-400",
                            item.chain === "SOLANA" && "bg-fuchsia-400",
                            item.chain === "MANUAL" && "bg-amber-400",
                          )}
                          style={{ width: `${Math.max(item.allocation, 2)}%` }}
                        />
                      </div>
                      <div className="mt-2 text-xs text-zinc-500">{item.allocation.toFixed(1)}% allocation</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
