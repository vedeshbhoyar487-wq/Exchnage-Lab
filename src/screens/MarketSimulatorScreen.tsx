import React, { useMemo, useState } from 'react';
import { useExchange } from '../context/ExchangeContext';
import { MarketCondition } from '../types/exchange';

const MARKET_CONDITIONS: MarketCondition[] = [
  'Normal Liquidity Regime',
  'High Volatility (3.5x Arrival Variance)',
  'Liquidity Crunch (Zero MMs)',
  'Momentum Breakout Shock',
];

export const MarketSimulatorScreen: React.FC = () => {
  const {
    config,
    status,
    tick,
    lastPrice,
    priceHistory,
    logs,
    startSimulation,
    pauseSimulation,
    resumeSimulation,
    stopSimulation,
    applyParametersAndReset,
  } = useExchange();

  const [durationTicks, setDurationTicks] = useState(String(config.durationTicks));
  const [randomTraders, setRandomTraders] = useState(String(config.randomTraders));
  const [marketMakers, setMarketMakers] = useState(String(config.marketMakers));
  const [momentumTraders, setMomentumTraders] = useState(String(config.momentumTraders));
  const [initialPrice, setInitialPrice] = useState(config.initialPrice.toFixed(2));
  const [seed, setSeed] = useState(String(config.seed));
  const [marketCondition, setMarketCondition] = useState<MarketCondition>(
    config.marketCondition
  );
  const [formError, setFormError] = useState<string | null>(null);

  const completionPct = Math.min(
    100,
    Number(((tick / Math.max(1, config.durationTicks)) * 100).toFixed(1))
  );
  const pctVsOpen = Number(
    (((lastPrice - config.initialPrice) / config.initialPrice) * 100).toFixed(2)
  );

  const handleApply = () => {
    const dur = Number(durationTicks);
    const rnd = Number(randomTraders);
    const mm = Number(marketMakers);
    const mom = Number(momentumTraders);
    const px = Number(initialPrice);
    const sd = Number(seed);

    if (!Number.isInteger(dur) || dur < 100 || dur > 500000) {
      setFormError('Simulation Duration must be an integer between 100 and 500,000 ticks.');
      return;
    }
    if (!Number.isInteger(rnd) || rnd < 0 || rnd > 500) {
      setFormError('Random Traders must be between 0 and 500.');
      return;
    }
    if (!Number.isInteger(mm) || mm < 0 || mm > 100) {
      setFormError('Market Makers must be between 0 and 100.');
      return;
    }
    if (!Number.isInteger(mom) || mom < 0 || mom > 200) {
      setFormError('Momentum Traders must be between 0 and 200.');
      return;
    }
    if (!Number.isFinite(px) || px < 1 || px > 10000) {
      setFormError('Initial Price must be between $1.00 and $10,000.00.');
      return;
    }
    if (!Number.isInteger(sd) || sd < 1) {
      setFormError('Random Seed must be a positive integer.');
      return;
    }

    setFormError(null);
    applyParametersAndReset({
      ...config,
      durationTicks: dur,
      randomTraders: rnd,
      marketMakers: mm,
      momentumTraders: mom,
      initialPrice: Number(px.toFixed(2)),
      seed: sd,
      marketCondition,
    });
  };

  const liveChart = useMemo(() => {
    const pts = priceHistory.slice(-50);
    if (pts.length < 2) {
      return {
        path: 'M45 90 L615 90',
        lastX: 615,
        lastY: 90,
        labels: [
          (config.initialPrice + 1.5).toFixed(1),
          config.initialPrice.toFixed(1),
          (config.initialPrice - 1.5).toFixed(1),
        ],
      };
    }
    const prices = pts.map((p) => p.price);
    const minP = Math.min(...prices) - 0.15;
    const maxP = Math.max(...prices) + 0.15;
    const span = Math.max(0.25, maxP - minP);
    const toX = (i: number) => 45 + (i / (pts.length - 1)) * 570;
    const toY = (p: number) => 160 - ((p - minP) / span) * 130;

    const path = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)} ${toY(p.price).toFixed(1)}`)
      .join(' ');
    const lastPt = pts[pts.length - 1];
    return {
      path,
      lastX: toX(pts.length - 1),
      lastY: toY(lastPt.price),
      labels: [maxP.toFixed(2), ((maxP + minP) / 2).toFixed(2), minP.toFixed(2)],
    };
  }, [priceHistory, config.initialPrice]);

  const statusBadgeClass =
    status === 'RUNNING'
      ? 'border-primary text-primary'
      : status === 'PAUSED'
        ? 'border-warning text-warning'
        : status === 'COMPLETED'
          ? 'border-secondary text-secondary'
          : 'border-tertiary text-tertiary';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Engine Control Bar */}
      <section className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-lg">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <span
            role="status"
            className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm bg-surface-container border font-headline text-label-sm ${statusBadgeClass}`}
          >
            ENGINE {status}
          </span>
          <span className="font-mono text-mono-md text-on-surface tabular-nums">
            {tick.toLocaleString()} / {config.durationTicks.toLocaleString()} ticks ({completionPct}%)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={startSimulation}
            disabled={status === 'RUNNING'}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-primary text-on-primary font-headline text-label-lg hover:bg-primary-container disabled:opacity-50 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              play_arrow
            </span>
            <span>Start</span>
          </button>
          <button
            type="button"
            onClick={pauseSimulation}
            disabled={status !== 'RUNNING'}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-surface-container border border-outline-variant text-on-surface font-headline text-label-lg hover:bg-surface-container-high disabled:opacity-40 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              pause
            </span>
            <span>Pause</span>
          </button>
          <button
            type="button"
            onClick={resumeSimulation}
            disabled={status !== 'PAUSED'}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-surface-container border border-outline-variant text-on-surface font-headline text-label-lg hover:bg-surface-container-high disabled:opacity-40 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              fast_forward
            </span>
            <span>Resume</span>
          </button>
          <button
            type="button"
            onClick={stopSimulation}
            disabled={status === 'STOPPED'}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-tertiary-container border border-tertiary text-on-tertiary-container font-headline text-label-lg hover:bg-error-container disabled:opacity-40 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              stop
            </span>
            <span>Stop</span>
          </button>
        </div>
      </section>

      {/* Configuration + Live Telemetry Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Simulation Parameters Form (4 cols) */}
        <article className="lg:col-span-4 bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <header className="border-b border-outline-variant pb-gutter-sm">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Simulation Parameters
            </h2>
          </header>

          <div className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-headline text-label-lg text-on-surface">
                Simulation Duration (ticks)
              </span>
              <input
                type="number"
                value={durationTicks}
                onChange={(e) => setDurationTicks(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <div className="flex flex-col gap-gutter-sm">
              <label className="flex items-center justify-between gap-gutter-md">
                <span className="font-headline text-label-lg text-on-surface">Random Traders</span>
                <input
                  type="number"
                  value={randomTraders}
                  onChange={(e) => setRandomTraders(e.target.value)}
                  className="w-24 px-gutter-sm py-gutter-xs rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md text-right focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex items-center justify-between gap-gutter-md">
                <span className="font-headline text-label-lg text-on-surface">Market Makers</span>
                <input
                  type="number"
                  value={marketMakers}
                  onChange={(e) => setMarketMakers(e.target.value)}
                  className="w-24 px-gutter-sm py-gutter-xs rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md text-right focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex items-center justify-between gap-gutter-md">
                <span className="font-headline text-label-lg text-on-surface">
                  Momentum Traders
                </span>
                <input
                  type="number"
                  value={momentumTraders}
                  onChange={(e) => setMomentumTraders(e.target.value)}
                  className="w-24 px-gutter-sm py-gutter-xs rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md text-right focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-headline text-label-lg text-on-surface">
                  Initial Price ($)
                </span>
                <input
                  type="number"
                  step="0.01"
                  value={initialPrice}
                  onChange={(e) => setInitialPrice(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-headline text-label-lg text-on-surface">Random Seed</span>
                <input
                  type="number"
                  value={seed}
                  onChange={(e) => setSeed(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-headline text-label-lg text-on-surface">Market Condition</span>
              <select
                value={marketCondition}
                onChange={(e) => setMarketCondition(e.target.value as MarketCondition)}
                className="w-full px-gutter-md py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                {MARKET_CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </label>

            {formError && (
              <p role="alert" className="font-body text-body-sm text-error">
                {formError}
              </p>
            )}

            <button
              type="button"
              onClick={handleApply}
              className="w-full mt-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-surface-container border border-outline-variant text-on-surface font-headline text-label-lg hover:bg-surface-container-high hover:border-primary transition-colors duration-state-change"
            >
              Apply Parameters & Reset
            </button>
          </div>
        </article>

        {/* Live Price Chart + Event Log (8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
          <article className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between flex-wrap gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Live Simulated Price Feed
                </h2>
                <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  Real-time tick execution · Last: ${lastPrice.toFixed(2)}
                </span>
              </div>
              <span
                className={`font-mono text-mono-sm tabular-nums ${
                  pctVsOpen >= 0 ? 'text-primary' : 'text-tertiary'
                }`}
              >
                {pctVsOpen >= 0 ? '+' : ''}
                {pctVsOpen.toFixed(2)}% vs ${config.initialPrice.toFixed(2)} Open
              </span>
            </header>
            <div className="bg-surface-container-lowest border border-outline-variant rounded-sm p-gutter-md">
              <svg
                viewBox="0 0 640 190"
                className="w-full h-52"
                role="img"
                aria-label="Live simulation price chart"
              >
                <line x1="45" y1="30" x2="620" y2="30" stroke="#2C303B" strokeDasharray="3 3" />
                <line x1="45" y1="95" x2="620" y2="95" stroke="#2C303B" strokeDasharray="3 3" />
                <line x1="45" y1="160" x2="620" y2="160" stroke="#2C303B" strokeDasharray="3 3" />
                <text
                  x="40"
                  y="34"
                  fill="#A8ABB9"
                  fontFamily="Source Code Pro, monospace"
                  fontSize="10"
                  textAnchor="end"
                >
                  {liveChart.labels[0]}
                </text>
                <text
                  x="40"
                  y="99"
                  fill="#A8ABB9"
                  fontFamily="Source Code Pro, monospace"
                  fontSize="10"
                  textAnchor="end"
                >
                  {liveChart.labels[1]}
                </text>
                <text
                  x="40"
                  y="164"
                  fill="#A8ABB9"
                  fontFamily="Source Code Pro, monospace"
                  fontSize="10"
                  textAnchor="end"
                >
                  {liveChart.labels[2]}
                </text>
                <path d={liveChart.path} fill="none" stroke="#4EDEA3" strokeWidth="2" />
                <circle cx={liveChart.lastX} cy={liveChart.lastY} r="4" fill="#4EDEA3" />
              </svg>
            </div>
          </article>

          {/* Simulation Event Log */}
          <article className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm">
            <header className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-on-surface">
                Simulation Event Log
              </h2>
              <span className="font-mono text-mono-sm text-on-surface-variant">
                Deterministic Stream
              </span>
            </header>
            <div className="bg-surface-container-lowest border border-outline-variant rounded-sm p-gutter-md font-mono text-mono-sm flex flex-col gap-gutter-xs max-h-56 overflow-y-auto">
              {logs.slice(0, 12).map((entry) => {
                const lvlColor =
                  entry.level === 'FILL'
                    ? 'text-primary'
                    : entry.level === 'QUOTE'
                      ? 'text-secondary'
                      : entry.level === 'SELL' || entry.level === 'CANCEL'
                        ? 'text-tertiary'
                        : 'text-warning';
                return (
                  <div key={entry.id} className="flex items-start gap-gutter-md text-on-surface-variant">
                    <span className="tabular-nums shrink-0">
                      [Tick {entry.tick.toLocaleString()}]
                    </span>
                    <span className={`${lvlColor} shrink-0 w-12`}>{entry.level}</span>
                    <span className="text-on-surface">{entry.message}</span>
                  </div>
                );
              })}
            </div>
          </article>
        </div>
      </section>
    </div>
  );
};
