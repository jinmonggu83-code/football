import assert from 'node:assert/strict'

export async function checkProgram(p) {
  const counts = await p.evaluate(() => {
    let custom = 0,
      timed = 0
    function verify(q, message) {
      if (!q) throw Error(message)
    }
    function inspect(plan, easy) {
      const q = plan.queue
      for (const [i, m] of q.entries()) {
        const next = q[i + 1]
        if (easy) verify(![32, 4, 3].includes(m.id), 'advanced exercise in easy mode')
        if (m.cycle > 0) verify(m.w === m.cycle * m.reps, 'partial repetition')
        if (m.both) {
          const left = m.side.startsWith('왼쪽')
          const other = left ? next : q[i - 1]
          verify(
            other?.id === m.id &&
              other.set === m.set &&
              other.w === m.w &&
              other.side.startsWith(left ? '오른쪽' : '왼쪽'),
            'incomplete pair ' + m.label,
          )
        }
        if (!next) verify(m.t === 0, 'trailing rest')
        else if (m.key !== 'warm') {
          const rest = next.id !== m.id ? 25 : next.set === m.set ? 15 : 55
          verify(m.t === rest, 'rest ' + m.label)
        }
      }
      return q.reduce((n, m) => n + m.w + m.t + 5, 0)
    }
    for (const course of [0, 1, 2])
      for (const core of [0, 1, 2]) {
        let previous = 0
        for (const level of [0, 1, 2, 3]) {
          const spec = { course, level, core, kind: 'custom', skip: ['band'] }
          const { queue } = compilePlan(spec)
          const net = queue.filter((m) => m.key !== 'warm').reduce((s, m) => s + m.w, 0)
          verify(net > previous && (!previous || net < previous * 1.5), 'volume step ' + net)
          previous = net
          const squats = queue.filter((m) => m.id === 29)
          verify(squats.reduce((n, m) => n + m.reps, 0) === [6, 8, 12, 16][level], 'squats')
          verify(queue[4].id === 36, 'standing balance first')
          for (let mask = 0; mask < 64; mask++) {
            const skip = programKeys.filter((_, i) => mask & (1 << i))
            const plan = compilePlan({ ...spec, skip })
            const total = inspect(plan, course === 0 || level < 2)
            const enabled = plan.groups.filter((g) => !skip.includes(g.key))
            verify(enabled.length === 6 - skip.length, 'missing block')
            verify(total === enabled.reduce((s, g) => s + duration(g.arr), 0), 'block time')
            custom++
          }
          for (const bilateral of [true, false])
            for (const minutes of [7, 10, 15, 20, 30])
              for (const match of ['later', 'soon', 'today'])
                for (const energy of ['normal', 'light', 'recent']) {
                  const day = { seconds: minutes * 60, match, energy }
                  const choice = recommend(course, level, core, day, { bilateral })
                  const plan = compilePlan(choice)
                  const total = inspect(plan, bilateral || course === 0 || choice.level < 2)
                  verify(total <= day.seconds && choice.level <= level, 'budget or level exceeded')
                  verify(
                    plan.queue.filter((m) => m.key === 'warm').reduce((s, m) => s + m.w, 0) === 300,
                    'warm-up',
                  )
                  const main = plan.queue.filter((m) => m.key !== 'warm')
                  if (match === 'later' && energy === 'normal') {
                    const focus = [29, 36, [2, 5, 6][core]][course]
                    verify(
                      main.some((m) => m.id === focus),
                      'missing focus',
                    )
                  } else verify(!main.length && choice.kind === 'light', 'extra work on light day')
                  timed++
                }
        }
      }
    return { custom, timed }
  })
  assert.deepEqual(counts, { custom: 2304, timed: 3240 })
  console.log('2304 block selections and 3240 scheduled workouts')

  const click = (s) => p.locator(s).evaluate((b) => b.click())
  const text = (s) => p.locator(s).innerText()
  await click('[data-course="2"]')
  await click('[data-level="3"]')
  const advanced = '[data-move="32"],[data-move="4"],[data-move="3"]'
  assert.equal(await p.locator(advanced).count(), 3)
  await click('#bilateral')
  assert.equal(await p.locator(advanced).count(), 0)
  await click('[data-course="1"]')
  await click('[data-include="balance"]')
  await click('#customize')
  await p.selectOption('#budget', '7')
  await click('#applySuggestion')
  assert.match(await text('#dose'), /본운동\s+30초/)
  await click('#customize')
  await p.selectOption('#match', 'soon')
  await p.keyboard.press('Escape')
  assert.match(await text('#dose'), /본운동\s+30초/)
  await click('#customize')
  assert.equal(await p.inputValue('#match'), 'later')
  await p.selectOption('#match', 'soon')
  await click('#applySuggestion')
  assert.match(await text('#dose'), /본운동\s+없음/)
  await click('#customize')
  await p.selectOption('#match', 'later')
  await click('#applySuggestion')
  await click('#restorePlan')
  assert(!(await p.isChecked('[data-include="balance"]')))
  await click('#customize')
  await click('#applySuggestion')
  await click('#start')
  await p.clock.fastForward(364000)
  await click('#pause')
  await p.reload()
  assert(!(await p.isChecked('[data-include="balance"]')))
  await click('#resumeSession')
  await click('#advance')
  assert.equal(await text('#seconds'), '10')
  assert.match(await text('#move'), /왼쪽/)
  await p.clock.fastForward(46000)
  assert.equal(await text('#doneTitle'), '운동 완료!')
  await click('#repeat')
  assert.equal(await text('#timeLeft'), '06:49')
  for (const s of ['#exit', '#quitFinish', '#reset']) await click(s)

  // A prior version put squats immediately after warm-up and used two sets at level 2.
  await p.evaluate(() =>
    storeSetting('resume:0', {
      date: todayCode(),
      options: { course: 0, level: 1, manual: 0, skip: ['band'] },
      core: 0,
      index: 4,
      done: [0, 1, 2, 3],
      trained: 300000,
      remaining: 19,
      token: 'legacy-test',
      next: '맨몸 스쿼트',
    }),
  )
  await p.reload()
  await click('#resumeSession')
  await click('#advance')
  assert.match(await text('#move'), /스쿼트/)
  assert.match(await text('#target'), /8회/)
  assert.equal(await text('#seconds'), '19')
  await p.clock.fastForward(19050)
  assert.equal(await text('#seconds'), '22')
  console.log('easier variation, temporary plan, repeat, new and legacy bookmarks')
}
