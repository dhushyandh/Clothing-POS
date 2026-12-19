import { app, BrowserWindow, ipcMain, shell, nativeImage } from 'electron'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import { generateReceiptHtml, printReceiptHtml } from '../printing/thermal-printer'
import { generateBarcodeTestHtml, printLabelsHtml } from '../printing/label-printer'
import { startGoogleOAuthFlow, exchangeGoogleCode, cancelGoogleOAuthFlow } from '../auth/google-oauth'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// When compiled by vite-plugin-electron, main.js is in dist-electron/, so '..' is apps/desktop
process.env.APP_ROOT = app.isPackaged ? app.getAppPath() : path.join(__dirname, '..')

// Set application name early so OS window manager and taskbar use the branded Alan identity
app.name = "Alan Men's Wear POS"

// Explicitly register Windows Application User Model ID so Windows Taskbar binds to Alan POS
if (process.platform === 'win32') {
  // Always use the explicit app ID. Never use process.execPath because in dev/unbundled
  // mode that points to electron.exe which forces Windows to show the default Electron atom icon.
  app.setAppUserModelId('com.alanmenswear.pos')
}

export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

process.env.VITE_PUBLIC = process.env.VITE_DEV_SERVER_URL
  ? path.join(process.env.APP_ROOT, 'public')
  : RENDERER_DIST

let win: BrowserWindow | null = null
const preload = path.join(__dirname, 'preload.mjs')
const url = process.env.VITE_DEV_SERVER_URL
const indexHtml = path.join(RENDERER_DIST, 'index.html')

/**
 * Returns a guaranteed physical file path on disk to the Alan POS icon (.ico on Windows).
 * On Windows, native APIs (WM_SETICON / taskbar) require a real filesystem path or native ICO handle.
 */
function getResolvedAppIconPath(): string {
  // Candidate locations on disk
  const searchPaths = [
    path.join(__dirname, '../build/icon.ico'),
    path.join(__dirname, '../public/icon.ico'),
    path.join(process.env.APP_ROOT, 'build/icon.ico'),
    path.join(process.env.APP_ROOT, 'public/icon.ico'),
    path.join(process.resourcesPath || '', 'app.asar.unpacked/build/icon.ico'),
    path.join(process.resourcesPath || '', 'build/icon.ico'),
    path.join(process.cwd(), 'apps/desktop/build/icon.ico'),
    path.join(process.cwd(), 'build/icon.ico'),
  ]

  for (const p of searchPaths) {
    try {
      if (fs.existsSync(p)) {
        return p
      }
    } catch (_) {}
  }

  // Fallback: If running inside packaged asar, extract the icon buffer to userData so Windows has a real disk file
  try {
    const userDataPath = app.getPath('userData')
    const extractedIcoPath = path.join(userDataPath, 'app_icon.ico')
    
    // Check if already extracted
    if (fs.existsSync(extractedIcoPath) && fs.statSync(extractedIcoPath).size > 1000) {
      return extractedIcoPath
    }

    // Try reading from asar via fs (patched by electron)
    const asarCandidates = [
      path.join(process.env.APP_ROOT, 'build/icon.ico'),
      path.join(process.env.APP_ROOT, 'dist/icon.ico'),
      path.join(__dirname, '../build/icon.ico'),
      path.join(__dirname, '../dist/icon.ico'),
    ]

    for (const ap of asarCandidates) {
      if (fs.existsSync(ap)) {
        const buf = fs.readFileSync(ap)
        if (buf && buf.length > 0) {
          fs.writeFileSync(extractedIcoPath, buf)
          return extractedIcoPath
        }
      }
    }
  } catch (err) {
    console.warn('Could not extract icon to userData:', err)
  }

  return ''
}

function getAppIcon(): nativeImage {
  const icoPath = getResolvedAppIconPath()
  if (icoPath && fs.existsSync(icoPath)) {
    const icon = nativeImage.createFromPath(icoPath)
    if (!icon.isEmpty()) {
      return icon
    }
  }

  // Secondary fallback: PNG candidate paths
  const pngCandidates = [
    path.join(__dirname, '../build/icon.png'),
    path.join(__dirname, '../public/icon.png'),
    path.join(process.env.APP_ROOT, 'build/icon.png'),
    path.join(process.env.APP_ROOT, 'public/icon.png'),
    path.join(process.resourcesPath || '', 'app.asar.unpacked/build/icon.png'),
    path.join(process.cwd(), 'apps/desktop/build/icon.png'),
  ]

  for (const p of pngCandidates) {
    try {
      if (fs.existsSync(p)) {
        const icon = nativeImage.createFromPath(p)
        if (!icon.isEmpty()) {
          return icon
        }
      }
    } catch (_) {}
  }

  return nativeImage.createEmpty()
}

