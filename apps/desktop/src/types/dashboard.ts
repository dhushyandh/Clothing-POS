export type TimeRange = 'week' | 'month' | 'year'

export interface KpiItem {
  id: string
  title: string
  value: string
  numValue?: number
  changePercent?: number
  trend?: 'up' | 'down' | 'neutral'
  changeLabel?: string
  iconName: string
  iconBgColor: string
  iconColor: string
  isAlert?: boolean
}

export interface SalesDataPoint {
  label: string
  sales: number
  bills: number
  prevSales?: number
}

export interface CategorySalesPoint {
  name: string
  percentage: number
  amount: number
  color: string
}

export interface Transaction {
  id: string
  invoiceNo: string
  customerName: string
  customerPhone?: string
  amount: number
  paymentMethod: 'UPI' | 'Card' | 'Cash' | 'Split'
  timestamp: string
  itemsCount: number
  cashierName: string
}

export interface BestSellingProduct {
  id: string
  name: string
  category: string
  quantitySold: number
  totalSales: number
  imageType: 'tshirt' | 'shirt' | 'jeans' | 'trousers' | 'polo'
  currentStock: number
}

export interface VendorOutstanding {
  totalAmount: number
  vendorCount: number
  invoiceCount: number
  vendors: Array<{
    id: string
    name: string
    phone: string
    dueAmount: number
    invoiceNo: string
    dueDate: string
  }>
}

export interface LowStockAlert {
  id: string
  name: string
  sku: string
  barcode: string
  category: string
  currentStock: number
  minThreshold: number
  sellingPrice: number
  unit: string
}
