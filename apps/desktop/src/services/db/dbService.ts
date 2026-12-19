import type {
  Product,
  Category,
  Customer,
  Vendor,
  Sale,
  ReturnRecord,
  ExchangeRecord,
  StockMovement,
} from '../../stores/posStore.ts'
import { apiRequest } from '../api/apiClient.ts'

export interface DbStatus {
  connected: boolean
  latencyMs: number
  dbName: string
  error?: string
}

async function saveEntity(entity: string, payload: any): Promise<boolean> {
  try {
    const res = await apiRequest<{ success?: boolean }>('/api/pos/entity', {
      method: 'POST',
      body: { entity, payload },
    })
    return Boolean(res?.success)
  } catch (err) {
    console.warn(`API entity sync failed (${entity}):`, err)
    return false
  }
}

export const dbService = {
  async testConnection(): Promise<DbStatus> {
    const start = performance.now()
    try {
      const res = await apiRequest<{ ok?: boolean; service?: string; error?: string }>('/api/health', {
        method: 'GET',
        auth: false,
      })
      const latencyMs = Math.round(performance.now() - start)
      if (res?.ok) {
        return {
          connected: true,
          latencyMs,
          dbName: 'neondb (API)',
        }
      }
      return {
        connected: false,
        latencyMs: 0,
        dbName: 'offline',
        error: res?.error || 'Health check failed',
      }
    } catch (err: any) {
      return {
        connected: false,
        latencyMs: 0,
        dbName: 'offline',
        error: err?.message || 'Network unavailable',
      }
    }
  },

  async fetchProducts(): Promise<Product[]> {
    const sync = await this.syncAllFromCloud()
    return sync.data?.products || []
  },

  async saveProduct(p: Product): Promise<boolean> {
    return saveEntity('product', p)
  },

  async deleteProduct(id: string): Promise<boolean> {
    return saveEntity('deleteProduct', { id })
  },

  async fetchCategories(): Promise<Category[]> {
    const sync = await this.syncAllFromCloud()
    return sync.data?.categories || []
  },

  async saveCategory(c: Category): Promise<boolean> {
    return saveEntity('category', c)
  },

  async fetchCustomers(): Promise<Customer[]> {
    const sync = await this.syncAllFromCloud()
    return sync.data?.customers || []
  },

  async saveCustomer(c: Customer): Promise<boolean> {
    return saveEntity('customer', c)
  },

  async fetchVendors(): Promise<Vendor[]> {
    const sync = await this.syncAllFromCloud()
    return sync.data?.vendors || []
  },

  async saveVendor(v: Vendor): Promise<boolean> {
    return saveEntity('vendor', v)
  },

  async fetchSales(): Promise<Sale[]> {
    const sync = await this.syncAllFromCloud()
    return sync.data?.sales || []
  },

  async saveSale(s: Sale): Promise<boolean> {
    return saveEntity('sale', s)
  },

  async updateSaleStatus(
    invoiceNo: string,
    status: Sale['status'],
    returnStatus?: Sale['returnStatus']
  ): Promise<boolean> {
    return saveEntity('saleStatus', { invoiceNo, status, returnStatus })
  },

  async fetchReturns(): Promise<ReturnRecord[]> {
    const sync = await this.syncAllFromCloud()
    return sync.data?.returns || []
  },

  async saveReturn(r: ReturnRecord): Promise<boolean> {
    return saveEntity('return', r)
  },

  async fetchExchanges(): Promise<ExchangeRecord[]> {
    const sync = await this.syncAllFromCloud()
    return sync.data?.exchanges || []
  },

  async saveExchange(e: ExchangeRecord): Promise<boolean> {
    return saveEntity('exchange', e)
  },

  async recordStockMovement(m: StockMovement): Promise<boolean> {
    return saveEntity('stockMovement', m)
  },

  async syncAllFromCloud(): Promise<{
    success: boolean
    counts: Record<string, number>
    data?: any
  }> {
    try {
      const res = await apiRequest<{
        success: boolean
        counts?: Record<string, number>
        data?: any
      }>('/api/pos/sync', { method: 'GET' })

      if (res?.success && res.data) {
        return {
          success: true,
          counts: res.counts || {},
          data: res.data,
        }
      }
      return { success: false, counts: {} }
    } catch (err) {
      console.warn('Cloud synchronization error:', err)
      return { success: false, counts: {} }
    }
  },
}