async function createWindow() {
  const icoFilePath = getResolvedAppIconPath()
  const appIcon = getAppIcon()

  // On Windows, pass the .ico path directly if available so Windows uses all embedded icon sizes
  const windowIcon = (process.platform === 'win32' && icoFilePath) 
    ? icoFilePath 
    : (!appIcon.isEmpty() ? appIcon : undefined)

  win = new BrowserWindow({
    title: "Alan Men's Wear — Point of Sale",
    icon: windowIcon,
    width: 1540,
    height: 960,
    minWidth: 1280,
    minHeight: 720,
    autoHideMenuBar: true,
    backgroundColor: '#0D1117',
    webPreferences: {
      preload,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  })

  // Explicitly assign icon to window instance for Windows taskbar and titlebar
  if (process.platform === 'win32' && icoFilePath) {
    win.setIcon(icoFilePath)
  } else if (!appIcon.isEmpty()) {
    win.setIcon(appIcon)
  }

  if (url) {
    win.loadURL(url)
    // win.webContents.openDevTools()
  } else {
    if (fs.existsSync(indexHtml)) {
      win.loadFile(indexHtml)
    } else {
      win.loadFile(path.join(process.env.APP_ROOT, 'index.html'))
    }
  }

  win.webContents.on('did-fail-load', (_, errorCode, errorDescription) => {
    console.error('Failed to load POS UI:', errorCode, errorDescription)
  })

  // Make all links open with the browser, not with the application
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:')) shell.openExternal(url)
    return { action: 'deny' }
  })
}

app.whenReady().then(() => {
  // IPC Handlers for Window Controls
  ipcMain.on('window:minimize', () => win?.minimize())
  ipcMain.on('window:maximize', () => {
    if (win?.isMaximized()) {
      win.unmaximize()
    } else {
      win?.maximize()
    }
  })
  ipcMain.on('window:close', () => win?.close())
  ipcMain.handle('window:is-maximized', () => win?.isMaximized() ?? false)

  // IPC Handlers for Thermal Printer
  ipcMain.handle('printer:get-printers', async () => {
    if (!win) return []
    return await win.webContents.getPrintersAsync()
  })

  ipcMain.handle('printer:print-receipt', async (_, payload: { receiptHtml: string; printerName?: string; widthMm?: 58 | 80 }) => {
    return await printReceiptHtml(payload.receiptHtml, payload.printerName, payload.widthMm || 80)
  })

  ipcMain.handle('printer:test-print', async (_, payload?: { printerName?: string; widthMm?: 58 | 80 } | string) => {
    const printerName = typeof payload === 'string' ? payload : payload?.printerName
    const widthMm = typeof payload === 'object' && payload?.widthMm ? payload.widthMm : 80

    const testHtml = generateReceiptHtml({
      storeName: "ALAN MEN'S WEAR",
      storeSubtitle: "PREMIUM MENSWEAR STYLE",
      storeAddress: "M.P.S. Salai, Opposite Old Bus Stand",
      storePhone: "+91 98400 98400",
      gstin: "33AABCS1234F1Z5",
      invoiceNo: "INV-2026-001043",
      date: new Date().toLocaleDateString('en-GB'),
      cashier: "Admin (ALN-01)",
      customer: { name: "Walk-in Customer" },
      items: [
        { name: "TRAK PANT", qty: 2, mrp: 420, price: 320, total: 640 },
        { name: "T SHART", qty: 2, mrp: 350, price: 250, total: 500 },
        { name: "SHADS", qty: 2, mrp: 315, price: 240, total: 480 },
        { name: "T SHART", qty: 1, mrp: 375, price: 280, total: 280 },
        { name: "T SHART", qty: 1, mrp: 315, price: 250, total: 250 },
      ],
      subtotal: 2150,
      discount: 710,
      tax: 102.38,
      total: 2150,
      paymentMethod: "Card",
      footerMessage: "Exchange Product Valid up to 3 Days from Billing Date.",
      widthMm,
    })
    return await printReceiptHtml(testHtml, printerName, widthMm)
  })

  // IPC Handlers for Barcode Label Printer
  ipcMain.handle('printer:print-labels', async (_, payload: { html: string; printerName?: string; rollWidthMm?: number; labelHeightMm?: number }) => {
    return await printLabelsHtml(payload)
  })

  ipcMain.handle('printer:test-print-labels', async (_, payload?: { printerName?: string; config?: any }) => {
    const testHtml = generateBarcodeTestHtml(payload?.config || {})
    const rollWidth = (payload?.config?.widthMm || 35) * (payload?.config?.labelsPerRow || 3) +
      ((payload?.config?.gapBetweenLabelsMm || 2) * ((payload?.config?.labelsPerRow || 3) - 1)) +
      ((payload?.config?.edgeMarginMm || 1) * 2)

    return await printLabelsHtml({
      html: testHtml,
      printerName: payload?.printerName,
      rollWidthMm: rollWidth,
      labelHeightMm: payload?.config?.heightMm || 25,
    })
  })

  // IPC Handlers for Google Authentication
  ipcMain.handle('auth:google-login', async () => {
    return await startGoogleOAuthFlow(win)
  })

  ipcMain.handle('auth:cancel-google-login', async () => {
    cancelGoogleOAuthFlow()
    return { success: true }
  })

  ipcMain.handle('auth:exchange-google-code', async (_, code: string) => {
    return await exchangeGoogleCode(code)
  })

  createWindow()
})

app.on('window-all-closed', () => {
  win = null
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  const allWindows = BrowserWindow.getAllWindows()
  if (allWindows.length) {
    allWindows[0].focus()
  } else {
    createWindow()
  }
})
