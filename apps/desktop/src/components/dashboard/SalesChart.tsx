import React, { useState } from 'react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { TrendingUp } from 'lucide-react'
import { TimeRange } from '../../types/dashboard'
import {
  weeklySalesData,
  monthlySalesData,
  yearlySalesData,
} from '../../data/dashboardData'

export const SalesChart: React.FC = () => {
  const [timeRange, setTimeRange] = useState<TimeRange>('week')

  const getData = () => {
    switch (timeRange) {
      case 'month':
        return monthlySalesData
      case 'year':
        return yearlySalesData
      case 'week':
      default:
        return weeklySalesData
    }
  }

  const formatYAxis = (val: number) => {
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`
    if (val >= 1000) return `₹${Math.round(val / 1000)}K`
    return `₹${val}`
  }

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload
      return (
        <div className="bg-[#181412] text-white p-3 rounded-lg shadow-xl border border-[#3B3028] text-xs">
          <div className="font-semibold text-[#E8C99B] mb-1">{label}</div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#A3988E]">Sales Revenue:</span>
            <span className="font-bold text-white num-tabular">
              ₹{data.sales.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 mt-0.5">
            <span className="text-[#A3988E]">Bills Generated:</span>
            <span className="font-semibold text-[#E8C99B] num-tabular">
              {data.bills} bills
            </span>
          </div>
        </div>
      )
    }
    return null
  }

  return (
    <div className="pos-card p-5 flex flex-col justify-between h-full">
      {/* Chart Header */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#F6F0E6] border border-[#EAE2D6] text-[#B88246] flex items-center justify-center">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-[15px] font-bold text-[#1A1411]">Sales Overview</h3>
            <span className="text-[11px] text-[#6E655D]">
              Revenue trend & bill volume
            </span>
          </div>
        </div>

        {/* Timeframe switch buttons */}
        <div className="flex items-center p-0.5 bg-[#F4EFE7] rounded-xl border border-[#E5DDD0]">
          <button
            onClick={() => setTimeRange('week')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              timeRange === 'week'
                ? 'bg-[#1A1411] text-white shadow-sm'
                : 'text-[#6E655D] hover:text-[#1A1411]'
            }`}
          >
            This Week
          </button>
          <button
            onClick={() => setTimeRange('month')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              timeRange === 'month'
                ? 'bg-[#1A1411] text-white shadow-sm'
                : 'text-[#6E655D] hover:text-[#1A1411]'
            }`}
          >
            This Month
          </button>
          <button
            onClick={() => setTimeRange('year')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              timeRange === 'year'
                ? 'bg-[#1A1411] text-white shadow-sm'
                : 'text-[#6E655D] hover:text-[#1A1411]'
            }`}
          >
            This Year
          </button>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="h-[205px] w-full relative">
        {/* Peak indicator badge for Saturday when in 'week' view */}
        {timeRange === 'week' && (
          <div className="absolute top-1 right-12 z-10 hidden sm:flex items-center gap-1.5 bg-[#1A1411] text-[#E8C99B] text-[11px] font-bold px-3 py-1 rounded-full shadow-md border border-[#C89B62]/40">
            <span>Sat Peak:</span>
            <span className="text-white num-tabular">₹52,400</span>
          </div>
        )}

        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={getData()}
            margin={{ top: 15, right: 10, left: -10, bottom: 0 }}
          >
            <defs>
              <linearGradient id="alanGoldSalesGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#B88246" stopOpacity={0.38} />
                <stop offset="95%" stopColor="#B88246" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="#EFE9DF"
            />
            <XAxis
              dataKey="label"
              stroke="#8C8177"
              fontSize={11}
              tickLine={false}
              axisLine={{ stroke: '#E5DDD0' }}
            />
            <YAxis
              stroke="#8C8177"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              tickFormatter={formatYAxis}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="sales"
              stroke="#B88246"
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#alanGoldSalesGradient)"
              dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#B88246', strokeWidth: 2 }}
              activeDot={{
                r: 6,
                fill: '#B88246',
                stroke: '#FFFFFF',
                strokeWidth: 2,
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
