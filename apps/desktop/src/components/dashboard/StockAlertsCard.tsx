import React from 'react'
import { Bell, ArrowUpRight, Shirt } from 'lucide-react'
import { usePosStore } from '../../stores/posStore'
import prodShirt from '../../assets/prod-shirt.png'
import prodJeans from '../../assets/prod-jeans.png'
import prodTshirt from '../../assets/prod-tshirt.png'

interface StockAlertsCardProps {
  onViewProducts: () => void
}

export const StockAlertsCard: React.FC<StockAlertsCardProps> = ({
  onViewProducts,
}) => {
  const { products } = usePosStore()

  // Live low stock items sorted by lowest stock first
  const lowItems = products
    .filter((p) => p.currentStock <= p.minStockThreshold)
    .sort((a, b) => a.currentStock - b.currentStock)
    .slice(0, 4)

  const displayItems = lowItems.length > 0
    ? lowItems
    : [...products].sort((a, b) => a.currentStock - b.currentStock).slice(0, 4)

  const fallbackThumb = (name: string) => {
    const lower = name.toLowerCase()
    if (lower.includes('jean') || lower.includes('trouser')) return prodJeans
    if (lower.includes('t-shirt') || lower.includes('tee')) return prodTshirt
    return prodShirt
  }

  return (
    <div className="pos-card p-5 flex flex-col justify-between h-full">
      {/* Header matching mockup */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#FFF2F0] border border-[#FADBD6] text-[#C73535] flex items-center justify-center shrink-0">
            <Bell className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-[15px] font-bold text-[#1A1411]">Stock Alerts</h3>
            <span className="text-[11px] text-[#6E655D]">Reorder threshold watch</span>
          </div>
        </div>

        <button
          onClick={onViewProducts}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#9C6C38] hover:text-[#1A1411] transition-colors cursor-pointer group"
        >
          <span>View All</span>
          <ArrowUpRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
        </button>
      </div>

      {/* Low Stock Items Rows matching mockup */}
      <div className="space-y-2 flex-1 flex flex-col justify-center">
        {displayItems.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#8E8479]">
            <Shirt className="h-6 w-6 mx-auto mb-1 opacity-40" />
            All products stocked well!
          </div>
        ) : (
          displayItems.map((item) => (
            <div
              key={item.id}
              onClick={onViewProducts}
              className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-[#FAF7F2] hover:bg-[#F3ECE2] border border-[#EFE7DB] transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-white border border-[#EAE2D6] p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                  <img
                    src={item.imageUrl || fallbackThumb(item.name)}
                    alt={item.name}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#1A1411] truncate">
                    {item.name} {item.size && item.size !== 'Free Size' ? `(${item.size})` : ''}
                  </div>
                  <div className="text-[10px] font-mono text-[#8E8479] truncate">
                    SKU: {item.sku}
                  </div>
                </div>
              </div>

              <span
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold shrink-0 border ${
                  item.currentStock <= item.minStockThreshold
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {item.currentStock <= 0 ? 'Out of stock' : `Only ${item.currentStock} left`}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
