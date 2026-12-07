import {
  AgentStats,
  LogEntry,
  MarketCondition,
  OrderSide,
  SimulationConfig,
  TradeRecord,
} from '../types/exchange';
import { LimitOrderBookEngine } from './matchingEngine';
import { SeededRng } from './prng';

export interface TickStepOutput {
  trades: TradeRecord[];
  logs: LogEntry[];
}

export function createInitialAgents(config: SimulationConfig): AgentStats[] {
  return [
    {
      id: 'agent-rnd',
      name: 'RND-Baseline-01',
      type: 'RANDOM',
      instanceCount: config.randomTraders,
      active: config.randomTraders > 0,
      description:
        'Submits Poisson-distributed limit and market orders around the current midpoint to simulate uninformed retail order flow.',
      ordersSubmitted: 0,
      executedTrades: 0,
      volumeShares: 0,
      cash: 0,
      inventory: 0,
      pnl: 0,
      sharpe: 0,
      pnlHistory: [0],
    },
    {
      id: 'agent-mm',
      name: 'MM-Avellaneda-04',
      type: 'MARKET_MAKER',
      instanceCount: config.marketCondition === 'Liquidity Crunch (Zero MMs)' ? 0 : config.marketMakers,
      active:
        config.marketCondition !== 'Liquidity Crunch (Zero MMs)' && config.marketMakers > 0,
      description:
        'Maintains continuous two-sided quotes with inventory-skewed reservation prices and dynamic spread widening under order imbalance.',
      ordersSubmitted: 0,
      executedTrades: 0,
      volumeShares: 0,
      cash: 0,
      inventory: 0,
      pnl: 0,
      sharpe: 0,
      pnlHistory: [0],
    },
    {
      id: 'agent-mom',
      name: 'MOM-EMA-Cross-02',
      type: 'MOMENTUM',
      instanceCount: config.momentumTraders,
      active: config.momentumTraders > 0,
      description:
        'Tracks short-horizon EMA crossovers and order-book imbalance signals to execute directional market-taking bursts.',
      ordersSubmitted: 0,
      executedTrades: 0,
      volumeShares: 0,
      cash: 0,
      inventory: 0,
      pnl: 0,
      sharpe: 0,
      pnlHistory: [0],
    },
  ];
}

