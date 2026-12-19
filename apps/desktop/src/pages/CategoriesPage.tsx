import React, { useState } from 'react'
import { Layers, Plus, Edit2, Trash2, X, Shirt } from 'lucide-react'
import { usePosStore, Category } from '../stores/posStore'

export const CategoriesPage: React.FC = () => {
  const { categories, products, addCategory, updateCategory, deleteCategory } = usePosStore()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    defaultGstPercent: 5,
    description: '',
  })

  const openAddModal = () => {
    setEditingCategory(null)
    setFormData({
      name: '',
      code: '',
      defaultGstPercent: 5,
      description: '',
    })
    setIsModalOpen(true)
  }

  const openEditModal = (cat: Category) => {
    setEditingCategory(cat)
    setFormData({
      name: cat.name,
      code: cat.code,
      defaultGstPercent: cat.defaultGstPercent,
      description: cat.description,
    })
    setIsModalOpen(true)
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingCategory) {
      updateCategory(editingCategory.id, formData)
    } else {
      addCategory({
        ...formData,
        status: 'active',
      })
    }
    setIsModalOpen(false)
  }

  const handleDelete = (id: string, name: string) => {
    const linkedProds = products.filter((p) => p.categoryId === id).length
    if (linkedProds > 0) {
      alert(`Cannot delete ${name} because it contains ${linkedProds} active products. Move products first.`)
      return
    }
    if (confirm(`Are you sure you want to delete category "${name}"?`)) {
      deleteCategory(id)
    }
  }

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 max-w-[1720px] mx-auto animate-in fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
            Categories & Tax Hierarchy
          </h2>
          <p className="text-xs text-[#64748B]">
            Configure retail product classifications and GST default rates
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#111827] hover:bg-[#1F2937] text-white rounded-xl text-xs font-bold shadow-md shadow-slate-900/20 transition cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Category</span>
        </button>
      </div>

      {/* Categories Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {categories.map((cat) => {
          const count = products.filter((p) => p.categoryId === cat.id).length
          const totalStock = products
            .filter((p) => p.categoryId === cat.id)
            .reduce((sum, p) => sum + p.currentStock, 0)

          return (
            <div
              key={cat.id}
              className="pos-card p-5 flex flex-col justify-between transition-all hover:border-[#12833C]"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="w-9 h-9 rounded-lg bg-emerald-50 text-[#12833C] flex items-center justify-center font-bold">
                    <Layers className="h-5 w-5" />
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-mono text-xs font-bold">
                    GST {cat.defaultGstPercent}%
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#17212B]">{cat.name}</h3>
                <span className="text-[11px] text-slate-400 font-mono block">
                  Code: {cat.code}
                </span>

                <p className="text-xs text-slate-500 mt-2 line-clamp-2">
                  {cat.description || 'No description provided.'}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <div className="text-xs text-slate-600">
                  <span className="font-bold text-[#17212B]">{count}</span> products •{' '}
                  <span className="font-bold text-[#12833C]">{totalStock}</span> units
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditModal(cat)}
                    className="p-1.5 hover:bg-slate-100 text-slate-600 hover:text-[#12833C] rounded transition"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(cat.id, cat.name)}
                    className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-[#C73535] rounded transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-4 bg-[#11161D] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {editingCategory ? 'Edit Category' : 'Create New Category'}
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
                <label className="font-bold text-slate-700">Category Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Ethnic & Kurtas"
                  className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Short Code *</label>
                  <input
                    type="text"
                    required
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    placeholder="e.g. ETHNIC"
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs font-mono uppercase"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Default GST (%)</label>
                  <select
                    value={formData.defaultGstPercent}
                    onChange={(e) => setFormData({ ...formData, defaultGstPercent: Number(e.target.value) })}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value={0}>0% (Exempt)</option>
                    <option value={5}>5%</option>
                    <option value={12}>12%</option>
                    <option value={18}>18%</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Description</label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Description for cashiers and store staff..."
                  className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#111827] hover:bg-[#1F2937] text-white font-bold rounded-lg shadow-sm"
                >
                  {editingCategory ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
