import React, { useMemo, useState } from 'react';
import { useExchange } from '../context/ExchangeContext';
import { HistoricalReport } from '../types/exchange';

export const AnalyticsReportsScreen: React.FC = () => {
  const {
    config,
    aggregatePnl,
    volatilityPct,
    maxDrawdownPct,
    avgLatencyMs,
    orderBook,
    priceHistory,
    trades,
    agents,
    reports,
    archiveCurrentSessionReport,
  } = useExchange();

  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const selectedReport: HistoricalReport | null = useMemo(
    () => reports.find((r) => r.id === selectedReportId) ?? null,
    [reports, selectedReportId]
  );

  const displayPnl = selectedReport ? selectedReport.netPnl : aggregatePnl;
  const displayVol = selectedReport ? selectedReport.volatilityPct : volatilityPct;
  const displayDrawdown = selectedReport ? selectedReport.maxDrawdownPct : maxDrawdownPct;
  const displayLatency = selectedReport ? selectedReport.avgLatencyMs : avgLatencyMs;
  const displayMeanSpread = selectedReport ? selectedReport.meanSpreadBps : orderBook.spreadBps;
  const displaySeed = selectedReport ? selectedReport.seed : config.seed;

  const pnlSeries = useMemo(() => {
    if (selectedReport) return selectedReport.pnlSeries;
    const vals = priceHistory.slice(-24).map((p) => p.aggregatePnl);
    return vals.length >= 2 ? vals : [0, aggregatePnl];
  }, [selectedReport, priceHistory, aggregatePnl]);

  const spreadSeries = useMemo(() => {
    if (selectedReport) return selectedReport.spreadSeries;
    const vals = priceHistory.slice(-24).map((p) => p.spreadBps);
    return vals.length >= 2 ? vals : [orderBook.spreadBps, orderBook.spreadBps];
  }, [selectedReport, priceHistory, orderBook.spreadBps]);

  const pnlSvg = useMemo(() => {
    const minV = Math.min(0, ...pnlSeries);
    const maxV = Math.max(1000, ...pnlSeries);
    const span = Math.max(500, maxV - minV);
    const toX = (i: number) =>
      48 + (i / Math.max(1, pnlSeries.length - 1)) * 468;
    const toY = (v: number) => 145 - ((v - minV) / span) * 115;
    const path = pnlSeries
      .map((v, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`)
      .join(' ');
    const formatK = (v: number) =>
      `${v >= 0 ? '+' : '-'}$${(Math.abs(v) / 1000).toFixed(1)}k`;
    return {
      path,
      labels: [formatK(maxV), formatK((maxV + minV) / 2), formatK(minV)],
    };
  }, [pnlSeries]);

  const spreadSvg = useMemo(() => {
    const maxS = Math.max(8, ...spreadSeries) * 1.1;
    const toX = (i: number) =>
      48 + (i / Math.max(1, spreadSeries.length - 1)) * 468;
    const toY = (v: number) => 145 - (v / Math.max(1, maxS)) * 115;
    const path = spreadSeries
      .map((v, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`)
      .join(' ');
    return {
      path,
      labels: [maxS.toFixed(1), (maxS / 2).toFixed(1), '0.0'],
    };
  }, [spreadSeries]);

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const header = 'TradeID,Tick,Timestamp,Side,Aggressor,Price,Quantity,MatchLatencyMs';
    const rows = trades.map(
      (t) =>
        `${t.id},${t.tick},${t.timestamp},${t.side},${t.aggressorAgentName},${t.price.toFixed(2)},${t.quantity},${t.matchLatencyMs}`
    );
    triggerDownload(
      `exchangelab_trades_seed_${displaySeed}.csv`,
      [header, ...rows].join('\n'),
      'text/csv;charset=utf-8;'
    );
    setExportNotice(`Exported ${trades.length} simulated trades to CSV.`);
  };

  const handleExportJson = () => {
    const payload = {
      disclaimer: 'SIMULATED RESEARCH DATA - EDUCATIONAL SANDBOX',
      seed: displaySeed,
      config,
      summary: {
        netSimulatedPnl: displayPnl,
        volatilityPct: displayVol,
        maxDrawdownPct: displayDrawdown,
        avgLatencyMs: displayLatency,
        meanSpreadBps: displayMeanSpread,
      },
      agents: agents.map((a) => ({
        name: a.name,
        type: a.type,
        ordersSubmitted: a.ordersSubmitted,
        executedTrades: a.executedTrades,
        volumeShares: a.volumeShares,
        pnl: a.pnl,
        sharpe: a.sharpe,
      })),
      recentTrades: trades.slice(0, 50),
    };
    triggerDownload(
      `exchangelab_report_seed_${displaySeed}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    setExportNotice('Exported quantitative research report JSON.');
  };

  const handleSnapshot = () => {
    const rep = archiveCurrentSessionReport();
    setSelectedReportId(rep.id);
    setExportNotice(`Archived snapshot ${rep.id} to Historical Simulation Reports.`);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Report Header & Export Controls */}
      <section className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Post-Simulation Quantitative Report —{' '}
              {selectedReport ? selectedReport.id : 'Live Session'}
            </h2>
            {selectedReport && (
              <button
                type="button"
                onClick={() => setSelectedReportId(null)}
                className="px-gutter-sm py-0.5 rounded-sm bg-surface-container border border-secondary text-secondary font-headline text-label-sm hover:bg-secondary/10"
              >
                Return to Live Session
              </button>
            )}
          </div>
          <span className="font-body text-body-sm text-on-surface-variant">
            All metrics reflect simulated matching engine telemetry (Seed #{displaySeed}).
            {exportNotice ? ` · ${exportNotice}` : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleSnapshot}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-surface-container border border-outline-variant text-on-surface font-headline text-label-lg hover:bg-surface-container-high transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              bookmark_add
            </span>
            <span>Save Snapshot</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-surface-container border border-outline-variant text-on-surface font-headline text-label-lg hover:bg-surface-container-high transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              download
            </span>
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-primary text-on-primary font-headline text-label-lg hover:bg-primary-container transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              description
            </span>
            <span>Export Research JSON</span>
          </button>
        </div>
      </section>

      {/* Key Analytics KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-lg items-stretch">
        <article className="h-full bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-headline text-label-lg text-on-surface-variant">
            Net Simulated PnL
          </span>
          <span
            className={`font-mono text-kpi-lg tabular-nums ${
              displayPnl >= 0 ? 'text-primary' : 'text-tertiary'
            }`}
          >
            {displayPnl >= 0 ? '+' : '-'}$
            {Math.abs(displayPnl).toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </span>
          <span className="font-body text-body-sm text-on-surface-variant">
            Aggregate across active cohorts
          </span>
        </article>

        <article className="h-full bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-headline text-label-lg text-on-surface-variant">
            Market Volatility (σ)
          </span>
          <span className="font-mono text-kpi-lg text-on-surface tabular-nums">
            {displayVol.toFixed(2)}%
          </span>
          <span className="font-body text-body-sm text-on-surface-variant">
            Annualized tick return std dev
          </span>
        </article>

        <article className="h-full bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-headline text-label-lg text-on-surface-variant">
            Maximum Drawdown
          </span>
          <span className="font-mono text-kpi-lg text-tertiary tabular-nums">
            {displayDrawdown.toFixed(2)}%
          </span>
          <span className="font-body text-body-sm text-on-surface-variant">
            Peak-to-trough simulated equity
          </span>
        </article>

        <article className="h-full bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-headline text-label-lg text-on-surface-variant">
            Execution Latency
          </span>
          <span className="font-mono text-kpi-lg text-secondary tabular-nums">
            {displayLatency.toFixed(2)} ms
          </span>
          <span className="font-body text-body-sm text-on-surface-variant">
            FIFO matching · 0 dropped orders
          </span>
        </article>
      </section>

      {/* Dual Charts: PnL Curve & Bid-Ask Spread History */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
        <article className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Cumulative Profit & Loss (Simulated)
            </h2>
            <span className="font-mono text-mono-sm text-primary tabular-nums">
              {displayPnl >= 0 ? '+' : '-'}$
              {Math.abs(displayPnl).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </header>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-sm p-gutter-md">
            <svg
              viewBox="0 0 540 180"
              className="w-full h-44"
              role="img"
              aria-label="Cumulative profit and loss chart"
            >
              <line x1="48" y1="30" x2="520" y2="30" stroke="#2C303B" strokeDasharray="3 3" />
              <line x1="48" y1="88" x2="520" y2="88" stroke="#2C303B" strokeDasharray="3 3" />
              <line x1="48" y1="145" x2="520" y2="145" stroke="#5A5E6A" />
              <text
                x="42"
                y="34"
                fill="#A8ABB9"
                fontFamily="Source Code Pro, monospace"
                fontSize="10"
                textAnchor="end"
              >
                {pnlSvg.labels[0]}
              </text>
              <text
                x="42"
                y="92"
                fill="#A8ABB9"
                fontFamily="Source Code Pro, monospace"
                fontSize="10"
                textAnchor="end"
              >
                {pnlSvg.labels[1]}
              </text>
              <text
                x="42"
                y="149"
                fill="#A8ABB9"
                fontFamily="Source Code Pro, monospace"
                fontSize="10"
                textAnchor="end"
              >
                {pnlSvg.labels[2]}
              </text>
              <path d={pnlSvg.path} fill="none" stroke="#4EDEA3" strokeWidth="2.2" />
            </svg>
          </div>
        </article>

        <article className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Bid-Ask Spread History (bps)
            </h2>
            <span className="font-mono text-mono-sm text-secondary tabular-nums">
              Current: {displayMeanSpread.toFixed(1)} bps
            </span>
          </header>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-sm p-gutter-md">
            <svg
              viewBox="0 0 540 180"
              className="w-full h-44"
              role="img"
              aria-label="Bid-ask spread history chart"
            >
              <line x1="48" y1="30" x2="520" y2="30" stroke="#2C303B" strokeDasharray="3 3" />
              <line x1="48" y1="88" x2="520" y2="88" stroke="#2C303B" strokeDasharray="3 3" />
              <line x1="48" y1="145" x2="520" y2="145" stroke="#5A5E6A" />
              <text
                x="42"
                y="34"
                fill="#A8ABB9"
                fontFamily="Source Code Pro, monospace"
                fontSize="10"
                textAnchor="end"
              >
                {spreadSvg.labels[0]}
              </text>
              <text
                x="42"
                y="92"
                fill="#A8ABB9"
                fontFamily="Source Code Pro, monospace"
                fontSize="10"
                textAnchor="end"
              >
                {spreadSvg.labels[1]}
              </text>
              <text
                x="42"
                y="149"
                fill="#A8ABB9"
                fontFamily="Source Code Pro, monospace"
                fontSize="10"
                textAnchor="end"
              >
                {spreadSvg.labels[2]}
              </text>
              <path d={spreadSvg.path} fill="none" stroke="#7BD0FF" strokeWidth="2" />
            </svg>
          </div>
        </article>
      </section>

      {/* Historical Simulation Reports Table */}
      <section className="flex flex-col gap-gutter-sm">
        <header className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-on-surface">
            Historical Simulation Reports
          </h2>
          <span className="font-body text-body-sm text-on-surface-variant">
            Click a row to inspect archived telemetry
          </span>
        </header>

        <div className="w-full overflow-x-auto bg-surface-container-low border border-outline-variant rounded">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container">
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                  Report ID
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                  Scenario / Experiment
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                  Seed
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                  Trades
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                  Max Drawdown
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                  Avg Latency
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {reports.map((rep) => {
                const isSelected = selectedReportId === rep.id;
                return (
                  <tr
                    key={rep.id}
                    onClick={() => setSelectedReportId(isSelected ? null : rep.id)}
                    className={`cursor-pointer transition-colors duration-state-change ${
                      isSelected ? 'bg-surface-container' : 'hover:bg-surface-container'
                    }`}
                  >
                    <td className="px-gutter-lg py-gutter-sm font-mono text-mono-md text-on-surface">
                      {rep.id}
                    </td>
                    <td className="px-gutter-lg py-gutter-sm font-body text-body-md text-on-surface">
                      {rep.scenario}
                    </td>
                    <td className="px-gutter-lg py-gutter-sm font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      #{rep.seed}
                    </td>
                    <td className="px-gutter-lg py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums text-right">
                      {rep.trades.toLocaleString()}
                    </td>
                    <td className="px-gutter-lg py-gutter-sm font-mono text-mono-md text-tertiary tabular-nums text-right">
                      {rep.maxDrawdownPct.toFixed(2)}%
                    </td>
                    <td className="px-gutter-lg py-gutter-sm font-mono text-mono-md text-secondary tabular-nums text-right">
                      {rep.avgLatencyMs.toFixed(2)} ms
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
