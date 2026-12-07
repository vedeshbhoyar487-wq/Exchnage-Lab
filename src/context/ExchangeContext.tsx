import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  AgentSimulationDriver,
  createInitialAgents,
  formatSimClock,
} from '../engine/agentStrategies';
import {
  EXPERIMENT_PRESETS,
  evaluateExperimentResult,
  parseSweepNumbers,
  runSingleSweepPoint,
} from '../engine/experimentRunner';
import { LimitOrderBookEngine } from '../engine/matchingEngine';
import { SeededRng, createRng } from '../engine/prng';
import {
  AgentStats,
  ExperimentBatchResult,
  ExperimentConfig,
  ExperimentPresetId,
  HistoricalReport,
  LimitOrder,
  LogEntry,
  NotificationItem,
  OrderBookSnapshot,
  OrderSide,
  OrderType,
  PricePoint,
  ScreenId,
  SimulationConfig,
  SimulationStatus,
  TradeRecord,
} from '../types/exchange';

export const DEFAULT_CONFIG: SimulationConfig = {
  durationTicks: 25000,
  randomTraders: 40,
  marketMakers: 6,
  momentumTraders: 12,
  initialPrice: 140.0,
  seed: 409281,
  marketCondition: 'Normal Liquidity Regime',
  tickSize: 0.01,
  ticksPerSecond: 3,
  maxOrderSize: 5000,
  priceCollarPct: 15,
};

const INITIAL_EXPERIMENT_RESULT: ExperimentBatchResult = {
  batchId: 'EXP-042',
  presetId: 'mm-liquidity',
  name: 'Effect of market makers on liquidity',
  completedRuns: 5,
  totalRuns: 5,
  rows: [
    {
      configLabel: '0 Market Makers (Baseline)',
      paramValue: 0,
      meanSpreadBps: 17.4,
      volatilityPct: 3.42,
      fillRatePct: 38.1,
      matchLatencyMs: 0.28,
      priceImpactBps: 14.8,
      throughputOps: 4210,
      netPnl: -1820,
    },
    {
      configLabel: '2 Market Makers',
      paramValue: 2,
      meanSpreadBps: 8.9,
      volatilityPct: 2.48,
      fillRatePct: 58.6,
      matchLatencyMs: 0.34,
      priceImpactBps: 7.6,
      throughputOps: 5420,
      netPnl: 6410,
    },
    {
      configLabel: '4 Market Makers',
      paramValue: 4,
      meanSpreadBps: 4.6,
      volatilityPct: 1.96,
      fillRatePct: 76.4,
      matchLatencyMs: 0.39,
      priceImpactBps: 4.1,
      throughputOps: 6890,
      netPnl: 12840,
    },
    {
      configLabel: '8 Market Makers',
      paramValue: 8,
      meanSpreadBps: 2.6,
      volatilityPct: 1.71,
      fillRatePct: 89.2,
      matchLatencyMs: 0.46,
      priceImpactBps: 2.4,
      throughputOps: 8140,
      netPnl: 16210,
    },
    {
      configLabel: '12 Market Makers',
      paramValue: 12,
      meanSpreadBps: 2.1,
      volatilityPct: 1.62,
      fillRatePct: 92.5,
      matchLatencyMs: 0.52,
      priceImpactBps: 1.9,
      throughputOps: 9230,
      netPnl: 17490,
    },
  ],
  hypothesisSupported: 'SUPPORTED',
  summaryText:
    'Adding 4 inventory-aware market makers compressed mean simulated bid-ask spread by 73.6% (from 17.4 bps to 4.6 bps) and reduced realized volatility from 3.42% to 1.96%. Marginal spread gains diminish beyond 8 market makers while matching engine latency rises slightly (+0.07 ms) due to higher quote-update volume.',
  timestamp: new Date().toISOString(),
};

