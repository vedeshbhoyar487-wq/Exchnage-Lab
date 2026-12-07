import React, { useEffect, useRef, useState } from 'react';
import { useExchange } from '../context/ExchangeContext';
import { ScreenId } from '../types/exchange';

const SCREEN_TITLES: Record<ScreenId, string> = {
  overview: 'Overview',
  'order-book': 'Order Book',
  'market-simulator': 'Market Simulator',
  'trading-agents': 'Trading Agents',
  'experiment-studio': 'Experiment Studio',
  'analytics-reports': 'Analytics & Reports',
  settings: 'Settings',
};

interface TopBarProps {
  onToggleMobileNav: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onToggleMobileNav }) => {
  const {
    activeScreen,
    setActiveScreen,
    status,
    tick,
    config,
    notifications,
    markAllNotificationsRead,
  } = useExchange();

  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const statusColor =
    status === 'RUNNING'
      ? 'text-primary'
      : status === 'PAUSED'
        ? 'text-warning'
        : status === 'COMPLETED'
          ? 'text-secondary'
          : 'text-tertiary';

  const dotColor =
    status === 'RUNNING'
      ? 'bg-primary'
      : status === 'PAUSED'
        ? 'bg-warning'
        : status === 'COMPLETED'
          ? 'bg-secondary'
          : 'bg-tertiary';

  return (
    <header className="h-14 shrink-0 bg-surface-container-low border-b border-outline-variant px-gutter-lg lg:px-gutter-xl flex items-center justify-between gap-gutter-md lg:gap-gutter-lg relative z-30">
      <div className="flex items-center gap-gutter-md min-w-0">
        <button
          type="button"
          onClick={onToggleMobileNav}
          aria-label="Toggle navigation"
          className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-sm bg-surface-container border border-outline-variant text-on-surface hover:bg-surface-container-high shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            menu
          </span>
        </button>
        <h1 className="font-headline text-headline-md text-on-surface truncate">
          {SCREEN_TITLES[activeScreen]}
        </h1>
        <span
          role="status"
          className="hidden sm:inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-surface-container border border-outline-variant text-secondary font-headline text-label-sm whitespace-nowrap shrink-0"
        >
          SIMULATED DATA
        </span>
      </div>

      <div className="flex items-center gap-gutter-md lg:gap-gutter-lg shrink-0">
        {/* Simulation Status */}
        <button
          type="button"
          onClick={() => setActiveScreen('market-simulator')}
          title="Open Market Simulator controls"
          className="hidden md:flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-sm bg-surface-container-lowest border border-outline-variant hover:border-outline transition-colors duration-state-change"
        >
          <span
            role="status"
            aria-label={`Simulation ${status.toLowerCase()}`}
            className={`inline-block w-2 h-2 rounded-full ${dotColor}`}
          />
          <span className={`font-headline text-label-sm ${statusColor}`}>{status}</span>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            Tick {tick.toLocaleString()} / {config.durationTicks.toLocaleString()}
          </span>
        </button>

        {/* Market Session Indicator */}
        <div className="hidden sm:flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm bg-surface-container border border-outline-variant">
          <span
            className="material-symbols-outlined text-[16px] text-on-surface-variant"
            aria-hidden="true"
          >
            schedule
          </span>
          <span className="font-mono text-mono-sm text-on-surface whitespace-nowrap">
            EXL-SIM · CONTINUOUS
          </span>
        </div>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            aria-label="Notifications"
            onClick={() => setNotifOpen((o) => !o)}
            className="relative inline-flex items-center justify-center w-8 h-8 rounded-sm bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              notifications
            </span>
            {unreadCount > 0 && (
              <span
                className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-secondary"
                aria-hidden="true"
              />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-surface-container-low border border-outline-variant rounded shadow-xl p-gutter-md flex flex-col gap-gutter-sm z-40">
              <div className="flex items-center justify-between pb-gutter-xs border-b border-outline-variant">
                <span className="font-headline text-label-lg text-on-surface">
                  Telemetry Alerts ({unreadCount} unread)
                </span>
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="font-headline text-label-sm text-secondary hover:underline"
                >
                  Mark all read
                </button>
              </div>
              <div className="flex flex-col gap-gutter-xs max-h-64 overflow-y-auto">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-gutter-sm rounded-sm border ${
                      n.read
                        ? 'bg-surface-container-lowest border-outline-variant/60'
                        : 'bg-surface-container border-outline-variant'
                    } flex flex-col gap-0.5`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-headline text-label-sm text-on-surface">{n.title}</span>
                      <span className="font-mono text-mono-sm text-on-surface-variant shrink-0">
                        {n.time}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-on-surface-variant">{n.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <button
          type="button"
          onClick={() => setActiveScreen('settings')}
          className="flex items-center gap-gutter-sm pl-gutter-md border-l border-outline-variant text-left hover:opacity-90 transition-opacity"
        >
          <div className="w-8 h-8 rounded-sm bg-secondary-container text-on-secondary-container flex items-center justify-center font-headline text-label-sm shrink-0">
            EV
          </div>
          <div className="hidden xl:flex flex-col">
            <span className="font-headline text-label-lg text-on-surface leading-tight">
              Dr. Elena Vance
            </span>
            <span className="font-body text-body-sm text-on-surface-variant leading-tight">
              Quant Researcher
            </span>
          </div>
        </button>
      </div>
    </header>
  );
};
