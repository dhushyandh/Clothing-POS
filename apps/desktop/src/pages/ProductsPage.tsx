import React, { useState } from 'react'
import {
  Shirt,
  Plus,
  Search,
  Filter,
  Edit2,
  Trash2,
  X,
  CheckCircle2,
  AlertTriangle,
  Barcode,
  ArrowUpDown,
  Printer,
  Sparkles,
  History,
  Layers,
  Check,
  Image as ImageIcon,
  Upload,
} from 'lucide-react'
import { usePosStore, Product, ProductVariant } from '../stores/posStore'
import { generateBarcodeValue, validateBarcode, generateBarcodeSvg } from '../utils/barcodeUtils'
import { BarcodeLabelPrintModal } from '../components/modals/BarcodeLabelPrintModal'

const STANDARD_SIZES = ['S', 'M', 'L', 'XL', 'XXL']

export const ProductsPage: React.FC = () => {
  const {
    products,
    categories,
    addProduct,
    updateProduct,
    updateProductBarcode,
    deleteProduct,
    currentCashier,
  } = usePosStore()

  const [search, setSearch] = useState('')
  const [selectedCat, setSelectedCat] = useState('all')
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all')

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)

  // Label Printing Modal State
  const [printingProduct, setPrintingProduct] = useState<Product | null>(null)

  // Form State
  const [formData, setFormData] = useState<{
    name: string
    sku: string
    barcode: string
    barcodeMode: 'shared' | 'variant'
    hasSeparateSizeStock: boolean
    variants: ProductVariant[]
    categoryId: string
    purchasePrice: number
    sellingPrice: number
    gstPercent: number
    currentStock: number
    minStockThreshold: number
    size: string
    color: string
    imageUrl: string
  }>({
    name: '',
    sku: '',
    barcode: '',
    barcodeMode: 'shared',
    hasSeparateSizeStock: false,
    variants: [],
    categoryId: '',
    purchasePrice: 0,
    sellingPrice: 0,
    gstPercent: 5,
    currentStock: 0,
    minStockThreshold: 10,
    size: '',
    color: '',
    imageUrl: '',
  })

  const [formError, setFormError] = useState<string | null>(null)

  const openAddModal = () => {
    setEditingProduct(null)
    setFormError(null)

    const initialCat = categories[0]
    const initialCatName = initialCat?.name || 'T-Shirts'
    const existingBarcodes = products.map((p) => p.barcode)
    const autoBarcode = generateBarcodeValue(initialCatName, existingBarcodes)

    setFormData({
      name: '',
      sku: `SQ-${Date.now().toString().slice(-4)}`,
      barcode: autoBarcode,
      barcodeMode: 'shared',
      hasSeparateSizeStock: false,
      variants: STANDARD_SIZES.map((sz, i) => ({
        id: `var-new-${i}`,
        size: sz,
        currentStock: 10,
      })),
      categoryId: initialCat?.id || '',
      purchasePrice: 400,
      sellingPrice: 899,
      gstPercent: 5,
      currentStock: 50,
      minStockThreshold: 8,
      size: 'Free Size',
      color: 'Solid',
      imageUrl: '',
    })
    setIsModalOpen(true)
  }

  const openEditModal = (prod: Product) => {
    setEditingProduct(prod)
    setFormError(null)

    setFormData({
      name: prod.name,
      sku: prod.sku,
      barcode: prod.barcode,
      barcodeMode: prod.barcodeMode || 'shared',
      hasSeparateSizeStock: !!prod.hasSeparateSizeStock,
      variants: prod.variants && prod.variants.length > 0
        ? [...prod.variants]
        : STANDARD_SIZES.map((sz, i) => ({
            id: `var-${prod.id}-${i}`,
            size: sz,
            currentStock: Math.floor(prod.currentStock / 5) || 5,
          })),
      categoryId: prod.categoryId,
      purchasePrice: prod.purchasePrice,
      sellingPrice: prod.sellingPrice,
      gstPercent: prod.gstPercent,
      currentStock: prod.currentStock,
      minStockThreshold: prod.minStockThreshold,
      size: prod.size,
      color: prod.color,
      imageUrl: prod.imageUrl || '',
    })
    setIsModalOpen(true)
  }

  // Auto-generate barcode handler
  const handleAutoGenerate = () => {
    const cat = categories.find((c) => c.id === formData.categoryId)
    const catName = cat ? cat.name : 'General'
    const existing = products.map((p) => p.barcode)
    const gen = generateBarcodeValue(catName, existing)
    setFormData((prev) => ({ ...prev, barcode: gen }))
  }

  // Variant size stock change handler
  const handleVariantStockChange = (size: string, stockVal: number) => {
    const updatedVariants = formData.variants.map((v) =>
      v.size === size ? { ...v, currentStock: Math.max(0, stockVal) } : v
    )
    const totalVariantStock = updatedVariants.reduce((sum, v) => sum + v.currentStock, 0)
    setFormData((prev) => ({
      ...prev,
      variants: updatedVariants,
      currentStock: totalVariantStock,
    }))
  }

  // Product Image File Upload Handler
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 5 * 1024 * 1024) {
      setFormError('Image file is too large. Please select an image under 5MB.')
      return
    }

    const reader = new FileReader()
    reader.onload = (event) => {
      const result = event.target?.result as string
      if (result) {
        setFormData((prev) => ({ ...prev, imageUrl: result }))
      }
    }
    reader.readAsDataURL(file)
  }

  const handleRemoveImage = () => {
    setFormData((prev) => ({ ...prev, imageUrl: '' }))
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    const cleanBarcode = formData.barcode.trim()
    const barcodeCheck = validateBarcode(cleanBarcode)
    if (!barcodeCheck.valid) {
      setFormError(barcodeCheck.error || 'Invalid barcode format.')
      return
    }

    // Check duplicate barcode
    const duplicate = products.find(
      (p) =>
        p.status === 'active' &&
        p.barcode.toLowerCase() === cleanBarcode.toLowerCase() &&
        (!editingProduct || p.id !== editingProduct.id)
    )
    if (duplicate) {
      setFormError(
        `Barcode "${cleanBarcode}" is already assigned to active product "${duplicate.name}". Barcodes must be unique.`
      )
      return
    }

    const cat = categories.find((c) => c.id === formData.categoryId)
    const categoryName = cat ? cat.name : 'General'

    // Calculate final stock if separate size stock is enabled
    let finalStock = formData.currentStock
    if (formData.hasSeparateSizeStock && formData.variants.length > 0) {
      finalStock = formData.variants.reduce((acc, v) => acc + (v.currentStock || 0), 0)
    }

    try {
      if (editingProduct) {
        // If barcode was updated, record in barcode audit trail
        if (editingProduct.barcode !== cleanBarcode) {
          const barcodeUpdateRes = updateProductBarcode(
            editingProduct.id,
            cleanBarcode,
            currentCashier.name
          )
          if (!barcodeUpdateRes.success) {
            setFormError(barcodeUpdateRes.error || 'Failed to update barcode.')
            return
          }
        }

        updateProduct(editingProduct.id, {
          ...formData,
          barcode: cleanBarcode,
          currentStock: finalStock,
          categoryName,
        })
      } else {
        addProduct({
          ...formData,
          barcode: cleanBarcode,
          currentStock: finalStock,
          categoryName,
          status: 'active',
        })
      }
      setIsModalOpen(false)
    } catch (err: any) {
      setFormError(err.message || 'An error occurred while saving the product.')
    }
  }

  const handleDelete = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete ${name} from inventory?`)) {
      deleteProduct(id)
    }
  }

  // Filter products
  const filteredProducts = products.filter((p) => {
    const matchesCat = selectedCat === 'all' || p.categoryId === selectedCat
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase()) ||
      p.barcode.toLowerCase().includes(search.toLowerCase())

    let matchesStock = true
    if (stockFilter === 'low') matchesStock = p.currentStock > 0 && p.currentStock <= p.minStockThreshold
    if (stockFilter === 'out') matchesStock = p.currentStock <= 0

    return matchesCat && matchesSearch && matchesStock
  })

  const totalStockUnits = products.reduce((acc, p) => acc + p.currentStock, 0)
  const totalValuation = products.reduce((acc, p) => acc + p.currentStock * p.purchasePrice, 0)
  const lowStockCount = products.filter((p) => p.currentStock <= p.minStockThreshold).length

  // Live duplicate warning for form
  const isBarcodeDuplicate =
    formData.barcode.trim() !== '' &&
    products.some(
      (p) =>
        p.status === 'active' &&
        p.barcode.toLowerCase() === formData.barcode.trim().toLowerCase() &&
        (!editingProduct || p.id !== editingProduct.id)
    )

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 max-w-[1720px] mx-auto animate-in fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#17212B] tracking-tight flex items-center gap-2">
            <span>Products & Catalog Management</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#12833C] font-bold">
              Shared Barcode Mode Active
            </span>
          </h2>
          <p className="text-xs text-[#64748B]">
            Configure sellable clothing items, bulk stock barcoding, multi-variant tracking & pricing
          </p>
        </div>

        <div className="flex items-center gap-2">
          {products.length > 0 && (
            <button
              onClick={() => setPrintingProduct(products[0])}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition cursor-pointer border border-slate-300"
            >
              <Printer className="h-4 w-4 text-slate-600" />
              <span>Print Barcode Labels</span>
            </button>
          )}

          <button
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#111827] hover:bg-[#1F2937] text-white rounded-xl text-xs font-bold shadow-md shadow-slate-900/20 transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add New Product</span>
          </button>
        </div>
      </div>

      {/* Metric Banners */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="pos-card p-4 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-500 font-medium">Total Products</span>
            <div className="text-2xl font-extrabold text-[#17212B] num-tabular">
              {products.length}
            </div>
          </div>
          <span className="text-xs text-slate-400 font-mono">{totalStockUnits} units in stock</span>
        </div>

        <div className="pos-card p-4 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-500 font-medium">Inventory Valuation</span>
            <div className="text-2xl font-extrabold text-[#12833C] num-tabular">
              ₹{totalValuation.toLocaleString('en-IN')}
            </div>
          </div>
          <span className="text-xs text-slate-400">At Purchase Cost</span>
        </div>

        <div className="pos-card p-4 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-500 font-medium">Low Stock Alerts</span>
            <div className="text-2xl font-extrabold text-[#C73535] num-tabular">
              {lowStockCount}
            </div>
          </div>
          <span className="text-xs text-rose-600 font-semibold">Below buffer threshold</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="pos-card p-4 flex items-center justify-between gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="h-4 w-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product title, SKU code, or barcode (e.g. TSH1001)..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-[#12833C]"
          />
        </div>

        {/* Category filter */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-500 font-semibold">Category:</span>
          <select
            value={selectedCat}
            onChange={(e) => setSelectedCat(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Stock status filter */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
          <button
            onClick={() => setStockFilter('all')}
            className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
              stockFilter === 'all' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'
            }`}
          >
            All
          </button>
          <button
            onClick={() => setStockFilter('low')}
            className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
              stockFilter === 'low' ? 'bg-white shadow-xs text-amber-700' : 'text-slate-600'
            }`}
          >
            Low Stock
          </button>
          <button
            onClick={() => setStockFilter('out')}
            className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
              stockFilter === 'out' ? 'bg-white shadow-xs text-rose-700' : 'text-slate-600'
            }`}
          >
            Out of Stock
          </button>
        </div>
      </div>

      {/* Products Table */}
      <div className="pos-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[#E7E9ED] text-[#64748B] font-semibold">
              <tr>
                <th className="py-3 px-4">Product Details</th>
                <th className="py-3 px-3">Barcode & SKU</th>
                <th className="py-3 px-3">Barcode Mode & Sizing</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3 text-right">Cost Price</th>
                <th className="py-3 px-3 text-right">Selling Price</th>
                <th className="py-3 px-3 text-center">Stock Units</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F3F6]">
              {filteredProducts.map((p) => {
                const isLow = p.currentStock <= p.minStockThreshold && p.currentStock > 0
                const isOut = p.currentStock <= 0

                return (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {p.imageUrl ? (
                          <div className="w-10 h-10 rounded-lg border border-slate-200 bg-white p-0.5 overflow-hidden shrink-0 shadow-2xs">
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="w-full h-full object-contain"
                            />
                          </div>
                        ) : (
                          <div className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                            <Shirt className="h-5 w-5" />
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-[#17212B] text-sm">{p.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {p.color && <span className="mr-2">Color: {p.color}</span>}
                            {p.size && <span>Size: {p.size}</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono">
                      <button
                        type="button"
                        onClick={() => setPrintingProduct(p)}
                        title="Click to print bold barcode labels"
                        className="group flex flex-col items-start gap-1 text-left cursor-pointer"
                      >
                        <div
                          className="h-5 w-[108px] bg-white border border-slate-300 rounded px-1 py-0.5 flex items-center justify-center group-hover:border-[#12833C] transition [&>svg]:w-full [&>svg]:h-full"
                          dangerouslySetInnerHTML={{
                            __html: generateBarcodeSvg(p.barcode, 110, 20, {
                              showText: false,
                              quietZoneModules: 3,
                            }),
                          }}
                        />
                        <div className="text-slate-900 font-black flex items-center gap-1 text-[11px] tracking-wider bg-slate-100 group-hover:bg-emerald-50 px-1.5 py-0.5 rounded border border-slate-300 group-hover:border-emerald-300 transition">
                          <Barcode className="h-3 w-3 text-slate-700" />
                          <span>{p.barcode}</span>
                        </div>
                      </button>
                      <div className="text-[10px] text-slate-400 mt-0.5 font-semibold">
                        SKU: {p.sku}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[11px] font-semibold text-slate-700">
                          {p.hasSeparateSizeStock ? 'Multi-Size Tracked (Sit. B)' : 'Bulk Stock (Sit. A)'}
                        </span>
                        {p.variants && p.variants.length > 0 && (
                          <span className="text-[10px] text-slate-400 font-mono">
                            Sizes: {p.variants.map((v) => `${v.size}(${v.currentStock})`).join(', ')}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-medium">
                        {p.categoryName}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right num-tabular font-medium text-slate-600">
                      ₹{p.purchasePrice.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right num-tabular font-bold text-[#17212B]">
                      ₹{p.sellingPrice.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold num-tabular ${
                          isOut
                            ? 'bg-rose-100 text-rose-800'
                            : isLow
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        {p.currentStock} pcs
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Print Barcode Labels */}
                        <button
                          onClick={() => setPrintingProduct(p)}
                          className="p-1.5 hover:bg-emerald-50 text-slate-600 hover:text-[#12833C] rounded-lg transition cursor-pointer"
                          title="Print Barcode Labels"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                        {/* Edit */}
                        <button
                          onClick={() => openEditModal(p)}
                          className="p-1.5 hover:bg-slate-100 text-slate-600 hover:text-[#12833C] rounded-lg transition cursor-pointer"
                          title="Edit Product Details & Barcode"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        {/* Delete */}
                        <button
                          onClick={() => handleDelete(p.id, p.name)}
                          className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-[#C73535] rounded-lg transition cursor-pointer"
                          title="Delete Product"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-4 bg-[#11161D] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">
                  {editingProduct ? `Edit: ${editingProduct.name}` : 'Add New Sellable Clothing Product'}
                </h3>
                <p className="text-[11px] text-slate-300">
                  One Product → One Barcode → One Selling Price → Multiple Stock Units
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 overflow-y-auto space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Product Title */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Product Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Round Neck Cotton T-Shirt"
                  className="w-full p-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-[#12833C]"
                />
              </div>

              {/* Product Garment Image Upload */}
              <div className="space-y-2 p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800 flex items-center gap-1.5">
                    <ImageIcon className="h-4 w-4 text-[#12833C]" />
                    <span>Product Garment Photo / Image</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-medium">PNG, JPG, WEBP (Max 5MB)</span>
                </div>

                <div className="flex items-center gap-3">
                  {formData.imageUrl ? (
                    <div className="relative w-20 h-20 rounded-xl border border-slate-300 bg-white p-1 overflow-hidden shrink-0 shadow-2xs group">
                      <img
                        src={formData.imageUrl}
                        alt="Product Preview"
                        className="w-full h-full object-contain"
                      />
                      <button
                        type="button"
                        onClick={handleRemoveImage}
                        className="absolute top-1 right-1 bg-rose-600 text-white rounded-full p-1 opacity-90 hover:opacity-100 transition cursor-pointer shadow-xs"
                        title="Remove image"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="w-20 h-20 rounded-xl border-2 border-dashed border-slate-300 bg-white flex flex-col items-center justify-center text-slate-400 shrink-0">
                      <ImageIcon className="h-6 w-6 stroke-1 mb-1" />
                      <span className="text-[9px] font-semibold">No Image</span>
                    </div>
                  )}

                  <div className="flex-1 space-y-1.5">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 shadow-2xs cursor-pointer transition">
                      <Upload className="h-3.5 w-3.5 text-[#12833C]" />
                      <span>{formData.imageUrl ? 'Replace Image File' : 'Browse & Upload Image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageFileChange}
                      />
                    </label>

                    <div className="text-[10px] text-slate-500">
                      Or paste an online image link:
                    </div>
                    <input
                      type="url"
                      value={formData.imageUrl.startsWith('data:') ? '' : formData.imageUrl}
                      onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                      placeholder="https://example.com/image.jpg"
                      className="w-full p-1.5 bg-white border border-slate-300 rounded-md text-[11px] outline-none focus:border-[#12833C]"
                    />
                  </div>
                </div>
              </div>

              {/* Category and SKU */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Category *</label>
                  <select
                    value={formData.categoryId}
                    onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Internal SKU *</label>
                  <input
                    type="text"
                    required
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs font-mono outline-none"
                  />
                </div>
              </div>

              {/* Barcode Configuration Section */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Barcode className="h-4 w-4 text-[#12833C]" />
                    <span>Barcode & Identification *</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoGenerate}
                    className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-[#12833C] border border-emerald-300 rounded text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Auto-Generate Barcode</span>
                  </button>
                </div>

                <div className="space-y-1">
                  <input
                    type="text"
                    required
                    value={formData.barcode}
                    onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                    placeholder="e.g. TSH1001 or 8901234567890"
                    className={`w-full p-2 border rounded-lg text-xs font-mono font-bold tracking-wider outline-none ${
                      isBarcodeDuplicate
                        ? 'border-rose-400 bg-rose-50 text-rose-800'
                        : 'border-slate-300 bg-white text-slate-900 focus:border-[#12833C]'
                    }`}
                  />
                  {isBarcodeDuplicate && (
                    <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      <span>Warning: This barcode is already assigned to another active product!</span>
                    </p>
                  )}

                  {formData.barcode.trim().length >= 3 && (
                    <div className="mt-2 p-2.5 bg-white border-2 border-slate-900 rounded-xl flex flex-col items-center justify-center">
                      <div
                        className="w-full max-w-[230px] flex justify-center [&>svg]:w-full [&>svg]:h-auto"
                        dangerouslySetInnerHTML={{
                          __html: generateBarcodeSvg(formData.barcode.trim(), 230, 52, {
                            showText: true,
                            fontSize: 13,
                            quietZoneModules: 6,
                            letterSpacing: 2,
                          }),
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* Barcode Mode Selector */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, barcodeMode: 'shared' })}
                    className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                      formData.barcodeMode === 'shared'
                        ? 'border-[#12833C] bg-emerald-50/50 text-[#12833C]'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <div className="font-bold text-xs flex items-center justify-between">
                      <span>Shared Barcode (Default)</span>
                      {formData.barcodeMode === 'shared' && <Check className="h-3.5 w-3.5" />}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      All units share this exact barcode & price
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, barcodeMode: 'variant' })}
                    className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                      formData.barcodeMode === 'variant'
                        ? 'border-[#12833C] bg-emerald-50/50 text-[#12833C]'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <div className="font-bold text-xs flex items-center justify-between">
                      <span>Variant Barcode (Optional)</span>
                      {formData.barcodeMode === 'variant' && <Check className="h-3.5 w-3.5" />}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Separate barcodes per specific size
                    </div>
                  </button>
                </div>
              </div>

              {/* Pricing & GST */}
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Cost Price (₹) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formData.purchasePrice}
                    onChange={(e) => setFormData({ ...formData, purchasePrice: Number(e.target.value) })}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Selling Price (₹) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formData.sellingPrice}
                    onChange={(e) => setFormData({ ...formData, sellingPrice: Number(e.target.value) })}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs font-mono font-bold text-[#12833C]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">GST Rate</label>
                  <select
                    value={formData.gstPercent}
                    onChange={(e) => setFormData({ ...formData, gstPercent: Number(e.target.value) })}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value={0}>0% (Tax Exempt)</option>
                    <option value={5}>5% (Apparel below ₹1,000)</option>
                    <option value={12}>12% (Apparel above ₹1,000)</option>
                    <option value={18}>18% (Accessories)</option>
                  </select>
                </div>
              </div>

              {/* Situation B: Sizing and Separate Stock Tracking */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="font-bold text-slate-800 block">
                      Size Tracking & Inventory Mode
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Manage inventory as one combined bulk count or tracked per size
                    </p>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={formData.hasSeparateSizeStock}
                      onChange={(e) =>
                        setFormData({ ...formData, hasSeparateSizeStock: e.target.checked })
                      }
                      className="rounded text-[#12833C] focus:ring-[#12833C] h-4 w-4"
                    />
                    <span>Track Sizes Separately (Sit. B)</span>
                  </label>
                </div>

                {formData.hasSeparateSizeStock ? (
                  <div className="space-y-2 pt-2 border-t border-slate-200">
                    <div className="text-[11px] text-slate-600 font-semibold">
                      Enter opening stock for each size. In POS, scanning barcode {formData.barcode || '...'} will open a 1-tap size selector:
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {formData.variants.map((v) => (
                        <div key={v.size} className="bg-white p-2 rounded-lg border border-slate-300 text-center">
                          <span className="font-bold text-slate-800 text-xs block">{v.size}</span>
                          <input
                            type="number"
                            min={0}
                            value={v.currentStock}
                            onChange={(e) =>
                              handleVariantStockChange(v.size, parseInt(e.target.value) || 0)
                            }
                            className="w-full mt-1 p-1 text-center font-mono font-bold text-xs border border-slate-200 rounded"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="text-right text-[11px] font-bold text-slate-700">
                      Combined Total Stock: {formData.currentStock} pieces
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">Combined Opening Stock (Bulk Units) *</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={formData.currentStock}
                        onChange={(e) =>
                          setFormData({ ...formData, currentStock: Number(e.target.value) })
                        }
                        className="w-full p-2 border border-slate-300 rounded-lg text-xs font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">Low Stock Buffer Threshold</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={formData.minStockThreshold}
                        onChange={(e) =>
                          setFormData({ ...formData, minStockThreshold: Number(e.target.value) })
                        }
                        className="w-full p-2 border border-slate-300 rounded-lg text-xs font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Attributes: Size Label and Color */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Display Size Label</label>
                  <input
                    type="text"
                    value={formData.size}
                    onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                    placeholder="e.g. S, M, L, XL or 32, 34"
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Color / Fabric Pattern</label>
                  <input
                    type="text"
                    value={formData.color}
                    onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                    placeholder="e.g. Dark Navy, Indigo Wash"
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              {/* Barcode History Audit Log (if editing) */}
              {editingProduct && editingProduct.barcodeHistory && editingProduct.barcodeHistory.length > 0 && (
                <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200 space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-amber-900 text-xs">
                    <History className="h-3.5 w-3.5" />
                    <span>Barcode Change Audit History</span>
                  </div>
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {editingProduct.barcodeHistory.map((hist, i) => (
                      <div
                        key={i}
                        className="text-[10px] text-amber-800 flex items-center justify-between font-mono bg-white/70 px-2 py-1 rounded"
                      >
                        <span>
                          {hist.oldBarcode} ➔ <strong className="text-slate-900">{hist.newBarcode}</strong>
                        </span>
                        <span className="text-slate-500">
                          {hist.changedAt} by {hist.changedBy}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[10px] text-amber-700">
                    Note: Historical invoices retain the original barcode snapshot from time of sale.
                  </p>
                </div>
              )}

              {/* Modal Buttons */}
              <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#111827] hover:bg-[#1F2937] text-white font-bold rounded-lg shadow-sm transition cursor-pointer"
                >
                  {editingProduct ? 'Save Product Changes' : 'Create Sellable Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Barcode Label Printing Modal */}
      {printingProduct && (
        <BarcodeLabelPrintModal
          product={printingProduct}
          onClose={() => setPrintingProduct(null)}
        />
      )}
    </div>
  )
}
