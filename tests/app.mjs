import assert from 'node:assert/strict'
import { executablePath } from './browser.mjs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { checkProgram } from './program.mjs'

const url = 'https://training.test/'
const errors = []
const click = (p, s) =>
  p
    .locator(s)
    .first()
    .evaluate((b) => b.click())
const text = (p, s) => p.locator(s).first().innerText()
const stop = async (p) => {
  for (const s of ['#exit', '#quitFinish', '#reset']) await click(p, s)
}
const open = async (webgl = true) => {
  const browser = await chromium.launch({
    executablePath,
    args: ['--mute-audio', ...(webgl ? ['--enable-unsafe-swiftshader'] : ['--disable-webgl'])],
  })
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    timezoneId: 'Asia/Seoul',
  })
  ctx.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
  ctx.setDefaultTimeout(8000)
  await ctx.route('https://**/*', (r) =>
    r.request().url() === url
      ? r.fulfill({ path: 'index.html', contentType: 'text/html; charset=utf-8' })
      : r.abort(),
  )
  async function page(hash = '') {
    const p = await ctx.newPage()
    const time = new Date('2026-12-29T08:00:00+09:00')
    await p.clock.install({ time })
    await p.clock.pauseAt(new Date(+time + 2000))
    await p.goto(url + hash)
    return p
  }
  return { browser, page, ctx }
}

