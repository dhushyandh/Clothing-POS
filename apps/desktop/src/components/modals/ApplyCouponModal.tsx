import React, { useCallback, useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Keyboard,
  QrCode,
  Tag,
  Ticket,
  UserCheck,
  X,
} from 'lucide-react'
import { couponsApi, extractCouponCode } from '../../services/api/apiClient'

export interface AppliedCouponDetails {
  id: string
  couponName: string
  couponCode: string
  couponType: 'public' | 'exclusive'
  influencerId: string | null
  influencerName: string | null
  discountPercent: number
  discountAmountRupees: number
  allowStacking: boolean
  onePerCustomer: boolean
}

interface Props {
  isOpen: boolean
  onClose: () => void
  cartItems: any[]
  manualDiscountPercent: number
  hasGiftOrVoucher: boolean
  customerId?: string | null
  customerPhone?: string | null
  customerName?: string | null
  serverAuthenticated: boolean
  onApplied: (coupon: AppliedCouponDetails) => void
}

export const ApplyCouponModal: React.FC<Props> = ({
  isOpen,
  onClose,
  cartItems,
  manualDiscountPercent,
  hasGiftOrVoucher,
  customerId,
  customerPhone,
  customerName,
  serverAuthenticated,
  onApplied,
}) => {
  const [mode, setMode] = useState<'code' | 'camera'>('code')
  const [codeInput, setCodeInput] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [eligibleCoupons, setEligibleCoupons] = useState<any[]>([])
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState('')

  const inputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    setCameraActive(false)
  }, [])

  useEffect(() => {
    if (!isOpen) {
      stopCamera()
      setCodeInput('')
      setErrorMsg('')
      setCameraError('')
      return
    }
    if (mode === 'code') {
      stopCamera()
      setTimeout(() => inputRef.current?.focus(), 60)
    }
    if (serverAuthenticated) {
      couponsApi
        .getEligibleCoupons({ customerId, phone: customerPhone })
        .then((res) => {
          if (res?.success && Array.isArray(res.coupons)) {
            setEligibleCoupons(res.coupons)
          }
        })
        .catch(() => {})
    }
  }, [isOpen, mode, customerId, customerPhone, serverAuthenticated, stopCamera])

  const validateAndApply = useCallback(
    async (rawCode: string) => {
      const cleaned = extractCouponCode(rawCode)
      if (!cleaned || submitting) return

      if (!serverAuthenticated) {
        setErrorMsg('Coupon validation service is offline. Restricted coupons cannot be approved offline.')
        return
      }

      setSubmitting(true)
      setErrorMsg('')
      try {
        const res = await couponsApi.validateCoupon({
          couponCode: cleaned,
          cartItems: cartItems.map((i) => ({
            productId: i.product.id,
            unitPrice: i.unitPrice,
            discountAmount: i.discountAmount,
            qty: i.qty,
            gstPercent: i.product.gstPercent,
          })),
          manualDiscountPercent,
          hasGiftOrVoucher,
          customerId: customerId || null,
          customerPhone: customerPhone || null,
        })

        if (res?.success && res.coupon) {
          stopCamera()
          onApplied(res.coupon)
          onClose()
        } else {
          setErrorMsg(res?.error || 'Invalid or inactive coupon.')
        }
      } catch {
        setErrorMsg('Coupon validation server unreachable. Cannot approve coupon offline.')
      } finally {
        setSubmitting(false)
      }
    },
    [
      submitting,
      serverAuthenticated,
      cartItems,
      manualDiscountPercent,
      hasGiftOrVoucher,
      customerId,
      customerPhone,
      stopCamera,
      onApplied,
      onClose,
    ]
  )

  const startCamera = useCallback(async () => {
    setCameraError('')
    setErrorMsg('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not available here. Enter code manually or use USB scanner.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      })
      streamRef.current = stream
      setCameraActive(true)

      const tick = () => {
        const video = videoRef.current
        const canvas = canvasRef.current
        if (!video || !canvas || !streamRef.current) return
        if (!video.srcObject) {
          video.srcObject = stream
          video.play().catch(() => {})
        }
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth
          canvas.height = video.videoHeight
          const ctx = canvas.getContext('2d', { willReadFrequently: true })
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
            const decoded = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
            if (decoded?.data) {
              const extracted = extractCouponCode(decoded.data)
              setCodeInput(extracted)
              stopCamera()
              validateAndApply(extracted)
              return
            }
          }
        }
        rafRef.current = requestAnimationFrame(tick)
      }
      rafRef.current = requestAnimationFrame(tick)
    } catch (err: any) {
      setCameraError(err?.message || 'Camera permission denied or no camera detected.')
      stopCamera()
    }
  }, [stopCamera, validateAndApply])

  useEffect(() => {
    if (isOpen && mode === 'camera') {
      startCamera()
    }
    return () => {
      if (mode === 'camera') stopCamera()
    }
  }, [isOpen, mode, startCamera, stopCamera])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#161210] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#C89B62]/20 border border-[#C89B62]/40 flex items-center justify-center text-[#E8C99B]">
              <Ticket className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white">Apply ALAN Coupon</h3>
              <p className="text-[11px] text-[#A89F95]">
                Enter code manually, scan QR with USB/camera, or pick customer offer
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera()
              onClose()
            }}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Customer association note */}
          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2 text-slate-700">
            <UserCheck className="w-4 h-4 text-[#8A652F] shrink-0" />
            {customerPhone ? (
              <span>
                Customer: <strong>{customerName}</strong> ({customerPhone})
              </span>
            ) : (
              <span>Walk-in bill (attach customer mobile first if coupon is 1-per-customer)</span>
            )}
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('code')}
              className={`py-2 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                mode === 'code' ? 'bg-white shadow-xs text-[#111827]' : 'text-slate-600'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              Code / USB Scanner
            </button>
            <button
              type="button"
              onClick={() => setMode('camera')}
              className={`py-2 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                mode === 'camera' ? 'bg-white shadow-xs text-[#111827]' : 'text-slate-600'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              Camera Scan QR
            </button>
          </div>

          {mode === 'camera' ? (
            <div className="relative bg-black rounded-xl overflow-hidden aspect-video flex items-center justify-center">
              <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
              <canvas ref={canvasRef} className="hidden" />
              {!cameraActive && !cameraError && (
                <div className="text-white text-xs">Starting camera...</div>
              )}
              {cameraError && (
                <div className="p-4 text-center text-rose-300 space-y-2">
                  <CameraOff className="w-6 h-6 mx-auto" />
                  <div>{cameraError}</div>
                </div>
              )}
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                validateAndApply(codeInput)
              }}
              className="flex gap-2"
            >
              <input
                ref={inputRef}
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Type or scan coupon code (e.g. ARUN10 or ALAN-X7K9P2)"
                className="flex-1 px-3.5 py-2.5 bg-slate-50 border-2 border-[#C89B62]/60 focus:border-[#C89B62] rounded-xl font-mono text-xs uppercase outline-none"
              />
              <button
                type="submit"
                disabled={submitting || !codeInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#161210] hover:bg-[#231D19] text-[#E8C99B] font-bold cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Checking...' : 'Validate'}
              </button>
            </form>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Eligible Customer / Active Coupons List */}
          {eligibleCoupons.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Available Coupons {customerPhone ? 'for Customer / Store' : ''}
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                {eligibleCoupons.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => validateAndApply(c.couponCode)}
                    className="w-full text-left p-2.5 rounded-xl border border-slate-200 hover:border-[#C89B62] hover:bg-[#FAF6EE]/60 flex items-center justify-between transition cursor-pointer"
                  >
                    <div>
                      <div className="font-mono font-extrabold text-[#111827] flex items-center gap-1.5">
                        <span>{c.couponCode}</span>
                        {c.assignedToCustomer && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FAF6EE] border border-[#C89B62]/50 text-[#6E4E21] text-[10px]">
                            Assigned
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {c.couponName}
                        {c.influencerName ? ` • ${c.influencerName}` : ''}
                        {c.minPurchaseRupees > 0 ? ` • Min ₹${c.minPurchaseRupees}` : ''}
                      </div>
                    </div>
                    <span className="font-bold text-[#8A652F]">{c.discountPercent}% OFF</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-[11px] text-slate-500">
            Coupons are validated without consuming them. Redemption is recorded only when checkout payment is finalized.
          </p>
        </div>
      </div>
    </div>
  )
}
