import React, { useState } from 'react';
import { useExchange } from '../context/ExchangeContext';

export const SettingsScreen: React.FC = () => {
  const { config, applyParametersAndReset, resetAllData } = useExchange();

  const [tickSize, setTickSize] = useState(String(config.tickSize));
  const [ticksPerSecond, setTicksPerSecond] = useState(String(config.ticksPerSecond));
  const [maxOrderSize, setMaxOrderSize] = useState(String(config.maxOrderSize));
  const [priceCollarPct, setPriceCollarPct] = useState(String(config.priceCollarPct));
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const ts = Number(tickSize);
    const tps = Number(ticksPerSecond);
    const maxOrd = Number(maxOrderSize);
    const collar = Number(priceCollarPct);

    if (!Number.isFinite(ts) || ts < 0.01 || ts > 1.0) {
      setErrorMsg('Tick Size must be between $0.01 and $1.00.');
      setSavedMsg(null);
      return;
    }
    if (!Number.isInteger(tps) || tps < 1 || tps > 20) {
      setErrorMsg('Simulation Speed must be between 1 and 20 ticks/sec.');
      setSavedMsg(null);
      return;
    }
    if (!Number.isInteger(maxOrd) || maxOrd < 10 || maxOrd > 100000) {
      setErrorMsg('Max Single Order Size must be between 10 and 100,000 shares.');
      setSavedMsg(null);
      return;
    }
    if (!Number.isFinite(collar) || collar < 1 || collar > 50) {
      setErrorMsg('Price Collar % must be between 1% and 50%.');
      setSavedMsg(null);
      return;
    }

    setErrorMsg(null);
    applyParametersAndReset({
      ...config,
      tickSize: Number(ts.toFixed(2)),
      ticksPerSecond: tps,
      maxOrderSize: maxOrd,
      priceCollarPct: collar,
    });
    setSavedMsg('Matching engine settings applied and simulation re-seeded.');
  };

  return (
    <div className="flex flex-col gap-gutter-lg max-w-4xl">
      {/* Educational Sandbox Notice */}
      <section className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-headline-sm text-on-surface">
            Educational Market Simulator Environment
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            ExchangeLab runs a deterministic client-side price-time priority limit order book. No
            real capital, external brokerage APIs, or live exchange connections are used.
          </p>
        </div>
        <span className="px-gutter-sm py-gutter-xs rounded-sm bg-surface-container border border-secondary text-secondary font-headline text-label-sm">
          SANDBOX ONLY
        </span>
      </section>

      <form
        onSubmit={handleSave}
        className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-start"
      >
        {/* Matching Engine Configuration */}
        <article className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <header className="border-b border-outline-variant pb-gutter-sm">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Matching Engine & Clock
            </h2>
          </header>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-label-lg text-on-surface">
              Matching Algorithm
            </span>
            <input
              type="text"
              readOnly
              value="Price-Time Priority (FIFO)"
              className="w-full px-gutter-md py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface-variant font-mono text-mono-md focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-label-lg text-on-surface">
              Minimum Tick Size ($)
            </span>
            <input
              type="number"
              step="0.01"
              value={tickSize}
              onChange={(e) => setTickSize(e.target.value)}
              className="w-full px-gutter-md py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md focus:border-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-label-lg text-on-surface">
              Simulation Speed (ticks / second)
            </span>
            <input
              type="number"
              min={1}
              max={20}
              value={ticksPerSecond}
              onChange={(e) => setTicksPerSecond(e.target.value)}
              className="w-full px-gutter-md py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md focus:border-primary focus:outline-none"
            />
          </label>
        </article>

        {/* Risk & Validation Guardrails */}
        <article className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <header className="border-b border-outline-variant pb-gutter-sm">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Order Validation Guardrails
            </h2>
          </header>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-label-lg text-on-surface">
              Max Single Order Size (shares)
            </span>
            <input
              type="number"
              value={maxOrderSize}
              onChange={(e) => setMaxOrderSize(e.target.value)}
              className="w-full px-gutter-md py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md focus:border-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-label-lg text-on-surface">
              Price Collar Band (%)
            </span>
            <input
              type="number"
              step="0.5"
              value={priceCollarPct}
              onChange={(e) => setPriceCollarPct(e.target.value)}
              className="w-full px-gutter-md py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md focus:border-primary focus:outline-none"
            />
          </label>

          <div className="pt-gutter-xs flex flex-col gap-gutter-sm">
            {errorMsg && (
              <p role="alert" className="font-body text-body-sm text-error">
                {errorMsg}
              </p>
            )}
            {savedMsg && (
              <p role="status" className="font-body text-body-sm text-primary">
                {savedMsg}
              </p>
            )}
            <button
              type="submit"
              className="w-full px-gutter-lg py-gutter-sm rounded-sm bg-primary text-on-primary font-headline text-label-lg hover:bg-primary-container transition-colors duration-state-change"
            >
              Save & Apply Engine Settings
            </button>
          </div>
        </article>
      </form>

      {/* Workspace Reset */}
      <section className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-headline-sm text-on-surface">
            Reset Research Workspace
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Restore default parameters (Seed #409281), clear custom manual orders, and reset archived
            reports.
          </p>
        </div>
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="px-gutter-lg py-gutter-sm rounded-sm bg-surface-container border border-tertiary text-tertiary font-headline text-label-lg hover:bg-tertiary-container hover:text-on-tertiary-container transition-colors"
          >
            Reset All Data
          </button>
        ) : (
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => {
                resetAllData();
                setConfirmReset(false);
                setSavedMsg('Workspace restored to default baseline.');
              }}
              className="px-gutter-md py-gutter-sm rounded-sm bg-tertiary-container border border-tertiary text-on-tertiary-container font-headline text-label-lg"
            >
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container border border-outline-variant text-on-surface font-headline text-label-lg"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
