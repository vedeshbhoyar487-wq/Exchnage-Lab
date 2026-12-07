import {
  AgentType,
  LimitOrder,
  OrderBookSnapshot,
  OrderSide,
  OrderType,
  PriceLevel,
  TradeRecord,
} from '../types/exchange';

export interface SubmitOrderInput {
  side: OrderSide;
  type: OrderType;
  price: number;
  quantity: number;
  agentId: string;
  agentName: string;
  agentType: AgentType | 'MANUAL';
  tick: number;
  timestamp: string;
}

export interface SubmitOrderResult {
  order: LimitOrder;
  trades: TradeRecord[];
  rejectedReason?: string;
}

/**
 * Deterministic Price-Time Priority (FIFO) Limit Order Book & Matching Engine.
 */
export class LimitOrderBookEngine {
  private bids: LimitOrder[] = [];
  private asks: LimitOrder[] = [];
  private orderIndex = new Map<string, LimitOrder>();
  private sequenceCounter = 0;
  private tradeCounter = 98400;
  private orderCounter = 50000;
  private tickSize: number;
  private lastTradedPrice: number;
  private cumulativeNotional = 0;
  private cumulativeVolume = 0;
  private totalMatchLatencyMs = 0;
  private totalTradesExecuted = 0;

  constructor(initialPrice = 140.0, tickSize = 0.01) {
    this.tickSize = Math.max(0.01, tickSize);
    this.lastTradedPrice = this.roundPrice(initialPrice);
  }

  public setTickSize(tickSize: number): void {
    this.tickSize = Math.max(0.01, tickSize);
  }

  public roundPrice(price: number): number {
    const steps = Math.round(price / this.tickSize);
    return Number((steps * this.tickSize).toFixed(2));
  }

  public getLastTradedPrice(): number {
    return this.lastTradedPrice;
  }

  public getVWAP(): number {
    if (this.cumulativeVolume === 0) return this.lastTradedPrice;
    return Number((this.cumulativeNotional / this.cumulativeVolume).toFixed(2));
  }

  public getTotalVolume(): number {
    return this.cumulativeVolume;
  }

  public getTotalNotional(): number {
    return this.cumulativeNotional;
  }

  public getTotalTradesCount(): number {
    return this.totalTradesExecuted;
  }

  public getAverageLatencyMs(): number {
    if (this.totalTradesExecuted === 0) return 0.35;
    return Number((this.totalMatchLatencyMs / this.totalTradesExecuted).toFixed(2));
  }

  public submitOrder(input: SubmitOrderInput): SubmitOrderResult {
    const qty = Math.floor(input.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('Order quantity must be a positive integer.');
    }

    const roundedPrice =
      input.type === 'MARKET'
        ? input.side === 'BUY'
          ? Number.MAX_SAFE_INTEGER
          : 0
        : this.roundPrice(input.price);

    if (input.type === 'LIMIT' && (!Number.isFinite(roundedPrice) || roundedPrice <= 0)) {
      throw new Error('Limit order price must be greater than zero.');
    }

    this.sequenceCounter += 1;
    this.orderCounter += 1;
    const order: LimitOrder = {
      id: `ORD-${this.orderCounter}`,
      side: input.side,
      type: input.type,
      price: roundedPrice,
      quantity: qty,
      remainingQuantity: qty,
      filledQuantity: 0,
      status: 'OPEN',
      agentId: input.agentId,
      agentName: input.agentName,
      agentType: input.agentType,
      tick: input.tick,
      sequence: this.sequenceCounter,
      timestamp: input.timestamp,
    };

    const startPerf = performance.now();
    const trades: TradeRecord[] = [];
    const oppositeBook = input.side === 'BUY' ? this.asks : this.bids;

    // Price-time priority matching loop
    while (order.remainingQuantity > 0 && oppositeBook.length > 0) {
      const bestResting = oppositeBook[0];
      const crosses =
        input.type === 'MARKET' ||
        (input.side === 'BUY'
          ? order.price >= bestResting.price
          : order.price <= bestResting.price);

      if (!crosses) break;

      const fillQty = Math.min(order.remainingQuantity, bestResting.remainingQuantity);
      const fillPrice = bestResting.price; // Resting order sets execution price

      order.remainingQuantity -= fillQty;
      order.filledQuantity += fillQty;
      bestResting.remainingQuantity -= fillQty;
      bestResting.filledQuantity += fillQty;

      bestResting.status = bestResting.remainingQuantity === 0 ? 'FILLED' : 'PARTIAL';
      order.status = order.remainingQuantity === 0 ? 'FILLED' : 'PARTIAL';

      this.tradeCounter += 1;
      const elapsed = Math.max(0.18, Math.min(1.45, 0.24 + (performance.now() - startPerf) * 1.2 + oppositeBook.length * 0.004));
      const matchLatencyMs = Number(elapsed.toFixed(2));

      this.lastTradedPrice = fillPrice;
      this.cumulativeVolume += fillQty;
      this.cumulativeNotional += fillQty * fillPrice;
      this.totalTradesExecuted += 1;
      this.totalMatchLatencyMs += matchLatencyMs;

      const trade: TradeRecord = {
        id: `TRD-${this.tradeCounter}`,
        tick: input.tick,
        timestamp: input.timestamp,
        side: input.side,
        price: fillPrice,
        quantity: fillQty,
        buyOrderId: input.side === 'BUY' ? order.id : bestResting.id,
        sellOrderId: input.side === 'SELL' ? order.id : bestResting.id,
        buyerAgentId: input.side === 'BUY' ? order.agentId : bestResting.agentId,
        sellerAgentId: input.side === 'SELL' ? order.agentId : bestResting.agentId,
        aggressorAgentName: order.agentName,
        passiveAgentName: bestResting.agentName,
        matchLatencyMs,
      };
      trades.push(trade);

      if (bestResting.remainingQuantity === 0) {
        oppositeBook.shift();
        this.orderIndex.delete(bestResting.id);
      }
    }

    // Rest remaining limit quantity on the book in price-time priority order
    if (order.remainingQuantity > 0 && order.type === 'LIMIT') {
      this.insertRestingOrder(order);
    } else if (order.remainingQuantity > 0 && order.type === 'MARKET') {
      // Unfilled market remainder cancels immediately (IOC semantics)
      order.status = order.filledQuantity > 0 ? 'PARTIAL' : 'CANCELLED';
    }

    return { order, trades };
  }

