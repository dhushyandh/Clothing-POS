import React, { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { toast } from 'sonner'

interface CopyableInvoiceProps {
  invoiceNo: string
  className?: string
  showIcon?: boolean
}

export const CopyableInvoice: React.FC<CopyableInvoiceProps> = ({
  invoiceNo,
  className = '',
  showIcon = true,
}) => {
  const [copied, setCopied] = useState(false)

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation()
    navigator.clipboard.writeText(invoiceNo)
    setCopied(true)
    toast.success(`Copied ${invoiceNo} to clipboard`)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      title="Click to copy invoice number"
      className={`inline-flex items-center gap-1.5 font-mono font-bold transition-all group cursor-pointer hover:opacity-80 active:scale-95 ${
        copied ? 'text-[#12833C]' : 'text-[#12833C]'
      } ${className}`}
    >
      <span className="underline decoration-dotted underline-offset-2">{invoiceNo}</span>
      {showIcon && (
        <span
          className={`p-0.5 rounded transition-colors ${
            copied ? 'bg-emerald-100 text-emerald-700' : 'text-slate-400 group-hover:text-slate-700'
          }`}
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
        </span>
      )}
    </button>
  )
}
