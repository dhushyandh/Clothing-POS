const { app, BrowserWindow } = require('electron')
const fs = require('fs')

app.disableHardwareAcceleration()

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1540,
    height: 960,
    show: false,
    webPreferences: {
      offscreen: true,
    },
  })

  await win.loadURL('http://localhost:5173/')

  setTimeout(async () => {
    try {
      const image = await win.webContents.capturePage()
      fs.writeFileSync('dashboard_verified.png', image.toPNG())
      console.log('CAPTURE_SUCCESS')
    } catch (e) {
      console.error(e)
    } finally {
      app.quit()
    }
  }, 2500)
})
