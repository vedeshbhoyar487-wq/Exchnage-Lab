export type ScreenId =
  | 'overview'
  | 'order-book'
  | 'market-simulator'
  | 'trading-agents'
  | 'experiment-studio'
  | 'analytics-reports'
  | 'settings';

export type OrderSide = 'BUY' | 'SELL';
export type OrderType = 'LIMIT' | 'MARKET';
export type OrderStatus = 'OPEN' | 'PARTIAL' | 'FILLED' | 'CANCELLED';

export type AgentType = 'RANDOM' | 'MARKET_MAKER' | 'MOMENTUM';

export type MarketCondition =
  | 'Normal Liquidity Regime'
  | 'High Volatility (3.5x Arrival Variance)'
  | 'Liquidity Crunch (Zero MMs)'
  | 'Momentum Breakout Shock';

export type SimulationStatus = 'IDLE' | 'RUNNING' | 'PAUSED' | 'STOPPED' | 'COMPLETED';

export interface LimitOrder {
  id: string;
  side: OrderSide;
  type: OrderType;
  price: number;
  quantity: number;
  remainingQuantity: number;
  filledQuantity: number;
  status: OrderStatus;
  agentId: string;
  agentName: string;
  agentType: AgentType | 'MANUAL';
  tick: number;
  sequence: number;
  timestamp: string;
}

export interface TradeRecord {
  id: string;
  tick: number;
  timestamp: string;
  side: OrderSide; // Aggressor side
  price: number;
  quantity: number;
  buyOrderId: string;
  sellOrderId: string;
  buyerAgentId: string;
  sellerAgentId: string;
  aggressorAgentName: string;
  passiveAgentName: string;
  matchLatencyMs: number;
}

export interface PriceLevel {
  price: number;
  quantity: number;
  cumulativeDepth: number;
  orderCount: number;
  hasPartial: boolean;
  isTop: boolean;
  orders: LimitOrder[];
}

export interface OrderBookSnapshot {
  bids: PriceLevel[];
  asks: PriceLevel[];
  bestBid: number | null;
  bestBidSize: number;
  bestAsk: number | null;
  bestAskSize: number;
  spread: number;
  spreadBps: number;
  midpoint: number;
  totalBidVolume: number;
  totalAskVolume: number;
  imbalancePct: number; // +bid heavy, -ask heavy
}

export interface AgentStats {
  id: string;
  name: string;
  type: AgentType;
  instanceCount: number;
  active: boolean;
  description: string;
  ordersSubmitted: number;
  executedTrades: number;
  volumeShares: number;
  cash: number;
  inventory: number;
  pnl: number;
  sharpe: number;
  pnlHistory: number[];
}

export interface SimulationConfig {
  durationTicks: number;
  randomTraders: number;
  marketMakers: number;
  momentumTraders: number;
  initialPrice: number;
  seed: number;
  marketCondition: MarketCondition;
  tickSize: number;
  ticksPerSecond: number;
  maxOrderSize: number;
  priceCollarPct: number;
}

export interface PricePoint {
  tick: number;
  timeLabel: string;
  price: number;
  vwap: number;
  volume: number;
  side: OrderSide;
  spreadBps: number;
  aggregatePnl: number;
}

export type LogLevel = 'FILL' | 'QUOTE' | 'SELL' | 'BUY' | 'CANCEL' | 'INFO';

export interface LogEntry {
  id: string;
  tick: number;
  level: LogLevel;
  message: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
  severity: 'info' | 'warning' | 'success';
}

export type ExperimentPresetId =
  | 'mm-liquidity'
  | 'large-orders'
  | 'strategy-comparison'
  | 'engine-throughput';

export interface ExperimentConfig {
  presetId: ExperimentPresetId;
  name: string;
  researchQuestion: string;
  hypothesis: string;
  runs: number;
  baseSeed: number;
  sweepValues: string;
  ticksPerRun: number;
}

export interface ExperimentSweepRow {
  configLabel: string;
  paramValue: number;
  meanSpreadBps: number;
  volatilityPct: number;
  fillRatePct: number;
  matchLatencyMs: number;
  priceImpactBps: number;
  throughputOps: number;
  netPnl: number;
}

export interface ExperimentBatchResult {
  batchId: string;
  presetId: ExperimentPresetId;
  name: string;
  completedRuns: number;
  totalRuns: number;
  rows: ExperimentSweepRow[];
  hypothesisSupported: 'SUPPORTED' | 'INCONCLUSIVE' | 'REFUTED';
  summaryText: string;
  timestamp: string;
}

export interface HistoricalReport {
  id: string;
  scenario: string;
  seed: number;
  trades: number;
  volume: number;
  maxDrawdownPct: number;
  avgLatencyMs: number;
  netPnl: number;
  volatilityPct: number;
  meanSpreadBps: number;
  createdAt: string;
  pnlSeries: number[];
  spreadSeries: number[];
}
