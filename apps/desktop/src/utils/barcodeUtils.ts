/**
 * Alan Men's Wear - Barcode Utilities
 * Provides Code 128 barcode SVG generation, validation, auto-generation, and Web Audio scan sounds.
 */

// 1. Web Audio Sound Feedback
let audioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
    if (AudioContextClass) {
      audioCtx = new AudioContextClass()
    }
  }
  return audioCtx
}

export function playScanSuccessSound() {
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    if (ctx.state === 'suspended') ctx.resume()

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(1400, ctx.currentTime) // Crisp POS beep
    gain.gain.setValueAtTime(0.12, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start()
    osc.stop(ctx.currentTime + 0.08)
  } catch (err) {
    // Ignore audio autoplay restrictions
  }
}

export function playScanErrorSound() {
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    if (ctx.state === 'suspended') ctx.resume()

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(320, ctx.currentTime) // Error buzz
    gain.gain.setValueAtTime(0.15, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start()
    osc.stop(ctx.currentTime + 0.22)
  } catch (err) {
    // Ignore
  }
}

// 2. Barcode Format Validation
export function validateBarcode(barcode: string): { valid: boolean; error?: string } {
  if (!barcode || !barcode.trim()) {
    return { valid: false, error: 'Barcode cannot be empty.' }
  }

  const clean = barcode.trim()

  if (clean.length < 3 || clean.length > 32) {
    return { valid: false, error: 'Barcode length must be between 3 and 32 characters.' }
  }

  // Allow standard alphanumeric characters for Code 128
  if (!/^[A-Za-z0-9\-_.]+$/.test(clean)) {
    return { valid: false, error: 'Barcode can only contain letters, digits, dashes, and periods.' }
  }

  // If 13 digits (EAN-13), validate checksum
  if (/^\d{13}$/.test(clean)) {
    const digits = clean.split('').map(Number)
    const checkDigit = digits[12]
    let sum = 0
    for (let i = 0; i < 12; i++) {
      sum += i % 2 === 0 ? digits[i] : digits[i] * 3
    }
    const calculatedCheck = (10 - (sum % 10)) % 10
    if (checkDigit !== calculatedCheck) {
      return { valid: false, error: `Invalid EAN-13 checksum. Expected check digit: ${calculatedCheck}` }
    }
  }

  return { valid: true }
}

// 3. Category Barcode Prefix Map
const categoryPrefixes: Record<string, string> = {
  'T-Shirts': 'TSH',
  'Shirts': 'SHR',
  'Jeans': 'JNS',
  'Trousers': 'TRS',
  'Ethnic & Kurta': 'ETH',
  'Accessories': 'ACC',
}

export function generateBarcodeValue(
  categoryName: string,
  existingBarcodes: string[]
): string {
  const prefix = categoryPrefixes[categoryName] || categoryName.slice(0, 3).toUpperCase() || 'SQB'

  // Find max existing sequence for this prefix
  let maxSeq = 0
  const regex = new RegExp(`^${prefix}(\\d+)$`)

  existingBarcodes.forEach((b) => {
    const match = b.match(regex)
    if (match) {
      const num = parseInt(match[1], 10)
      if (num > maxSeq) maxSeq = num
    }
  })

  const nextSeq = maxSeq + 1
  // Pad with leading zeros (e.g. TSH00001)
  const padded = String(nextSeq).padStart(5, '0')
  return `${prefix}${padded}`
}

