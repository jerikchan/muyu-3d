// Run only after the normal Web build. Platform-specific build scripts remain unchanged.
import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { generateSplashImages } from './pwa-splash.mjs'

const templatePath = fileURLToPath(new URL('./pwa-service-worker.js', import.meta.url))
const hash = (buffer) => createHash('sha256').update(buffer).digest('hex')

// Keep the initial HTML background/loader self-contained, before the main CSS/JS is ready.
const head = `<!-- muyu-pwa-start -->
<meta name="apple-mobile-web-app-capable" content="yes" />
<style id="pwa-critical">
html,body,#app{margin:0;width:100%;height:100%;overflow:hidden;background:#f5e6c8}
#stage{display:block;width:100%;height:100%}
#loader{position:fixed;inset:0;z-index:10;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#f5e6c8;color:#51462f;font:14px/1.5 -apple-system,BlinkMacSystemFont,sans-serif;letter-spacing:.08em;opacity:1;visibility:visible;pointer-events:none;transition:opacity 220ms ease,visibility 0s linear 220ms}
#loader::before{content:"";width:96px;height:96px;border-radius:16px;background:center/contain no-repeat url("/icon-192.png")}
#loader.is-done{opacity:0;visibility:hidden}
@media(prefers-reduced-motion:reduce){#loader{transition:none}}
</style>
<script>
if ("serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", function () {
    function register() {
      var root = document.documentElement;
      root.dataset.pwaCache = "installing";
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then(function (registration) {
        var worker = registration.installing;
        if (worker) worker.addEventListener("statechange", function () {
          if (worker.state === "redundant" && !registration.active) root.dataset.pwaCache = "error";
        });
        navigator.serviceWorker.ready.then(function () {
          root.dataset.pwaCache = "ready";
        });
      }).catch(function (error) {
        root.dataset.pwaCache = "error";
        console.warn("Muyu offline cache is unavailable:", error);
      });
    }
    if ("requestIdleCallback" in window) window.requestIdleCallback(register, { timeout: 2500 });
    else window.setTimeout(register, 800);
  }, { once: true });
}
</script>
<!-- muyu-pwa-end -->`

async function walk(dir, relative = '') {
  const items = await readdir(join(dir, relative), { withFileTypes: true })
  const results = []
  for (const item of items) {
    const path = relative ? relative + '/' + item.name : item.name
    if (item.isDirectory()) results.push(...await walk(dir, path))
    else if (item.isFile()) results.push(path)
  }
  return results
}

export async function buildPwa(dist, options = {}) {
  const splashLinks = await generateSplashImages(dist, options.displays)
  const entryPath = join(dist, 'index.html')
  let html = await readFile(entryPath, 'utf8')
  // Idempotent when run twice against the same dist.
  html = html.replace(/\n?<!-- muyu-pwa-start -->[\s\S]*?<!-- muyu-pwa-end -->/g, '')
  // Insert immediately after charset, before render-blocking stylesheet and JS tags.
  if (!/<meta\s+charset=["']UTF-8["']\s*\/?\s*>/i.test(html)) throw new Error('Missing UTF-8 charset in Web build')
  const injection = head.replace('<!-- muyu-pwa-end -->', splashLinks.join('\n') + '\n<!-- muyu-pwa-end -->')
  html = html.replace(/<meta\s+charset=["']UTF-8["']\s*\/?\s*>/i, (tag) => tag + '\n' + injection)
  await writeFile(entryPath, html)

  const files = (await walk(dist)).filter((name) =>
    name === 'index.html' || name.startsWith('assets/') ||
    name === 'models/muyu.glb' || /^locales\/[^/]+\.json$/.test(name) ||
    /^(?:site\.webmanifest|favicon(?:-[^/]+)?\.(?:ico|svg|png)|apple-touch-icon\.png|icon-\d+\.png)$/.test(name)
  ).sort()
  for (const required of ['index.html', 'models/muyu.glb', 'locales/zh-CN.json', 'locales/en.json', 'site.webmanifest', 'icon-192.png']) {
    if (!files.includes(required)) throw new Error('Missing offline asset: ' + required)
  }
  if (!files.some((name) => /^assets\/.*\.js$/.test(name))) throw new Error('No built JavaScript to precache')
  const entries = await Promise.all(files.map(async (name) => ({
    url: name === 'index.html' ? '/' : '/' + name,
    sha256: hash(await readFile(join(dist, name))),
  })))
  const template = await readFile(templatePath, 'utf8')
  const version = hash(template + JSON.stringify(entries)).slice(0, 16)
  const sw = template.replace('__MUYU_CACHE_VERSION__', version)
    .replace('/* __MUYU_PRECACHE__ */ []', JSON.stringify(entries, null, 2))
  await writeFile(join(dist, 'sw.js'), sw)
  // Pages-specific headers, generated only in the standard Web output.
  await writeFile(join(dist, '_headers'), `/sw.js
  Cache-Control: no-cache, must-revalidate
/
  Cache-Control: no-cache
/index.html
  Cache-Control: no-cache
/site.webmanifest
  Cache-Control: no-cache
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/pwa-splash/*
  Cache-Control: public, max-age=31536000, immutable
`)
  console.log('PWA ' + version + ': ' + entries.length + ' offline assets, ' + splashLinks.length + ' launch-image variants')
  return { version, entries, splashLinks }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  if (process.env.VITE_PLATFORM && process.env.VITE_PLATFORM !== 'web') {
    console.log('Skipping PWA generation for ' + process.env.VITE_PLATFORM)
  } else {
    await buildPwa(resolve(process.argv[2] ?? 'dist'))
  }
}
