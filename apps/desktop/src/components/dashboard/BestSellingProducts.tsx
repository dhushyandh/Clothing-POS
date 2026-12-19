import React, { useState } from 'react'
import { Trophy, ChevronDown } from 'lucide-react'
import { bestSellingProductsData } from '../../data/dashboardData'
import prodTshirt from '../../assets/prod-tshirt.png'
import prodShirt from '../../assets/prod-shirt.png'
import prodJeans from '../../assets/prod-jeans.png'
import prodTrousers from '../../assets/prod-trousers.png'
import prodPolo from '../../assets/prod-polo.png'

const productImages: Record<string, string> = {
  tshirt: prodTshirt,
  shirt: prodShirt,
  jeans: prodJeans,
  trousers: prodTrousers,
  polo: prodPolo,
}

export const BestSellingProducts: React.FC = () => {
  const [filterRange, setFilterRange] = useState('This Week')

  return (
    <div className="pos-card p-5 flex flex-col justify-between h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#F6F0E6] border border-[#EAE2D6] text-[#B88246] flex items-center justify-center">
            <Trophy className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-[15px] font-bold text-[#1A1411]">
              Best Selling Products
            </h3>
            <span className="text-[11px] text-[#6E655D]">Top revenue movers</span>
          </div>
        </div>

        {/* Filter dropdown pill */}
        <div className="relative">
          <button
            onClick={() => setFilterRange(filterRange === 'This Week' ? 'This Month' : 'This Week')}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-[#F6F2EC] hover:bg-[#EDE6DA] border border-[#E5DDD0] rounded-lg text-xs font-semibold text-[#1A1411] transition-colors cursor-pointer"
          >
            <span>{filterRange}</span>
            <ChevronDown className="h-3 w-3 text-[#6E655D]" />
          </button>
        </div>
      </div>

      {/* Table / List */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E7E9ED] text-[#64748B] font-semibold">
              <th className="pb-2.5 font-medium">Product</th>
              <th className="pb-2.5 font-medium text-right">Qty Sold</th>
              <th className="pb-2.5 font-medium text-right">Sales</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F3F6]">
            {bestSellingProductsData.map((item) => (
              <tr
                key={item.id}
                className="hover:bg-[#F8FAFC] transition-colors group cursor-pointer"
              >
                <td className="py-2.5 flex items-center gap-2.5 min-w-[180px]">
                  <div className="w-7 h-7 rounded bg-slate-50 flex items-center justify-center shrink-0 border border-slate-100 overflow-hidden">
                    <img
                      src={productImages[item.imageType]}
                      alt={item.name}
                      className="w-6 h-6 object-contain"
                    />
                  </div>
                  <span className="font-semibold text-[#17212B] truncate group-hover:text-[#12833C] transition-colors">
                    {item.name}
                  </span>
                </td>
                <td className="py-2.5 text-right font-bold text-[#17212B] num-tabular">
                  {item.quantitySold}
                </td>
                <td className="py-2.5 text-right font-bold text-[#17212B] num-tabular">
                  ₹{item.totalSales.toLocaleString('en-IN')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
