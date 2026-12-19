import { app, BrowserWindow } from 'electron'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

app.disableHardwareAcceleration()

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    show: false,
    webPreferences: {
      offscreen: true,
      contextIsolation: true,
    },
  })

  const indexPath = path.join(__dirname, 'apps/desktop/dist/index.html')
  await win.loadFile(indexPath)

  // Wait for splash screen (1.2s) + dashboard animation (0.6s)
  await new Promise((resolve) => setTimeout(resolve, 2000))

  const image = await win.webContents.capturePage()
  fs.writeFileSync(path.join(__dirname, 'dashboard_upgraded.png'), image.toPNG())
  console.log('Successfully captured upgraded dashboard screenshot!')
  app.quit()
})
