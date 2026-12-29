import test from 'node:test'
import assert from 'node:assert/strict'

const item = { id: 'smoke', fit: 'Regular', quantity: 2, token: 'test-1' }
let version = 0
const reload = () => import(`../src/store.js?v=${++version}`)

function browser(t) {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map()
  const storage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })
  t.after(() => {
    if (saved) Object.defineProperty(globalThis, 'localStorage', saved)
    else delete globalThis.localStorage
  })
  return { data, storage }
}

test('the six lens and fit combinations have distinct SKUs and independent stock', async (t) => {
  browser(t)
  const { variants, fits, skuFor, getStock, price, placeOrder } = await reload()
  assert.deepEqual(
    variants.map((v) => v.id),
    ['smoke', 'clear', 'amber'],
  )
  assert.deepEqual(fits, ['Regular', 'Wide'])
  assert.equal(price, 149)
  const skus = new Set()
  for (const { id } of variants) {
    for (const fit of fits) {
      const sku = skuFor(id, fit)
      skus.add(sku)
      const before = getStock(id, fit)
      assert.ok(Number.isInteger(before) && before > 0)
      const order = placeOrder({ id, fit, quantity: 1, token: sku })
      assert.equal(order.sku, sku)
      assert.equal(getStock(id, fit), before - 1)
    }
  }
  assert.equal(skus.size, 6)
})

test('orders persist newest first without extra form data and reset only affects this demo', async (t) => {
  const { data } = browser(t)
  data.set('another-store', 'ok')
  const store = await reload()
  const before = store.getStock(item.id, item.fit)
  const first = store.placeOrder({ ...item, email: 'unused@example.invalid', total: 1 })
  assert.equal(first.total, 298)
  assert.equal(first.sku, 'VY-ONE-BLK-SMOKE-R')
  assert.ok(Number.isFinite(Date.parse(first.createdAt)))
  assert.match(first.tracking, /^VYUS\d+$/)
  assert.equal([...data.values()].join('').includes('unused@example.invalid'), false)
  const next = store.placeOrder({ ...item, fit: 'Wide', token: 'test-2' })
  assert.notEqual(next.orderId, first.orderId)
  assert.notEqual(next.tracking, first.tracking)
  const fresh = await reload()
  assert.deepEqual(fresh.listOrders(), [next, first])
  assert.equal(fresh.getStock(item.id, item.fit), before - 2)
  fresh.resetDemo()
  assert.deepEqual(store.listOrders(), [])
  assert.equal(store.getStock(item.id, item.fit), before)
  assert.deepEqual([...data], [['another-store', 'ok']])
})

test('reject invalid SKUs, quantities and tokens without recording an order', async (t) => {
  browser(t)
  const { placeOrder, listOrders, getStock, skuFor } = await reload()
  assert.throws(() => skuFor('toString', item.fit), RangeError)
  assert.throws(() => getStock('clear', '__proto__'), RangeError)
  for (const change of [
    { id: 'unknown' },
    { fit: 'Small' },
    { token: '' },
    { token: ' ' },
    { token: null },
    ...[0, -1, 0.5, '2', NaN, Infinity, 1000].map((quantity) => ({ quantity })),
  ]) {
    assert.throws(() => placeOrder({ ...item, ...change }))
  }
  assert.deepEqual(listOrders(), [])
})

test('retrying a sold-out order returns its original receipt exactly once', async (t) => {
  browser(t)
  const store = await reload()
  const last = { ...item, quantity: store.getStock(item.id, item.fit) }
  const receipt = store.placeOrder(last)
  const fresh = await reload()
  assert.equal(fresh.getStock(item.id, item.fit), 0)
  assert.deepEqual(fresh.placeOrder(last), receipt)
  assert.throws(() => fresh.placeOrder({ ...last, fit: 'Wide' }), /token/)
  assert.throws(() => fresh.placeOrder({ ...last, quantity: 1 }), /token/)
  assert.throws(() => fresh.placeOrder({ ...last, token: 'new' }), /stock/)
  assert.deepEqual(fresh.listOrders(), [receipt])
})

for (const method of ['getItem', 'setItem']) {
  test(`blocked ${method} retains private in-memory copies for the session`, async (t) => {
    const { storage } = browser(t)
    storage[method] = () => {
      throw new Error('Blocked')
    }
    const store = await reload()
    const before = store.getStock(item.id, item.fit)
    const receipt = store.placeOrder(item)
    receipt.quantity = 9
    store.listOrders()[0].quantity = 8
    assert.equal(store.placeOrder(item).quantity, 2)
    assert.equal(store.getStock(item.id, item.fit), before - 2)
    store.resetDemo()
    assert.deepEqual(store.listOrders(), [])
  })
}

test('invalid stored data does not prevent a new checkout', async (t) => {
  const { data } = browser(t)
  const store = await reload()
  store.placeOrder(item)
  const [key] = data.keys()
  for (const bad of ['{', '{}', '[null]', '[{"quantity":-1}]']) {
    data.set(key, bad)
    assert.deepEqual(store.listOrders(), [])
    const receipt = store.placeOrder(item)
    assert.deepEqual(store.listOrders(), [receipt])
  }
})

test('earlier receipts use the current tracking format on reload and retry', async (t) => {
  const { data } = browser(t)
  const store = await reload()
  const receipt = store.placeOrder(item)
  const [key] = data.keys()
  data.set(key, JSON.stringify([{ ...receipt, tracking: 'DEMO-' + receipt.orderId }]))
  const fresh = await reload()
  assert.deepEqual(fresh.listOrders(), [receipt])
  assert.deepEqual(fresh.placeOrder(item), receipt)
})

test('a snapshot supports option changes without reading browser storage again', async (t) => {
  const { storage } = browser(t)
  const store = await reload()
  const before = store.getStock(item.id, item.fit)
  store.placeOrder(item)
  const orders = store.listOrders()
  let reads = 0
  storage.getItem = () => {
    reads++
    return null
  }
  assert.equal(store.getStock(item.id, item.fit, orders), before - item.quantity)
  for (const { id } of store.variants) {
    for (const fit of store.fits) store.getStock(id, fit, orders)
  }
  assert.equal(reads, 0)
})
