import { contextBridge, ipcRenderer } from 'electron'

export interface IElectronAPI {
  getPrinters: () => Promise<Array<{ name: string; isDefault: boolean; status: number; displayName?: string }>>
  printReceipt: (payload: { receiptHtml: string; printerName?: string; widthMm?: 58 | 80 }) => Promise<{ success: boolean; error?: string }>
  testPrint: (payload?: { printerName?: string; widthMm?: 58 | 80 } | string) => Promise<{ success: boolean; error?: string }>
  printBarcodeLabels: (payload: { html: string; printerName?: string; rollWidthMm?: number; labelHeightMm?: number }) => Promise<{ success: boolean; error?: string }>
  testPrintBarcodeLabels: (payload: { printerName?: string; config?: any }) => Promise<{ success: boolean; error?: string }>
  minimizeWindow: () => void
  maximizeWindow: () => void
  closeWindow: () => void
  isMaximized: () => Promise<boolean>
  onBarcodeScan: (callback: (barcode: string) => void) => () => void
  loginWithGoogle: () => Promise<{ success: boolean; user?: any; error?: string }>
  cancelGoogleLogin: () => Promise<{ success: boolean }>
  exchangeGoogleCode: (code: string) => Promise<{ success: boolean; user?: any; error?: string }>
  platform: string
}

const electronAPI: IElectronAPI = {
  getPrinters: () => ipcRenderer.invoke('printer:get-printers'),
  printReceipt: (payload) => ipcRenderer.invoke('printer:print-receipt', payload),
  testPrint: (printerName) => ipcRenderer.invoke('printer:test-print', printerName),
  printBarcodeLabels: (payload) => ipcRenderer.invoke('printer:print-labels', payload),
  testPrintBarcodeLabels: (payload) => ipcRenderer.invoke('printer:test-print-labels', payload),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  onBarcodeScan: (callback) => {
    const handler = (_event: any, barcode: string) => callback(barcode)
    ipcRenderer.on('barcode:scanned', handler)
    return () => {
      ipcRenderer.removeListener('barcode:scanned', handler)
    }
  },
  loginWithGoogle: () => ipcRenderer.invoke('auth:google-login'),
  cancelGoogleLogin: () => ipcRenderer.invoke('auth:cancel-google-login'),
  exchangeGoogleCode: (code: string) => ipcRenderer.invoke('auth:exchange-google-code', code),
  platform: process.platform,
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)
