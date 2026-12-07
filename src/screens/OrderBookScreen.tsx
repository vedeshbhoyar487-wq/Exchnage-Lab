import React, { useMemo, useState } from 'react';
import { useExchange } from '../context/ExchangeContext';
import { OrderSide, OrderType } from '../types/exchange';

export const OrderBookScreen: React.FC = () => {
  const {
    orderBook,
    openOrders,
    trades,
    lastPrice,
    submitManualOrder,
    cancelOrder,
  } = useExchange();

  const [side, setSide] = useState<OrderSide>('BUY');
  const [orderType, setOrderType] = useState<OrderType>('LIMIT');
  const [priceInput, setPriceInput] = useState<string>(() => lastPrice.toFixed(2));
  const [qtyInput, setQtyInput] = useState<string>('250');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(qtyInput);
    const px = Number(priceInput);
    const res = submitManualOrder(side, orderType, px, qty);
    setFeedback({ ok: res.ok, msg: res.message });
  };

  // Compute dynamic SVG cumulative market depth step paths
  const depthSvg = useMemo(() => {
    const bids = [...orderBook.bids].slice(0, 6);
    const asks = [...orderBook.asks].slice(0, 6);
    const maxCum = Math.max(
      bids.length > 0 ? bids[bids.length - 1].cumulativeDepth : 1000,
      asks.length > 0 ? asks[asks.length - 1].cumulativeDepth : 1000,
      1
    );

    // Bid side: x from 292 down to 36 (reversed levels from inner best bid outward)
    const yBottom = 175;
    const yTop = 28;
    const toY = (cum: number) => yBottom - (cum / maxCum) * (yBottom - yTop);

    let bidPath = 'M292 175';
    if (bids.length > 0) {
      const stepW = (292 - 40) / Math.max(1, bids.length);
      let prevX = 292;
      for (let i = 0; i < bids.length; i++) {
        const y = toY(bids[i].cumulativeDepth);
        const nextX = 292 - (i + 1) * stepW;
        bidPath += ` L${prevX.toFixed(1)} ${y.toFixed(1)} L${nextX.toFixed(1)} ${y.toFixed(1)}`;
        prevX = nextX;
      }
      bidPath += ` L${prevX.toFixed(1)} 175 Z`;
    } else {
      bidPath = 'M40 175 L292 175 Z';
    }

    let askPath = 'M308 175';
    if (asks.length > 0) {
      const stepW = (560 - 308) / Math.max(1, asks.length);
      let prevX = 308;
      for (let i = 0; i < asks.length; i++) {
        const y = toY(asks[i].cumulativeDepth);
        const nextX = 308 + (i + 1) * stepW;
        askPath += ` L${prevX.toFixed(1)} ${y.toFixed(1)} L${nextX.toFixed(1)} ${y.toFixed(1)}`;
        prevX = nextX;
      }
      askPath += ` L${prevX.toFixed(1)} 175 Z`;
    } else {
      askPath = 'M308 175 L560 175 Z';
    }

    const leftLabel =
      bids.length > 0 ? `$${bids[bids.length - 1].price.toFixed(2)}` : `$${(lastPrice - 0.2).toFixed(2)}`;
    const rightLabel =
      asks.length > 0 ? `$${asks[asks.length - 1].price.toFixed(2)}` : `$${(lastPrice + 0.2).toFixed(2)}`;

    return { bidPath, askPath, leftLabel, rightLabel };
  }, [orderBook, lastPrice]);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Best Bid / Spread / Best Ask Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-gutter-lg items-stretch">
        <div className="h-full bg-surface-container-low border border-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-headline text-label-sm text-primary uppercase">Best Bid</span>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-kpi-md text-primary tabular-nums">
              {orderBook.bestBid !== null ? `$${orderBook.bestBid.toFixed(2)}` : '—'}
            </span>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {orderBook.bestBidSize.toLocaleString()} sh
            </span>
          </div>
        </div>

        <div className="h-full bg-surface-container-low border border-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-headline text-label-sm text-on-surface-variant uppercase">
            Bid-Ask Spread
          </span>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-kpi-md text-on-surface tabular-nums">
              ${orderBook.spread.toFixed(2)}
            </span>
            <span className="font-mono text-mono-sm text-secondary tabular-nums">
              {orderBook.spreadBps.toFixed(1)} bps
            </span>
          </div>
        </div>

        <div className="h-full bg-surface-container-low border border-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-headline text-label-sm text-tertiary uppercase">Best Ask</span>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-kpi-md text-tertiary tabular-nums">
              {orderBook.bestAsk !== null ? `$${orderBook.bestAsk.toFixed(2)}` : '—'}
            </span>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {orderBook.bestAskSize.toLocaleString()} sh
            </span>
          </div>
        </div>

        <div className="h-full bg-surface-container-low border border-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-headline text-label-sm text-on-surface-variant uppercase">
            Book Imbalance
          </span>
          <div className="flex items-baseline justify-between">
            <span
              className={`font-mono text-kpi-md tabular-nums ${
                orderBook.imbalancePct >= 0 ? 'text-primary' : 'text-tertiary'
              }`}
            >
              {orderBook.imbalancePct >= 0 ? '+' : ''}
              {orderBook.imbalancePct.toFixed(1)}%
            </span>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {orderBook.imbalancePct >= 0 ? 'Bid Heavy' : 'Ask Heavy'}
            </span>
          </div>
        </div>
      </section>

      {/* Interactive Simulated Order Entry Bar */}
      <section className="bg-surface-container-low border border-outline-variant rounded p-gutter-md">
        <form
          onSubmit={handleSubmit}
          className="flex flex-wrap items-end justify-between gap-gutter-md"
        >
          <div className="flex flex-wrap items-end gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-headline text-label-sm text-on-surface-variant uppercase">
                Order Side
              </span>
              <div className="flex items-center bg-surface-container-lowest border border-outline-variant rounded-sm p-0.5">
                <button
                  type="button"
                  onClick={() => setSide('BUY')}
                  className={`px-gutter-md py-1 rounded-sm font-headline text-label-sm transition-colors ${
                    side === 'BUY'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  BUY
                </button>
                <button
                  type="button"
                  onClick={() => setSide('SELL')}
                  className={`px-gutter-md py-1 rounded-sm font-headline text-label-sm transition-colors ${
                    side === 'SELL'
                      ? 'bg-tertiary text-on-tertiary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  SELL
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-headline text-label-sm text-on-surface-variant uppercase">
                Execution Type
              </span>
              <div className="flex items-center bg-surface-container-lowest border border-outline-variant rounded-sm p-0.5">
                <button
                  type="button"
                  onClick={() => setOrderType('LIMIT')}
                  className={`px-gutter-md py-1 rounded-sm font-headline text-label-sm transition-colors ${
                    orderType === 'LIMIT'
                      ? 'bg-surface-container text-on-surface'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  LIMIT
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType('MARKET')}
                  className={`px-gutter-md py-1 rounded-sm font-headline text-label-sm transition-colors ${
                    orderType === 'MARKET'
                      ? 'bg-surface-container text-on-surface'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  MARKET
                </button>
              </div>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-headline text-label-sm text-on-surface-variant uppercase">
                Price ($)
              </span>
              <input
                type="number"
                step="0.01"
                disabled={orderType === 'MARKET'}
                value={orderType === 'MARKET' ? '' : priceInput}
                placeholder={orderType === 'MARKET' ? 'MARKET' : '142.85'}
                onChange={(e) => setPriceInput(e.target.value)}
                className="w-28 px-gutter-sm py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md disabled:opacity-50 focus:border-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-headline text-label-sm text-on-surface-variant uppercase">
                Quantity (sh)
              </span>
              <input
                type="number"
                min={1}
                step={1}
                value={qtyInput}
                onChange={(e) => setQtyInput(e.target.value)}
                className="w-28 px-gutter-sm py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md focus:border-primary focus:outline-none"
              />
            </label>

            <button
              type="submit"
              className={`px-gutter-lg py-1.5 rounded-sm font-headline text-label-lg transition-colors duration-state-change whitespace-nowrap ${
                side === 'BUY'
                  ? 'bg-primary text-on-primary hover:bg-primary-container'
                  : 'bg-tertiary text-on-tertiary hover:opacity-90'
              }`}
            >
              Submit {side} Order
            </button>
          </div>

          {feedback && (
            <span
              role="status"
              className={`font-body text-body-sm ${
                feedback.ok ? 'text-primary' : 'text-error'
              }`}
            >
              {feedback.msg}
            </span>
          )}
        </form>
      </section>

      {/* Two-Column BUY and SELL Order Tables */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
        {/* BUY Orders (Bids) */}
        <article className="bg-surface-container-low border border-outline-variant rounded flex flex-col">
          <header className="px-gutter-lg py-gutter-md border-b border-outline-variant flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm flex-wrap">
              <span className="font-headline text-headline-sm text-primary">
                BUY Orders (Bids)
              </span>
              <span className="font-headline text-label-sm text-primary bg-surface-container px-gutter-sm py-gutter-xs rounded-sm border border-primary tabular-nums">
                BEST BID {orderBook.bestBid !== null ? `$${orderBook.bestBid.toFixed(2)}` : '—'}
              </span>
            </div>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              Total: {orderBook.totalBidVolume.toLocaleString()} sh
            </span>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container">
                  <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                    Status
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                    Quantity
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                    Cum. Depth
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                    Bid Price
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {orderBook.bids.slice(0, 6).map((lvl) => (
                  <tr
                    key={lvl.price}
                    onClick={() => {
                      setSide('SELL');
                      setOrderType('LIMIT');
                      setPriceInput(lvl.price.toFixed(2));
                    }}
                    title="Click to populate order price"
                    className={`cursor-pointer transition-colors duration-state-change ${
                      lvl.isTop ? 'bg-surface-container' : 'hover:bg-surface-container'
                    }`}
                  >
                    <td
                      className={`px-gutter-lg py-gutter-sm font-headline text-label-sm ${
                        lvl.isTop
                          ? 'text-primary'
                          : lvl.hasPartial
                            ? 'text-secondary'
                            : 'text-on-surface-variant'
                      }`}
                    >
                      {lvl.isTop ? 'TOP · OPEN' : lvl.hasPartial ? 'PARTIAL' : 'OPEN'}
                    </td>
                    <td className="px-gutter-lg py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums text-right">
                      {lvl.quantity.toLocaleString()}
                    </td>
                    <td className="px-gutter-lg py-gutter-sm font-mono text-mono-sm text-on-surface-variant tabular-nums text-right">
                      {lvl.cumulativeDepth.toLocaleString()}
                    </td>
                    <td className="px-gutter-lg py-gutter-sm font-mono text-mono-md text-primary tabular-nums text-right">
                      ${lvl.price.toFixed(2)}
                    </td>
                  </tr>
                ))}
                {orderBook.bids.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-gutter-lg py-gutter-lg text-center font-body text-body-sm text-on-surface-variant"
                    >
                      No resting bid orders in book.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </article>

        {/* SELL Orders (Asks) */}
        <article className="bg-surface-container-low border border-outline-variant rounded flex flex-col">
          <header className="px-gutter-lg py-gutter-md border-b border-outline-variant flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm flex-wrap">
              <span className="font-headline text-headline-sm text-tertiary">
                SELL Orders (Asks)
              </span>
              <span className="font-headline text-label-sm text-tertiary bg-surface-container px-gutter-sm py-gutter-xs rounded-sm border border-tertiary tabular-nums">
                BEST ASK {orderBook.bestAsk !== null ? `$${orderBook.bestAsk.toFixed(2)}` : '—'}
              </span>
            </div>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              Total: {orderBook.totalAskVolume.toLocaleString()} sh
            </span>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container">
                  <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                    Ask Price
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                    Quantity
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                    Cum. Depth
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {orderBook.asks.slice(0, 6).map((lvl) => (
                  <tr
                    key={lvl.price}
                    onClick={() => {
                      setSide('BUY');
                      setOrderType('LIMIT');
                      setPriceInput(lvl.price.toFixed(2));
                    }}
                    title="Click to populate order price"
                    className={`cursor-pointer transition-colors duration-state-change ${
                      lvl.isTop ? 'bg-surface-container' : 'hover:bg-surface-container'
                    }`}
                  >
                    <td className="px-gutter-lg py-gutter-sm font-mono text-mono-md text-tertiary tabular-nums">
                      ${lvl.price.toFixed(2)}
                    </td>
                    <td className="px-gutter-lg py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums text-right">
                      {lvl.quantity.toLocaleString()}
                    </td>
                    <td className="px-gutter-lg py-gutter-sm font-mono text-mono-sm text-on-surface-variant tabular-nums text-right">
                      {lvl.cumulativeDepth.toLocaleString()}
                    </td>
                    <td
                      className={`px-gutter-lg py-gutter-sm font-headline text-label-sm text-right ${
                        lvl.isTop
                          ? 'text-tertiary'
                          : lvl.hasPartial
                            ? 'text-secondary'
                            : 'text-on-surface-variant'
                      }`}
                    >
                      {lvl.isTop ? 'TOP · OPEN' : lvl.hasPartial ? 'PARTIAL' : 'OPEN'}
                    </td>
                  </tr>
                ))}
                {orderBook.asks.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-gutter-lg py-gutter-lg text-center font-body text-body-sm text-on-surface-variant"
                    >
                      No resting ask orders in book.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      {/* Market Depth Visualization + Recent Executed Trades */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="lg:col-span-7 bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Market Depth Visualization
            </h2>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              Midpoint: ${orderBook.midpoint.toFixed(2)}
            </span>
          </header>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-sm p-gutter-md">
            <svg
              viewBox="0 0 600 200"
              className="w-full h-48"
              role="img"
              aria-label="Order book cumulative market depth chart"
            >
              <line
                x1="300"
                y1="15"
                x2="300"
                y2="175"
                stroke="#5A5E6A"
                strokeDasharray="3 3"
              />
              <path d={depthSvg.bidPath} fill="#003824" stroke="#4EDEA3" strokeWidth="2" />
              <path d={depthSvg.askPath} fill="#650911" stroke="#FC7C78" strokeWidth="2" />
              <text
                x="42"
                y="192"
                fill="#A8ABB9"
                fontFamily="Source Code Pro, monospace"
                fontSize="10"
              >
                {depthSvg.leftLabel}
              </text>
              <text
                x="300"
                y="192"
                fill="#DFE2F1"
                fontFamily="Source Code Pro, monospace"
                fontSize="10"
                textAnchor="middle"
              >
                ${orderBook.midpoint.toFixed(2)}
              </text>
              <text
                x="558"
                y="192"
                fill="#A8ABB9"
                fontFamily="Source Code Pro, monospace"
                fontSize="10"
                textAnchor="end"
              >
                {depthSvg.rightLabel}
              </text>
            </svg>
          </div>
        </article>

        {/* Recent Executed Trades */}
        <article className="lg:col-span-5 bg-surface-container-low border border-outline-variant rounded flex flex-col">
          <header className="px-gutter-lg py-gutter-md border-b border-outline-variant flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Recent Executed Trades
            </h2>
            <span className="font-headline text-label-sm text-secondary">LIVE TAPE</span>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container">
                  <th scope="col" className="px-gutter-md py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                    Time
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                    Side
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                    Price
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                    Qty
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {trades.slice(0, 6).map((tr) => (
                  <tr key={tr.id}>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      {tr.timestamp.slice(0, 10)}
                    </td>
                    <td
                      className={`px-gutter-md py-gutter-sm font-headline text-label-sm ${
                        tr.side === 'BUY' ? 'text-primary' : 'text-tertiary'
                      }`}
                    >
                      {tr.side}
                    </td>
                    <td
                      className={`px-gutter-md py-gutter-sm font-mono text-mono-md tabular-nums text-right ${
                        tr.side === 'BUY' ? 'text-primary' : 'text-tertiary'
                      }`}
                    >
                      ${tr.price.toFixed(2)}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums text-right">
                      {tr.quantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      {/* Resting Orders Queue with Order Cancellation */}
      <section className="flex flex-col gap-gutter-sm">
        <header className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-on-surface">
            Active Resting Orders (Price-Time FIFO Queue)
          </h2>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            Showing {Math.min(8, openOrders.length)} of {openOrders.length} open orders
          </span>
        </header>
        <div className="w-full overflow-x-auto bg-surface-container-low border border-outline-variant rounded">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container">
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                  Order ID
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                  Agent
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                  Side
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase">
                  Status
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                  Price
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                  Remaining / Total
                </th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-on-surface-variant uppercase text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {openOrders.slice(0, 8).map((ord) => (
                <tr
                  key={ord.id}
                  className="hover:bg-surface-container transition-colors duration-state-change"
                >
                  <td className="px-gutter-lg py-gutter-sm font-mono text-mono-sm text-on-surface tabular-nums">
                    {ord.id}
                  </td>
                  <td className="px-gutter-lg py-gutter-sm font-body text-body-md text-on-surface">
                    {ord.agentName}
                  </td>
                  <td
                    className={`px-gutter-lg py-gutter-sm font-headline text-label-sm ${
                      ord.side === 'BUY' ? 'text-primary' : 'text-tertiary'
                    }`}
                  >
                    {ord.side}
                  </td>
                  <td className="px-gutter-lg py-gutter-sm font-headline text-label-sm text-secondary">
                    {ord.status}
                  </td>
                  <td className="px-gutter-lg py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums text-right">
                    ${ord.price.toFixed(2)}
                  </td>
                  <td className="px-gutter-lg py-gutter-sm font-mono text-mono-sm text-on-surface-variant tabular-nums text-right">
                    {ord.remainingQuantity.toLocaleString()} / {ord.quantity.toLocaleString()}
                  </td>
                  <td className="px-gutter-lg py-gutter-sm text-right">
                    <button
                      type="button"
                      onClick={() => cancelOrder(ord.id)}
                      className="px-gutter-sm py-1 rounded-sm bg-surface-container border border-outline-variant text-tertiary hover:bg-tertiary-container hover:text-on-tertiary-container font-headline text-label-sm transition-colors"
                    >
                      Cancel
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
