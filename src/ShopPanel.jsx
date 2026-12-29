'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ProductImage } from './ProductImage'
import { Icon } from './Icon'
import { fits, getStock, listOrders, placeOrder, price, resetDemo, skuFor, variants } from './store'
import './shop.css'

const money = (amount) => '$' + amount.toLocaleString('en-US')
const label = (lens) => variants.find(({ id }) => id === lens).name
const firstFit = (lens, orders) => fits.find((fit) => getStock(lens, fit, orders) > 0) || fits[0]
const specs = [
  ['Camera', '8 MP photos and video'],
  ['Capture indicator', 'Front-facing light'],
  ['AI features', 'Object recognition and translation with the companion app'],
  ['Audio', 'Microphones and open-ear speakers'],
  ['Connection', 'Bluetooth and Wi-Fi'],
  ['Charging', 'Magnetic cable'],
  ['Frame fit', fits.join(' and ')],
]

function Details({ rows }) {
  return (
    <dl>
      {rows.map(([term, value]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function ProductSummary({ item }) {
  return (
    <div className="mini">
      <ProductImage size="panel" lens={item.id} />
      <div>
        <h3>Vyro One</h3>
        <p>
          {label(item.id)} · {item.fit} · Qty {item.quantity}
        </p>
      </div>
      <strong>{money(item.total)}</strong>
    </div>
  )
}

function Options({ lens, fit, quantity, stock, onSelect, onQuantity, onCheckout }) {
  return (
    <>
      <section>
        <div className="row">
          <h3>Lens</h3>
          <p>{label(lens)}</p>
        </div>
        <div className="swatches" role="group" aria-label="Lens">
          {variants.map(({ id, name }) => (
            <button
              key={id}
              className="swatch"
              data-act="lens"
              data-lens={id}
              aria-pressed={id === lens}
              aria-label={name + ' lenses'}
              title={name}
              onClick={() => onSelect(id, fit)}
            />
          ))}
        </div>
      </section>
      <section>
        <h3>Frame fit</h3>
        <div className="fits" role="group" aria-label="Frame fit">
          {fits.map((size) => (
            <button
              key={size}
              data-act={size}
              aria-pressed={size === fit}
              onClick={() => onSelect(lens, size)}
            >
              {size}
            </button>
          ))}
        </div>
      </section>
      <div className="row quantity">
        <div>
          <h3>Quantity</h3>
          <p className="note" role="status">
            {stock ? stock + ' in stock' : 'Out of stock'}
          </p>
        </div>
        <div className="counter">
          <button
            aria-label="Fewer pairs"
            data-act="minus"
            disabled={quantity <= 1}
            onClick={() => onQuantity(quantity - 1)}
          >
            <Icon name="minus" />
          </button>
          <span aria-live="polite">{quantity}</span>
          <button
            aria-label="More pairs"
            data-act="plus"
            disabled={quantity >= stock}
            onClick={() => onQuantity(quantity + 1)}
          >
            <Icon name="plus" />
          </button>
        </div>
      </div>
      <div className="row total">
        <strong>Subtotal</strong>
        <strong>{money(quantity * price)}</strong>
      </div>
      <div className="actions">
        <button className="primary" data-act="checkout" disabled={!stock} onClick={onCheckout}>
          Checkout <Icon name="arrow" />
        </button>
      </div>
    </>
  )
}

function Checkout({ item, onPlace, notice }) {
  return (
    <>
      <ProductSummary item={item} />
      <div className="detail">
        <h3>Ship to</h3>
        <p>
          Jamie Lee
          <br />
          100 ••••••• Lane
          <br />
          Portland, OR 97205
        </p>
      </div>
      <div className="detail">
        <h3>Payment</h3>
        <p>Visa •••• 4242</p>
      </div>
      <Details
        rows={[
          ['SKU', skuFor(item.id, item.fit)],
          ['Standard delivery', 'Free'],
          ['Total', money(item.total)],
        ]}
      />
      {notice && (
        <p className="warning" role="alert">
          {notice}
        </p>
      )}
      <div className="actions">
        <button className="primary" data-act="place" onClick={onPlace}>
          Place order <Icon name="arrow" />
        </button>
      </div>
    </>
  )
}

const stages = ['Order received', 'Packed', 'Shipped', 'Delivered']
const stageDuration = 4000

function Tracking({ createdAt }) {
  const start = Date.parse(createdAt)
  const [stage, setStage] = useState(() =>
    Math.max(0, Math.min(stages.length - 1, Math.floor((Date.now() - start) / stageDuration))),
  )

  useEffect(() => {
    if (stage === stages.length - 1) return
    const next = start + (stage + 1) * stageDuration
    const timer = setTimeout(() => setStage(stage + 1), Math.max(0, next - Date.now()))
    return () => clearTimeout(timer)
  }, [start, stage])

  return (
    <div className="tracking" role="status">
      {stages.map((name, i) => (
        <span
          key={name}
          className={i <= stage ? 'done' : ''}
          aria-current={i === stage ? 'step' : undefined}
        >
          {name}
        </span>
      ))}
    </div>
  )
}

function OrderHistory({ orders, onTrack }) {
  if (!orders.length) {
    return (
      <div className="empty">
        <Icon name="bag" />
        No orders yet.
      </div>
    )
  }
  return (
    <>
      <p className="note">Orders saved in this browser</p>
      {orders.map((order, index) => (
        <button
          className="order row"
          data-act="track"
          data-index={index}
          key={order.orderId}
          onClick={() => onTrack(order)}
        >
          <ProductImage size="panel" lens={order.id} />
          <span>
            <strong>{order.orderId}</strong>
            <small>
              {label(order.id)} · {order.fit} × {order.quantity}
            </small>
          </span>
          <Icon name="arrow" />
        </button>
      ))}
    </>
  )
}

const titles = {
  buy: 'Vyro One',
  specs: 'Tech specs',
  checkout: 'Checkout',
  history: 'Order history',
  confirm: 'Clear order history?',
}

export default function ShopPanel({ initialView, lens, onLensChange, onClose }) {
  const dialog = useRef(null)
  const heading = useRef(null)
  const content = useRef(null)
  const [view, setView] = useState(initialView)
  const [orders, setOrders] = useState(listOrders)
  const [fit, setFit] = useState(() => firstFit(lens, orders))
  const [quantity, setQuantity] = useState(1)
  const [checkout, setCheckout] = useState(null)
  const [receipt, setReceipt] = useState(null)
  const [notice, setNotice] = useState('')
  const stock = getStock(lens, fit, orders)

  useLayoutEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  useLayoutEffect(() => {
    content.current.scrollTop = 0
    heading.current.focus({ preventScroll: true })
  }, [view])

  useEffect(() => {
    function syncOrders() {
      setOrders(listOrders())
    }
    window.addEventListener('storage', syncOrders)
    return () => window.removeEventListener('storage', syncOrders)
  }, [])

  function start() {
    setFit(firstFit(lens, orders))
    setQuantity(1)
    setView('buy')
  }

  function selectOption(nextLens, nextFit) {
    if (nextLens !== lens) onLensChange(nextLens)
    setFit(nextFit)
    setQuantity(Math.max(1, Math.min(quantity, getStock(nextLens, nextFit, orders))))
  }

  function showReceipt(order) {
    setReceipt(order)
    setView('receipt')
  }

  function beginCheckout() {
    const count = Math.min(quantity, stock)
    const token = crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-')
    setCheckout({ id: lens, fit, quantity: count, total: count * price, token })
    setNotice('')
    setView('checkout')
  }

  function submit() {
    try {
      showReceipt(placeOrder(checkout))
    } catch (error) {
      setNotice(error.message)
    }
    setOrders(listOrders())
  }

  function clearOrders() {
    resetDemo()
    setOrders([])
    setReceipt(null)
    setCheckout(null)
    setView('history')
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="sheet-title"
      aria-describedby={view !== 'specs' ? 'checkout-notice' : undefined}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <button className="circle dismiss" aria-label="Close" onClick={onClose}>
        <Icon name="close" />
      </button>
      <div className="sheet">
        <div className="sheet-title">
          {view === 'checkout' && (
            <button data-act="edit" className="back" onClick={() => setView('buy')}>
              <Icon name="arrow" /> Back
            </button>
          )}
          <h2 id="sheet-title" tabIndex={-1} ref={heading}>
            {view === 'receipt' ? 'Order ' + receipt.orderId : titles[view]}
          </h2>
          {view !== 'specs' && (
            <p id="checkout-notice">Demo only. No charges or shipments.</p>
          )}
        </div>
        <div className="sheet-content" ref={content}>
          {(view === 'buy' || view === 'specs') && (
            <div className="thumb">
              <ProductImage size="panel" lens={lens} />
            </div>
          )}
          {view === 'specs' && (
            <>
              <h3>Vyro One</h3>
              <Details rows={specs} />
            </>
          )}
          {view === 'buy' && (
            <Options
              lens={lens}
              fit={fit}
              stock={stock}
              quantity={Math.max(1, Math.min(quantity, stock))}
              onSelect={selectOption}
              onQuantity={setQuantity}
              onCheckout={beginCheckout}
            />
          )}
          {view === 'checkout' && <Checkout item={checkout} notice={notice} onPlace={submit} />}
          {view === 'receipt' && (
            <>
              <ProductSummary item={receipt} />
              <h3>Order status</h3>
              <Tracking createdAt={receipt.createdAt} />
              <Details
                rows={[
                  ['SKU', receipt.sku],
                  ['Tracking', receipt.tracking],
                ]}
              />
              <div className="actions">
                <button data-act="close" className="primary" onClick={onClose}>
                  Back to Vyro One
                </button>
              </div>
            </>
          )}
          {view === 'history' && <OrderHistory orders={orders} onTrack={showReceipt} />}
          {(view === 'specs' || view === 'history') && (
            <div className="actions">
              <button className="primary" data-act="buy" onClick={start}>
                Choose your lenses <Icon name="arrow" />
              </button>
              {view === 'history' && orders.length > 0 && (
                <button className="minor" data-act="confirm" onClick={() => setView('confirm')}>
                  Clear order history
                </button>
              )}
            </div>
          )}
          {(view === 'buy' || view === 'receipt') && (
            <div className="history-link">
              <button className="minor" data-act="history" onClick={() => setView('history')}>
                Order history
              </button>
            </div>
          )}
          {view === 'confirm' && (
            <>
              <p>This removes all orders saved in this browser and restores the available quantities.</p>
              <div className="actions">
                <button className="primary" data-act="reset" onClick={clearOrders}>
                  Clear history
                </button>
                <button className="minor" data-act="history" onClick={() => setView('history')}>
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </dialog>
  )
}
