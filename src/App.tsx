/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ExchangeProvider, useExchange } from './context/ExchangeContext';
import { AnalyticsReportsScreen } from './screens/AnalyticsReportsScreen';
import { ExperimentStudioScreen } from './screens/ExperimentStudioScreen';
import { MarketSimulatorScreen } from './screens/MarketSimulatorScreen';
import { OrderBookScreen } from './screens/OrderBookScreen';
import { OverviewScreen } from './screens/OverviewScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TradingAgentsScreen } from './screens/TradingAgentsScreen';

const WorkspaceShell: React.FC = () => {
  const { activeScreen } = useExchange();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const renderScreen = () => {
    switch (activeScreen) {
      case 'overview':
        return <OverviewScreen />;
      case 'order-book':
        return <OrderBookScreen />;
      case 'market-simulator':
        return <MarketSimulatorScreen />;
      case 'trading-agents':
        return <TradingAgentsScreen />;
      case 'experiment-studio':
        return <ExperimentStudioScreen />;
      case 'analytics-reports':
        return <AnalyticsReportsScreen />;
      case 'settings':
        return <SettingsScreen />;
      default:
        return <OverviewScreen />;
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex">
      <Sidebar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <TopBar onToggleMobileNav={() => setMobileNavOpen((prev) => !prev)} />
        <main className="flex-1 p-gutter-lg lg:p-gutter-xl flex flex-col">{renderScreen()}</main>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ExchangeProvider>
      <WorkspaceShell />
    </ExchangeProvider>
  );
}