export function formatSimClock(tick: number): string {
  // Map tick 0..25000 onto 09:30:00 .. 16:00:00 trading day
  const totalSeconds = Math.floor(9.5 * 3600 + tick * 0.936);
  const hours = Math.floor(totalSeconds / 3600) % 24;
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const ms = (tick * 137) % 1000;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export class AgentSimulationDriver {
  private emaFast: number;
  private emaSlow: number;
  private logSeq = 0;

  constructor(initialPrice: number) {
    this.emaFast = initialPrice;
    this.emaSlow = initialPrice;
  }

  public seedInitialBook(
    engine: LimitOrderBookEngine,
    agents: AgentStats[],
    initialPrice: number,
    rng: SeededRng,
    tick = 0
  ): void {
    const mm = agents.find((a) => a.type === 'MARKET_MAKER');
    const rnd = agents.find((a) => a.type === 'RANDOM');
    const ts = formatSimClock(tick);

    const offsets = [0.02, 0.05, 0.09, 0.14, 0.2, 0.27];
    for (const off of offsets) {
      const bidQty = rng.int(450, 1400);
      const askQty = rng.int(420, 1350);
      const maker = mm && mm.active ? mm : rnd!;
      engine.submitOrder({
        side: 'BUY',
        type: 'LIMIT',
        price: engine.roundPrice(initialPrice - off),
        quantity: bidQty,
        agentId: maker.id,
        agentName: maker.name,
        agentType: maker.type,
        tick,
        timestamp: ts,
      });
      maker.ordersSubmitted += 1;

      engine.submitOrder({
        side: 'SELL',
        type: 'LIMIT',
        price: engine.roundPrice(initialPrice + off),
        quantity: askQty,
        agentId: maker.id,
        agentName: maker.name,
        agentType: maker.type,
        tick,
        timestamp: ts,
      });
      maker.ordersSubmitted += 1;
    }
  }

  public stepTick(
    tick: number,
    engine: LimitOrderBookEngine,
    agents: AgentStats[],
    config: SimulationConfig,
    rng: SeededRng
  ): TickStepOutput {
    const trades: TradeRecord[] = [];
    const logs: LogEntry[] = [];
    const ts = formatSimClock(tick);
    const snap = engine.getSnapshot(8);
    const mid = snap.midpoint || engine.getLastTradedPrice();

    // Update EMAs for momentum agents
    this.emaFast = this.emaFast * 0.8 + mid * 0.2;
    this.emaSlow = this.emaSlow * 0.94 + mid * 0.06;

    const condition: MarketCondition = config.marketCondition;
    const isHighVol = condition === 'High Volatility (3.5x Arrival Variance)';
    const isCrunch = condition === 'Liquidity Crunch (Zero MMs)';
    const isShock = condition === 'Momentum Breakout Shock';

    const agentMap = new Map<string, AgentStats>();
    for (const a of agents) agentMap.set(a.id, a);

    const recordTrades = (newTrades: TradeRecord[]) => {
      for (const t of newTrades) {
        trades.push(t);
        const buyer = agentMap.get(t.buyerAgentId);
        const seller = agentMap.get(t.sellerAgentId);
        if (buyer) {
          buyer.executedTrades += 1;
          buyer.volumeShares += t.quantity;
          buyer.inventory += t.quantity;
          buyer.cash -= t.quantity * t.price;
        }
        if (seller) {
          seller.executedTrades += 1;
          seller.volumeShares += t.quantity;
          seller.inventory -= t.quantity;
          seller.cash += t.quantity * t.price;
        }
      }
    };

    const pushLog = (level: LogEntry['level'], message: string) => {
      this.logSeq += 1;
      logs.push({
        id: `LOG-${tick}-${this.logSeq}`,
        tick,
        level,
        message,
      });
    };

    // 1. Market Maker Agents: refresh two-sided inventory-skewed quotes
    const mmAgent = agentMap.get('agent-mm');
    if (mmAgent && mmAgent.active && mmAgent.instanceCount > 0 && !isCrunch) {
      // Periodically cancel stale quotes to keep book depth realistic
      if (tick % 3 === 0) {
        engine.cancelOrdersByAgent(mmAgent.id, 6);
      }

      const density = Math.min(12, mmAgent.instanceCount);
      const volMult = isHighVol ? 2.1 : 1.0;
      const invSkew = Math.max(-0.08, Math.min(0.08, mmAgent.inventory * 0.00004));
      const baseHalfSpread = Math.max(0.02, (0.06 / Math.sqrt(Math.max(1, density))) * volMult);

      const quoteLayers = Math.min(3, Math.max(1, Math.ceil(density / 2)));
      for (let i = 0; i < quoteLayers; i++) {
        const layerOffset = baseHalfSpread + i * (0.03 * volMult);
        const bidPx = engine.roundPrice(Math.max(1, mid - layerOffset - invSkew));
        const askPx = engine.roundPrice(Math.max(bidPx + config.tickSize, mid + layerOffset - invSkew));
        const size = rng.int(120, 380) * Math.max(1, Math.floor(density / 3));

        const bidRes = engine.submitOrder({
          side: 'BUY',
          type: 'LIMIT',
          price: bidPx,
          quantity: size,
          agentId: mmAgent.id,
          agentName: mmAgent.name,
          agentType: 'MARKET_MAKER',
          tick,
          timestamp: ts,
        });
        mmAgent.ordersSubmitted += 1;
        recordTrades(bidRes.trades);

        const askRes = engine.submitOrder({
          side: 'SELL',
          type: 'LIMIT',
          price: askPx,
          quantity: size,
          agentId: mmAgent.id,
          agentName: mmAgent.name,
          agentType: 'MARKET_MAKER',
          tick,
          timestamp: ts,
        });
        mmAgent.ordersSubmitted += 1;
        recordTrades(askRes.trades);
      }

      if (tick % 5 === 0) {
        const freshSnap = engine.getSnapshot(4);
        pushLog(
          'QUOTE',
          `${mmAgent.name} quoted $${freshSnap.bestBid?.toFixed(2) ?? mid.toFixed(2)} / $${freshSnap.bestAsk?.toFixed(2) ?? mid.toFixed(2)} (${freshSnap.spreadBps.toFixed(1)} bps)`
        );
      }
    }

    // 2. Random Trader Agents: Poisson arrivals around midpoint
    const rndAgent = agentMap.get('agent-rnd');
    if (rndAgent && rndAgent.active && rndAgent.instanceCount > 0) {
      const arrivalScale = isHighVol ? 1.8 : 1.0;
      const arrivals = Math.max(1, Math.round((rndAgent.instanceCount / 22) * arrivalScale));
      for (let i = 0; i < arrivals; i++) {
        const side: OrderSide = rng.next() < 0.51 ? 'BUY' : 'SELL';
        const isMarket = rng.next() < (isHighVol ? 0.42 : 0.28);
        const offset = Math.abs(rng.normal(0, isHighVol ? 0.16 : 0.08));
        const px =
          side === 'BUY'
            ? engine.roundPrice(Math.max(1, mid - offset + (rng.next() < 0.25 ? 0.03 : 0)))
            : engine.roundPrice(Math.max(1, mid + offset - (rng.next() < 0.25 ? 0.03 : 0)));
        const qty = rng.int(40, 260);
        const instanceTag = `RND-Noise-${String(rng.int(1, Math.max(1, rndAgent.instanceCount))).padStart(2, '0')}`;

        const res = engine.submitOrder({
          side,
          type: isMarket ? 'MARKET' : 'LIMIT',
          price: px,
          quantity: qty,
          agentId: rndAgent.id,
          agentName: instanceTag,
          agentType: 'RANDOM',
          tick,
          timestamp: ts,
        });
        rndAgent.ordersSubmitted += 1;
        recordTrades(res.trades);

        if (res.trades.length > 0 && i === 0) {
          const lastT = res.trades[res.trades.length - 1];
          pushLog(
            side === 'BUY' ? 'FILL' : 'SELL',
            `${instanceTag} ${side === 'BUY' ? 'bought' : 'sold'} ${lastT.quantity} sh @ $${lastT.price.toFixed(2)}`
          );
        }
      }
    }

    // 3. Momentum Trader Agents: EMA crossover + book imbalance burst
    const momAgent = agentMap.get('agent-mom');
    if (momAgent && momAgent.active && momAgent.instanceCount > 0) {
      const emaDiff = this.emaFast - this.emaSlow;
      const imbalanceBias = snap.imbalancePct / 100;
      const triggerProb = isShock ? 0.72 : 0.42;

      if (rng.next() < triggerProb) {
        const signal = emaDiff * 4 + imbalanceBias * 0.15 + (isShock ? 0.08 : 0);
        const side: OrderSide = signal >= 0 ? 'BUY' : 'SELL';
        const aggressive = Math.abs(signal) > 0.03 || isShock;
        const qty = rng.int(110, isShock ? 420 : 290);
        const limitPx =
          side === 'BUY'
            ? engine.roundPrice(mid + (aggressive ? 0.08 : 0.01))
            : engine.roundPrice(Math.max(1, mid - (aggressive ? 0.08 : 0.01)));

        const res = engine.submitOrder({
          side,
          type: aggressive && rng.next() < 0.65 ? 'MARKET' : 'LIMIT',
          price: limitPx,
          quantity: qty,
          agentId: momAgent.id,
          agentName: momAgent.name,
          agentType: 'MOMENTUM',
          tick,
          timestamp: ts,
        });
        momAgent.ordersSubmitted += 1;
        recordTrades(res.trades);

        if (res.trades.length > 0) {
          const filledQty = res.trades.reduce((s, t) => s + t.quantity, 0);
          const avgPx = res.trades[res.trades.length - 1].price;
          pushLog(
            'FILL',
            `${momAgent.name} ${side === 'BUY' ? 'bought' : 'sold'} ${filledQty} sh @ $${avgPx.toFixed(2)} (Aggressor)`
          );
        }
      }
    }

    // Update mark-to-market PnL & Sharpe for every agent cohort
    const markPrice = engine.getLastTradedPrice();
    for (const agent of agents) {
      const mtm = agent.cash + agent.inventory * markPrice;
      agent.pnl = Number(mtm.toFixed(2));
      agent.pnlHistory.push(agent.pnl);
      if (agent.pnlHistory.length > 80) agent.pnlHistory.shift();

      if (agent.pnlHistory.length >= 6) {
        const returns: number[] = [];
        for (let i = 1; i < agent.pnlHistory.length; i++) {
          returns.push(agent.pnlHistory[i] - agent.pnlHistory[i - 1]);
        }
        const meanR = returns.reduce((a, b) => a + b, 0) / returns.length;
        const variance =
          returns.reduce((a, b) => a + (b - meanR) * (b - meanR), 0) / returns.length;
        const stdR = Math.sqrt(variance);
        agent.sharpe =
          stdR > 0.01 ? Number(((meanR / stdR) * Math.sqrt(252)).toFixed(2)) : 0;
      }
    }

    // Emit periodic imbalance/regime info log
    if (tick % 12 === 0 && Math.abs(snap.imbalancePct) > 15) {
      pushLog(
        'INFO',
        `Order book imbalance crossed ${snap.imbalancePct > 0 ? '+' : ''}${snap.imbalancePct.toFixed(1)}% ${snap.imbalancePct > 0 ? 'bid-heavy' : 'ask-heavy'} threshold`
      );
    }

    return { trades, logs };
  }
}
