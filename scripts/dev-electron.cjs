const { spawn } = require('child_process');
const path = require('path');

let electronProcess = null;

async function waitForViteServer() {
  console.log('🔍 Checking for existing Vite development server...');

  const maxAttempts = 30;
  const port = 5174;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      // Use fetch if available, otherwise use http module
      let response;
      try {
        response = await fetch(`http://localhost:${port}`);
        if (response.ok) {
          console.log(
            `✅ Vite server found running on http://localhost:${port}`
          );
          return port;
        }
      } catch (fetchError) {
        // Fallback to http module for older Node versions
        const http = require('http');
        await new Promise((resolve, reject) => {
          const req = http.get(`http://localhost:${port}`, (res) => {
            if (res.statusCode === 200) {
              console.log(
                `✅ Vite server found running on http://localhost:${port}`
              );
              resolve(port);
            } else {
              reject(new Error(`Server responded with ${res.statusCode}`));
            }
          });
          req.on('error', reject);
          req.setTimeout(2000, () => {
            req.destroy();
            reject(new Error('Timeout'));
          });
        });
        return port;
      }
    } catch (error) {
      // Server not ready yet
    }

    console.log(`⏳ Waiting for Vite server... (${attempt}/${maxAttempts})`);
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  console.error(
    '❌ Vite server not found. Make sure to run "npm run dev:web" first or use "npm run dev" to start both.'
  );
  process.exit(1);
}

function startElectron() {
  console.log('⚡ Starting Electron app...');

  const electronPath = require('electron');
  const mainPath = path.join(__dirname, '..', 'electron', 'main.cjs');

  electronProcess = spawn(electronPath, [mainPath], {
    env: {
      ...process.env,
      NODE_ENV: 'development',
      ELECTRON_DEV: 'true',
    },
    stdio: 'inherit',
  });

  electronProcess.on('close', (code) => {
    console.log(`🔄 Electron process exited with code ${code}`);
    cleanup();
  });

  electronProcess.on('error', (error) => {
    console.error('❌ Electron process error:', error);
    cleanup();
  });
}

function cleanup() {
  console.log('🧹 Cleaning up...');

  if (electronProcess && !electronProcess.killed) {
    electronProcess.kill();
  }

  process.exit(0);
}

// Handle process termination
process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', cleanup);

async function main() {
  console.log('🎯 DDNet Friend Tracker - Electron Development Mode');
  console.log('===============================================');

  try {
    // Wait for existing Vite server (started by dev:web)
    await waitForViteServer();

    // Wait a moment for server to be fully ready
    setTimeout(() => {
      startElectron();
    }, 1000);
  } catch (error) {
    console.error('❌ Development setup failed:', error);
    process.exit(1);
  }
}

main();
