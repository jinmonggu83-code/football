import { rig } from '../src/rig.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Vector3 } from 'three'
import fs from 'node:fs'
import { runInNewContext } from 'node:vm'
import assert from 'node:assert/strict'

// Use the shipped geometry and skeleton without loading browser-only textures.
const b = fs.readFileSync('src/athlete2.glb')
const size = b.readUInt32LE(12),
  g = JSON.parse(b.toString('utf8', 20, 20 + size))
g.materials = g.materials.map(() => ({}))
g.buffers[0].uri = 'data:application/octet-stream;base64,' + b.subarray(28 + size).toString('base64')
globalThis.ProgressEvent ??= class {}
const { scene } = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(JSON.stringify(g), '')
const play = rig(scene)
const skins = []
scene.traverse((m) => {
  if (m.isSkinnedMesh) skins.push(m)
})
const pos = (b) => b.getWorldPosition(new Vector3())
const ids = [29, 37, 27, 5, 6, 2, 3, 4, 36, 32, 38, 10, 39, 28]
const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)))
// Read the standalone 2D pose function without booting the DOM or the WebGL bundle.
const html = fs.readFileSync('index.html', 'utf8')
const landmarks = html.slice(html.indexOf('// Body landmarks'), html.indexOf('const paths=new Map();'))
const fallback = runInNewContext(landmarks + '\nathlete')
for (const id of ids) {
  for (const right of [true, false]) {
    let first
    for (let i = 0; i <= 1000; i++) {
      const t = i / 1000
      const hold = [2, 3, 36].includes(id)
      const entry = hold ? ease((t * 8) / 1.55) * ease((8 - t * 8) / 1.55) : 1
      const { limbs } = fallback(id, hold ? ((8 * t) / 5) % 1 : t % 1, entry, right)
      const lengths = limbs.flatMap(({ base, k, a, s, e, w }) =>
        [
          [base, k],
          [k, a],
          [s, e],
          [e, w],
        ].map(([u, v]) => Math.hypot(...u.map((x, j) => x - v[j]))),
      )
      first ??= lengths
      assert(
        lengths.every((x, j) => Math.abs(x - first[j]) < 0.001),
        '2D segment length changed ' + id,
      )
    }
  }
}
console.log('14 offline 2D motion loops: stable limb lengths')
// Confirm that the named leg and the opposite arm extend together.
for (const right of [true, false]) {
  const leg = right ? 'R_' : 'L_'
  const arm = right ? 'L_' : 'R_'
  const { bone } = play(5, 0.5, right)
  assert(pos(bone[leg + 'Foot']).y > 0.36 && pos(bone[arm + 'Hand']).y > 0.4, 'bird dog reach')
  assert(pos(bone[arm + 'Calf']).y < 0.09 && pos(bone[leg + 'Hand']).y < 0.06, 'bird dog support')
  play(6, 0.5, right)
  assert(pos(bone[leg + 'Foot']).z > pos(bone[arm + 'Foot']).z + 0.2, 'dead bug leg')
  assert(pos(bone[arm + 'Hand']).z < pos(bone[leg + 'Hand']).z - 0.3, 'dead bug opposite arm')
}
// Render checks, not clinical thresholds. Coordinates are in metres.
function checkForm(id, t, right, bone) {
  const point = (side, key) => pos(bone[(side ? 'R_' : 'L_') + key])
  const angle = (a, b, c) => (a.sub(b).angleTo(c.sub(b)) * 180) / Math.PI
  const knee = (side) => angle(point(side, 'Thigh'), point(side, 'Calf'), point(side, 'Foot'))
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  const leg = point(right, 'Foot'),
    other = point(!right, 'Foot')
  const middle = (key) => point(right, key).lerp(point(!right, key), 0.5)
  if (id === 28 && (t === 0.25 || t === 0.75)) {
    const swing = t === 0.25
    assert(point(swing, 'Foot').y > point(!swing, 'Foot').y + 0.12, 'marching foot')
    assert(point(!swing, 'Hand').z > point(swing, 'Hand').z, 'opposite arm')
    assert(middle('Thigh').x * point(!swing, 'Foot').x > 0, 'shift onto supporting foot')
  }
  if (id === 29) {
    assert(Math.abs(leg.y - 0.118) < 0.001, 'squat foot lifted')
    if (t === 0.5) assert(knee(right) > 75 && knee(right) < 110, 'squat depth')
  }
  if ([37, 32, 36].includes(id)) {
    assert(knee(right) > 165, 'bent support leg')
    if (id !== 36 && t === 0.5) assert(leg.y > 0.17, 'heel lift')
    if (id === 37) assert(Math.abs(leg.y - other.y) < 0.001, 'uneven heel rise')
    if (id !== 37 && t === 0.5) assert(other.y > leg.y + 0.08, 'free foot clearance')
  }
  if ([4, 27].includes(id) && t === 0.5) {
    assert(Math.abs(leg.y - 0.118) < 0.001, 'bridge foot moved')
    assert(Math.abs(point(right, 'Calf').z - leg.z) < 0.09, 'bridge shin alignment')
    const s = middle('UpperArm'),
      h = middle('Thigh'),
      k = point(right, 'Calf')
    s.x = k.x = h.x = 0
    assert(angle(s, h, k) > 171, 'bridge shoulder, pelvis and knee')
    if (id === 4) assert(other.y > 0.45, 'free leg in bridge')
  }
  if ([2, 3].includes(id)) {
    assert(gap(point(right, 'UpperArm'), point(right, 'Forearm')) < 0.025, 'elbow under shoulder')
    if (t === 0.5) {
      const s = middle('UpperArm'),
        h = middle('Thigh'),
        a = middle('Foot')
      assert(angle(s, h, a) > 171, 'plank alignment')
    }
  }
  if (id === 5) {
    assert(gap(point(right, 'UpperArm'), point(right, 'Hand')) < 0.045, 'bird dog wrist')
    assert(gap(point(!right, 'Thigh'), point(!right, 'Calf')) < 0.025, 'bird dog knee')
  }
  if (id === 6) {
    assert(Math.abs(knee(!right) - 90) < 2, 'stationary knee')
    if (t === 0.5) assert(knee(right) > 160 && leg.y > 0.14, 'extended leg')
  }
  if (id === 38 && (t === 0 || t === 0.5)) {
    const width = point(true, 'Calf').distanceTo(point(false, 'Calf'))
    assert(t === 0 ? width > 0.33 : width < 0.26, 'cushion squeeze')
  }
  if ([10, 39].includes(id)) {
    const width = point(false, 'Foot').x - point(true, 'Foot').x
    assert(width > (id === 10 ? 0.345 : 0.16), 'feet cross or band goes slack')
    assert(Math.min(leg.y, other.y) < 0.12, 'both feet off the floor')
    if (t === 0.25 || t === 0.75)
      assert(Math.abs(leg.x - point(right, 'Calf').x) < 0.05, 'side step knee')
  }
}
for (const id of ids) {
  let lo = Infinity,
    hi = -Infinity,
    drift = 0
  for (const right of [true, false]) {
    const first = {},
      lengths = {}
    for (let i = 0; i <= 1000; i++) {
      const t = i / 1000,
        hold = [2, 3, 36].includes(id)
      const entry = hold ? ease((t * 8) / 1.55) * ease((8 - t * 8) / 1.55) : 1
      const { bone } = play(id, hold ? (8 * t) / 5 : t, right, entry)
      checkForm(id, t, right, bone)
      for (const k of ['L_', 'R_'])
        for (const [a, b] of [
          ['Thigh', 'Calf'],
          ['Calf', 'Foot'],
          ['UpperArm', 'Forearm'],
          ['Forearm', 'Hand'],
        ]) {
          const p = pos(bone[k + a]),
            d = p.distanceTo(pos(bone[k + b]))
          if (i === 0) {
            first[k + a] = p
            lengths[k + a] = d
          }
          drift = Math.max(drift, Math.abs(d - lengths[k + a]))
          assert(Math.abs(d - lengths[k + a]) < 1e-5, 'segment length changed ' + id)
          if (i === 1000) assert(p.distanceTo(first[k + a]) < 1e-5, 'loop seam ' + id)
        }
      if (i % 50 === 0) {
        let low = Infinity,
          types = {}
        for (const skin of skins)
          for (let n = 0; n < skin.geometry.attributes.position.count; n++) {
            const p = skin.getVertexPosition(n, new Vector3()).applyMatrix4(skin.matrixWorld)
            low = Math.min(low, p.y)
            const key = skin.geometry.attributes.skinIndex.getX(n)
            const name = skin.skeleton.bones[key].name.replace('Bip01_', '')
            types[name] = Math.min(types[name] ?? Infinity, Math.round(p.y * 1000))
          }
        for (const side of [true, false]) {
          const support = side === right
          const ground = (...names) => {
            const height = Math.min(...names.map((n) => types[(side ? 'R_' : 'L_') + n] ?? Infinity))
            assert(
              Math.abs(height) <= 10,
              'contact ' + id + ' ' + names + ' at ' + i + ': ' + height + ' mm',
            )
          }
          if ([29, 27, 38, 37].includes(id) || (support && [36, 32, 4].includes(id)))
            ground('Foot', 'Toe0')
          if ([4, 27, 38].includes(id)) ground('Hand')
          if (id === 2 || (id === 3 && support)) {
            ground('Forearm')
            ground('Foot', 'Toe0')
          }
          if (id === 5) ground(support ? 'Hand' : 'Calf')
        }
        if (
          process.env.DETAIL &&
          right &&
          [0, 250, 500].includes(i) &&
          process.env.DETAIL.split(',').includes(String(id))
        ) {
          console.log(
            id,
            i,
            Object.fromEntries(
              Object.entries(types).filter(([n, h]) => !n.includes('Finger') && h < 220),
            ),
          )
        }
        lo = Math.min(lo, low)
        hi = Math.max(hi, low)
      }
    }
  }
  console.log(
    id,
    'length drift (mm)',
    (drift * 1000).toFixed(4),
    'floor range (mm)',
    Math.round(lo * 1000),
    Math.round(hi * 1000),
  )
  assert(lo > -0.01 && hi < 0.01, 'ground contact ' + id)
}
