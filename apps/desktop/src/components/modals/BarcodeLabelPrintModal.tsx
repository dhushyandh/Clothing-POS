import React, { useState, useMemo, useEffect } from 'react'
import {
  X,
  Printer,
  Download,
  Check,
  Tag,
  ChevronDown,
  Layers,
  FileDown,
  Sparkles,
} from 'lucide-react'
import { usePosStore, Product } from '../../stores/posStore'
import { generateBarcodeSvg, encodeCode128Binary } from '../../utils/barcodeUtils'
import { toast } from 'sonner'

interface BarcodeLabelPrintModalProps {
  product?: Product | null
  onClose: () => void
}

type LabelRollConfig =
  | '3_col_111mm' // 3 x (35 x 25 mm) • 111 mm roll
  | '2_col_80mm'  // 2 x (50 x 25 mm) • 80 mm roll
  | '1_col_50mm'  // 1 x (50 x 25 mm) • 50 mm roll
  | 'a4_sheet'    // A4 Sheet (24 Labels)

interface SerialGarmentItem {
  id: string
  serialCode: string
  itemNumber: string
  status: 'AVAILABLE' | 'RESERVED' | 'SOLD'
}

export const BarcodeLabelPrintModal: React.FC<BarcodeLabelPrintModalProps> = ({
  product: initialProduct,
  onClose,
}) => {
  const { products, settings } = usePosStore()

  // Selected product in dropdown
  const [selectedProductId, setSelectedProductId] = useState<string>(
    initialProduct?.id || products[0]?.id || 'prod-m1'
  )

  const activeProduct = useMemo(() => {
    return products.find((p) => p.id === selectedProductId) || products[0]
  }, [products, selectedProductId])

  // Label Roll Type
  const [labelRoll, setLabelRoll] = useState<LabelRollConfig>('3_col_111mm')

  // Generate 10-15 serial garment units for this product
  const garmentItems: SerialGarmentItem[] = useMemo(() => {
    if (!activeProduct) return []
    const prefix = (activeProduct.sku || activeProduct.categoryId?.substring(0, 3) || 'DME')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 3)

    const count = Math.max(10, Math.min(24, activeProduct.currentStock || 12))
    return Array.from({ length: count }, (_, idx) => {
      const seq = String(idx + 1).padStart(3, '0')
      const itemSeq = String(idx + 1).padStart(6, '0')
      return {
        id: `unit-${activeProduct.id}-${idx}`,
        serialCode: `${prefix}-STD-REGULA-${seq}`,
        itemNumber: `ITEM-${itemSeq}`,
        status: 'AVAILABLE',
      }
    })
  }, [activeProduct])

  // Selected serial IDs
  const [selectedUnitIds, setSelectedUnitIds] = useState<Set<string>>(
    () => new Set(garmentItems.slice(0, 10).map((g) => g.id))
  )

  // Keep selected units synced when switching products
  useEffect(() => {
    setSelectedUnitIds(new Set(garmentItems.slice(0, 10).map((g) => g.id)))
  }, [garmentItems])

  const toggleUnit = (id: string) => {
    setSelectedUnitIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const handleSelectAll = () => {
    setSelectedUnitIds(new Set(garmentItems.map((g) => g.id)))
  }

  const handleClearSelection = () => {
    setSelectedUnitIds(new Set())
  }

  const storeName = settings?.brandNameOnLabels || settings?.storeName || "ALAN MEN'S WEAR"
  const barcodeValue = activeProduct?.barcode || '890742278695'
  const formattedPrice = `₹${(activeProduct?.sellingPrice || 499).toLocaleString('en-IN')}`
  const productSize = activeProduct?.size && activeProduct.size !== 'Free Size' ? activeProduct.size : ''

  // Download single label as 300 DPI PNG with REAL Code 128 bold bars
  const downloadSingleLabelPng = (itemCode: string) => {
    try {
      const canvas = document.createElement('canvas')
      // 35mm x 25mm at 300 DPI ~= 413 x 295 px
      canvas.width = 413
      canvas.height = 295
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      ctx.imageSmoothingEnabled = false

      // Background & crisp outer frame
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.strokeStyle = '#0F172A'
      ctx.lineWidth = 2
      ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12)

      // Store Title
      ctx.fillStyle = '#000000'
      ctx.font = '900 21px system-ui, -apple-system, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(storeName.toUpperCase(), canvas.width / 2, 34)

      // Hairline divider
      ctx.fillStyle = '#000000'
      ctx.fillRect(24, 44, canvas.width - 48, 1.5)

      // Product Name
      ctx.font = '800 15px system-ui, -apple-system, sans-serif'
      ctx.fillStyle = '#1E293B'
      const truncatedName = (activeProduct?.name || 'Garment').slice(0, 28)
      ctx.fillText(truncatedName.toUpperCase(), canvas.width / 2, 68)

      // Bold MRP & Size Line
      ctx.fillStyle = '#000000'
      ctx.font = '900 22px system-ui, -apple-system, sans-serif'
      const priceLabel = productSize ? `MRP: ${formattedPrice}  |  SIZE: ${productSize}` : `MRP: ${formattedPrice}`
      ctx.fillText(priceLabel, canvas.width / 2, 98)

      // Real Code 128 Bold Barcode Bars
      const binary = encodeCode128Binary(barcodeValue)
      const quietModules = 8
      const totalModules = binary.length + quietModules * 2
      const targetBarAreaW = 356
      const modulePx = targetBarAreaW / totalModules
      const barStartX = (canvas.width - targetBarAreaW) / 2 + quietModules * modulePx
      const barcodeStartY = 112
      const barcodeHeight = 104

      ctx.fillStyle = '#000000'
      let idx = 0
      while (idx < binary.length) {
        if (binary[idx] === '1') {
          let run = 1
          while (idx + run < binary.length && binary[idx + run] === '1') {
            run++
          }
          const x = Math.round(barStartX + idx * modulePx)
          const w = Math.max(1, Math.round(run * modulePx))
          ctx.fillRect(x, barcodeStartY, w, barcodeHeight)
          idx += run
        } else {
          idx++
        }
      }

      // Bold Barcode Digits
      ctx.fillStyle = '#000000'
      ctx.font = '900 22px "Consolas", "Courier New", monospace'
      ctx.fillText(barcodeValue, canvas.width / 2, barcodeStartY + barcodeHeight + 26)

      // Serial / Item Footer
      ctx.fillStyle = '#475569'
      ctx.font = '700 13px "Consolas", monospace'
      ctx.fillText(itemCode, canvas.width / 2, 276)

      // Trigger download
      const link = document.createElement('a')
      link.download = `${itemCode}_${barcodeValue}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
      toast.success(`Downloaded bold PNG label for ${itemCode}`)
    } catch (err) {
      console.error('PNG Export error:', err)
      toast.error('Failed to generate PNG label.')
    }
  }

  // Print Dialog & PDF Download
  const generatePrintableHtml = () => {
    const selectedItems = garmentItems.filter((g) => selectedUnitIds.has(g.id))
    if (selectedItems.length === 0) {
      toast.error('Please select at least one item to print.')
      return null
    }

    const svgBarcode = generateBarcodeSvg(barcodeValue, 220, 56, {
      showText: false,
      quietZoneModules: 6,
    })

    const labelsHtml = selectedItems
      .map((item) => `
        <div class="label-card">
          <div class="label-top">
            <div class="store-name">${storeName}</div>
            <div class="prod-name">${(activeProduct?.name || 'Garment').toUpperCase()}</div>
            <div class="price-row">
              <span class="mrp">MRP ${formattedPrice}</span>
              ${productSize ? `<span class="size-pill">${productSize}</span>` : ''}
            </div>
          </div>
          <div class="barcode-wrap">
            <div class="barcode-box">${svgBarcode}</div>
            <div class="barcode-digits">${barcodeValue}</div>
          </div>
          <div class="item-tag">${item.itemNumber} · ${item.serialCode}</div>
        </div>
      `)
      .join('')

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Labels - ${activeProduct?.name || 'Garments'}</title>
          <style>
            @page {
              size: ${labelRoll === '3_col_111mm' ? '111mm auto' : labelRoll === '2_col_80mm' ? '80mm auto' : labelRoll === 'a4_sheet' ? 'A4 portrait' : '50mm auto'};
              margin: ${labelRoll === 'a4_sheet' ? '8mm' : '0'};
            }
            body {
              margin: 0;
              padding: 2mm;
              background: #fff;
              font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
              -webkit-print-color-adjust: exact;
            }
            .grid {
              display: grid;
              grid-template-columns: ${labelRoll === '3_col_111mm' ? 'repeat(3, 1fr)' : labelRoll === '2_col_80mm' ? 'repeat(2, 1fr)' : labelRoll === 'a4_sheet' ? 'repeat(3, 1fr)' : '1fr'};
              gap: 2mm;
            }
            .label-card {
              border: 1.5px solid #000;
              border-radius: 3px;
              padding: 3px 4px;
              text-align: center;
              box-sizing: border-box;
              page-break-inside: avoid;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              background: #fff;
            }
            .label-top {
              border-bottom: 1px solid #111;
              padding-bottom: 2px;
              margin-bottom: 2px;
            }
            .store-name {
              font-weight: 900;
              font-size: 9.5px;
              color: #000;
              text-transform: uppercase;
              letter-spacing: 0.6px;
              line-height: 1.1;
            }
            .prod-name {
              font-size: 8px;
              font-weight: 700;
              color: #111;
              margin: 1px 0;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
            .price-row {
              display: flex;
              align-items: center;
              justify-content: center;
              gap: 4px;
            }
            .mrp {
              font-weight: 900;
              font-size: 10.5px;
              color: #000;
            }
            .size-pill {
              font-size: 8px;
              font-weight: 900;
              background: #000;
              color: #fff;
              padding: 0 3px;
              border-radius: 2px;
            }
            .barcode-wrap {
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
            }
            .barcode-box {
              width: 100%;
              display: flex;
              justify-content: center;
            }
            .barcode-box svg {
              width: 100%;
              height: auto;
              max-height: 46px;
            }
            .barcode-digits {
              font-family: 'Consolas', 'Courier New', monospace;
              font-weight: 900;
              font-size: 10.5px;
              color: #000;
              letter-spacing: 1.8px;
              line-height: 1.1;
              margin-top: 1px;
            }
            .item-tag {
              font-family: 'Consolas', monospace;
              font-size: 7px;
              font-weight: 700;
              color: #444;
              margin-top: 1px;
            }
          </style>
        </head>
        <body>
          <div class="grid">
            ${labelsHtml}
          </div>
        </body>
      </html>
    `
  }

  const handlePrint = async () => {
    const html = generatePrintableHtml()
    if (!html) return

    const isElectron = typeof window !== 'undefined' && 'electronAPI' in window
    if (isElectron) {
      try {
        const rollWidth =
          (settings?.labelWidthMm || 35) * (settings?.labelsPerRow || 3) +
          (settings?.gapBetweenLabelsMm || 2) * ((settings?.labelsPerRow || 3) - 1) +
          (settings?.edgeMarginMm || 1) * 2

        const res = await (window as any).electronAPI.printBarcodeLabels({
          html,
          printerName: settings?.labelPrinterName || undefined,
          rollWidthMm: rollWidth,
          labelHeightMm: settings?.labelHeightMm || 25,
        })
        if (res?.success) {
          toast.success(`Dispatched ${selectedUnitIds.size} labels to barcode printer!`)
          return
        } else if (res?.error) {
          console.warn('Barcode label print notice:', res.error)
        }
      } catch (err: any) {
        console.warn('Barcode print direct error:', err)
      }
    }

    const printWin = window.open('', '_blank', 'width=800,height=600')
    if (printWin) {
      printWin.document.write(html)
      printWin.document.close()
      printWin.focus()
      setTimeout(() => {
        printWin.print()
      }, 300)
    } else {
      toast.error('Pop-up blocked. Please allow pop-ups to print.')
    }
  }

  const handleDownloadPdf = () => {
    const html = generatePrintableHtml()
    if (!html) return

    const printWin = window.open('', '_blank', 'width=900,height=700')
    if (printWin) {
      printWin.document.write(html)
      printWin.document.close()
      printWin.focus()
      setTimeout(() => {
        printWin.print()
        toast.success(`Generated printable PDF for ${selectedUnitIds.size} labels`)
      }, 300)
    } else {
      toast.error('Pop-up blocked. Please allow pop-ups to download PDF.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 w-full max-w-6xl overflow-hidden flex flex-col h-[94vh]">
        {/* ========================================================
            1. HEADER (Alan Obsidian Charcoal + Gold Accents)
           ======================================================== */}
        <div className="px-5 py-3.5 bg-[#0D1117] border-b border-[#26303D] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#C9A45A]/15 text-[#E5BB59] border border-[#C9A45A]/30 flex items-center justify-center">
              <Tag className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white tracking-tight flex items-center gap-2">
                <span>Print Garment Barcode Labels</span>
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                High-contrast bold Code 128 stickers — one tag per physical garment
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Top Right Gold Print Button */}
            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-gradient-to-r from-[#E5BB59] to-[#C9A45A] hover:brightness-105 text-[#0D1117] font-black rounded-xl text-xs flex items-center gap-2 transition shadow-md cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Print {selectedUnitIds.size} Labels</span>
            </button>

            <button
              onClick={onClose}
              className="text-[#9CA3AF] hover:text-white p-1.5 rounded-xl hover:bg-[#1E2530] transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* ========================================================
            2. SUB-BAR CONTROLS (Product Selector, Roll, PDF download)
           ======================================================== */}
        <div className="px-5 py-2.5 bg-[#F8FAFC] border-b border-[#E7E9ED] flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-slate-600 font-bold">Product:</span>
            <div className="relative">
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="appearance-none bg-white border border-slate-300 hover:border-[#12833C] text-slate-900 font-bold py-1.5 pl-3 pr-8 rounded-lg cursor-pointer outline-none transition shadow-2xs"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (₹{p.sellingPrice})
                  </option>
                ))}
              </select>
              <ChevronDown className="h-3.5 w-3.5 absolute right-2.5 top-2.5 text-slate-400 pointer-events-none" />
            </div>
            <span className="hidden md:inline-flex items-center px-2 py-1 rounded-md bg-slate-900 text-white font-mono font-bold text-[11px] tracking-wider">
              {barcodeValue}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-slate-600 font-bold">Label roll:</span>
              <div className="relative">
                <select
                  value={labelRoll}
                  onChange={(e) => setLabelRoll(e.target.value as LabelRollConfig)}
                  className="appearance-none bg-white border border-slate-300 hover:border-[#12833C] text-slate-900 font-bold py-1.5 pl-3 pr-8 rounded-lg cursor-pointer outline-none transition shadow-2xs"
                >
                  <option value="3_col_111mm">3 x (35 x 25 mm) • 111 mm roll</option>
                  <option value="2_col_80mm">2 x (50 x 25 mm) • 80 mm roll</option>
                  <option value="1_col_50mm">1 x (50 x 25 mm) • 50 mm roll</option>
                  <option value="a4_sheet">A4 Sheet (24 Labels)</option>
                </select>
                <ChevronDown className="h-3.5 w-3.5 absolute right-2.5 top-2.5 text-slate-400 pointer-events-none" />
              </div>
            </div>

            {/* Print Dialog link button */}
            <button
              onClick={handlePrint}
              className="text-slate-600 hover:text-[#12833C] font-semibold flex items-center gap-1 transition cursor-pointer"
            >
              <span>→ print dialog</span>
            </button>

            {/* Download All (PDF) */}
            <button
              onClick={handleDownloadPdf}
              className="px-3 py-1.5 bg-[#0D1117] hover:bg-[#161D26] text-[#E5BB59] font-bold rounded-lg border border-[#133832] flex items-center gap-1.5 transition cursor-pointer shadow-xs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download All (PDF)</span>
            </button>
          </div>
        </div>

        {/* ========================================================
            3. MAIN BODY (Sidebar Checklist + 3-Col Bold Label Grid)
           ======================================================== */}
        <div className="flex-1 flex overflow-hidden">
          {/* LEFT SIDEBAR: Checklist of physical items */}
          <div className="w-72 sm:w-80 border-r border-[#E7E9ED] bg-white flex flex-col shrink-0">
            {/* Clear Selection / Select All */}
            <div className="p-3 border-b border-[#E7E9ED] flex items-center justify-between text-xs bg-slate-50/70">
              <span className="font-black text-slate-800 uppercase tracking-wider text-[11px]">
                {activeProduct?.name.split(' ')[0] || 'GARMENT'} UNITS
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleClearSelection}
                  className="text-slate-500 hover:text-slate-900 text-[11px] font-semibold transition cursor-pointer"
                >
                  Clear
                </button>
                <span className="text-slate-300">|</span>
                <button
                  onClick={handleSelectAll}
                  className="text-[#12833C] hover:underline text-[11px] font-bold transition cursor-pointer"
                >
                  Select all
                </button>
              </div>
            </div>

            {/* Item units list */}
            <div className="flex-1 overflow-y-auto p-2 space-y-1 scrollbar-thin">
              {garmentItems.map((unit) => {
                const isChecked = selectedUnitIds.has(unit.id)
                return (
                  <label
                    key={unit.id}
                    className={`flex items-center justify-between p-2 rounded-xl cursor-pointer transition text-xs select-none ${
                      isChecked
                        ? 'bg-emerald-50/80 text-slate-900 border border-emerald-200 font-semibold'
                        : 'text-slate-500 hover:bg-slate-50 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleUnit(unit.id)}
                        className="rounded border-slate-300 text-[#12833C] focus:ring-[#12833C] cursor-pointer"
                      />
                      <span className="font-mono text-[11px] truncate">{unit.serialCode}</span>
                    </div>

                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 text-[9px] font-bold shrink-0">
                      READY
                    </span>
                  </label>
                )
              })}
            </div>

            <div className="p-3 border-t border-[#E7E9ED] text-[11px] text-slate-600 bg-slate-50 flex justify-between">
              <span>Selected to Print:</span>
              <span className="font-black text-[#12833C]">
                {selectedUnitIds.size} of {garmentItems.length} units
              </span>
            </div>
          </div>

          {/* RIGHT MAIN AREA: Clean Light Slate Canvas with High-Contrast Bold Sticker Cards */}
          <div className="flex-1 overflow-y-auto p-5 bg-[#EEF2F6] scrollbar-thin">
            {selectedUnitIds.size === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500">
                <Tag className="h-10 w-10 text-slate-300 mb-3" />
                <h4 className="text-sm font-bold text-slate-800 mb-1">No labels selected</h4>
                <p className="text-xs max-w-sm mb-4">
                  Select garment items from the left panel to preview and print bold barcode stickers.
                </p>
                <button
                  onClick={handleSelectAll}
                  className="px-4 py-2 bg-[#12833C] text-white font-bold text-xs rounded-xl cursor-pointer"
                >
                  Select All Items
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 auto-rows-max">
                {garmentItems
                  .filter((item) => selectedUnitIds.has(item.id))
                  .map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col bg-transparent rounded-xl overflow-hidden group transition-all"
                    >
                      {/* Crisp High-Contrast Bold Garment Label Card */}
                      <div className="bg-white p-3.5 rounded-xl shadow-sm border-2 border-slate-900 text-center flex flex-col items-center justify-between min-h-[196px]">
                        {/* Top Structured Brand & MRP Block */}
                        <div className="w-full border-b-2 border-slate-900 pb-2">
                          <h4 className="font-black text-[11px] text-black tracking-widest uppercase">
                            {storeName}
                          </h4>
                          <div className="text-[10px] font-bold text-slate-700 truncate max-w-[200px] mx-auto mt-0.5">
                            {activeProduct?.name.toUpperCase()}
                          </div>
                          <div className="flex items-center justify-center gap-1.5 mt-1">
                            <span className="font-black text-sm text-black tracking-tight">
                              MRP: {formattedPrice}
                            </span>
                            {productSize && (
                              <span className="px-1.5 py-0.2 bg-black text-white rounded text-[10px] font-black uppercase">
                                {productSize}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Bold Code 128 Vector Graphic */}
                        <div className="my-2 w-full flex flex-col items-center justify-center">
                          <div
                            className="w-full max-w-[220px] h-[58px] flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                            dangerouslySetInnerHTML={{
                              __html: generateBarcodeSvg(barcodeValue, 220, 58, {
                                showText: false,
                                quietZoneModules: 6,
                              }),
                            }}
                          />
                          <div className="font-mono text-sm font-black tracking-[0.22em] text-black mt-1 leading-none">
                            {barcodeValue}
                          </div>
                        </div>
                      </div>

                      {/* Card Footer: Serial ID + PNG Download Button */}
                      <div className="flex items-center justify-between px-2 py-2 text-[11px] text-slate-600">
                        <span className="font-mono font-bold tracking-wide text-slate-600">
                          {item.itemNumber}
                        </span>
                        <button
                          onClick={() => downloadSingleLabelPng(item.itemNumber)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#0D1117] text-slate-800 hover:text-[#E5BB59] font-bold text-[10px] border border-slate-300 transition cursor-pointer shadow-2xs"
                          title={`Download 300 DPI PNG for ${item.itemNumber}`}
                        >
                          <Download className="h-3 w-3" />
                          <span>PNG</span>
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
