import React, { useMemo, useState } from 'react';
import { useExchange } from '../context/ExchangeContext';
import { parseSweepNumbers } from '../engine/experimentRunner';
import { ExperimentPresetId } from '../types/exchange';

const PRESET_LIST: { id: ExperimentPresetId; label: string }[] = [
  { id: 'mm-liquidity', label: 'Effect of Market Makers on Liquidity' },
  { id: 'large-orders', label: 'Large Orders on Market Prices' },
  { id: 'strategy-comparison', label: 'Strategy Performance Comparison' },
  { id: 'engine-throughput', label: 'Matching Engine Throughput' },
];

export const ExperimentStudioScreen: React.FC = () => {
  const {
    experimentConfig,
    setExperimentConfig,
    selectExperimentPreset,
    experimentRunning,
    experimentProgress,
    experimentResult,
    runExperiment,
  } = useExchange();

  const [validationError, setValidationError] = useState<string | null>(null);

  const handleRun = () => {
    const sweepNums = parseSweepNumbers(experimentConfig.sweepValues);
    if (!experimentConfig.name.trim()) {
      setValidationError('Experiment Name cannot be empty.');
      return;
    }
    if (sweepNums.length < 2) {
      setValidationError('Provide at least two comma-separated numeric sweep values.');
      return;
    }
    if (experimentConfig.ticksPerRun < 50 || experimentConfig.ticksPerRun > 5000) {
      setValidationError('Ticks per Run must be between 50 and 5,000.');
      return;
    }
    if (experimentConfig.baseSeed < 1) {
      setValidationError('Base Random Seed must be a positive integer.');
      return;
    }
    setValidationError(null);
    runExperiment(experimentConfig);
  };

  const progressPct =
    experimentProgress.total > 0
      ? Math.round((experimentProgress.completed / experimentProgress.total) * 100)
      : 0;

  const chartSvg = useMemo(() => {
    const rows = experimentResult.rows;
    if (rows.length === 0) return null;

    const maxSpread = Math.max(...rows.map((r) => r.meanSpreadBps), 10) * 1.15;
    const minSpread = 0;
    const maxVol = Math.max(...rows.map((r) => r.volatilityPct), 2) * 1.2;

    const xLeft = 60;
    const xRight = 590;
    const yTop = 26;
    const yBottom = 136;

    const toX = (i: number) =>
      rows.length === 1 ? (xLeft + xRight) / 2 : xLeft + (i / (rows.length - 1)) * (xRight - xLeft);
    const toYSpread = (val: number) =>
      yBottom - ((val - minSpread) / Math.max(1, maxSpread - minSpread)) * (yBottom - yTop);
    const toYVol = (val: number) =>
      yBottom - (val / Math.max(0.5, maxVol)) * (yBottom - yTop);

    const spreadPath = rows
      .map((r, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)} ${toYSpread(r.meanSpreadBps).toFixed(1)}`)
      .join(' ');
    const volPath = rows
      .map((r, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)} ${toYVol(r.volatilityPct).toFixed(1)}`)
      .join(' ');

    const points = rows.map((r, i) => ({
      x: toX(i),
      ySpread: toYSpread(r.meanSpreadBps),
      yVol: toYVol(r.volatilityPct),
      label: r.configLabel.replace(' Market Makers', ' MMs').replace(' (Baseline)', ''),
    }));

    const yLabels = [
      `${maxSpread.toFixed(0)} bps`,
      `${(maxSpread / 2).toFixed(0)} bps`,
      '0 bps',
    ];

    return { spreadPath, volPath, points, yLabels };
  }, [experimentResult]);

  const sweepLabel =
    experimentConfig.presetId === 'mm-liquidity'
      ? 'MM Sweep Range'
      : experimentConfig.presetId === 'large-orders'
        ? 'Block Size Sweep'
        : experimentConfig.presetId === 'engine-throughput'
          ? 'Agent Count Sweep'
          : 'Regime Indices';

  const statusBadgeColor =
    experimentResult.hypothesisSupported === 'SUPPORTED'
      ? 'text-primary'
      : experimentResult.hypothesisSupported === 'INCONCLUSIVE'
        ? 'text-warning'
        : 'text-tertiary';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Example Experiments Preset Strip + Run Action */}
      <section className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-label-sm text-secondary uppercase">
              Research Protocol Presets
            </span>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              {PRESET_LIST.map((preset) => {
                const isSelected = experimentConfig.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={experimentRunning}
                    onClick={() => selectExperimentPreset(preset.id)}
                    className={`px-gutter-md py-gutter-xs rounded-sm font-headline text-label-sm transition-colors duration-state-change ${
                      isSelected
                        ? 'bg-surface-container border border-primary text-primary'
                        : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={experimentRunning}
            onClick={handleRun}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-sm bg-primary text-on-primary font-headline text-label-lg hover:bg-primary-container disabled:opacity-60 transition-colors duration-state-change whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              science
            </span>
            <span>{experimentRunning ? 'Running Batch...' : 'Run Experiment'}</span>
          </button>
        </div>

        {/* Experiment Progress Bar */}
        <div className="bg-surface-container-lowest border border-outline-variant rounded-sm p-gutter-md flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="font-headline text-label-sm text-on-surface">
              Experiment Progress: Batch {experimentProgress.batchId}
            </span>
            <span className="font-mono text-mono-sm text-primary tabular-nums">
              {experimentProgress.completed} / {experimentProgress.total} runs complete ({progressPct}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-sm bg-surface-container overflow-hidden">
            <div
              className="h-2 bg-primary transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Lab Workspace: Protocol Config (4 cols) + Results & Charts (8 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left: Hypothesis & Parameters (4 cols) */}
        <article className="lg:col-span-4 bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <header className="border-b border-outline-variant pb-gutter-sm">
            <h2 className="font-headline text-headline-sm text-on-surface">Experimental Design</h2>
          </header>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-label-lg text-on-surface">Experiment Name</span>
            <input
              type="text"
              value={experimentConfig.name}
              onChange={(e) =>
                setExperimentConfig((prev) => ({ ...prev, name: e.target.value }))
              }
              className="w-full px-gutter-md py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-label-lg text-on-surface">Research Question</span>
            <textarea
              rows={2}
              value={experimentConfig.researchQuestion}
              onChange={(e) =>
                setExperimentConfig((prev) => ({ ...prev, researchQuestion: e.target.value }))
              }
              className="w-full px-gutter-md py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-label-lg text-on-surface">Hypothesis</span>
            <textarea
              rows={2}
              value={experimentConfig.hypothesis}
              onChange={(e) =>
                setExperimentConfig((prev) => ({ ...prev, hypothesis: e.target.value }))
              }
              className="w-full px-gutter-md py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-headline text-label-sm text-on-surface-variant">
                Sweep Points
              </span>
              <input
                type="number"
                readOnly
                value={parseSweepNumbers(experimentConfig.sweepValues).length}
                className="w-full px-gutter-sm py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface-variant font-mono text-mono-md focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-headline text-label-sm text-on-surface-variant">
                Base Random Seed
              </span>
              <input
                type="number"
                value={experimentConfig.baseSeed}
                onChange={(e) =>
                  setExperimentConfig((prev) => ({
                    ...prev,
                    baseSeed: Number(e.target.value) || 0,
                  }))
                }
                className="w-full px-gutter-sm py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-headline text-label-sm text-on-surface-variant">
                {sweepLabel}
              </span>
              <input
                type="text"
                value={experimentConfig.sweepValues}
                onChange={(e) =>
                  setExperimentConfig((prev) => ({ ...prev, sweepValues: e.target.value }))
                }
                className="w-full px-gutter-sm py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-headline text-label-sm text-on-surface-variant">
                Ticks per Run
              </span>
              <input
                type="number"
                value={experimentConfig.ticksPerRun}
                onChange={(e) =>
                  setExperimentConfig((prev) => ({
                    ...prev,
                    ticksPerRun: Number(e.target.value) || 0,
                  }))
                }
                className="w-full px-gutter-sm py-gutter-sm rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>

          {validationError && (
            <p role="alert" className="font-body text-body-sm text-error">
              {validationError}
            </p>
          )}
        </article>

        {/* Right: Comparison Charts, Results Table & Observations (8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
          {/* Comparison Chart */}
          <article className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between flex-wrap gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Comparison Chart — {experimentResult.name}
                </h2>
                <span className="font-body text-body-sm text-on-surface-variant">
                  Mean bid-ask spread (bps, emerald) & price volatility σ (ice blue) across{' '}
                  {experimentResult.totalRuns} configurations
                </span>
              </div>
              <span className="font-mono text-mono-sm text-secondary">
                Batch {experimentResult.batchId}
              </span>
            </header>

            <div className="bg-surface-container-lowest border border-outline-variant rounded-sm p-gutter-md">
              {chartSvg && (
                <svg
                  viewBox="0 0 640 190"
                  className="w-full h-48"
                  role="img"
                  aria-label="Experiment comparison chart"
                >
                  <line x1="48" y1="26" x2="610" y2="26" stroke="#2C303B" strokeDasharray="3 3" />
                  <line x1="48" y1="81" x2="610" y2="81" stroke="#2C303B" strokeDasharray="3 3" />
                  <line x1="48" y1="136" x2="610" y2="136" stroke="#2C303B" strokeDasharray="3 3" />
                  <text
                    x="42"
                    y="30"
                    fill="#A8ABB9"
                    fontFamily="Source Code Pro, monospace"
                    fontSize="10"
                    textAnchor="end"
                  >
                    {chartSvg.yLabels[0]}
                  </text>
                  <text
                    x="42"
                    y="85"
                    fill="#A8ABB9"
                    fontFamily="Source Code Pro, monospace"
                    fontSize="10"
                    textAnchor="end"
                  >
                    {chartSvg.yLabels[1]}
                  </text>
                  <text
                    x="42"
                    y="140"
                    fill="#A8ABB9"
                    fontFamily="Source Code Pro, monospace"
                    fontSize="10"
                    textAnchor="end"
                  >
                    {chartSvg.yLabels[2]}
                  </text>

                  <path d={chartSvg.spreadPath} fill="none" stroke="#4EDEA3" strokeWidth="2.5" />
                  <path
                    d={chartSvg.volPath}
                    fill="none"
                    stroke="#7BD0FF"
                    strokeWidth="1.75"
                    strokeDasharray="4 3"
                  />

                  {chartSvg.points.map((pt, idx) => (
                    <g key={idx}>
                      <circle cx={pt.x} cy={pt.ySpread} r="4" fill="#4EDEA3" />
                      <text
                        x={pt.x}
                        y="170"
                        fill="#A8ABB9"
                        fontFamily="Source Code Pro, monospace"
                        fontSize="10"
                        textAnchor="middle"
                      >
                        {pt.label}
                      </text>
                    </g>
                  ))}
                </svg>
              )}
            </div>
          </article>

          {/* Results Table */}
          <div className="w-full overflow-x-auto bg-surface-container-low border border-outline-variant rounded">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container">
                  <th scope="col" className="px-gutter-md py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                    Config
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                    Mean Spread
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                    Volatility σ
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                    Fill Rate
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                    Match Latency
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {experimentResult.rows.map((row) => (
                  <tr
                    key={row.configLabel}
                    className="hover:bg-surface-container transition-colors duration-state-change"
                  >
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface">
                      {row.configLabel}
                    </td>
                    <td
                      className={`px-gutter-md py-gutter-sm font-mono text-mono-md tabular-nums text-right ${
                        row.meanSpreadBps > 10 ? 'text-tertiary' : 'text-primary'
                      }`}
                    >
                      {row.meanSpreadBps.toFixed(1)} bps
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums text-right">
                      {row.volatilityPct.toFixed(2)}%
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums text-right">
                      {row.fillRatePct.toFixed(1)}%
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface-variant tabular-nums text-right">
                      {row.matchLatencyMs.toFixed(2)} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Observations & Conclusions */}
          <article className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm">
            <header className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-headline-sm text-on-surface">
                Observations & Conclusions
              </h2>
              <span className={`font-headline text-label-sm ${statusBadgeColor}`}>
                HYPOTHESIS {experimentResult.hypothesisSupported}
              </span>
            </header>
            <p className="font-body text-body-md text-on-surface-variant">
              {experimentResult.summaryText}
            </p>
          </article>
        </div>
      </section>
    </div>
  );
};
