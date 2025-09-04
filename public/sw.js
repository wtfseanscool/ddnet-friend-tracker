const CACHE_NAME = 'ddnet-friend-tracker-v1';
const STATIC_CACHE_NAME = 'ddnet-static-v1';
const DYNAMIC_CACHE_NAME = 'ddnet-dynamic-v1';

// Files to cache immediately
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
];

// API endpoints to cache
const API_CACHE_PATTERNS = [/\/api\/friends\//, /\/api\/servers\//];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('Service Worker: Installing...');

  event.waitUntil(
    caches
      .open(STATIC_CACHE_NAME)
      .then((cache) => {
        console.log('Service Worker: Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        console.log('Service Worker: Static assets cached');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('Service Worker: Failed to cache static assets', error);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activating...');

  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (
              cacheName !== STATIC_CACHE_NAME &&
              cacheName !== DYNAMIC_CACHE_NAME &&
              cacheName !== CACHE_NAME
            ) {
              console.log('Service Worker: Deleting old cache', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('Service Worker: Activated');
        return self.clients.claim();
      })
  );
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Skip chrome-extension and other non-http requests
  if (!url.protocol.startsWith('http')) {
    return;
  }

  // Handle different types of requests
  if (isStaticAsset(request)) {
    event.respondWith(handleStaticAsset(request));
  } else if (isAPIRequest(request)) {
    event.respondWith(handleAPIRequest(request));
  } else {
    event.respondWith(handleDynamicRequest(request));
  }
});

// Check if request is for a static asset
function isStaticAsset(request) {
  const url = new URL(request.url);
  return url.pathname.match(
    /\.(js|css|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|eot)$/
  );
}

// Check if request is for API
function isAPIRequest(request) {
  const url = new URL(request.url);
  return API_CACHE_PATTERNS.some((pattern) => pattern.test(url.pathname));
}

// Handle static assets with cache-first strategy
async function handleStaticAsset(request) {
  try {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }

    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(STATIC_CACHE_NAME);
      cache.put(request, networkResponse.clone());
    }

    return networkResponse;
  } catch (error) {
    console.error('Service Worker: Failed to handle static asset', error);

    // Return offline fallback for images
    if (request.destination === 'image') {
      return new Response(
        '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="#f0f0f0"/><text x="100" y="100" text-anchor="middle" dy=".3em" fill="#999">Offline</text></svg>',
        { headers: { 'Content-Type': 'image/svg+xml' } }
      );
    }

    throw error;
  }
}

// Handle API requests with network-first, cache fallback
async function handleAPIRequest(request) {
  try {
    const networkResponse = await fetch(request);

    if (networkResponse.ok) {
      const cache = await caches.open(DYNAMIC_CACHE_NAME);
      cache.put(request, networkResponse.clone());
    }

    return networkResponse;
  } catch (error) {
    console.log('Service Worker: Network failed, trying cache for API request');

    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      // Add a header to indicate this is cached data
      const response = cachedResponse.clone();
      response.headers.set('X-Served-From', 'cache');
      return response;
    }

    // Return offline response for API requests
    return new Response(
      JSON.stringify({
        error: 'Offline',
        message: 'No network connection and no cached data available',
        offline: true,
      }),
      {
        status: 503,
        statusText: 'Service Unavailable',
        headers: {
          'Content-Type': 'application/json',
          'X-Served-From': 'offline',
        },
      }
    );
  }
}

// Handle dynamic requests (HTML pages) with network-first
async function handleDynamicRequest(request) {
  try {
    const networkResponse = await fetch(request);

    if (networkResponse.ok) {
      const cache = await caches.open(DYNAMIC_CACHE_NAME);
      cache.put(request, networkResponse.clone());
    }

    return networkResponse;
  } catch (error) {
    console.log(
      'Service Worker: Network failed, trying cache for dynamic request'
    );

    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }

    // Return offline page
    return (
      caches.match('/') ||
      new Response(
        `<!DOCTYPE html>
      <html>
        <head>
          <title>DDNet Friend Tracker - Offline</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <style>
            body { 
              font-family: system-ui, sans-serif; 
              text-align: center; 
              padding: 2rem;
              background: #1a1a1a;
              color: white;
            }
            .offline-icon { font-size: 4rem; margin-bottom: 1rem; }
            .offline-message { max-width: 400px; margin: 0 auto; }
          </style>
        </head>
        <body>
          <div class="offline-icon">📡</div>
          <h1>You're Offline</h1>
          <div class="offline-message">
            <p>DDNet Friend Tracker is not available right now. Please check your internet connection and try again.</p>
            <button onclick="window.location.reload()">Try Again</button>
          </div>
        </body>
      </html>`,
        {
          headers: {
            'Content-Type': 'text/html',
            'X-Served-From': 'offline-fallback',
          },
        }
      )
    );
  }
}

// Handle background sync for friend updates
self.addEventListener('sync', (event) => {
  console.log('Service Worker: Background sync triggered', event.tag);

  if (event.tag === 'friend-status-sync') {
    event.waitUntil(syncFriendStatus());
  }
});

