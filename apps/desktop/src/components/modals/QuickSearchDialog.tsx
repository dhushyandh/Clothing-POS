import React, { useState, useEffect } from 'react'
import { Search, X, Shirt, Receipt, User, ArrowRight } from 'lucide-react'

interface QuickSearchDialogProps {
  isOpen: boolean
  onClose: () => void
  onSelectProduct?: (sku: string) => void
  onSelectInvoice?: (inv: string) => void
}

const mockSearchItems = [
  { type: 'product', title: 'Basic T-Shirt (Round Neck)', subtitle: 'TS-RN-001 • Category: T-Shirts', price: '₹499', stock: '142 in stock' },
  { type: 'product', title: 'Casual Shirt (Checks - Navy/White)', subtitle: 'SH-CHK-014 • Category: Shirts', price: '₹999', stock: '68 in stock' },
  { type: 'product', title: 'Slim Fit Denim Jeans (Dark Indigo)', subtitle: 'JN-SLM-008 • Category: Jeans', price: '₹1,499', stock: '45 in stock' },
  { type: 'product', title: 'Cargo Trousers 6-Pocket (Olive)', subtitle: 'TR-CRG-022 • Category: Trousers', price: '₹1,299', stock: '32 in stock' },
  { type: 'invoice', title: 'INV-004328 • Raj Kumar', subtitle: '₹1,999 • UPI • Today, 08:42 PM', price: '3 items', stock: 'Completed' },
  { type: 'invoice', title: 'INV-004327 • Suresh M', subtitle: '₹4,500 • Card • Today, 08:15 PM', price: '4 items', stock: 'Completed' },
  { type: 'customer', title: 'Raj Kumar', subtitle: '+91 98401 23456 • 14 Visits', price: '₹18,450 spent', stock: 'Loyalty Tier: Gold' },
  { type: 'customer', title: 'Suresh M', subtitle: '+91 97910 88219 • 8 Visits', price: '₹9,800 spent', stock: 'Loyalty Tier: Silver' },
]

export const QuickSearchDialog: React.FC<QuickSearchDialogProps> = ({
  isOpen,
  onClose,
}) => {
  const [query, setQuery] = useState('')

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (isOpen) {
          onClose()
        }
      }
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const filtered = mockSearchItems.filter(
    (item) =>
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.subtitle.toLowerCase().includes(query.toLowerCase())
  )

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-300 w-full max-w-2xl overflow-hidden flex flex-col">
        {/* Search input header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 bg-slate-50">
          <Search className="h-5 w-5 text-[#C9A45A]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products by SKU, name or barcode, invoices, customers..."
            className="flex-1 bg-transparent border-none outline-none text-sm text-[#17212B] placeholder:text-slate-400 font-medium"
          />
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[380px] overflow-y-auto p-2 divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No matching products, invoices, or customers found.
            </div>
          ) : (
            filtered.map((item, index) => (
              <div
                key={index}
                onClick={onClose}
                className="p-3 flex items-center justify-between hover:bg-slate-50 rounded-lg cursor-pointer transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-100 text-slate-600 group-hover:bg-emerald-50 group-hover:text-emerald-700 transition">
                    {item.type === 'product' && <Shirt className="h-4 w-4" />}
                    {item.type === 'invoice' && <Receipt className="h-4 w-4" />}
                    {item.type === 'customer' && <User className="h-4 w-4" />}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#17212B] group-hover:text-[#12833C] transition">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {item.subtitle}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-xs font-bold text-[#17212B] num-tabular">
                    {item.price}
                  </div>
                  <div className="text-[10px] text-slate-400">{item.stock}</div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer shortcuts hint */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>Navigate with arrows, Enter to select</span>
          <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">
            ESC to close
          </span>
        </div>
      </div>
    </div>
  )
}