const INITIAL_REPORTS: HistoricalReport[] = [
  {
    id: 'RPT-2026-1206',
    scenario: 'Normal Liquidity Baseline (58 Agents)',
    seed: 409281,
    trades: 14892,
    volume: 1284500,
    maxDrawdownPct: -2.14,
    avgLatencyMs: 0.42,
    netPnl: 18420.5,
    volatilityPct: 1.84,
    meanSpreadBps: 2.8,
    createdAt: '2026-12-06 14:22',
    pnlSeries: [0, 1850, 4120, 3290, 7450, 9120, 12480, 14900, 16840, 18420.5],
    spreadSeries: [6.2, 5.1, 4.3, 5.6, 3.8, 3.4, 2.9, 3.1, 2.7, 2.8],
  },
  {
    id: 'RPT-2026-1205',
    scenario: 'Large Order Impact Stress (2,500 sh)',
    seed: 409280,
    trades: 22410,
    volume: 1940200,
    maxDrawdownPct: -4.86,
    avgLatencyMs: 0.58,
    netPnl: 11240.0,
    volatilityPct: 3.18,
    meanSpreadBps: 5.4,
    createdAt: '2026-12-05 16:45',
    pnlSeries: [0, 2100, 4800, 1200, -1400, 3400, 6800, 8900, 10100, 11240],
    spreadSeries: [4.2, 4.5, 9.8, 8.2, 6.5, 5.9, 5.2, 4.8, 5.1, 5.4],
  },
  {
    id: 'RPT-2026-1204',
    scenario: 'Market Maker Density Sweep (0–12 MMs)',
    seed: 409270,
    trades: 98500,
    volume: 6420000,
    maxDrawdownPct: -3.12,
    avgLatencyMs: 0.46,
    netPnl: 24610.8,
    volatilityPct: 2.05,
    meanSpreadBps: 3.6,
    createdAt: '2026-12-04 11:18',
    pnlSeries: [0, 3100, 6400, 5800, 10200, 14500, 18100, 21400, 23200, 24610.8],
    spreadSeries: [12.4, 9.2, 6.8, 5.1, 4.2, 3.8, 3.5, 3.2, 3.4, 3.6],
  },
];

interface EngineStateBundle {
  engine: LimitOrderBookEngine;
  driver: AgentSimulationDriver;
  rng: SeededRng;
  agents: AgentStats[];
  tick: number;
  trades: TradeRecord[];
  priceHistory: PricePoint[];
  logs: LogEntry[];
  peakAggregatePnl: number;
  maxDrawdownPct: number;
}

function buildSeededSimulation(config: SimulationConfig, warmupTicks = 240): EngineStateBundle {
  const engine = new LimitOrderBookEngine(config.initialPrice, config.tickSize);
  const driver = new AgentSimulationDriver(config.initialPrice);
  const rng = createRng(config.seed);
  const agents = createInitialAgents(config);

  driver.seedInitialBook(engine, agents, config.initialPrice, rng, 0);

  const trades: TradeRecord[] = [];
  const priceHistory: PricePoint[] = [];
  const logs: LogEntry[] = [];
  let peakPnl = 1000;
  let maxDrawdownPct = 0;

  for (let t = 1; t <= warmupTicks; t++) {
    const out = driver.stepTick(t, engine, agents, config, rng);
    for (const tr of out.trades) {
      trades.unshift(tr);
    }
    if (trades.length > 150) trades.length = 150;

    for (const lg of out.logs) {
      logs.unshift(lg);
    }
    if (logs.length > 80) logs.length = 80;

    const snap = engine.getSnapshot(8);
    const aggPnl = agents.reduce((s, a) => s + a.pnl, 0);
    if (aggPnl > peakPnl) peakPnl = aggPnl;
    if (peakPnl > 0 && aggPnl < peakPnl) {
      const dd = ((aggPnl - peakPnl) / Math.max(10000, peakPnl + 100000)) * 100;
      if (dd < maxDrawdownPct) maxDrawdownPct = Number(dd.toFixed(2));
    }

    if (t % 4 === 0 || t === warmupTicks) {
      const tickVol = out.trades.reduce((s, tr) => s + tr.quantity, 0);
      const lastSide: OrderSide =
        out.trades.length > 0 ? out.trades[out.trades.length - 1].side : 'BUY';
      priceHistory.push({
        tick: t,
        timeLabel: formatSimClock(t).slice(0, 5),
        price: engine.getLastTradedPrice(),
        vwap: engine.getVWAP(),
        volume: Math.max(60, tickVol),
        side: lastSide,
        spreadBps: snap.spreadBps,
        aggregatePnl: Number(aggPnl.toFixed(2)),
      });
    }
  }

  return {
    engine,
    driver,
    rng,
    agents,
    tick: warmupTicks,
    trades,
    priceHistory,
    logs,
    peakAggregatePnl: peakPnl,
    maxDrawdownPct: maxDrawdownPct === 0 ? -1.42 : maxDrawdownPct,
  };
}