// 4. Code 128 Pattern Tables for SVG generation
// Code 128B encoding patterns (each is 11 modules wide, represented as bar/space widths)
const CODE128_PATTERNS: Record<number, string> = {
  0: '212222', 1: '222122', 2: '222221', 3: '121223', 4: '121322',
  5: '131222', 6: '122213', 7: '122312', 8: '132212', 9: '221213',
  10: '221312', 11: '231212', 12: '112232', 13: '122132', 14: '122231',
  15: '113222', 16: '123122', 17: '123221', 18: '223211', 19: '221132',
  20: '221231', 21: '213212', 22: '223112', 23: '312131', 24: '311222',
  25: '321122', 26: '321221', 27: '312212', 28: '322112', 29: '322211',
  30: '212123', 31: '212321', 32: '232121', 33: '111323', 34: '131123',
  35: '131321', 36: '112313', 37: '132113', 38: '132311', 39: '211313',
  40: '231113', 41: '231311', 42: '112133', 43: '112331', 44: '132131',
  45: '113123', 46: '113321', 47: '133121', 48: '313121', 49: '211331',
  50: '231131', 51: '213113', 52: '213311', 53: '213131', 54: '311123',
  55: '311321', 56: '331121', 57: '312113', 58: '312311', 59: '332111',
  60: '314111', 61: '221411', 62: '431111', 63: '111224', 64: '111422',
  65: '121124', 66: '121421', 67: '141122', 68: '141221', 69: '112214',
  70: '112412', 71: '122114', 72: '122411', 73: '142112', 74: '142211',
  75: '241211', 76: '221114', 77: '413111', 78: '241112', 79: '134111',
  80: '111242', 81: '121142', 82: '121241', 83: '114212', 84: '124112',
  85: '124211', 86: '411212', 87: '421112', 88: '421211', 89: '212141',
  90: '214121', 91: '412121', 92: '111143', 93: '111341', 94: '131141',
  95: '114113', 96: '114311', 97: '411113', 98: '411311', 99: '113141',
  100: '114131', 101: '311141', 102: '411131', 103: '211412', 104: '211214',
  105: '211232', 106: '2331112' // Stop pattern
}

/**
 * Encodes text into a Code 128B binary bar/space string ('1' = black bar, '0' = white space)
 */
export function encodeCode128Binary(barcodeText: string): string {
  if (!barcodeText) return ''

  // Start Code B is index 104
  const startCode = 104
  const codes: number[] = [startCode]

  for (let i = 0; i < barcodeText.length; i++) {
    const charCode = barcodeText.charCodeAt(i)
    // ASCII 32 to 127 maps to values 0 to 95 in Code 128B
    const val = charCode >= 32 && charCode <= 127 ? charCode - 32 : 0
    codes.push(val)
  }

  // Calculate Checksum: (StartCode + Sum(code_i * i)) % 103
  let checksum = startCode
  for (let i = 1; i < codes.length; i++) {
    checksum += codes[i] * i
  }
  checksum = checksum % 103
  codes.push(checksum)
  codes.push(106) // Stop code

  let binary = ''
  codes.forEach((c) => {
    const pattern = CODE128_PATTERNS[c] || '212222'
    let isBar = true
    for (let j = 0; j < pattern.length; j++) {
      const w = parseInt(pattern[j], 10)
      binary += (isBar ? '1' : '0').repeat(w)
      isBar = !isBar
    }
  })

  return binary
}

export interface BarcodeSvgOptions {
  showText?: boolean
  fontSize?: number
  quietZoneModules?: number
  letterSpacing?: number
}

/**
 * Generates a high-contrast, crisp, bold SVG representation of a Code 128 barcode
 * Merges consecutive bar modules into solid crisp rects with scanner-grade quiet zones.
 */
export function generateBarcodeSvg(
  barcodeText: string,
  width = 220,
  height = 70,
  options: BarcodeSvgOptions = {}
): string {
  if (!barcodeText) return ''

  const {
    showText = true,
    fontSize = 13,
    quietZoneModules = 8,
    letterSpacing = 2.2,
  } = options

  const binary = encodeCode128Binary(barcodeText)
  if (!binary) return ''

  const totalModules = binary.length + quietZoneModules * 2
  const moduleWidth = width / totalModules
  const startX = quietZoneModules * moduleWidth

  // Merge consecutive '1' runs into single crisp solid black bars (no anti-alias seams)
  let rects = ''
  let i = 0
  while (i < binary.length) {
    if (binary[i] === '1') {
      let run = 1
      while (i + run < binary.length && binary[i + run] === '1') {
        run++
      }
      const x = startX + i * moduleWidth
      const w = run * moduleWidth
      rects += `<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="${height}" fill="#000000" />`
      i += run
    } else {
      i++
    }
  }

  const textPadding = showText ? fontSize + 8 : 0
  const totalHeight = height + textPadding
  const safeText = barcodeText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${totalHeight}" width="${width}" height="${totalHeight}" shape-rendering="crispEdges" style="max-width: 100%; display: block;">
      <rect x="0" y="0" width="${width}" height="${totalHeight}" fill="#FFFFFF" />
      <g>
        ${rects}
      </g>
      ${
        showText
          ? `<text x="${width / 2}" y="${height + fontSize + 2}" text-anchor="middle" font-family="'Consolas', 'Courier New', monospace" font-size="${fontSize}" font-weight="900" fill="#000000" letter-spacing="${letterSpacing}" shape-rendering="geometricPrecision">${safeText}</text>`
          : ''
      }
    </svg>
  `
}
