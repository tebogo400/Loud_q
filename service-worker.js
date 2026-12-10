
const CACHE_NAME = "loud-q-v1";

const FILES_TO_CACHE = [
  "/",
    "/index.html",
      "/manifest.json"
      ];

      // Install service worker
      self.addEventListener("install", (event) => {
        event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => {
                  return cache.addAll(FILES_TO_CACHE);
                      })
                        );

                          self.skipWaiting();
                          });

                          // Activate service worker
                          self.addEventListener("activate", (event) => {
                            event.waitUntil(
                                caches.keys().then((cacheNames) => {
                                      return Promise.all(
                                              cacheNames.map((cacheName) => {
                                                        if (cacheName !== CACHE_NAME) {
                                                                    return caches.delete(cacheName);
                                                                              }
                                                                                      })
                                                                                            );
                                                                                                })
                                                                                                  );

                                                                                                    self.clients.claim();
                                                                                                    });

                                                                                                    // Fetch cached files
                                                                                                    self.addEventListener("fetch", (event) => {
                                                                                                      if (event.request.method !== "GET") return;

                                                                                                        event.respondWith(
                                                                                                            caches.match(event.request).then((cachedResponse) => {
                                                                                                                  return cachedResponse || fetch(event.request);
                                                                                                                      })
                                                                                                                        );
                                                                                                                        });
                                                                                                                        