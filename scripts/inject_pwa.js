const fs = require('fs');
const path = require('path');

const distDir = path.join(__dirname, '..', 'dist');
const assetsDir = path.join(__dirname, '..', 'assets', 'images');

const htmlFiles = [
  path.join(distDir, 'index.html'),
  path.join(distDir, 'tiles.html'),
  path.join(distDir, 'view3d.html'),
  path.join(distDir, 'history.html'),
  path.join(distDir, 'profile.html'),
  path.join(distDir, 'progress.html')
];

const injection = `<link rel="manifest" href="manifest.json">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="apple-touch-icon" href="surface_icon_192.png">
<style>
  @font-face {
    font-family: 'Ionicons';
    src: url('https://unpkg.com/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf') format('truetype');
  }
  html, body {
    background-color: #0B0F19 !important;
    overflow-x: hidden !important;
  }
  @media (prefers-color-scheme: light) {
    html, body {
      background-color: #F7FAFC !important;
    }
  }
  #root {
    overflow-x: hidden !important;
    max-width: 100vw;
  }
  vercel-live-feedback,
  #vercel-live-feedback,
  [id^="vercel-live-feedback"],
  .vercel-live-feedback,
  iframe[src*="vercel.com"] {
    display: none !important;
    visibility: hidden !important;
    opacity: 0 !important;
    pointer-events: none !important;
  }
</style>
<script>
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js')
        .then(reg => {
          console.log('Service Worker registered!');
          reg.update();
        })
        .catch(err => console.log('Service Worker registration failed:', err));
    });
  }
</script>`;

// 1. Inject viewport and PWA styles/script tags
htmlFiles.forEach(file => {
  if (fs.existsSync(file)) {
    let content = fs.readFileSync(file, 'utf8');
    
    // Disable user zoom
    content = content.replace(
      /<meta name="viewport" content="[^"]+"[^>]*>/,
      '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">'
    );
    
    if (content.includes('</head>')) {
      content = content.replace('</head>', `${injection}\n</head>`);
      fs.writeFileSync(file, content, 'utf8');
      console.log(`Injected PWA tags into ${path.basename(file)}`);
    }
  }
});

// 2. Write vercel.json into root and dist
const vercelConfig = {
  "cleanUrls": true,
  "rewrites": [
    { "source": "/tiles", "destination": "/tiles.html" },
    { "source": "/view3d", "destination": "/view3d.html" },
    { "source": "/history", "destination": "/history.html" },
    { "source": "/profile", "destination": "/profile.html" },
    { "source": "/progress", "destination": "/progress.html" },
    { "source": "/", "destination": "/index.html" }
  ],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "x-vercel-skip-toolbar", "value": "1" }
      ]
    }
  ]
};
fs.writeFileSync(path.join(distDir, 'vercel.json'), JSON.stringify(vercelConfig, null, 2), 'utf8');
fs.writeFileSync(path.join(__dirname, '..', 'vercel.json'), JSON.stringify(vercelConfig, null, 2), 'utf8');
console.log('Saved vercel.json to root and dist');

// 3. Write manifest.json
const manifestConfig = {
  "short_name": "Surface ERP",
  "name": "Surface ERP",
  "icons": [
    {
      "src": "surface_icon_192.png",
      "type": "image/png",
      "sizes": "192x192",
      "purpose": "any maskable"
    },
    {
      "src": "surface_icon_512.png",
      "type": "image/png",
      "sizes": "512x512",
      "purpose": "any maskable"
    }
  ],
  "start_url": ".",
  "background_color": "#0B0F19",
  "theme_color": "#D32F2F",
  "display": "standalone",
  "orientation": "portrait"
};
fs.writeFileSync(path.join(distDir, 'manifest.json'), JSON.stringify(manifestConfig, null, 2), 'utf8');
console.log('Saved manifest.json to dist');

// 4. Write sw.js (Service Worker)
const cacheKey = `surface-erp-${Date.now()}`;
const swContent = `const CACHE_NAME = '${cacheKey}';
const ASSETS = [
  'manifest.json',
  'surface_icon_192.png',
  'surface_icon_512.png',
  'favicon.png'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(ASSETS);
    })
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.mode === 'navigate') {
    return;
  }
  event.respondWith(
    caches.match(event.request).then(response => {
      return response || fetch(event.request);
    })
  );
});
`;
fs.writeFileSync(path.join(distDir, 'sw.js'), swContent, 'utf8');
console.log('Saved sw.js to dist');

// 5. Copy icons from assets/images to dist
const iconsToCopy = ['surface_icon_192.png', 'surface_icon_512.png', 'favicon.png'];
iconsToCopy.forEach(iconName => {
  const srcPath = path.join(assetsDir, iconName);
  const destPath = path.join(distDir, iconName);
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, destPath);
    console.log(`Copied ${iconName} to dist`);
  } else {
    console.warn(`Icon not found: ${srcPath}`);
  }
});
