import { describe, it } from 'node:test'
import assert from 'node:assert'
import { usePosStore } from '../apps/desktop/src/stores/posStore.ts'

describe('Product Image Upload & Storage', () => {
  it('allows creating a product with an uploaded image data URL and updates it cleanly', () => {
    const store = usePosStore.getState()

    const mockImageDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

    // 1. Add product with image
    const newProduct = {
      name: 'Designer Italian Blazer',
      sku: 'SQ-BLZ-001',
      barcode: 'BLZ9901',
      barcodeMode: 'shared' as const,
      hasSeparateSizeStock: false,
      categoryId: 'cat-3',
      categoryName: 'Formal',
      purchasePrice: 2200,
      sellingPrice: 4999,
      gstPercent: 12,
      currentStock: 25,
      minStockThreshold: 5,
      size: '40R',
      color: 'Midnight Navy',
      status: 'active' as const,
      imageUrl: mockImageDataUrl,
    }

    store.addProduct(newProduct)

    const created = usePosStore.getState().products.find((p) => p.barcode === 'BLZ9901')
    assert.ok(created, 'Product with image was created')
    assert.strictEqual(created.imageUrl, mockImageDataUrl, 'Product image URL matches uploaded data')

    // 2. Update product image
    const updatedMockImage = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR42mNk+M9QzwAEjAwMDAwAFAcBAV3N3s4AAAAASUVORK5CYII='
    store.updateProduct(created.id, {
      ...created,
      imageUrl: updatedMockImage,
    })

    const updated = usePosStore.getState().products.find((p) => p.id === created.id)
    assert.ok(updated, 'Updated product found')
    assert.strictEqual(updated.imageUrl, updatedMockImage, 'Product image was updated successfully')
  })
})
