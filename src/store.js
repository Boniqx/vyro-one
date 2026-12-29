import { variants, fits, price } from './catalog.js'
export { variants, fits, price }

const initialStock = {
  smoke: { Regular: 18, Wide: 9 },
  clear: { Regular: 14, Wide: 8 },
  amber: { Regular: 12, Wide: 6 },
}
const storageKey = 'vyro.one.demo.orders.v1'
const trackingFor = (orderId) => 'VYUS' + orderId.slice(3)
let memory = []
let serialized = null
let memoryOnly = false

export function skuFor(id, fit) {
  if (!variants.some((variant) => variant.id === id) || !fits.includes(fit)) {
    throw new RangeError('Choose an available lens and fit.')
  }
  return `VY-ONE-BLK-${id.toUpperCase()}-${fit[0]}`
}

// Stock is derived from one order history so the two cannot drift apart.
function remaining(orders, id, fit) {
  return orders.reduce(
    (stock, order) => (order.id === id && order.fit === fit ? stock - order.quantity : stock),
    initialStock[id][fit],
  )
}

function validOrder(order) {
  return (
    order &&
    typeof order.orderId === 'string' &&
    /^VY-\d+$/.test(order.orderId) &&
    typeof order.token === 'string' &&
    order.token.trim() &&
    Number.isSafeInteger(order.quantity) &&
    order.quantity > 0 &&
    order.total === price * order.quantity &&
    typeof order.tracking === 'string' &&
    Number.isFinite(Date.parse(order.createdAt)) &&
    order.sku === skuFor(order.id, order.fit)
  )
}

function readOrders() {
  if (memoryOnly) return memory
  let raw
  try {
    raw = globalThis.localStorage.getItem(storageKey)
  } catch {
    memoryOnly = true
    return memory
  }
  if (raw === serialized) return memory
  serialized = raw
  try {
    const saved = JSON.parse(raw)
    // Rebuild tracking IDs from the order ID for receipts from earlier versions.
    memory =
      Array.isArray(saved) && saved.every(validOrder)
        ? saved.map((order) => ({ ...order, tracking: trackingFor(order.orderId) }))
        : []
  } catch {
    // Ignore corrupt or obsolete local demo data.
    memory = []
  }
  return memory
}

function saveOrders(orders) {
  memory = orders
  if (memoryOnly) return
  try {
    serialized = orders.length ? JSON.stringify(orders) : null
    if (serialized) globalThis.localStorage.setItem(storageKey, serialized)
    else globalThis.localStorage.removeItem(storageKey)
  } catch {
    // A storage quota or privacy setting can block writes even after a successful read.
    memoryOnly = true
  }
}

export function getStock(id, fit, orders = readOrders()) {
  skuFor(id, fit)
  return Math.max(0, remaining(orders, id, fit))
}

export function listOrders() {
  return readOrders().map((order) => ({ ...order }))
}

export function placeOrder({ id, fit, quantity, token } = {}) {
  const sku = skuFor(id, fit)
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new RangeError('Choose a positive whole number of pairs.')
  }
  if (typeof token !== 'string' || !token.trim()) {
    throw new TypeError('A checkout token is required.')
  }

  const orders = readOrders()
  // Check retries first, even if the first submission took the last pair.
  const existing = orders.find((order) => order.token === token)
  if (existing) {
    if (existing.sku !== sku || existing.quantity !== quantity) {
      throw new Error('This checkout token was already used for a different order.')
    }
    return { ...existing }
  }
  if (quantity > remaining(orders, id, fit)) {
    throw new RangeError('There are not enough pairs in stock for this selection.')
  }

  const orderId = `VY-${1001 + orders.length}`
  const order = {
    orderId,
    sku,
    id,
    fit,
    quantity,
    total: quantity * price,
    tracking: trackingFor(orderId),
    createdAt: new Date().toISOString(),
    token,
  }
  saveOrders([order, ...orders])
  return { ...order }
}

export function resetDemo() {
  saveOrders([])
}
