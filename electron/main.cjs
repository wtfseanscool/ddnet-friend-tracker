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
const isDev = true; // Force development mode for now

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

  // Load the app
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();

    // Focus on window
    if (isDev) {
      mainWindow.focus();
    }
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
        // Call the window function directly with enhanced styling
        const choice = await mainWindow.webContents.executeJavaScript(`
          (function() {
            if (typeof window.handleWindowClose === 'function') {
              return window.handleWindowClose();
            } else {
              // Create a styled modal that matches the app theme
              return new Promise((resolve) => {
                // Create backdrop
                const backdrop = document.createElement('div');
                backdrop.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; z-index: 9999;';
                
                // Create modal
                const modal = document.createElement('div');
                modal.style.cssText = 'background: #1e1e28; border-radius: 8px; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25); max-width: 400px; width: 90%; padding: 24px; color: #e4e4e7; font-family: system-ui, -apple-system, sans-serif;';
                
                modal.innerHTML = '<div style="margin-bottom: 16px;"><h3 style="font-size: 18px; font-weight: 600; margin: 0 0 8px 0; color: #e4e4e7;">Close DDNet Friend Tracker</h3><p style="margin: 0; color: #a8a8b3; font-size: 14px; line-height: 1.5;">What would you like to do when closing the application?</p></div><div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 20px;"><label style="display: flex; align-items: center; gap: 8px; padding: 8px; border-radius: 4px; cursor: pointer; transition: background-color 0.2s;"><input type="radio" name="exitChoice" value="tray" checked style="accent-color: #8b5cf6;"><div><div style="font-weight: 500; color: #e4e4e7;">Minimize to tray</div><div style="font-size: 12px; color: #7a7a85;">Keep running in the background</div></div></label><label style="display: flex; align-items: center; gap: 8px; padding: 8px; border-radius: 4px; cursor: pointer; transition: background-color 0.2s;"><input type="radio" name="exitChoice" value="quit" style="accent-color: #8b5cf6;"><div><div style="font-weight: 500; color: #e4e4e7;">Quit application</div><div style="font-size: 12px; color: #7a7a85;">Close completely</div></div></label></div><div style="display: flex; justify-content: flex-end; gap: 8px;"><button id="cancelBtn" style="padding: 8px 16px; border: 1px solid #2a2a38; background: transparent; color: #a8a8b3; border-radius: 4px; cursor: pointer; font-size: 14px; transition: all 0.2s;">Cancel</button><button id="confirmBtn" style="padding: 8px 16px; border: none; background: #8b5cf6; color: white; border-radius: 4px; cursor: pointer; font-size: 14px; font-weight: 500; transition: background-color 0.2s;">Confirm</button></div>';
                
                backdrop.appendChild(modal);
                document.body.appendChild(backdrop);
                
                // Handle button clicks
                const cancelBtn = modal.querySelector('#cancelBtn');
                const confirmBtn = modal.querySelector('#confirmBtn');
                
                cancelBtn.onclick = () => {
                  document.body.removeChild(backdrop);
                  resolve({ action: 'cancel', remember: false });
                };
                
                confirmBtn.onclick = () => {
                  const selected = modal.querySelector('input[name="exitChoice"]:checked').value;
                  document.body.removeChild(backdrop);
                  resolve({ action: selected, remember: false });
                };
                
                // Handle escape key
                const handleEscape = (e) => {
                  if (e.key === 'Escape') {
                    document.body.removeChild(backdrop);
                    document.removeEventListener('keydown', handleEscape);
                    resolve({ action: 'cancel', remember: false });
                  }
                };
                document.addEventListener('keydown', handleEscape);
                
                // Focus the confirm button
                setTimeout(() => confirmBtn.focus(), 100);
              });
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
