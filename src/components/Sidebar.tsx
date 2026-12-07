import React from 'react';
import { useExchange } from '../context/ExchangeContext';
import { ScreenId } from '../types/exchange';

interface NavItem {
  id: ScreenId;
  label: string;
  icon: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: 'dashboard' },
  { id: 'order-book', label: 'Order Book', icon: 'candlestick_chart' },
  { id: 'market-simulator', label: 'Market Simulator', icon: 'tune' },
  { id: 'trading-agents', label: 'Trading Agents', icon: 'smart_toy' },
  { id: 'experiment-studio', label: 'Experiment Studio', icon: 'science' },
  { id: 'analytics-reports', label: 'Analytics & Reports', icon: 'analytics' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const { activeScreen, setActiveScreen, config, status } = useExchange();

  const handleNav = (id: ScreenId) => {
    setActiveScreen(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col justify-between h-full">
      <div className="flex flex-col">
        {/* Brand Header */}
        <div className="h-14 px-gutter-lg border-b border-outline-variant flex items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={() => handleNav('overview')}
            className="flex items-center gap-gutter-md text-left min-w-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded-sm"
          >
            <div className="w-8 h-8 rounded-sm bg-surface-container border border-outline-variant flex items-center justify-center shrink-0">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 17L9 11L13 14L20 6"
                  stroke="#4EDEA3"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M16 6H20V10"
                  stroke="#4EDEA3"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M4 20H20"
                  stroke="#7BD0FF"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-headline-sm text-on-surface leading-tight truncate">
                ExchangeLab
              </span>
              <span className="font-headline text-label-sm text-on-surface-variant truncate">
                QUANT RESEARCH
              </span>
            </div>
          </button>

          {mobileOpen && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-sm bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                close
              </span>
            </button>
          )}
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Primary navigation" className="p-gutter-md flex flex-col gap-gutter-xs">
          {NAV_ITEMS.map((item) => {
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full text-left flex items-center gap-gutter-md px-gutter-md py-gutter-sm rounded-sm font-headline text-label-lg transition-colors duration-state-change whitespace-nowrap ${
                  isActive
                    ? 'bg-surface-container border border-outline-variant text-primary'
                    : 'border border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
                }`}
              >
                <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Footer */}
      <div className="p-gutter-md border-t border-outline-variant flex flex-col gap-gutter-sm">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-sm p-gutter-md flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="font-headline text-label-sm text-secondary">SIMULATED SANDBOX</span>
            <span
              className={`inline-block w-2 h-2 rounded-full ${
                status === 'RUNNING'
                  ? 'bg-primary'
                  : status === 'PAUSED'
                    ? 'bg-warning'
                    : 'bg-tertiary'
              }`}
              aria-hidden="true"
            />
          </div>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            Engine v2.4.1 · Seed #{config.seed}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="w-60 shrink-0 min-h-screen bg-surface-container-low border-r border-outline-variant hidden lg:flex flex-col">
        {navContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] h-full bg-surface-container-low border-r border-outline-variant flex flex-col z-10">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
