import { BrowserWindow } from 'electron'
import { generateBarcodeSvg } from '../../src/utils/barcodeUtils'

export interface LabelPrintOptions {
  html: string
  printerName?: string
  rollWidthMm?: number
  labelHeightMm?: number
}

export interface BarcodeLabelConfig {
  brandName?: string
  widthMm?: number
  heightMm?: number
  labelsPerRow?: number
  gapBetweenLabelsMm?: number
  gapBetweenRowsMm?: number
  edgeMarginMm?: number
}

export function generateBarcodeTestHtml(config: BarcodeLabelConfig): string {
  const brand = config.brandName || "ALAN MEN'S WEAR"
  const width = config.widthMm || 35
  const height = config.heightMm || 25
  const cols = config.labelsPerRow || 3
  const colGap = config.gapBetweenLabelsMm || 2
  const rowGap = config.gapBetweenRowsMm || 3
  const edge = config.edgeMarginMm || 1

  const rollWidth = width * cols + colGap * (cols - 1) + edge * 2

  let labels = ''
  for (let i = 1; i <= cols * 2; i++) {
    const code = `SQTEST${String(i).padStart(3, '0')}`
    const barcodeSvg = generateBarcodeSvg(code, 180, 36, {
      showText: true,
      fontSize: 12,
      quietZoneModules: 6,
      letterSpacing: 1.5,
    })

    labels += `
      <div class="test-label">
        <div class="test-header">
          <span class="test-num">#${i}</span>
          <span class="test-size">${width}×${height}mm</span>
        </div>
        <div class="test-brand">${brand}</div>
        <div class="test-barcode-wrap">${barcodeSvg}</div>
      </div>
    `
  }

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>Barcode Label Alignment Test</title>
        <style>
          @page {
            size: ${rollWidth}mm ${height * 2 + rowGap + 4}mm;
            margin: 0;
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
          }
          body {
            font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
            background: #fff;
            padding-left: ${edge}mm;
            padding-right: ${edge}mm;
            padding-top: 1mm;
          }
          .grid {
            display: grid;
            grid-template-columns: repeat(${cols}, ${width}mm);
            column-gap: ${colGap}mm;
            row-gap: ${rowGap}mm;
            justify-content: center;
          }
          .test-label {
            width: ${width}mm;
            height: ${height}mm;
            border: 1.5px solid #000;
            border-radius: 1mm;
            padding: 1mm 1.2mm;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            text-align: center;
            overflow: hidden;
            page-break-inside: avoid;
            background: #fff;
          }
          .test-header {
            width: 100%;
            display: flex;
            align-items: center;
            justify-content: space-between;
          }
          .test-num {
            font-size: 7.5px;
            font-weight: 900;
            background: #000;
            color: #fff;
            border-radius: 2px;
            padding: 0.5px 3.5px;
          }
          .test-brand {
            font-size: 7.5px;
            font-weight: 900;
            color: #000;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            line-height: 1.1;
          }
          .test-size {
            font-size: 6.5px;
            color: #111;
            font-family: monospace;
            font-weight: 800;
          }
          .test-barcode-wrap {
            width: 100%;
            display: flex;
            justify-content: center;
            align-items: center;
          }
          .test-barcode-wrap svg {
            width: 100%;
            height: auto;
            max-height: 13mm;
          }
        </style>
      </head>
      <body>
        <div class="grid">
          ${labels}
        </div>
      </body>
    </html>
  `
}

export async function printLabelsHtml(
  options: LabelPrintOptions
): Promise<{ success: boolean; error?: string }> {
  return new Promise((resolve) => {
    let printWindow: BrowserWindow | null = new BrowserWindow({
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
    })

    printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(options.html)}`)

    printWindow.webContents.on('did-finish-load', () => {
      if (!printWindow) return

      const isSilent = Boolean(
        options.printerName &&
        options.printerName !== 'Ask every time (print dialog)' &&
        options.printerName.trim() !== ''
      )

      printWindow.webContents.print(
        {
          silent: isSilent,
          deviceName: isSilent ? options.printerName : undefined,
          printBackground: true,
          margins: { marginType: 'none' },
          pageSize: options.rollWidthMm && options.labelHeightMm
            ? {
                width: Math.round(options.rollWidthMm * 1000),
                height: Math.round(options.labelHeightMm * 2 * 1000),
              }
            : undefined,
        },
        (success, failureReason) => {
          if (!success) {
            resolve({ success: false, error: failureReason })
          } else {
            resolve({ success: true })
          }
          if (printWindow) {
            printWindow.close()
            printWindow = null
          }
        }
      )
    })

    printWindow.webContents.on('did-fail-load', (_, __, errorDescription) => {
      resolve({ success: false, error: errorDescription })
      if (printWindow) {
        printWindow.close()
        printWindow = null
      }
    })
  })
}