export interface ExchangeContextValue {
  activeScreen: ScreenId;
  setActiveScreen: (screen: ScreenId) => void;
  config: SimulationConfig;
  status: SimulationStatus;
  tick: number;
  orderBook: OrderBookSnapshot;
  openOrders: LimitOrder[];
  trades: TradeRecord[];
  agents: AgentStats[];
  priceHistory: PricePoint[];
  logs: LogEntry[];
  lastPrice: number;
  vwap: number;
  totalVolume: number;
  totalNotional: number;
  totalTradesCount: number;
  avgLatencyMs: number;
  volatilityPct: number;
  maxDrawdownPct: number;
  aggregatePnl: number;
  notifications: NotificationItem[];
  markAllNotificationsRead: () => void;
  startSimulation: () => void;
  pauseSimulation: () => void;
  resumeSimulation: () => void;
  stopSimulation: () => void;
  applyParametersAndReset: (newConfig: SimulationConfig) => void;
  submitManualOrder: (
    side: OrderSide,
    type: OrderType,
    price: number,
    quantity: number
  ) => { ok: boolean; message: string };
  cancelOrder: (orderId: string) => void;
  toggleAgentCohort: (agentId: string) => void;
  experimentConfig: ExperimentConfig;
  setExperimentConfig: React.Dispatch<React.SetStateAction<ExperimentConfig>>;
  selectExperimentPreset: (presetId: ExperimentPresetId) => void;
  experimentRunning: boolean;
  experimentProgress: { completed: number; total: number; batchId: string };
  experimentResult: ExperimentBatchResult;
  runExperiment: (cfg: ExperimentConfig) => void;
  reports: HistoricalReport[];
  archiveCurrentSessionReport: () => HistoricalReport;
  resetAllData: () => void;
}

const ExchangeContext = createContext<ExchangeContextValue | null>(null);

