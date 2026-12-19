import React, { useCallback, useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Keyboard,
  QrCode,
  ScanLine,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react'
import { rewardsApi } from '../../services/api/apiClient'

export interface ActiveRewardReservation {
  reservationId: string
  sessionId: string
  rewardId: string
  rewardCode: string
  campaignId: string
  campaignName: string
  discountType: 'percentage' | 'fixed'
  discountValue: number
  discountLabel: string
  allowStacking: boolean
  discountAppliedPaise: number
  discountAppliedRupees: number
  eligibleSubtotalRupees: number
  holderName: string
  holderPhoneMasked: string
  instagramUsername: string
  tokenMode: 'dynamic_qr' | 'manual_code'
  expiresAt: string
}

interface Props {
  isOpen: boolean
  onClose: () => void
  sessionId: string
  cartItems: any[]
  billDiscountPercent: number
  hasGiftOrVoucherInCart: boolean
  customerId?: string | null
  customerPhone?: string | null
  customerName?: string | null
  serverAuthenticated: boolean
  onReserved: (reservation: ActiveRewardReservation) => void
}

export const RewardScannerModal: React.FC<Props> = ({
  isOpen,
  onClose,
  sessionId,
  cartItems,
  billDiscountPercent,
  hasGiftOrVoucherInCart,
  customerId,
  customerPhone,
  customerName,
  serverAuthenticated,
  onReserved,
}) => {
  const [scanMode, setScanMode] = useState<'usb' | 'camera' | 'manual'>('usb')
  const [qrInput, setQrInput] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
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
      setQrInput('')
      setErrorMsg('')
      setCameraError('')
      return
    }
    if (scanMode !== 'camera') {
      stopCamera()
      setTimeout(() => inputRef.current?.focus(), 60)
    }
  }, [isOpen, scanMode, stopCamera])

  const submitScan = useCallback(
    async (rawValue: string) => {
      const value = rawValue.trim()
      if (!value || submitting) return

      if (!serverAuthenticated) {
        setErrorMsg('Internet connection and server login required to validate ALAN QR rewards.')
        return
      }

      setSubmitting(true)
      setErrorMsg('')
      try {
        const res = await rewardsApi.reserveReward({
          qrInput: value,
          sessionId,
          cartItems: cartItems.map((i) => ({
            productId: i.product.id,
            categoryId: i.product.categoryId,
            unitPrice: i.unitPrice,
            discountAmount: i.discountAmount,
            qty: i.qty,
            gstPercent: i.product.gstPercent,
          })),
          billDiscountPercent,
          hasGiftOrVoucherInCart,
          customerId: customerId || null,
          customerPhone: customerPhone || null,
        })

        if (res?.success && res.reservation) {
          stopCamera()
          onReserved(res.reservation)
          onClose()
        } else {
          setErrorMsg(res?.error || 'Unable to validate this reward QR.')
        }
      } catch {
        setErrorMsg('Internet connection required: unable to reach ALAN Rewards server.')
      } finally {
        setSubmitting(false)
      }
    },
    [
      submitting,
      serverAuthenticated,
      sessionId,
      cartItems,
      billDiscountPercent,
      hasGiftOrVoucherInCart,
      customerId,
      customerPhone,
      stopCamera,
      onReserved,
      onClose,
    ]
  )

  const startCamera = useCallback(async () => {
    setCameraError('')
    setErrorMsg('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this environment. Use USB Scanner or Manual Code.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      })
      streamRef.current = stream
      setCameraActive(true)

      const attachAndScan = () => {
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
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
            const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'dontInvert',
            })
            if (decoded?.data) {
              setQrInput(decoded.data)
              stopCamera()
              submitScan(decoded.data)
              return
            }
          }
        }
        rafRef.current = requestAnimationFrame(attachAndScan)
      }

      rafRef.current = requestAnimationFrame(attachAndScan)
    } catch (err: any) {
      setCameraError(err?.message || 'Camera permission denied or no webcam detected.')
      stopCamera()
    }
  }, [stopCamera, submitScan])

  useEffect(() => {
    if (isOpen && scanMode === 'camera') {
      startCamera()
    }
    return () => {
      if (scanMode === 'camera') stopCamera()
    }
  }, [isOpen, scanMode, startCamera, stopCamera])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#161210] text-white flex items-center justify-between border-b border-[#2C241E]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#C89B62]/20 border border-[#C89B62]/40 flex items-center justify-center text-[#E8C99B]">
              <QrCode className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold tracking-tight text-white">Scan ALAN Reward QR</h3>
              <p className="text-[11px] text-[#A89F95]">
                Validates 60s dynamic customer QR & locks reward for this bill
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera()
              onClose()
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Customer Context Banner */}
          <div
            className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
              customerPhone
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 shrink-0" />
              {customerPhone ? (
                <span>
                  Billing Customer: <strong>{customerName}</strong> ({customerPhone})
                </span>
              ) : (
                <span>
                  <strong>Tip:</strong> Attach the customer&apos;s mobile profile first if this reward is phone-locked.
                </span>
              )}
            </div>
          </div>

          {/* Input Mode Switcher */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setScanMode('usb')}
              className={`py-2 px-2 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                scanMode === 'usb' ? 'bg-white shadow-xs text-[#111827]' : 'text-slate-600'
              }`}
            >
              <ScanLine className="w-3.5 h-3.5" />
              USB Scanner
            </button>
            <button
              type="button"
              onClick={() => setScanMode('camera')}
              className={`py-2 px-2 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                scanMode === 'camera' ? 'bg-white shadow-xs text-[#111827]' : 'text-slate-600'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              Camera Scan
            </button>
            <button
              type="button"
              onClick={() => setScanMode('manual')}
              className={`py-2 px-2 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                scanMode === 'manual' ? 'bg-white shadow-xs text-[#111827]' : 'text-slate-600'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              Reward Code
            </button>
          </div>

          {/* Camera Feed */}
          {scanMode === 'camera' ? (
            <div className="space-y-2">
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
                {cameraActive && (
                  <div className="absolute inset-0 border-2 border-[#C89B62]/70 rounded-xl pointer-events-none flex items-end justify-center p-2">
                    <span className="bg-black/70 text-[#E8C99B] px-2.5 py-0.5 rounded text-[10px] font-semibold">
                      Point customer&apos;s live ALAN QR at camera
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                submitScan(qrInput)
              }}
              className="space-y-3"
            >
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {scanMode === 'usb'
                    ? 'Scan Dynamic QR Token (ALN1...)'
                    : 'Enter Authorized Reward Reference (ALN-RW-...)'}
                </label>
                <input
                  ref={inputRef}
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder={scanMode === 'usb' ? 'Focus here and scan with handheld QR scanner...' : 'ALN-RW-XXXXXXXX'}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-[#C89B62]/60 focus:border-[#C89B62] rounded-xl font-mono text-xs outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !qrInput.trim()}
                className="w-full py-2.5 rounded-xl bg-[#161210] hover:bg-[#231D19] text-[#E8C99B] font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{submitting ? 'Validating on ALAN Server...' : 'Validate & Reserve Reward'}</span>
              </button>
            </form>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <div className="font-medium leading-relaxed">{errorMsg}</div>
            </div>
          )}

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Security note: Scanning only reserves the reward for checkout. Redemption is permanently committed in PostgreSQL only after payment succeeds.
          </p>
        </div>
      </div>
    </div>
  )
}
