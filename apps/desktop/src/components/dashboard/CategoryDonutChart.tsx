import React from 'react'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { PieChart as PieIcon } from 'lucide-react'
import { categorySalesData } from '../../data/dashboardData'
import alanLogoImg from '../../assets/alan-logo.png'

export const CategoryDonutChart: React.FC = () => {
  const totalAmount = categorySalesData.reduce((acc, curr) => acc + curr.amount, 0)

  const CustomDonutTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload
      return (
        <div className="bg-[#181412] text-white p-2.5 rounded-lg shadow-lg border border-[#3B3028] text-xs">
          <div className="font-semibold text-white flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ backgroundColor: data.color }}
            />
            {data.name}
          </div>
          <div className="text-[#A3988E] mt-1">
            Revenue:{' '}
            <span className="text-[#E8C99B] font-bold num-tabular">
              ₹{data.amount.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="text-[#A3988E]">
            Share:{' '}
            <span className="text-white font-semibold">{data.percentage}%</span>
          </div>
        </div>
      )
    }
    return null
  }

  return (
    <div className="pos-card p-5 flex flex-col justify-between h-full">
      {/* Header */}
      <div className="flex items-center gap-2.5 mb-2">
        <div className="w-8 h-8 rounded-lg bg-[#F6F0E6] border border-[#EAE2D6] text-[#B88246] flex items-center justify-center">
          <PieIcon className="h-4 w-4" />
        </div>
        <div>
          <h3 className="text-[15px] font-bold text-[#1A1411]">Category-wise Sales</h3>
          <span className="text-[11px] text-[#6E655D]">Revenue distribution</span>
        </div>
      </div>

      {/* Content: Donut with Alan Crest + Legend */}
      <div className="flex items-center justify-between gap-4 my-auto">
        {/* Left: Donut Chart with Alan Stag Crest in Center */}
        <div className="relative w-[154px] h-[154px] shrink-0 flex items-center justify-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip content={<CustomDonutTooltip />} />
              <Pie
                data={categorySalesData}
                dataKey="amount"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={48}
                outerRadius={72}
                paddingAngle={3}
                stroke="none"
              >
                {categorySalesData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>

          {/* Center Text + Alan Stag Emblem */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <img src={alanLogoImg} alt="Alan" className="h-6 w-auto object-contain opacity-90 mb-0.5" />
            <span className="text-[14px] font-black text-[#1A1411] num-tabular leading-tight">
              ₹{totalAmount.toLocaleString('en-IN')}
            </span>
            <span className="text-[9.5px] text-[#6E655D] font-semibold uppercase tracking-wider">
              Total Sales
            </span>
          </div>
        </div>

        {/* Right: Category Legend */}
        <div className="flex-1 space-y-2 min-w-0">
          {categorySalesData.map((cat) => (
            <div
              key={cat.name}
              className="flex items-center justify-between text-xs py-1 border-b border-dashed border-[#EFE9DF] last:border-none"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="text-[#1A1411] font-semibold truncate">
                  {cat.name}
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-[#8E8479] font-medium text-[11px]">
                  {cat.percentage}%
                </span>
                <span className="text-[#1A1411] font-bold num-tabular text-[12px]">
                  ₹{cat.amount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
