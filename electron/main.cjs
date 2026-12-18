const { app, BrowserWindow, Menu, shell, dialog, ipcMain } = require('electron');
const path = require('path');
const { pathToFileURL } = require('node:url');
const { createRuntime } = require('./ai-runtime.cjs');
const aiRuntime = createRuntime();

let mainWindow = null;
const smokeTest = process.argv.includes('--smoke-test');
const isDev = !smokeTest && process.env.NODE_ENV === 'development';

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
      devTools: isDev
    },
    backgroundColor: '#101722',
    show: false,
    autoHideMenuBar: true
  });

  // Load the app
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    const loading = mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    if (smokeTest) runSmokeTest(mainWindow, loading);
  }

  // Show window when ready to avoid flicker
  mainWindow.once('ready-to-show', () => {
    if (!smokeTest) mainWindow.show();
  });

  // Handle external links
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const expected = isDev ? 'http://localhost:5173/' : pathToFileURL(path.join(__dirname, '../dist/index.html')).href;
    if (url.split('#')[0] !== expected) event.preventDefault();
  });

  // Create application menu
  createMenu();

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Opt-in acceptance check for the actual packaged Electron application.
// No network API requests or user profile changes are required.
async function runSmokeTest(window, loading) {
  const deadline = setTimeout(() => {
    console.error('Smoke test timed out');
    app.exit(1);
  }, 60000);

  try {
    await loading;
    for (let attempt = 0; attempt < 60; attempt++) {
      const rendered = await window.webContents.executeJavaScript(`
        Boolean(window.electron?.versions?.electron &&
          document.querySelector('#root header h1')?.textContent
            .replace(/\\s+/g, ' ').trim() === 'BERT Dashboard')
      `);
      if (rendered) {
        clearTimeout(deadline);
        console.log('PACKAGED_ELECTRON_SMOKE_PASS');
        app.exit(0);
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    throw new Error('Dashboard or preload did not initialize');
  } catch (error) {
    clearTimeout(deadline);
    console.error('PACKAGED_ELECTRON_SMOKE_FAIL', error);
    app.exit(1);
  }
}

function createMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Settings',
          accelerator: 'CmdOrCtrl+,',
          click: () => {
            // Could open a settings modal in the future
          }
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: 'Alt+F4',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { label: 'Undo', accelerator: 'CmdOrCtrl+Z', role: 'undo' },
        { label: 'Redo', accelerator: 'CmdOrCtrl+Y', role: 'redo' },
        { type: 'separator' },
        { label: 'Cut', accelerator: 'CmdOrCtrl+X', role: 'cut' },
        { label: 'Copy', accelerator: 'CmdOrCtrl+C', role: 'copy' },
        { label: 'Paste', accelerator: 'CmdOrCtrl+V', role: 'paste' },
        { label: 'Select All', accelerator: 'CmdOrCtrl+A', role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { label: 'Reload', accelerator: 'CmdOrCtrl+R', role: 'reload' },
        { label: 'Toggle Full Screen', accelerator: 'F11', role: 'togglefullscreen' },
        { type: 'separator' },
        { label: 'Zoom In', accelerator: 'CmdOrCtrl+Plus', role: 'zoomIn' },
        { label: 'Zoom Out', accelerator: 'CmdOrCtrl+-', role: 'zoomOut' },
        { label: 'Reset Zoom', accelerator: 'CmdOrCtrl+0', role: 'resetZoom' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Documentation',
          click: () => {
            shell.openExternal('https://github.com/knoksen/BERT-Dashboard');
          }
        },
        { type: 'separator' },
        {
          label: 'About',
          click: () => {
            dialog.showMessageBox({
              title: 'About BERT Dashboard',
              message: 'BERT Dashboard',
              detail: `Version: ${app.getVersion()}\nElectron: ${process.versions.electron}\nChrome: ${process.versions.chrome}\nNode: ${process.versions.node}`,
              type: 'info'
            });
          }
        }
      ]
    }
  ];

  if (isDev) {
    template[2].submenu.push(
      { type: 'separator' },
      { label: 'Toggle Developer Tools', accelerator: 'F12', role: 'toggleDevTools' }
    );
  }

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// App lifecycle
app.whenReady().then(() => {
  const register = (name, fn) => ipcMain.handle('bert-ai:'+name, async (event, input) => {
    const expected = isDev ? 'http://localhost:5173/' : pathToFileURL(path.join(__dirname, '../dist/index.html')).href;
    if (!mainWindow || event.sender !== mainWindow.webContents || event.senderFrame !== event.sender.mainFrame || event.senderFrame.url.split('#')[0] !== expected) {
      return {ok:false,error:'Unauthorized AI request.'};
    }
    try { return {ok:true,value:await fn(input)}; }
    catch (error) { return {ok:false,error:error.message || 'AI request failed.'}; }
  });
  register('status', () => aiRuntime.snapshot());
  register('refresh', () => aiRuntime.refresh());
  register('configure', input => aiRuntime.configure(input));
  register('generate', input => aiRuntime.generate(input));
  register('image', input => aiRuntime.generate(input,true));
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
  if (smokeTest) {
    app.exit(1);
  } else if (!isDev) {
    dialog.showErrorBox('Application Error', error.message);
  }
});
