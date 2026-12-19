import React, { useState } from 'react'
import {
  Gift,
  Plus,
  Edit2,
  Trash2,
  X,
  ToggleLeft,
  ToggleRight,
  CheckCircle2,
  Sparkles,
  Award,
} from 'lucide-react'
import { usePosStore, GiftScheme } from '../stores/posStore'

export const GiftSchemesPage: React.FC = () => {
  const { giftSchemes, addGiftScheme, updateGiftScheme, toggleGiftScheme } = usePosStore()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingScheme, setEditingScheme] = useState<GiftScheme | null>(null)

  const [formData, setFormData] = useState({
    threshold: 2000,
    giftName: '',
    stock: 20,
  })

  const openAddModal = () => {
    setEditingScheme(null)
    setFormData({ threshold: 5000, giftName: '', stock: 25 })
    setIsModalOpen(true)
  }

  const openEditModal = (scheme: GiftScheme) => {
    setEditingScheme(scheme)
    setFormData({
      threshold: scheme.threshold,
      giftName: scheme.giftName,
      stock: scheme.stock,
    })
    setIsModalOpen(true)
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingScheme) {
      updateGiftScheme(editingScheme.id, formData)
    } else {
      addGiftScheme({ ...formData, active: true })
    }
    setIsModalOpen(false)
  }

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 max-w-[1720px] mx-auto animate-in fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
            Free Gift Schemes on Purchase
          </h2>
          <p className="text-xs text-[#64748B]">
            Configure tiered purchase thresholds (up to ₹18,000) and manage promotional gifts
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#111827] hover:bg-[#1F2937] text-white rounded-xl text-xs font-bold shadow-md shadow-slate-900/20 transition cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Gift Scheme Tier</span>
        </button>
      </div>

      {/* Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0D1117] to-[#161D26] p-5 text-white flex items-center justify-between border border-[#2D3848]">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#C9A45A]/20 border border-[#C9A45A]/40 flex items-center justify-center text-[#E5BB59]">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <span className="shimmer-text-gold">Customer Promotional Incentive</span>
              <span className="text-xs bg-[#E5BB59] text-[#071F1C] px-2.5 py-0.5 rounded font-black shimmer-badge border border-[#F5DE9B]">
                UP TO ₹18,000
              </span>
            </h3>
            <p className="text-xs text-[#A3C2BC] mt-0.5">
              Cashiers are automatically prompted to allocate free gifts during POS billing whenever customer bill reaches minimum spend.
            </p>
          </div>
        </div>
      </div>

      {/* Schemes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {giftSchemes.map((scheme) => (
          <div
            key={scheme.id}
            className={`pos-card p-5 flex flex-col justify-between transition-all ${
              scheme.active ? 'hover:border-[#12833C]' : 'opacity-60 bg-slate-50'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="px-3 py-1 rounded-lg bg-[#0D1117] text-[#E5BB59] font-black text-xs border border-[#C9A45A]/30 flex items-center gap-1.5 font-mono">
                  <span>Min Spend:</span>
                  <span>₹{scheme.threshold.toLocaleString('en-IN')}</span>
                </div>

                <button
                  onClick={() => toggleGiftScheme(scheme.id)}
                  className="flex items-center gap-1 text-xs font-bold cursor-pointer"
                >
                  {scheme.active ? (
                    <span className="text-[#12833C] flex items-center gap-1">
                      <ToggleRight className="h-6 w-6 text-[#12833C]" />
                      Active
                    </span>
                  ) : (
                    <span className="text-slate-400 flex items-center gap-1">
                      <ToggleLeft className="h-6 w-6 text-slate-400" />
                      Paused
                    </span>
                  )}
                </button>
              </div>

              <h4 className="text-sm font-bold text-[#17212B]">{scheme.giftName}</h4>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <div>
                <span className="text-slate-500 font-medium">Available Units: </span>
                <span className="font-extrabold text-emerald-700 font-mono">
                  {scheme.stock} pcs
                </span>
              </div>

              <button
                onClick={() => openEditModal(scheme)}
                className="p-1.5 text-slate-500 hover:text-[#12833C] hover:bg-slate-100 rounded transition"
              >
                <Edit2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-4 bg-[#11161D] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {editingScheme ? 'Edit Gift Scheme Tier' : 'Add New Free Gift Scheme'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Purchase Threshold Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min={500}
                  step={500}
                  value={formData.threshold}
                  onChange={(e) => setFormData({ ...formData, threshold: Number(e.target.value) })}
                  className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Gift Article Title *</label>
                <input
                  type="text"
                  required
                  value={formData.giftName}
                  onChange={(e) => setFormData({ ...formData, giftName: e.target.value })}
                  placeholder="e.g. Men’s Reversible Leather Belt"
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Initial Promotional Stock (Units) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={formData.stock}
                  onChange={(e) => setFormData({ ...formData, stock: Number(e.target.value) })}
                  className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#111827] hover:bg-[#1F2937] text-white font-bold rounded-lg shadow-sm"
                >
                  {editingScheme ? 'Save Changes' : 'Create Scheme'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
