// CRITICAL: Add GPU crash prevention BEFORE importing Electron
process.env.ELECTRON_DISABLE_GPU = '1';
process.env.ELECTRON_DISABLE_GPU_SANDBOX = '1';
process.env.ELECTRON_DISABLE_SOFTWARE_RASTERIZER = '1';

const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  nativeImage,
  ipcMain,
  shell,
} = require('electron');
const path = require('path');
// Check if we're in development mode
// 1. Explicit NODE_ENV=development
// 2. ELECTRON_DEV environment variable (for electron:dev script)
// 3. Running from source AND no dist folder exists (fallback)
const isDev =
  process.env.NODE_ENV === 'development' ||
  process.env.ELECTRON_DEV === 'true' ||
  (!app.isPackaged &&
    !require('fs').existsSync(path.join(__dirname, '../dist/index.html')));

let mainWindow;
let tray;

function createWindow() {
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
    // icon: path.join(__dirname, '../public/favicon.ico'), // Optional icon
    show: false, // Don't show until ready
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
  });

  // Completely remove the menu bar (no Alt key access)
  Menu.setApplicationMenu(null);

  // Load the app using proper Electron methods like professional apps
  console.log('=== Electron App Loading ===');
  console.log('NODE_ENV:', process.env.NODE_ENV);
  console.log('ELECTRON_DEV:', process.env.ELECTRON_DEV);
  console.log('Is packaged:', app.isPackaged);
  console.log('Development mode:', isDev);

  if (isDev) {
    const devURL = 'http://localhost:5173';
    console.log('Loading development server from:', devURL);

    // Add error handling for development server connection
    mainWindow.webContents.on(
      'did-fail-load',
      (event, errorCode, errorDescription, validatedURL) => {
        console.error(
          'Failed to load dev server:',
          errorCode,
          errorDescription
        );
        console.error('Make sure the dev server is running with: npm run dev');
      }
    );

    mainWindow.loadURL(devURL);
    mainWindow.webContents.openDevTools();
  } else {
    // Use loadFile for packaged apps like professional Electron apps
    const indexPath = path.join(app.getAppPath(), 'dist', 'index.html');
    console.log('Loading production build from:', indexPath);
    console.log('File exists:', require('fs').existsSync(indexPath));

    if (!require('fs').existsSync(indexPath)) {
      console.error('Production build not found! Run: npm run build:electron');
    }

    mainWindow.loadFile(indexPath);
  }

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();

    // Focus on window
    if (isDev) {
      mainWindow.focus();
    }
  });

  // Handle loading errors
  mainWindow.webContents.on(
    'did-fail-load',
    (event, errorCode, errorDescription, validatedURL) => {
      console.error(
        'Failed to load:',
        errorCode,
        errorDescription,
        validatedURL
      );
    }
  );

  // Log when page finishes loading
  mainWindow.webContents.on('did-finish-load', () => {
    console.log('Page finished loading successfully');
  });

  // Handle window closed
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Handle minimize - keep on taskbar (no longer hide to tray)
  mainWindow.on('minimize', (event) => {
    // Let the default minimize behavior happen (stay on taskbar)
    // No longer hide to tray on minimize
  });

  // Handle close - show exit dialog
  mainWindow.on('close', async (event) => {
    if (!app.isQuiting && process.platform !== 'darwin') {
      event.preventDefault();

      try {
        // Call the React component exit dialog
        const choice = await mainWindow.webContents.executeJavaScript(`
          (function() {
            if (typeof window.handleWindowClose === 'function') {
              return window.handleWindowClose();
            } else {
              // Fallback if React component isn't loaded yet
              console.warn('React exit dialog not available, using simple fallback');
              return { action: 'tray', remember: false };
            }
          })()
        `);

        if (choice.action === 'quit') {
          app.isQuiting = true;
          app.quit();
        } else if (choice.action === 'tray') {
          mainWindow.hide();
          if (tray) {
            tray.displayBalloon({
              iconType: 'info',
              title: 'DDNet Friend Tracker',
              content: 'Application was minimized to tray',
            });
          }
        }
        // If choice.action === 'cancel', do nothing (keep window open)
      } catch (error) {
        console.error('Error handling close event:', error);
        // Fallback to old behavior
        mainWindow.hide();
      }
    }
  });

  // Handle external links
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

