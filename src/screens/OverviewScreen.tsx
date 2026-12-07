import React, { useMemo, useState } from 'react';
import { useExchange } from '../context/ExchangeContext';

type Timeframe = '1m' | '5m' | 'Session';

export const OverviewScreen: React.FC = () => {
  const {
    config,
    status,
    tick,
    lastPrice,
    vwap,
    totalVolume,
    totalNotional,
    totalTradesCount,
    avgLatencyMs,
    orderBook,
    priceHistory,
    agents,
    trades,
    aggregatePnl,
    startSimulation,
    pauseSimulation,
    resumeSimulation,
    setActiveScreen,
  } = useExchange();

  const [timeframe, setTimeframe] = useState<Timeframe>('Session');

  const completionPct = Math.min(
    100,
    Number(((tick / Math.max(1, config.durationTicks)) * 100).toFixed(1))
  );
  const priceChangePct = Number(
    (((lastPrice - config.initialPrice) / config.initialPrice) * 100).toFixed(2)
  );
  const avgTradeSize =
    totalTradesCount > 0 ? (totalVolume / totalTradesCount).toFixed(1) : '0.0';
  const totalAgentInstances = agents.reduce(
    (s, a) => s + (a.active ? a.instanceCount : 0),
    0
  );

  const visibleSeries = useMemo(() => {
    if (timeframe === '1m') return priceHistory.slice(-24);
    if (timeframe === '5m') return priceHistory.slice(-64);
    return priceHistory;
  }, [priceHistory, timeframe]);

  const chartGeometry = useMemo(() => {
    const pts = visibleSeries.length > 1 ? visibleSeries : [
      { tick: 0, timeLabel: '09:30', price: config.initialPrice, vwap: config.initialPrice, volume: 100, side: 'BUY' as const, spreadBps: 3, aggregatePnl: 0 },
      { tick: 1, timeLabel: '09:31', price: lastPrice, vwap, volume: 120, side: 'BUY' as const, spreadBps: 3, aggregatePnl: 0 },
    ];
    const allPrices = pts.flatMap((p) => [p.price, p.vwap]);
    const minP = Math.min(...allPrices) - 0.15;
    const maxP = Math.max(...allPrices) + 0.15;
    const spanP = Math.max(0.25, maxP - minP);
    const maxVol = Math.max(...pts.map((p) => p.volume), 1);

    const xLeft = 52;
    const xRight = 696;
    const yTop = 26;
    const yBottom = 182;

    const toX = (i: number) =>
      pts.length === 1 ? xLeft : xLeft + (i / (pts.length - 1)) * (xRight - xLeft);
    const toY = (p: number) => yBottom - ((p - minP) / spanP) * (yBottom - yTop);

    const pricePath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)} ${toY(p.price).toFixed(1)}`)
      .join(' ');
    const vwapPath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)} ${toY(p.vwap).toFixed(1)}`)
      .join(' ');

    const lastPt = pts[pts.length - 1];
    const lastX = toX(pts.length - 1);
    const lastY = toY(lastPt.price);

    // Sample up to 28 volume bars cleanly
    const step = Math.max(1, Math.floor(pts.length / 28));
    const bars = [];
    for (let i = 0; i < pts.length; i += step) {
      const p = pts[i];
      const h = Math.max(4, (p.volume / maxVol) * 42);
      bars.push({
        x: toX(i) - 5,
        y: 238 - h,
        h,
        fill: p.side === 'BUY' ? '#003824' : '#650911',
      });
    }

    const yTicks = [0, 0.33, 0.66, 1].map((r) => ({
      y: yTop + r * (yBottom - yTop),
      label: (maxP - r * spanP).toFixed(2),
    }));

    const xIndices = [0, 0.25, 0.5, 0.75, 1].map((r) =>
      Math.min(pts.length - 1, Math.round(r * (pts.length - 1)))
    );
    const xLabels = xIndices.map((idx) => ({
      x: toX(idx),
      label: pts[idx].timeLabel,
    }));

    return { pricePath, vwapPath, lastX, lastY, bars, yTicks, xLabels };
  }, [visibleSeries, config.initialPrice, lastPrice, vwap]);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Simulation Banner & Quick Actions */}
      <section className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-headline text-headline-sm text-on-surface">
              Active Session: {config.marketCondition}
            </span>
            <span
              role="status"
              className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm bg-surface-container border border-primary text-primary font-headline text-label-sm tabular-nums"
            >
              {completionPct}% COMPLETE
            </span>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">
            Deterministic LOB matching engine · {totalAgentInstances} active agents (
            {config.randomTraders} Random,{' '}
            {config.marketCondition === 'Liquidity Crunch (Zero MMs)' ? 0 : config.marketMakers}{' '}
            Market Makers, {config.momentumTraders} Momentum) · All figures are simulated research telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-md">
          {status === 'RUNNING' ? (
            <button
              type="button"
              onClick={pauseSimulation}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-sm bg-primary text-on-primary font-headline text-label-lg hover:bg-primary-container transition-colors duration-state-change whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                pause
              </span>
              <span>Pause Simulation</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={status === 'PAUSED' ? resumeSimulation : startSimulation}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-sm bg-primary text-on-primary font-headline text-label-lg hover:bg-primary-container transition-colors duration-state-change whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                play_arrow
              </span>
              <span>{status === 'PAUSED' ? 'Resume Simulation' : 'Start Simulation'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveScreen('experiment-studio')}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-sm bg-surface-container border border-outline-variant text-on-surface font-headline text-label-lg hover:bg-surface-container-high hover:border-outline transition-colors duration-state-change whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              science
            </span>
            <span>Open Experiment Studio</span>
          </button>
        </div>
      </section>

      {/* Top 4 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-lg items-stretch">
        <article className="h-full bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-label-lg text-on-surface-variant">
              Last Traded Price
            </h2>
            <span className="font-headline text-label-sm text-primary">SIM</span>
          </header>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <span className="font-mono text-kpi-lg text-on-surface tabular-nums">
              ${lastPrice.toFixed(2)}
            </span>
            <span
              className={`font-mono text-mono-md tabular-nums ${
                priceChangePct >= 0 ? 'text-primary' : 'text-tertiary'
              }`}
            >
              {priceChangePct >= 0 ? '+' : ''}
              {priceChangePct.toFixed(2)}%
            </span>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            Open: ${config.initialPrice.toFixed(2)} · VWAP: ${vwap.toFixed(2)}
          </p>
        </article>

        <article className="h-full bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-label-lg text-on-surface-variant">
              Total Executed Trades
            </h2>
            <span className="font-headline text-label-sm text-secondary">FILLS</span>
          </header>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <span className="font-mono text-kpi-lg text-on-surface tabular-nums">
              {totalTradesCount.toLocaleString()}
            </span>
            <span className="font-mono text-mono-md text-secondary tabular-nums">
              {(totalTradesCount / Math.max(1, tick / config.ticksPerSecond)).toFixed(1)}/s
            </span>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            Match latency avg: {avgLatencyMs.toFixed(2)} ms
          </p>
        </article>

        <article className="h-full bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-label-lg text-on-surface-variant">
              Total Trading Volume
            </h2>
            <span className="font-headline text-label-sm text-on-surface-variant">SHARES</span>
          </header>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <span className="font-mono text-kpi-lg text-on-surface tabular-nums">
              {totalVolume.toLocaleString()}
            </span>
            <span className="font-mono text-mono-md text-primary tabular-nums">
              ${(totalNotional / 1_000_000).toFixed(2)}M
            </span>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            Avg trade size: {avgTradeSize} shares
          </p>
        </article>

        <article className="h-full bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-label-lg text-on-surface-variant">
              Current Bid-Ask Spread
            </h2>
            <span className="font-headline text-label-sm text-primary">
              {orderBook.spreadBps <= 5 ? 'TIGHT' : 'WIDE'}
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <span className="font-mono text-kpi-lg text-on-surface tabular-nums">
              ${orderBook.spread.toFixed(2)}
            </span>
            <span className="font-mono text-mono-md text-secondary tabular-nums">
              {orderBook.spreadBps.toFixed(1)} bps
            </span>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            Bid ${orderBook.bestBid?.toFixed(2) ?? '—'} · Ask $
            {orderBook.bestAsk?.toFixed(2) ?? '—'}
          </p>
        </article>
      </section>

      {/* Market Activity Chart + Active Trading Agents */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="lg:col-span-8 bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-sm text-on-surface">
                Market Activity — Simulated Price & Volume
              </h2>
              <span className="font-body text-body-sm text-on-surface-variant">
                Tick-by-tick mid-price trajectory (emerald) vs. VWAP (ice blue)
              </span>
            </div>
            <div className="flex items-center gap-gutter-xs bg-surface-container-lowest border border-outline-variant rounded-sm p-gutter-xs">
              {(['1m', '5m', 'Session'] as Timeframe[]).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`px-gutter-sm py-gutter-xs rounded-sm font-mono text-mono-sm transition-colors duration-state-change ${
                    timeframe === tf
                      ? 'bg-surface-container text-on-surface'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          </header>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-sm p-gutter-md">
            <svg
              viewBox="0 0 720 260"
              className="w-full h-64"
              role="img"
              aria-label="Simulated price and volume chart"
            >
              {chartGeometry.yTicks.map((yt, idx) => (
                <g key={idx}>
                  <line
                    x1="50"
                    y1={yt.y}
                    x2="700"
                    y2={yt.y}
                    stroke="#2C303B"
                    strokeDasharray="3 3"
                  />
                  <text
                    x="44"
                    y={yt.y + 4}
                    fill="#A8ABB9"
                    fontFamily="Source Code Pro, monospace"
                    fontSize="10"
                    textAnchor="end"
                  >
                    {yt.label}
                  </text>
                </g>
              ))}

              {chartGeometry.bars.map((b, idx) => (
                <rect
                  key={idx}
                  x={b.x}
                  y={b.y}
                  width="10"
                  height={b.h}
                  fill={b.fill}
                  rx="1"
                />
              ))}

              <path
                d={chartGeometry.vwapPath}
                fill="none"
                stroke="#7BD0FF"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              <path
                d={chartGeometry.pricePath}
                fill="none"
                stroke="#4EDEA3"
                strokeWidth="2"
              />
              <circle cx={chartGeometry.lastX} cy={chartGeometry.lastY} r="4" fill="#4EDEA3" />

              {chartGeometry.xLabels.map((xl, idx) => (
                <text
                  key={idx}
                  x={xl.x}
                  y="254"
                  fill="#A8ABB9"
                  fontFamily="Source Code Pro, monospace"
                  fontSize="10"
                  textAnchor={idx === 0 ? 'start' : idx === 4 ? 'end' : 'middle'}
                >
                  {xl.label}
                </text>
              ))}
            </svg>
          </div>
        </article>

        {/* Active Trading Agents */}
        <article className="lg:col-span-4 bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Active Trading Agents
            </h2>
            <button
              type="button"
              onClick={() => setActiveScreen('trading-agents')}
              className="font-headline text-label-sm text-secondary hover:underline"
            >
              View all {totalAgentInstances}
            </button>
          </header>

          <div className="flex flex-col gap-gutter-sm">
            {[...agents]
              .sort((a, b) => b.pnl - a.pnl)
              .map((ag) => (
                <div
                  key={ag.id}
                  className="bg-surface-container-lowest border border-outline-variant rounded-sm p-gutter-md flex flex-col gap-gutter-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-headline text-label-lg text-on-surface">{ag.name}</span>
                    <span
                      className={`font-headline text-label-sm ${
                        ag.active ? 'text-primary' : 'text-on-surface-variant'
                      }`}
                    >
                      {ag.active ? 'ACTIVE' : 'PAUSED'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-body text-body-sm text-on-surface-variant">
                      {ag.type === 'MARKET_MAKER'
                        ? 'Market Maker'
                        : ag.type === 'MOMENTUM'
                          ? 'Momentum'
                          : 'Random Trader'}{' '}
                      · {ag.instanceCount} instances
                    </span>
                    <span
                      className={`font-mono text-mono-md tabular-nums ${
                        ag.pnl >= 0 ? 'text-primary' : 'text-tertiary'
                      }`}
                    >
                      {ag.pnl >= 0 ? '+' : '-'}${Math.abs(ag.pnl).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              ))}
          </div>

          <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between">
            <span className="font-body text-body-sm text-on-surface-variant">
              Aggregate Agent PnL (Sim)
            </span>
            <span
              className={`font-mono text-mono-md tabular-nums ${
                aggregatePnl >= 0 ? 'text-primary' : 'text-tertiary'
              }`}
            >
              {aggregatePnl >= 0 ? '+' : '-'}$
              {Math.abs(aggregatePnl).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </footer>
        </article>
      </section>

      {/* Recent Trade History */}
      <section className="flex flex-col gap-gutter-sm">
        <header className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-on-surface">
            Recent Trade History (Simulated)
          </h2>
          <button
            type="button"
            onClick={() => setActiveScreen('order-book')}
            className="font-headline text-label-sm text-secondary hover:underline"
          >
            Open Order Book
          </button>
        </header>

        <div className="w-full overflow-x-auto bg-surface-container-low border border-outline-variant rounded">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container">
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                  Time
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                  Trade ID
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                  Side
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                  Aggressor Agent
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                  Price
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                  Quantity
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {trades.slice(0, 6).map((tr) => (
                <tr
                  key={tr.id}
                  className="hover:bg-surface-container transition-colors duration-state-change"
                >
                  <td className="px-gutter-lg py-gutter-sm font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {tr.timestamp}
                  </td>
                  <td className="px-gutter-lg py-gutter-sm font-mono text-mono-sm text-on-surface tabular-nums">
                    {tr.id}
                  </td>
                  <td
                    className={`px-gutter-lg py-gutter-sm font-headline text-label-sm ${
                      tr.side === 'BUY' ? 'text-primary' : 'text-tertiary'
                    }`}
                  >
                    {tr.side}
                  </td>
                  <td className="px-gutter-lg py-gutter-sm font-body text-body-md text-on-surface">
                    {tr.aggressorAgentName}
                  </td>
                  <td
                    className={`px-gutter-lg py-gutter-sm font-mono text-mono-md tabular-nums text-right ${
                      tr.side === 'BUY' ? 'text-primary' : 'text-tertiary'
                    }`}
                  >
                    ${tr.price.toFixed(2)}
                  </td>
                  <td className="px-gutter-lg py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums text-right">
                    {tr.quantity.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
