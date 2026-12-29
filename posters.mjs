// Bake the same model and pose used in the player. The home screen and
// devices without WebGL can display every preview without starting Three.js.
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { executablePath } from './tests/browser.mjs'

const browser = await chromium.launch({
  executablePath,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const page = await browser.newPage({ offline: true })
  const html = readFileSync('index.html', 'utf8')
  await page.goto(pathToFileURL(resolve('index.html')).href)
  await page.evaluate(() => window.trainer.load())
  await page.waitForFunction(() => window.trainer.ready || window.trainer.failed)
  const result = await page.evaluate(() => {
    if (!window.trainer.ready) throw Error('A WebGL 2 context is needed to render posters')
    const frames = {}
    const canvas = document.createElement('canvas')
    canvas.width = 900
    canvas.height = 600
    const ctx = canvas.getContext('2d')
    ctx.scale(1.5, 1.5)
    const tile = document.createElement('canvas')
    tile.width = 360
    tile.height = 240
    const out = tile.getContext('2d')
    out.imageSmoothingQuality = 'high'
    for (const item of document.querySelectorAll('[data-library]')) {
      const id = Number(item.dataset.library)
      for (const right of M[id].both ? [true, false] : [true]) {
        // Capture the widest stance for the band, the lifted foot for the
        // side step and the extended or supported pose for mat exercises.
        const progress = { 28: 0.25, 39: 0.145, 10: 0.24, 38: 0.19 }[id] ?? 0.5
        const angle = { 29: 53, 38: 34, 4: 67, 6: 76, 36: 62, 32: 73 }[id]
        if (!window.trainer.render(ctx, { id, progress, right, entry: 1 }, false, angle))
          throw Error('Render failed ' + id)
        // Crop around the silhouette without cutting off hands, feet or props.
        const data = ctx.getImageData(0, 0, 900, 600).data
        let left = 900,
          rightEdge = 0,
          top = 600,
          bottom = 0
        for (let i = 0; i < data.length; i += 4) {
          if (Math.min(data[i], data[i + 1], data[i + 2]) > 118) continue
          const x = (i / 4) % 900,
            y = Math.floor(i / 3600)
          left = Math.min(left, x)
          rightEdge = Math.max(rightEdge, x)
          top = Math.min(top, y)
          bottom = Math.max(bottom, y)
        }
        if (rightEdge <= left || bottom <= top) throw Error('Empty pose ' + id)
        const w = Math.min(900, Math.max(rightEdge - left, (bottom - top) * 1.5) * 1.12)
        const h = w / 1.5
        const x = Math.max(0, Math.min(900 - w, (left + rightEdge - w) / 2))
        const y = Math.max(0, Math.min(600 - h, (top + bottom - h) / 2))
        out.drawImage(canvas, x, y, w, h, 0, 0, 360, 240)
        frames[id + (right ? '' : '-L')] = tile.toDataURL('image/webp', 0.9)
      }
    }
    return frames
  })
  const count = Object.keys(result).length
  if (count !== 20) throw Error('Expected 14 exercises and 6 left-side variants, got ' + count)
  const region = /\/\* posters:start \*\/[\s\S]*?\/\* posters:end \*\//
  if (!region.test(html)) throw Error('Missing poster markers')
  writeFileSync(
    'index.html',
    html.replace(region, () => '/* posters:start */' + JSON.stringify(result) + '/* posters:end */'),
  )
  console.log('Embedded', count, 'offline previews')
} finally {
  await browser.close()
}
