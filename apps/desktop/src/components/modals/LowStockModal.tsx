import React from 'react'
import { X, AlertTriangle, ArrowRight, PlusCircle, Package } from 'lucide-react'
import { lowStockAlertsData } from '../../data/dashboardData'

interface LowStockModalProps {
  isOpen: boolean
  onClose: () => void
  onReorder?: (item: any) => void
}

export const LowStockModal: React.FC<LowStockModalProps> = ({
  isOpen,
  onClose,
  onReorder,
}) => {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-300 w-full max-w-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-[#11161D] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-[#C73535]" />
            <div>
              <h3 className="text-sm font-bold">Low Stock Critical Alerts</h3>
              <p className="text-[11px] text-slate-400">
                Products currently below inventory safety threshold
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content Table */}
        <div className="p-4 max-h-[420px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-semibold pb-2">
                <th className="pb-2">Product Name & SKU</th>
                <th className="pb-2 text-center">Category</th>
                <th className="pb-2 text-center">Current</th>
                <th className="pb-2 text-center">Min Buffer</th>
                <th className="pb-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lowStockAlertsData.map((prod) => (
                <tr key={prod.id} className="hover:bg-slate-50">
                  <td className="py-2.5">
                    <div className="font-bold text-[#17212B]">{prod.name}</div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      SKU: {prod.sku} • Barcode: {prod.barcode}
                    </div>
                  </td>
                  <td className="py-2.5 text-center">
                    <span className="px-2 py-0.5 bg-slate-100 rounded text-[11px] font-medium text-slate-700">
                      {prod.category}
                    </span>
                  </td>
                  <td className="py-2.5 text-center">
                    <span className="px-2 py-0.5 bg-rose-50 border border-rose-200 text-[#C73535] font-extrabold rounded text-xs num-tabular">
                      {prod.currentStock} {prod.unit}
                    </span>
                  </td>
                  <td className="py-2.5 text-center text-slate-600 font-medium num-tabular">
                    {prod.minThreshold} {prod.unit}
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      onClick={() =>
                        alert(`Creating purchase inward draft for: ${prod.name}`)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#111827] hover:bg-[#1F2937] text-white rounded text-[11px] font-bold shadow-xs transition"
                    >
                      <PlusCircle className="h-3 w-3" />
                      <span>Reorder</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-100 border-t border-slate-200 flex justify-between items-center text-xs">
          <span className="text-slate-600 font-medium">
            24 Total low stock products across all racks
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