// Background sync for friend status updates
async function syncFriendStatus() {
  try {
    console.log('Service Worker: Syncing friend status in background');

    // Get stored friends from IndexedDB
    const friends = await getStoredFriends();

    if (friends && friends.length > 0) {
      console.log(`Service Worker: Found ${friends.length} friends to sync`);

      // Batch friends to avoid overwhelming the API
      const batchSize = 5;
      const batches = [];
      for (let i = 0; i < friends.length; i += batchSize) {
        batches.push(friends.slice(i, i + batchSize));
      }

      const allResults = [];

      for (const batch of batches) {
        // Fetch updated status for batch of friends
        const updatePromises = batch.map(async (friend) => {
          try {
            // Use the DDNet API endpoint
            const response = await fetch(
              `https://ddnet.org/players/?json2=${encodeURIComponent(friend.username)}`
            );

            if (!response.ok) {
              throw new Error(`HTTP ${response.status}`);
            }

            const data = await response.json();

            // Parse DDNet API response
            let status = 'offline';
            let server = null;

            if (data && data.length > 0) {
              const playerData = data[0];
              if (playerData && playerData.length >= 5) {
                status = 'online';
                server = {
                  name: playerData[0] || 'Unknown Server',
                  map: playerData[1] || 'Unknown Map',
                  gameType: playerData[2] || 'Unknown',
                  players: parseInt(playerData[3]) || 0,
                  maxPlayers: parseInt(playerData[4]) || 0,
                  country: playerData[5] || 'Unknown',
                };
              }
            }

            return {
              username: friend.username,
              status,
              server,
              lastUpdated: Date.now(),
            };
          } catch (error) {
            console.log(
              `Service Worker: Failed to sync ${friend.username}:`,
              error
            );
            return {
              username: friend.username,
              status: friend.status, // Keep previous status
              server: friend.server,
              error: error.message,
              lastUpdated: Date.now(),
            };
          }
        });

        const batchResults = await Promise.all(updatePromises);
        allResults.push(...batchResults);

        // Small delay between batches to be nice to the API
        if (batches.indexOf(batch) < batches.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }

      console.log('Service Worker: Background sync completed', allResults);

      // Store updated data back to IndexedDB
      await storeUpdatedFriends(allResults);

      // Notify clients about updates
      const clients = await self.clients.matchAll();
      clients.forEach((client) => {
        client.postMessage({
          type: 'FRIEND_STATUS_UPDATED',
          data: allResults.filter((result) => !result.error),
        });
      });

      // Send completion message
      clients.forEach((client) => {
        client.postMessage({
          type: 'BACKGROUND_SYNC_COMPLETE',
          timestamp: Date.now(),
          friendsUpdated: allResults.length,
        });
      });
    } else {
      console.log('Service Worker: No friends found to sync');
    }
  } catch (error) {
    console.error('Service Worker: Background sync failed', error);
  }
}

// Helper function to get stored friends from IndexedDB
async function getStoredFriends() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ddnet-friend-tracker', 1);

    request.onerror = () => {
      console.error('Service Worker: Failed to open IndexedDB');
      resolve([]);
    };

    request.onsuccess = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains('friends')) {
        console.log('Service Worker: Friends store not found');
        resolve([]);
        return;
      }

      const transaction = db.transaction(['friends'], 'readonly');
      const store = transaction.objectStore('friends');
      const getAllRequest = store.getAll();

      getAllRequest.onsuccess = () => {
        const friends = getAllRequest.result || [];
        console.log(
          `Service Worker: Retrieved ${friends.length} friends from IndexedDB`
        );
        resolve(friends);
      };

      getAllRequest.onerror = () => {
        console.error('Service Worker: Failed to get friends from IndexedDB');
        resolve([]);
      };
    };
  });
}

// Helper function to store updated friends data
async function storeUpdatedFriends(updates) {
  return new Promise((resolve) => {
    const request = indexedDB.open('ddnet-friend-tracker', 1);

    request.onsuccess = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains('friends')) {
        resolve();
        return;
      }

      const transaction = db.transaction(['friends'], 'readwrite');
      const store = transaction.objectStore('friends');

      updates.forEach((update) => {
        if (!update.error) {
          store.put({
            id: update.username, // Use username as ID for simplicity
            username: update.username,
            status: update.status,
            server: update.server,
            lastUpdated: update.lastUpdated,
          });
        }
      });

      transaction.oncomplete = () => {
        console.log('Service Worker: Updated friends data stored');
        resolve();
      };

      transaction.onerror = () => {
        console.error('Service Worker: Failed to store updated friends data');
        resolve();
      };
    };

    request.onerror = () => {
      console.error(
        'Service Worker: Failed to open IndexedDB for storing updates'
      );
      resolve();
    };
  });
}

// Handle push notifications
self.addEventListener('push', (event) => {
  console.log('Service Worker: Push notification received', event);

  const options = {
    body: "A friend's status has changed",
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-72x72.png',
    tag: 'friend-status',
    requireInteraction: false,
    actions: [
      {
        action: 'view',
        title: 'View Details',
        icon: '/icons/action-view.png',
      },
      {
        action: 'dismiss',
        title: 'Dismiss',
        icon: '/icons/action-dismiss.png',
      },
    ],
  };

  if (event.data) {
    try {
      const data = event.data.json();
      options.body = data.message || options.body;
      options.tag = data.tag || options.tag;
    } catch (error) {
      console.error('Service Worker: Failed to parse push data', error);
    }
  }

  event.waitUntil(
    self.registration.showNotification('DDNet Friend Tracker', options)
  );
});

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  console.log('Service Worker: Notification clicked', event);

  event.notification.close();

  if (event.action === 'view') {
    // Open the app
    event.waitUntil(clients.openWindow('/'));
  } else if (event.action === 'dismiss') {
    // Just close the notification
    return;
  } else {
    // Default action - open the app
    event.waitUntil(clients.openWindow('/'));
  }
});

// Handle messages from the main thread
self.addEventListener('message', (event) => {
  console.log('Service Worker: Message received', event.data);

  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
