import { describe, it } from 'node:test'
import assert from 'node:assert'
import { usePosStore } from '../apps/desktop/src/stores/posStore.ts'

describe('Gift Claiming & Voucher Reset', () => {
  it('adds claimed gift with price minus (Net ₹0) and resets customer voucher to 0 upon checkout', () => {
    const store = usePosStore.getState()
    store.clearCart()

    // 1. Attach customer Raj Kumar (starts with 360 points)
    const raj = store.customers.find((c) => c.id === 'cust-1')!
    assert.ok(raj, 'Raj Kumar customer exists')
    store.setSelectedCustomer(raj)

    // 2. Add product to cart (e.g. Jeans ₹1499)
    const jeans = store.products.find((p) => p.id === 'prod-6')!
    store.addToCart(jeans, 1, jeans.variants?.[0])

    const initialCartLength = usePosStore.getState().activeCart.length
    assert.strictEqual(initialCartLength, 1, 'Jeans added to cart')

    // 3. Touch Gift option and claim a promotional gift
    store.claimGift({
      id: 'gift-2',
      name: 'Genuine Leather Key Ring + Socks Combo',
      value: 499,
    })

    const cartWithGift = usePosStore.getState().activeCart
    assert.strictEqual(cartWithGift.length, 2, 'Gift item added to cart')

    const giftItem = cartWithGift.find((i) => i.product.id.startsWith('gift-'))!
    assert.ok(giftItem, 'Gift item is in cart')
    assert.strictEqual(giftItem.unitPrice, 499, 'Gift unit price is ₹499')
    assert.strictEqual(giftItem.discountAmount, 499, 'Gift discount equals price (Price Minus)')
    assert.strictEqual(giftItem.totalPrice, 0, 'Gift total price is Net ₹0')

    // 4. Complete checkout
    const sale = store.completeCheckout({
      method: 'Cash',
      giftAllocated: 'Genuine Leather Key Ring + Socks Combo',
    })

    assert.ok(sale, 'Sale completed successfully')
    assert.strictEqual(sale.claimedGift, 'Genuine Leather Key Ring + Socks Combo', 'Sale records claimed gift')

    // 5. Verify customer's voucher points are reset to 0
    const updatedRaj = usePosStore.getState().customers.find((c) => c.id === 'cust-1')!
    assert.strictEqual(
      updatedRaj.loyaltyPoints,
      0,
      'Customer gift voucher balance resets and starts from 0 for subsequent purchases'
    )
  })
})