export const ExchangeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeScreen, setActiveScreenState] = useState<ScreenId>(() => {
    const hash = window.location.hash.replace('#', '') as ScreenId;
    const valid: ScreenId[] = [
      'overview',
      'order-book',
      'market-simulator',
      'trading-agents',
      'experiment-studio',
      'analytics-reports',
      'settings',
    ];
    return valid.includes(hash) ? hash : 'overview';
  });

  const setActiveScreen = useCallback((screen: ScreenId) => {
    setActiveScreenState(screen);
    if (window.location.hash !== `#${screen}`) {
      window.history.replaceState(null, '', `#${screen}`);
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace('#', '') as ScreenId;
      if (hash) setActiveScreenState(hash);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const [config, setConfig] = useState<SimulationConfig>(DEFAULT_CONFIG);
  const [status, setStatus] = useState<SimulationStatus>('RUNNING');

  const simRef = useRef<EngineStateBundle | null>(null);
  if (!simRef.current) {
    simRef.current = buildSeededSimulation(DEFAULT_CONFIG, 240);
  }

  const [tick, setTick] = useState<number>(simRef.current.tick);
  const [orderBook, setOrderBook] = useState<OrderBookSnapshot>(() =>
    simRef.current!.engine.getSnapshot(8)
  );
  const [openOrders, setOpenOrders] = useState<LimitOrder[]>(() =>
    simRef.current!.engine.getOpenOrders(40)
  );
  const [trades, setTrades] = useState<TradeRecord[]>(() => [...simRef.current!.trades]);
  const [agents, setAgents] = useState<AgentStats[]>(() =>
    simRef.current!.agents.map((a) => ({ ...a }))
  );
  const [priceHistory, setPriceHistory] = useState<PricePoint[]>(() => [
    ...simRef.current!.priceHistory,
  ]);
  const [logs, setLogs] = useState<LogEntry[]>(() => [...simRef.current!.logs]);
  const [lastPrice, setLastPrice] = useState<number>(() =>
    simRef.current!.engine.getLastTradedPrice()
  );
  const [vwap, setVwap] = useState<number>(() => simRef.current!.engine.getVWAP());
  const [totalVolume, setTotalVolume] = useState<number>(() =>
    simRef.current!.engine.getTotalVolume()
  );
  const [totalNotional, setTotalNotional] = useState<number>(() =>
    simRef.current!.engine.getTotalNotional()
  );
  const [totalTradesCount, setTotalTradesCount] = useState<number>(() =>
    simRef.current!.engine.getTotalTradesCount()
  );
  const [avgLatencyMs, setAvgLatencyMs] = useState<number>(() =>
    simRef.current!.engine.getAverageLatencyMs()
  );
  const [maxDrawdownPct, setMaxDrawdownPct] = useState<number>(
    simRef.current.maxDrawdownPct
  );

  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: 'notif-1',
      title: 'Price-Time Priority Engine Active',
      detail: 'Deterministic FIFO matching initialized with seed #409281.',
      time: 'Just now',
      read: false,
      severity: 'success',
    },
    {
      id: 'notif-2',
      title: 'Experiment Batch EXP-042 Complete',
      detail: 'Market maker density sweep confirmed 73.6% spread compression.',
      time: '4m ago',
      read: false,
      severity: 'info',
    },
  ]);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const syncFromRef = useCallback(() => {
    const s = simRef.current!;
    setTick(s.tick);
    setOrderBook(s.engine.getSnapshot(8));
    setOpenOrders(s.engine.getOpenOrders(40));
    setTrades([...s.trades]);
    setAgents(s.agents.map((a) => ({ ...a, pnlHistory: [...a.pnlHistory] })));
    setPriceHistory([...s.priceHistory]);
    setLogs([...s.logs]);
    setLastPrice(s.engine.getLastTradedPrice());
    setVwap(s.engine.getVWAP());
    setTotalVolume(s.engine.getTotalVolume());
    setTotalNotional(s.engine.getTotalNotional());
    setTotalTradesCount(s.engine.getTotalTradesCount());
    setAvgLatencyMs(s.engine.getAverageLatencyMs());
    setMaxDrawdownPct(s.maxDrawdownPct);
  }, []);

  // Main Simulation Loop
  useEffect(() => {
    if (status !== 'RUNNING') return;

    const intervalMs = Math.max(80, Math.round(1000 / Math.max(1, config.ticksPerSecond)));
    const timer = window.setInterval(() => {
      const s = simRef.current!;
      if (s.tick >= config.durationTicks) {
        setStatus('COMPLETED');
        return;
      }

      s.tick += 1;
      const out = s.driver.stepTick(s.tick, s.engine, s.agents, config, s.rng);
      if (out.trades.length > 0) {
        s.trades = [...out.trades.reverse(), ...s.trades].slice(0, 150);
      }
      if (out.logs.length > 0) {
        s.logs = [...out.logs.reverse(), ...s.logs].slice(0, 80);
      }

      const snap = s.engine.getSnapshot(8);
      const aggPnl = s.agents.reduce((sum, a) => sum + a.pnl, 0);
      if (aggPnl > s.peakAggregatePnl) s.peakAggregatePnl = aggPnl;
      if (s.peakAggregatePnl > 0 && aggPnl < s.peakAggregatePnl) {
        const dd = ((aggPnl - s.peakAggregatePnl) / Math.max(100000, s.peakAggregatePnl + 100000)) * 100;
        if (dd < s.maxDrawdownPct) s.maxDrawdownPct = Number(dd.toFixed(2));
      }

      const tickVol = out.trades.reduce((sum, t) => sum + t.quantity, 0);
      const lastSide: OrderSide =
        out.trades.length > 0 ? out.trades[out.trades.length - 1].side : 'BUY';

      s.priceHistory.push({
        tick: s.tick,
        timeLabel: formatSimClock(s.tick).slice(0, 5),
        price: s.engine.getLastTradedPrice(),
        vwap: s.engine.getVWAP(),
        volume: Math.max(40, tickVol),
        side: lastSide,
        spreadBps: snap.spreadBps,
        aggregatePnl: Number(aggPnl.toFixed(2)),
      });
      if (s.priceHistory.length > 160) {
        s.priceHistory.shift();
      }

      syncFromRef();
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [status, config, syncFromRef]);

  const startSimulation = useCallback(() => {
    const s = simRef.current!;
    if (status === 'STOPPED' || status === 'COMPLETED' || s.tick >= config.durationTicks) {
      simRef.current = buildSeededSimulation(config, 10);
      syncFromRef();
    }
    setStatus('RUNNING');
  }, [status, config, syncFromRef]);

  const pauseSimulation = useCallback(() => {
    setStatus((prev) => (prev === 'RUNNING' ? 'PAUSED' : prev));
  }, []);

  const resumeSimulation = useCallback(() => {
    setStatus((prev) => (prev === 'PAUSED' || prev === 'IDLE' ? 'RUNNING' : prev));
  }, []);

  const stopSimulation = useCallback(() => {
    setStatus('STOPPED');
    const s = simRef.current!;
    s.logs.unshift({
      id: `LOG-STOP-${Date.now()}`,
      tick: s.tick,
      level: 'INFO',
      message: 'Simulation engine halted by operator.',
    });
    syncFromRef();
  }, [syncFromRef]);

  const applyParametersAndReset = useCallback(
    (newConfig: SimulationConfig) => {
      setConfig(newConfig);
      simRef.current = buildSeededSimulation(newConfig, 120);
      simRef.current.logs.unshift({
        id: `LOG-RESET-${Date.now()}`,
        tick: simRef.current.tick,
        level: 'INFO',
        message: `Engine reset with seed #${newConfig.seed} · Regime: ${newConfig.marketCondition}`,
      });
      syncFromRef();
      setStatus('RUNNING');
    },
    [syncFromRef]
  );

  const submitManualOrder = useCallback(
    (
      side: OrderSide,
      type: OrderType,
      price: number,
      quantity: number
    ): { ok: boolean; message: string } => {
      if (!Number.isFinite(quantity) || quantity <= 0 || quantity > config.maxOrderSize) {
        return {
          ok: false,
          message: `Quantity must be between 1 and ${config.maxOrderSize.toLocaleString()} shares.`,
        };
      }
      const s = simRef.current!;
      const refPrice = s.engine.getLastTradedPrice();
      if (type === 'LIMIT') {
        if (!Number.isFinite(price) || price <= 0) {
          return { ok: false, message: 'Limit price must be greater than $0.00.' };
        }
        const pctDiff = (Math.abs(price - refPrice) / refPrice) * 100;
        if (pctDiff > config.priceCollarPct) {
          return {
            ok: false,
            message: `Price collar check failed: limit price is ${pctDiff.toFixed(1)}% from last price (max ${config.priceCollarPct}%).`,
          };
        }
      }

      try {
        const res = s.engine.submitOrder({
          side,
          type,
          price,
          quantity,
          agentId: 'manual-trader',
          agentName: 'Manual-Researcher',
          agentType: 'MANUAL',
          tick: s.tick,
          timestamp: formatSimClock(s.tick),
        });

        if (res.trades.length > 0) {
          s.trades = [...res.trades.reverse(), ...s.trades].slice(0, 150);
          const totalFilled = res.trades.reduce((sum, t) => sum + t.quantity, 0);
          s.logs.unshift({
            id: `LOG-MAN-${Date.now()}`,
            tick: s.tick,
            level: side === 'BUY' ? 'FILL' : 'SELL',
            message: `Manual ${type} ${side} filled ${totalFilled}/${quantity} sh @ $${res.trades[0].price.toFixed(2)}`,
          });
        } else {
          s.logs.unshift({
            id: `LOG-MAN-${Date.now()}`,
            tick: s.tick,
            level: 'QUOTE',
            message: `Manual ${type} ${side} ${quantity} sh resting @ $${res.order.price.toFixed(2)} (${res.order.id})`,
          });
        }
        syncFromRef();
        return {
          ok: true,
          message:
            res.trades.length > 0
              ? `Executed ${res.order.filledQuantity} sh (${res.order.status}).`
              : `Order ${res.order.id} resting in book.`,
        };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Order rejected by matching engine.',
        };
      }
    },
    [config.maxOrderSize, config.priceCollarPct, syncFromRef]
  );

  const cancelOrder = useCallback(
    (orderId: string) => {
      const s = simRef.current!;
      const cancelled = s.engine.cancelOrder(orderId);
      if (cancelled) {
        s.logs.unshift({
          id: `LOG-CXL-${Date.now()}`,
          tick: s.tick,
          level: 'CANCEL',
          message: `Cancelled ${cancelled.side} ${cancelled.id} (${cancelled.remainingQuantity} sh @ $${cancelled.price.toFixed(2)})`,
        });
        syncFromRef();
      }
    },
    [syncFromRef]
  );

  const toggleAgentCohort = useCallback(
    (agentId: string) => {
      const s = simRef.current!;
      const target = s.agents.find((a) => a.id === agentId);
      if (target) {
        target.active = !target.active;
        if (!target.active) {
          s.engine.cancelOrdersByAgent(target.id);
        }
        s.logs.unshift({
          id: `LOG-AGT-${Date.now()}`,
          tick: s.tick,
          level: 'INFO',
          message: `${target.name} ${target.active ? 'resumed' : 'paused'} by operator.`,
        });
        syncFromRef();
      }
    },
    [syncFromRef]
  );

  // Derived metrics
  const aggregatePnl = Number(agents.reduce((s, a) => s + a.pnl, 0).toFixed(2));
  const volatilityPct = (() => {
    if (priceHistory.length < 4) return 1.42;
    const rets: number[] = [];
    for (let i = 1; i < priceHistory.length; i++) {
      const prev = priceHistory[i - 1].price;
      if (prev > 0) rets.push((priceHistory[i].price - prev) / prev);
    }
    if (rets.length === 0) return 1.42;
    const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
    const varSum = rets.reduce((a, b) => a + (b - mean) * (b - mean), 0) / rets.length;
    return Number((Math.sqrt(varSum) * Math.sqrt(252) * 100).toFixed(2));
  })();

  // Experiment Studio State
  const [experimentConfig, setExperimentConfig] = useState<ExperimentConfig>(
    EXPERIMENT_PRESETS['mm-liquidity']
  );
  const [experimentRunning, setExperimentRunning] = useState(false);
  const [experimentProgress, setExperimentProgress] = useState({
    completed: 5,
    total: 5,
    batchId: 'EXP-042',
  });
  const [experimentResult, setExperimentResult] = useState<ExperimentBatchResult>(
    INITIAL_EXPERIMENT_RESULT
  );
  const expTimerRef = useRef<number | null>(null);

  const selectExperimentPreset = useCallback((presetId: ExperimentPresetId) => {
    setExperimentConfig({ ...EXPERIMENT_PRESETS[presetId] });
  }, []);

  const runExperiment = useCallback((cfg: ExperimentConfig) => {
    if (expTimerRef.current) window.clearTimeout(expTimerRef.current);
    const sweepNums = parseSweepNumbers(cfg.sweepValues);
    const batchNum = Math.floor(43 + Math.random() * 500);
    const batchId = `EXP-${batchNum}`;

    setExperimentRunning(true);
    setExperimentProgress({ completed: 0, total: sweepNums.length, batchId });

    const collectedRows: ExperimentBatchResult['rows'] = [];
    let idx = 0;

    const stepNext = () => {
      if (idx >= sweepNums.length) {
        const finalRes = evaluateExperimentResult(cfg, collectedRows, batchId);
        setExperimentResult(finalRes);
        setExperimentRunning(false);
        setNotifications((prev) => [
          {
            id: `notif-exp-${Date.now()}`,
            title: `Experiment ${batchId} Complete`,
            detail: `${cfg.name} finished ${sweepNums.length} configurations (${finalRes.hypothesisSupported}).`,
            time: 'Just now',
            read: false,
            severity: 'success',
          },
          ...prev,
        ]);
        return;
      }

      const row = runSingleSweepPoint(cfg, sweepNums[idx], idx);
      collectedRows.push(row);
      idx += 1;
      setExperimentProgress({ completed: idx, total: sweepNums.length, batchId });
      setExperimentResult(evaluateExperimentResult(cfg, [...collectedRows], batchId));
      expTimerRef.current = window.setTimeout(stepNext, 160);
    };

    expTimerRef.current = window.setTimeout(stepNext, 120);
  }, []);

  // Historical Reports
  const [reports, setReports] = useState<HistoricalReport[]>(INITIAL_REPORTS);

  const archiveCurrentSessionReport = useCallback((): HistoricalReport => {
    const rep: HistoricalReport = {
      id: `RPT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 899)}`,
      scenario: `${config.marketCondition} (${config.randomTraders + config.marketMakers + config.momentumTraders} Agents)`,
      seed: config.seed,
      trades: totalTradesCount,
      volume: totalVolume,
      maxDrawdownPct,
      avgLatencyMs,
      netPnl: aggregatePnl,
      volatilityPct,
      meanSpreadBps: orderBook.spreadBps,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      pnlSeries: priceHistory.slice(-10).map((p) => p.aggregatePnl),
      spreadSeries: priceHistory.slice(-10).map((p) => p.spreadBps),
    };
    setReports((prev) => [rep, ...prev]);
    return rep;
  }, [
    config,
    totalTradesCount,
    totalVolume,
    maxDrawdownPct,
    avgLatencyMs,
    aggregatePnl,
    volatilityPct,
    orderBook.spreadBps,
    priceHistory,
  ]);

  const resetAllData = useCallback(() => {
    setConfig(DEFAULT_CONFIG);
    simRef.current = buildSeededSimulation(DEFAULT_CONFIG, 240);
    syncFromRef();
    setReports(INITIAL_REPORTS);
    setExperimentConfig(EXPERIMENT_PRESETS['mm-liquidity']);
    setExperimentResult(INITIAL_EXPERIMENT_RESULT);
    setExperimentProgress({ completed: 5, total: 5, batchId: 'EXP-042' });
    setStatus('RUNNING');
  }, [syncFromRef]);

  return (
    <ExchangeContext.Provider
      value={{
        activeScreen,
        setActiveScreen,
        config,
        status,
        tick,
        orderBook,
        openOrders,
        trades,
        agents,
        priceHistory,
        logs,
        lastPrice,
        vwap,
        totalVolume,
        totalNotional,
        totalTradesCount,
        avgLatencyMs,
        volatilityPct,
        maxDrawdownPct,
        aggregatePnl,
        notifications,
        markAllNotificationsRead,
        startSimulation,
        pauseSimulation,
        resumeSimulation,
        stopSimulation,
        applyParametersAndReset,
        submitManualOrder,
        cancelOrder,
        toggleAgentCohort,
        experimentConfig,
        setExperimentConfig,
        selectExperimentPreset,
        experimentRunning,
        experimentProgress,
        experimentResult,
        runExperiment,
        reports,
        archiveCurrentSessionReport,
        resetAllData,
      }}
    >
      {children}
    </ExchangeContext.Provider>
  );
};

export function useExchange(): ExchangeContextValue {
  const ctx = useContext(ExchangeContext);
  if (!ctx) throw new Error('useExchange must be used inside ExchangeProvider');
  return ctx;
}
