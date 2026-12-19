import { BrowserWindow } from 'electron'
import { ReceiptData, generateReceiptHtml } from '../../src/utils/receiptGenerator'

export { generateReceiptHtml }
export type { ReceiptData }

export async function printReceiptHtml(
  receiptHtml: string,
  printerName?: string,
  widthMm: 58 | 80 = 80
): Promise<{ success: boolean; error?: string }> {
  return new Promise((resolve) => {
    let printWindow: BrowserWindow | null = new BrowserWindow({
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
    })

    printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(receiptHtml)}`)

    printWindow.webContents.on('did-finish-load', () => {
      if (!printWindow) return

      printWindow.webContents.print(
        {
          silent: true,
          deviceName: printerName || undefined,
          printBackground: true,
          margins: { marginType: 'none' },
          pageSize: {
            width: widthMm * 1000,
            height: 200000,
          },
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