async function interactions(p) {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await p.emulateMedia({ reducedMotion })
    await p.reload()
    for (const width of [320, 390, 768, 1366]) {
      await p.setViewportSize({ width, height: 568 })
      const start = await p.locator('#start').boundingBox()
      assert(start.y >= 0 && start.y + start.height <= 568, 'start above fold')
      const home = await text(p, '#home')
      assert(!/SOLO|체크하세요|단계를 올려도|효과음|연구|블록/.test(home))
      assert.equal(await text(p, '#start'), '운동 시작')
      assert.equal(await text(p, '#appTitle'), '기초 체력')
      assert.match(await text(p, '#meta'), /1단계/)
    }
    await p.setViewportSize({ width: 390, height: 844 })
    await p.locator('#openSettings').click()
    assert(await p.isVisible('#voice'))
    await p.keyboard.press('Escape')
    assert(await p.locator('#voice').isHidden())
    const sliding = await p.evaluate(() => {
      const levels = document.querySelector('#levels')
      const last = levels.querySelector('[data-level="3"]')
      const indicator = () => getComputedStyle(levels, '::before').transform
      const start = indicator()
      last.focus()
      last.click()
      const animating = levels
        .getAnimations({ subtree: true })
        .some((a) => a.transitionProperty === 'transform')
      for (const a of document.getAnimations()) a.finish()
      const end = indicator()
      return { animating, moved: end !== start, focus: document.activeElement === last }
    })
    assert.deepEqual(sliding, {
      animating: reducedMotion === 'no-preference',
      moved: true,
      focus: true,
    })
    for (const level of [2, 3, 1, 0]) await click(p, '[data-level="' + level + '"]')
    assert.equal(await p.getAttribute('#levels [aria-pressed=true]', 'data-level'), '0')
    await click(p, '#customize')
    await p.selectOption('#match', 'today')
    await click(p, '#applySuggestion')
    assert.equal(await text(p, '#appTitle'), '가벼운 몸풀기')
    assert.equal(await text(p, '#start'), '몸풀기 시작')
    assert.equal(await p.locator('.doseTrack i:visible').count(), 2)
    assert.equal(await text(p, '.doseLabels span:nth-child(2) b'), '없음')
    await click(p, '#restorePlan')
    assert.equal(await p.locator('.doseTrack i:visible').count(), 3)
    await p.locator('#demoQuick').focus()
    await p.keyboard.press('Enter')
    assert(await p.isVisible('#motionLibrary'))
    await p.keyboard.press('Escape')
    assert(await p.locator('#motionLibrary').isHidden())
    assert(await p.locator('#demoQuick').evaluate((el) => el === document.activeElement))
    await click(p, '#start')
    await click(p, '#pause')
    await click(p, '#add')
    await click(p, '#add')
    await p.clock.fastForward(2000)
    assert.equal(await text(p, '#seconds'), '25')
    if (reducedMotion === 'reduce')
      assert.equal(await p.evaluate(() => document.getAnimations().length), 0)
    await click(p, '#exit')
    await click(p, '#quitFinish')
    assert.equal(await p.locator('#finish.complete').count(), 0)
    await click(p, '#reset')
  }
  console.log('level transition, rapid input, time chart, Escape, focus and reduced motion')
}
async function thumbnails() {
  const { browser, page } = await open(false)
  try {
    const p = await page()
    await click(p, '#demoQuick')
    for (const width of [320, 390, 768, 1024, 1366]) {
      await p.setViewportSize({ width, height: 800 })
      assert(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'home overflow ' + width,
      )
    }
    await p.setViewportSize({ width: 390, height: 844 })
    const photos = await p.evaluate(async () => {
      const images = [...document.querySelectorAll('#posterGrid img')]
      await Promise.all(images.map((img) => img.decode()))
      return {
        unique: new Set(images.map((img) => img.src)).size,
        offline: images.every(
          (img) =>
            img.src.startsWith('data:image/webp') &&
            img.naturalWidth === 360 &&
            img.naturalHeight === 240,
        ),
      }
    })
    assert.deepEqual(photos, { unique: 14, offline: true })
    for (const tile of await p.locator('[data-library]').all()) {
      const name = await tile.innerText()
      await tile.click()
      assert((await text(p, '#previewName')).startsWith(name), 'preview ' + name)
      assert(await p.isVisible('#demoRef .formLink'))
      if (await p.isVisible('#switchSide')) {
        assert.match(await text(p, '#previewName'), /오른쪽/)
        await click(p, '#switchSide')
        assert.match(await text(p, '#previewName'), /왼쪽/)
        await click(p, '#demoMsg button:last-child')
        assert(await p.isVisible('#sample .stillStage .motionPoster'))
        assert(
          await p.evaluate(
            () => document.querySelector('#sample .stillStage img').src === posters[player.m.id + '-L'],
          ),
        )
        await click(p, '#demoMsg button:nth-last-child(2)')
        assert(await p.isVisible('#sample .stillStage .photo'))
      }
      await click(p, '#closePreview')
      await p.clock.fastForward(80)
    }
    await p.keyboard.press('Escape')
    assert(await p.locator('#motionLibrary').isHidden())
    const covered = new Set()
    for (const [course, level, core] of [
      [0, 0, 0],
      [1, 2, 1],
      [2, 3, 2],
    ]) {
      for (const [name, n] of Object.entries({ course, level, core }))
        await click(p, '[data-' + name + '="' + n + '"]')
      for (const tile of await p.locator('[data-move]').all()) {
        const id = await tile.getAttribute('data-move')
        const name = await tile.locator('b').innerText()
        await tile.click()
        assert((await text(p, '#previewName')).startsWith(name), 'block ' + name)
        assert(
          await p.evaluate((id) => {
            const m = player.m
            const el = document.querySelector('[data-move="' + id + '"] img')
            return (
              m.id === Number(id) &&
              el.naturalWidth > 0 &&
              el.src === posters[id + (m.both ? '-L' : '')] &&
              (!m.both || m.side.startsWith('왼'))
            )
          }, id),
          'poster and starting side ' + name,
        )
        covered.add(id)
        await click(p, '#closePreview')
        await p.clock.fastForward(80)
      }
    }
    assert.equal(covered.size, 14)
    console.log('20 offline posters, library, per-motion links and selected side')
  } finally {
    await browser.close()
  }
}
async function workout() {
  const { browser, page } = await open(false)
  try {
    const p = await page(),
      other = await page()
    await click(p, '#start')
    assert(await p.locator('#liveNav').isHidden())
    await click(p, '#liveTools summary')
    assert(await p.isVisible('#liveNav [data-photo]'))
    await click(p, '#liveTools summary')
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [667, 375],
      [812, 375],
      [844, 390],
      [1024, 768],
      [1280, 720],
      [1366, 650],
      [1536, 730],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height })
      for (const id of ['pause', 'exit']) {
        const r = await p.locator('#' + id).boundingBox()
        assert(
          r.x >= 0 && r.y >= 0 && r.x + r.width <= width + 1 && r.y + r.height <= height + 1,
          id + ' at ' + width + 'x' + height,
        )
        assert(
          await p.locator('#' + id).evaluate((el) => {
            const r = el.getBoundingClientRect()
            return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          }),
          id + ' covered at ' + width + 'x' + height,
        )
      }
    }
    console.log('10 viewport sizes: pause and finish visible and reachable')
    await click(p, '#advance')
    await p.clock.fastForward(30000)
    await stop(p)
    assert.match(await text(p, '#resumeSession'), /60초 남음/)
    assert.match(await text(p, '#weekCount'), /^0 /)
    await p.reload()
    await click(p, '#resumeSession')
    await click(p, '#advance')
    assert.equal(await text(p, '#seconds'), '60')
    await p.clock.fastForward(60500)
    await click(p, '#add')
    assert.match(await text(p, '#schedule'), /휴식 18초 .*다음 운동 60초/)
    await stop(p)
    await click(other, '#openWeek')
    await other.selectOption('#dayGoal', '3')
    await other.keyboard.press('Escape')
    await p.reload()
    assert.equal(await text(p, '#weekCount'), '1 / 3일')
    await click(p, '#openWeek')
    assert.match(await text(p, '#weekNote'), /1분 30초/)
    await p.keyboard.press('Escape')
    await click(p, '#resumeSession')
    assert.equal(await text(p, '#seconds'), '18')
    await click(p, '#advance')
    await click(p, '#advance')
    await p.clock.fastForward(20000)
    await p.reload()
    assert.match(await text(p, '#resumeSession'), /40초 남음/)
    await click(p, '#resumeSession')
    await click(p, '#advance')
    assert.equal(await text(p, '#seconds'), '40')
    await p.clock.fastForward(40010)
    await stop(p)
    await click(p, '#openWeek')
    assert.match(await text(p, '#weekNote'), /2분 30초/)
    await click(other, '#start')
    await click(other, '#advance')
    p.once('dialog', (d) => d.accept())
    await click(p, '#clearLog')
    await p.keyboard.press('Escape')
    await other.clock.fastForward(91000)
    await stop(other)
    await click(other, '[data-level="2"]')
    await p.reload()
    assert(await p.locator('#clearLog').isHidden())
    await other.close()
    console.log('first and later resume, rest extension, multi-tab goal and reset')
    await click(p, '[data-level="0"]')
    await click(p, '[data-include="warm"]')
    await click(p, '[data-course="1"]')
    await p.reload()
    await click(p, '[data-course="0"]')
    assert(!(await p.isChecked('[data-include="warm"]')))
    await click(p, '[data-include="balance"]')
    await click(p, '#start')
    await click(p, '#advance')
    assert.equal(await text(p, '#add'), '+1회')
    await click(p, '#add')
    assert.equal(await text(p, '#seconds'), '28')
    assert.match(await text(p, '#target'), /7회/)
    await p.clock.fastForward(25000)
    await stop(p)
    await click(p, '#resumeSession')
    await click(p, '#advance')
    assert.equal(await text(p, '#seconds'), '3')
    assert.match(await text(p, '#status'), /7 \/ 7회/)
    await p.clock.fastForward(3050)
    assert.equal(await text(p, '#phase'), '휴식')
    await stop(p)
    console.log('per-course selection, whole squat extension and resumed rep')
    await click(p, '[data-include="balance"]')
    await click(p, '[data-include="warm"]')
    const count = await p.evaluate(() => {
      const click = (s) => document.querySelector(s).click()
      const sec = (s) => s.split(':').reduce((a, b) => a * 60 + Number(b), 0)
      let count = 0
      for (let c = 0; c < 3; c++)
        for (let l = 0; l < 4; l++)
          for (let k = 0; k < 3; k++) {
            click('[data-course="' + c + '"]')
            click('[data-level="' + l + '"]')
            click('[data-core="' + k + '"]')
            const sum = [...document.querySelectorAll('.block:not(.off) .time')].reduce(
              (a, b) => a + sec(b.innerText),
              0,
            )
            click('#start')
            if (sum !== sec(document.querySelector('#timeLeft').innerText))
              throw Error('duration mismatch')
            click('#exit')
            click('#quitFinish')
            click('#reset')
            count++
          }
      return count
    })
    assert.equal(count, 36)
    for (const min of [7, 10, 15, 20, 30]) {
      await click(p, '#customize')
      await p.selectOption('#budget', String(min))
      await click(p, '#applySuggestion')
      await click(p, '#start')
      const duration = (await text(p, '#timeLeft')).split(':').reduce((a, b) => a * 60 + Number(b), 0)
      assert(duration > 0 && duration <= min * 60)
      await stop(p)
    }
    await click(p, '#customize')
    await p.selectOption('#match', 'today')
    await click(p, '#applySuggestion')
    assert.equal(await p.locator('[data-include]:checked').count(), 1)
    await click(p, '#start')
    await p.clock.fastForward(355000)
    assert.equal(await text(p, '#doneTitle'), '운동 완료!')
    assert(await p.isVisible('#finish.complete .resultMark path'))
    console.log('36 presets, 5 time budgets, full routine')
    const d = await page('#demo')
    await d.clock.fastForward(250)
    assert.equal(await d.getAttribute('#sample .demoStage', 'data-mode'), '2D')
    await click(d, '#demoNav [data-video]')
    await d.clock.fastForward(9000)
    assert.match(await text(d, '#demoMsg'), /자세선/)
    console.log('WebGL disabled, external video unavailable: built-in guide remains usable')
  } finally {
    await browser.close()
  }
}
async function preview() {
  const { browser, page } = await open()
  try {
    const p = await page('#demo')
    await p.waitForFunction(() => window.trainer.ready, null, { polling: 100 })
    const clipped = await p.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = 600
      canvas.height = 400
      const c = canvas.getContext('2d', { willReadFrequently: true })
      const failures = []
      for (const id of [2, 3])
        for (const angle of [150, 180, 210])
          for (const right of [true, false]) {
            if (!window.trainer.render(c, { id, right, progress: 0.5, entry: 1 }, false, angle))
              throw Error('3D unavailable')
            const pixels = c.getImageData(0, 398, 600, 2).data
            let dark = 0
            for (let i = 0; i < pixels.length; i += 4) {
              if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) < 125) dark++
            }
            if (dark > 3) failures.push({ id, angle, right })
          }
      return failures
    })
    assert.deepEqual(clipped, [], 'plank cropped at bottom edge')
    const names = new Set()
    for (let i = 0; i < 14; i++) {
      await p.locator('#seekPose').fill('740')
      await p.clock.fastForward(90)
      assert.equal(await p.getAttribute('#sample .demoStage', 'data-mode'), '3D')
      names.add(await text(p, '#previewName'))
      if (i === 11 || i === 12) assert.match(await text(p, '#subcap'), /반대/)
      await click(p, '#after')
    }
    assert.equal(names.size, 14)
    await click(p, '#preview [data-angle="90"]')
    assert.equal(await p.getAttribute('#preview [data-angle="90"]', 'aria-pressed'), 'true')
    for (let i = 0; i < 3; i++) await click(p, '#motionSpeed')
    assert.equal(await text(p, '#motionSpeed'), '0.25×')
    await click(p, '#preview .viewControls [data-mode]')
    await p.clock.fastForward(100)
    assert.equal(await p.getAttribute('#sample .demoStage', 'data-mode'), '2D')
    await click(p, '#preview .viewControls [data-mode]')
    await p.clock.fastForward(100)
    assert.equal(await p.getAttribute('#sample .demoStage', 'data-mode'), '3D')
    const file = await browser.newPage({ offline: true })
    file.on('pageerror', (e) => errors.push(e.message))
    await file.goto(pathToFileURL(process.cwd() + '/index.html').href + '#moves')
    await file.waitForFunction(
      () => window.trainer.ready && document.querySelector('#atlas').open,
      null,
      { timeout: 15000 },
    )
    console.log('14 offline 3D previews, captions, speed, camera, fallback and file:// reel')
  } finally {
    await browser.close()
  }
}
const { browser, page } = await open(false)
try {
  const ui = await page()
  await interactions(ui)
  await ui.close()
  await checkProgram(await page())
} finally {
  await browser.close()
}
await thumbnails()
await workout()
await preview()
assert.deepEqual(errors, [])