  private insertRestingOrder(order: LimitOrder): void {
    const book = order.side === 'BUY' ? this.bids : this.asks;
    book.push(order);
    book.sort((a, b) => {
      if (a.price !== b.price) {
        return order.side === 'BUY' ? b.price - a.price : a.price - b.price;
      }
      return a.sequence - b.sequence; // FIFO time priority
    });
    this.orderIndex.set(order.id, order);
  }

  public cancelOrder(orderId: string): LimitOrder | null {
    const existing = this.orderIndex.get(orderId);
    if (!existing) return null;

    const book = existing.side === 'BUY' ? this.bids : this.asks;
    const idx = book.findIndex((o) => o.id === orderId);
    if (idx !== -1) {
      book.splice(idx, 1);
    }
    this.orderIndex.delete(orderId);
    existing.status = 'CANCELLED';
    return existing;
  }

  public cancelOrdersByAgent(agentId: string, maxToCancel = 999): number {
    let cancelled = 0;
    const cancelFrom = (book: LimitOrder[]) => {
      for (let i = book.length - 1; i >= 0 && cancelled < maxToCancel; i--) {
        if (book[i].agentId === agentId) {
          const ord = book[i];
          book.splice(i, 1);
          this.orderIndex.delete(ord.id);
          ord.status = 'CANCELLED';
          cancelled += 1;
        }
      }
    };
    cancelFrom(this.bids);
    cancelFrom(this.asks);
    return cancelled;
  }

  public getOpenOrders(limit = 50): LimitOrder[] {
    const all = [...this.bids, ...this.asks];
    all.sort((a, b) => b.sequence - a.sequence);
    return all.slice(0, limit);
  }

  public getSnapshot(maxLevels = 8): OrderBookSnapshot {
    const buildLevels = (orders: LimitOrder[]): PriceLevel[] => {
      const grouped = new Map<number, LimitOrder[]>();
      for (const ord of orders) {
        const list = grouped.get(ord.price);
        if (list) list.push(ord);
        else grouped.set(ord.price, [ord]);
      }

      const levels: PriceLevel[] = [];
      let cum = 0;
      let idx = 0;
      for (const [price, levelOrders] of grouped.entries()) {
        if (idx >= maxLevels) break;
        const qty = levelOrders.reduce((acc, o) => acc + o.remainingQuantity, 0);
        cum += qty;
        levels.push({
          price,
          quantity: qty,
          cumulativeDepth: cum,
          orderCount: levelOrders.length,
          hasPartial: levelOrders.some((o) => o.status === 'PARTIAL'),
          isTop: idx === 0,
          orders: levelOrders,
        });
        idx += 1;
      }
      return levels;
    };

    const bids = buildLevels(this.bids);
    const asks = buildLevels(this.asks);
    const bestBid = bids.length > 0 ? bids[0].price : null;
    const bestAsk = asks.length > 0 ? asks[0].price : null;
    const bestBidSize = bids.length > 0 ? bids[0].quantity : 0;
    const bestAskSize = asks.length > 0 ? asks[0].quantity : 0;

    const spread =
      bestBid !== null && bestAsk !== null
        ? Number(Math.max(0, bestAsk - bestBid).toFixed(2))
        : 0;
    const midpoint =
      bestBid !== null && bestAsk !== null
        ? Number(((bestBid + bestAsk) / 2).toFixed(2))
        : this.lastTradedPrice;
    const spreadBps =
      midpoint > 0 && spread > 0 ? Number(((spread / midpoint) * 10000).toFixed(1)) : 0;

    const totalBidVolume = this.bids.reduce((acc, o) => acc + o.remainingQuantity, 0);
    const totalAskVolume = this.asks.reduce((acc, o) => acc + o.remainingQuantity, 0);
    const totalDepth = totalBidVolume + totalAskVolume;
    const imbalancePct =
      totalDepth > 0
        ? Number((((totalBidVolume - totalAskVolume) / totalDepth) * 100).toFixed(1))
        : 0;

    return {
      bids,
      asks,
      bestBid,
      bestBidSize,
      bestAsk,
      bestAskSize,
      spread,
      spreadBps,
      midpoint,
      totalBidVolume,
      totalAskVolume,
      imbalancePct,
    };
  }
}