function createTray() {
  // Create tray icon with better path resolution and debugging
  let trayIcon;

  // Try multiple icon paths and formats
  const iconPaths = [
    path.join(__dirname, '../public/favicon.ico'),
    path.join(__dirname, '../public/icon.png'),
    path.join(__dirname, '../dist/favicon.ico'),
    path.join(__dirname, '../dist/icon.png'),
  ];

  console.log('Attempting to load tray icon from paths:', iconPaths);

  for (const iconPath of iconPaths) {
    try {
      console.log('Trying icon path:', iconPath);
      trayIcon = nativeImage.createFromPath(iconPath);

      if (!trayIcon.isEmpty()) {
        console.log('Successfully loaded tray icon from:', iconPath);
        console.log('Icon size:', trayIcon.getSize());
        break;
      } else {
        console.log('Icon is empty at path:', iconPath);
      }
    } catch (error) {
      console.log('Failed to load icon from', iconPath, ':', error.message);
    }
  }

  // If no icon loaded, create a simple fallback
  if (!trayIcon || trayIcon.isEmpty()) {
    console.log('Creating fallback tray icon');
    // Create a simple 16x16 pixel buffer with a basic pattern
    const width = 16;
    const height = 16;
    const buffer = Buffer.alloc(width * height * 4); // RGBA

    // Fill with a blue color pattern
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const offset = (y * width + x) * 4;
        // Create a simple "D" shape pattern
        let isD = false;
        if (x >= 2 && x <= 4 && y >= 2 && y <= 13) isD = true; // Left vertical line
        if (x >= 5 && x <= 11 && (y === 2 || y === 13)) isD = true; // Top and bottom horizontal
        if (x >= 12 && x <= 13 && y >= 4 && y <= 11) isD = true; // Right vertical line

        if (isD) {
          buffer[offset] = 255; // Red - white for the "D"
          buffer[offset + 1] = 255; // Green
          buffer[offset + 2] = 255; // Blue
          buffer[offset + 3] = 255; // Alpha
        } else {
          buffer[offset] = 0; // Red - blue background
          buffer[offset + 1] = 102; // Green
          buffer[offset + 2] = 204; // Blue
          buffer[offset + 3] = 255; // Alpha
        }
      }
    }

    trayIcon = nativeImage.createFromBuffer(buffer, { width, height });
    console.log('Created fallback icon, size:', trayIcon.getSize());
  }

  console.log('Creating tray with icon...');
  try {
    tray = new Tray(trayIcon);
    console.log('Tray created successfully');
    console.log('Tray is destroyed:', tray.isDestroyed());
    console.log('Platform:', process.platform);
  } catch (error) {
    console.error('Failed to create tray:', error);
    return;
  }

  // Create context menu
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show DDNet Friend Tracker',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: 'Refresh All Friends',
      click: () => {
        if (mainWindow) {
          mainWindow.webContents.send('refresh-all-friends');
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Settings',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
          mainWindow.webContents.send('open-settings');
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.isQuiting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.setToolTip('DDNet Friend Tracker');

  // On Windows, also set a title to ensure visibility
  if (process.platform === 'win32') {
    tray.setTitle('DDNet');
  }

  console.log('Tray setup completed with tooltip and context menu');

  // Handle tray click
  tray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });

  // Handle double click
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

// Fix GPU process crashes by disabling hardware acceleration
app.disableHardwareAcceleration();

// Comprehensive GPU crash prevention and performance flags
app.commandLine.appendSwitch('--no-sandbox');
app.commandLine.appendSwitch('--disable-gpu');
app.commandLine.appendSwitch('--disable-gpu-compositing');
app.commandLine.appendSwitch('--disable-gpu-rasterization');
app.commandLine.appendSwitch('--disable-gpu-sandbox');
app.commandLine.appendSwitch('--disable-software-rasterizer');
app.commandLine.appendSwitch('--disable-background-timer-throttling');
app.commandLine.appendSwitch('--disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('--disable-renderer-backgrounding');
app.commandLine.appendSwitch(
  '--disable-features',
  'VizDisplayCompositor,VizHitTestSurfaceLayer'
);
app.commandLine.appendSwitch('--force-cpu-draw');
app.commandLine.appendSwitch('--disable-accelerated-2d-canvas');
app.commandLine.appendSwitch('--disable-accelerated-jpeg-decoding');
app.commandLine.appendSwitch('--disable-accelerated-mjpeg-decode');
app.commandLine.appendSwitch('--disable-accelerated-video-decode');
app.commandLine.appendSwitch('--disable-accelerated-video-encode');
app.commandLine.appendSwitch('--disable-gpu-process-crash-limit');
app.commandLine.appendSwitch(
  '--disable-gpu-process-for-dx12-vulkan-info-collection'
);
app.commandLine.appendSwitch('--disable-in-process-stack-traces');
app.commandLine.appendSwitch('--disable-logging');
app.commandLine.appendSwitch('--silent-debugger-extension-api');

// App event handlers
app.whenReady().then(() => {
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else if (mainWindow) {
      mainWindow.show();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  app.isQuiting = true;
});

// IPC handlers
ipcMain.handle('get-app-version', () => {
  return app.getVersion();
});

ipcMain.handle('show-notification', (_event, { title, body }) => {
  if (tray) {
    tray.displayBalloon({
      iconType: 'info',
      title: title || 'DDNet Friend Tracker',
      content: body || 'Notification',
    });
  }
});

ipcMain.handle('set-tray-tooltip', (_event, tooltip) => {
  if (tray) {
    tray.setToolTip(tooltip);
  }
});

ipcMain.handle(
  'update-tray-status',
  (_event, { onlineFriends, totalFriends }) => {
    if (tray) {
      const tooltip = `DDNet Friend Tracker - ${onlineFriends}/${totalFriends} friends online`;
      tray.setToolTip(tooltip);

      // Update tray icon based on status
      const iconPath =
        onlineFriends > 0
          ? '../public/favicon-active.ico'
          : '../public/favicon.ico';

      try {
        const icon = nativeImage.createFromPath(path.join(__dirname, iconPath));
        tray.setImage(icon);
      } catch (error) {
        console.log('Could not update tray icon:', error.message);
      }
    }
  }
);

// Auto-updater (placeholder for future implementation)
ipcMain.handle('check-for-updates', () => {
  // TODO: Implement auto-updater
  return { hasUpdate: false, version: app.getVersion() };
});

// Deep linking support
app.setAsDefaultProtocolClient('ddnet-friend-tracker');

// Handle protocol URLs (ddnet-friend-tracker://...)
app.on('open-url', (event, url) => {
  event.preventDefault();

  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send('handle-protocol-url', url);
  }
});

// Security: Prevent new window creation
app.on('web-contents-created', (_event, contents) => {
  contents.on('new-window', (event, navigationUrl) => {
    event.preventDefault();
    shell.openExternal(navigationUrl);
  });
});

// Handle certificate errors
app.on(
  'certificate-error',
  (event, _webContents, _url, _error, _certificate, callback) => {
    if (isDev) {
      // In development, ignore certificate errors
      event.preventDefault();
      callback(true);
    } else {
      // In production, use default behavior
      callback(false);
    }
  }
);
