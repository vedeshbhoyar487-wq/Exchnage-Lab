import React, { useState } from 'react';
import { useExchange } from '../context/ExchangeContext';

export const TradingAgentsScreen: React.FC = () => {
  const { agents, config, toggleAgentCohort } = useExchange();
  const [filterType, setFilterType] = useState<'ALL' | 'MARKET_MAKER' | 'MOMENTUM' | 'RANDOM'>(
    'ALL'
  );

  const filteredAgents =
    filterType === 'ALL' ? agents : agents.filter((a) => a.type === filterType);

  const getHeaderMeta = (type: string, count: number) => {
    if (type === 'RANDOM')
      return { label: `Random Trader · ${count} Agents`, color: 'text-on-surface-variant' };
    if (type === 'MARKET_MAKER')
      return { label: `Market Maker · ${count} Agents`, color: 'text-secondary' };
    return { label: `Momentum Trader · ${count} Agents`, color: 'text-warning' };
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Three Agent Type Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-stretch">
        {agents.map((ag) => {
          const meta = getHeaderMeta(ag.type, ag.instanceCount);
          return (
            <article
              key={ag.id}
              className="h-full bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-sm">
                <header className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex flex-col gap-gutter-xs">
                    <span className={`font-headline text-label-sm uppercase ${meta.color}`}>
                      {meta.label}
                    </span>
                    <h2 className="font-headline text-headline-sm text-on-surface">{ag.name}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleAgentCohort(ag.id)}
                    title={ag.active ? 'Click to pause cohort' : 'Click to resume cohort'}
                    className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm bg-surface-container border font-headline text-label-sm transition-colors ${
                      ag.active
                        ? 'border-primary text-primary hover:bg-primary/10'
                        : 'border-outline-variant text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {ag.active ? 'ACTIVE' : 'PAUSED'}
                  </button>
                </header>
                <p className="font-body text-body-sm text-on-surface-variant">{ag.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-gutter-sm bg-surface-container-lowest border border-outline-variant rounded-sm p-gutter-md">
                <div className="flex flex-col">
                  <span className="font-headline text-label-sm text-on-surface-variant">Orders</span>
                  <span className="font-mono text-mono-md text-on-surface tabular-nums">
                    {ag.ordersSubmitted.toLocaleString()}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="font-headline text-label-sm text-on-surface-variant">
                    Executed Trades
                  </span>
                  <span className="font-mono text-mono-md text-on-surface tabular-nums">
                    {ag.executedTrades.toLocaleString()}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="font-headline text-label-sm text-on-surface-variant">
                    Simulated PnL
                  </span>
                  <span
                    className={`font-mono text-mono-md tabular-nums ${
                      ag.pnl >= 0 ? 'text-primary' : 'text-tertiary'
                    }`}
                  >
                    {ag.pnl >= 0 ? '+' : '-'}$
                    {Math.abs(ag.pnl).toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="font-headline text-label-sm text-on-surface-variant">Volume</span>
                  <span className="font-mono text-mono-md text-on-surface tabular-nums">
                    {ag.volumeShares.toLocaleString()} sh
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Agent Comparison Section */}
      <section className="flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-md flex-wrap">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Agent Performance Comparison (Simulated)
            </h2>
            <div className="flex items-center gap-gutter-xs bg-surface-container-low border border-outline-variant rounded-sm p-0.5">
              {(
                [
                  { id: 'ALL', label: 'All Cohorts' },
                  { id: 'MARKET_MAKER', label: 'Market Maker' },
                  { id: 'MOMENTUM', label: 'Momentum' },
                  { id: 'RANDOM', label: 'Random' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id)}
                  className={`px-gutter-sm py-1 rounded-sm font-headline text-label-sm transition-colors ${
                    filterType === tab.id
                      ? 'bg-surface-container text-on-surface'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            Session Seed #{config.seed}
          </span>
        </header>

        <div className="w-full overflow-x-auto bg-surface-container-low border border-outline-variant rounded">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container">
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                  Agent Cohort
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                  Type
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                  Orders
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                  Fill Rate
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                  Inventory
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                  Volume
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                  Sharpe (Sim)
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                  Net PnL
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {[...filteredAgents]
                .sort((a, b) => b.pnl - a.pnl)
                .map((ag) => {
                  const fillRate =
                    ag.ordersSubmitted > 0
                      ? Math.min(100, (ag.executedTrades / ag.ordersSubmitted) * 100)
                      : 0;
                  const typeLabel =
                    ag.type === 'MARKET_MAKER'
                      ? 'Market Maker'
                      : ag.type === 'MOMENTUM'
                        ? 'Momentum Trader'
                        : 'Random Trader';
                  const typeColor =
                    ag.type === 'MARKET_MAKER'
                      ? 'text-secondary'
                      : ag.type === 'MOMENTUM'
                        ? 'text-warning'
                        : 'text-on-surface-variant';
                  return (
                    <tr
                      key={ag.id}
                      className="hover:bg-surface-container transition-colors duration-state-change"
                    >
                      <td className="px-gutter-lg py-gutter-sm font-headline text-label-lg text-on-surface">
                        {ag.name}
                      </td>
                      <td className={`px-gutter-lg py-gutter-sm font-body text-body-md ${typeColor}`}>
                        {typeLabel}
                      </td>
                      <td className="px-gutter-lg py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums text-right">
                        {ag.ordersSubmitted.toLocaleString()}
                      </td>
                      <td className="px-gutter-lg py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums text-right">
                        {fillRate.toFixed(1)}%
                      </td>
                      <td className="px-gutter-lg py-gutter-sm font-mono text-mono-md text-on-surface-variant tabular-nums text-right">
                        {ag.inventory >= 0 ? '+' : ''}
                        {ag.inventory.toLocaleString()} sh
                      </td>
                      <td className="px-gutter-lg py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums text-right">
                        {ag.volumeShares.toLocaleString()}
                      </td>
                      <td
                        className={`px-gutter-lg py-gutter-sm font-mono text-mono-md tabular-nums text-right ${
                          ag.sharpe >= 0 ? 'text-primary' : 'text-tertiary'
                        }`}
                      >
                        {ag.sharpe.toFixed(2)}
                      </td>
                      <td
                        className={`px-gutter-lg py-gutter-sm font-mono text-mono-md tabular-nums text-right ${
                          ag.pnl >= 0 ? 'text-primary' : 'text-tertiary'
                        }`}
                      >
                        {ag.pnl >= 0 ? '+' : '-'}$
                        {Math.abs(ag.pnl).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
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
