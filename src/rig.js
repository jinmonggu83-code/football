import { Vector3, Quaternion, Matrix4 } from 'three'
const v = (...args) => new Vector3(...args),
  Q = () => new Quaternion(),
  rad = Math.PI / 180
const xrot = (d) => Q().setFromAxisAngle(v(1, 0, 0), rad * d)
const yrot = (d) => Q().setFromAxisAngle(v(0, 1, 0), rad * d)
const smooth = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)))
const ramp = (t, a, b) => smooth((t - a) / (b - a))
const world = (b) => b.getWorldPosition(v()),
  rot = (b) => b.getWorldQuaternion(Q())
function basis(a, b) {
  const x = a.clone().normalize(),
    z = v().crossVectors(x, b).normalize()
  return Q().setFromRotationMatrix(new Matrix4().makeBasis(x, v().crossVectors(z, x), z))
}
export function rig(scene) {
  const bone = {},
    rest = {},
    point = {}
  scene.updateMatrixWorld(true)
  scene.traverse((b) => {
    if (!b.name.startsWith('Bip01')) return
    const n = b.name.replace(/^Bip01_?/, '')
    bone[n] = b
    rest[n] = rot(b)
    point[n] = world(b)
  })
  function set(n, r) {
    const b = bone[n]
    b.quaternion.copy(rot(b.parent).invert().multiply(r).multiply(rest[n]))
  }
  let frame = Q()
  function aim(n, next, d, twist = 0) {
    const vec = point[next].clone().sub(point[n]).normalize().applyQuaternion(frame)
    const to = d.clone().normalize()
    set(
      n,
      Q()
        .setFromAxisAngle(to, twist * rad)
        .multiply(Q().setFromUnitVectors(vec, to))
        .multiply(frame),
    )
  }
  function leg(k, end, pole) {
    const thigh = k + 'Thigh',
      shin = k + 'Calf',
      p = world(bone[thigh]),
      a = point[thigh].distanceTo(point[shin]),
      b = point[shin].distanceTo(point[k + 'Foot'])
    const axis = end.clone().sub(p),
      l = Math.min(a + b, axis.length())
    axis.normalize()
    const u = (a * a - b * b + l * l) / (2 * l)
    const d = pole
      .addScaledVector(axis, -axis.dot(pole))
      .normalize()
      .multiplyScalar(Math.sqrt(Math.max(0, a * a - u * u)))
      .addScaledVector(axis, u)
    aim(thigh, shin, d)
    aim(shin, k + 'Foot', end.clone().sub(p).sub(d))
  }
  function hand(k, dir, index, flat) {
    const wrist = point[k + 'Hand'],
      finger = (n) => point[k + 'Finger' + n]
    let r = basis(dir, index).multiply(
      basis(finger('2').clone().sub(wrist), finger('1').clone().sub(finger('4'))).invert(),
    )
    set(k + 'Hand', r)
    set(k + 'Finger0', r)
    if (flat === 1) {
      // Extend the thumb along the mat instead of curling it below the palm.
      const a = finger('01').clone().sub(finger('0')).applyQuaternion(r).normalize()
      const b = dir.clone().normalize().addScaledVector(index, 0.72).normalize()
      set(k + 'Finger0', Q().setFromUnitVectors(a, b).multiply(r))
    }
    for (let i = 1; i <= 4; i++) {
      let n = k + 'Finger' + i
      for (let j = 0; j < 2; j++) {
        let key = j ? n + '1' : n
        const a = point[n + (j + 1)].clone().sub(point[key]).applyQuaternion(r).normalize()
        const target = dir.clone().normalize()
        set(
          key,
          Q()
            .setFromUnitVectors(a, target)
            .slerp(Q(), 1 - flat)
            .multiply(r),
        )
      }
    }
  }
  // Global axes in metres. +Z faces the viewer. Only the pelvis translates.
  return function pose(id, t, right = true, entry = 1) {
    t = t % 1
    const side = right ? -1 : 1,
      bird = id === 5,
      band = id === 10,
      step = id === 39 || band
    const half = t < 0.5 ? 1 : -1,
      q = (t * 2) % 1
    const squat = ramp(t, 0.025, 0.46) * (1 - ramp(t, 0.56, 0.96))
    const reach = ramp(t, 0.03, 0.43) * (1 - ramp(t, 0.56, 0.97))
    const move = ramp(q, 0.12, 0.83),
      wave = Math.sin(Math.PI * q) ** 2
    const supine = [27, 4, 6, 38].includes(id),
      plank = id === 2,
      lateral = id === 3
    const bridge = id === 27 || id === 4 ? squat : 0
    const wall = [32, 36, 37].includes(id),
      rise = wall && id !== 36 ? squat : 0
    const shift = id === 32 ? 1 : id === 36 ? entry : 0
    const toeAngle = rise * 30,
      heel = 0.118 * Math.cos(rad * toeAngle) + 0.162 * Math.sin(rad * toeAngle)
    const footZ = 0.171 * (1 - Math.cos(rad * toeAngle)) + 0.118 * Math.sin(rad * toeAngle)
    let lean = 4 + 32 * squat,
      hip = v(0, 0.905 - 0.305 * squat, -0.015 - 0.217 * squat)
    if (bird) {
      lean = 77.45
      hip = v(-side * 0.026 * reach, 0.45, -0.21)
    }
    if (step) {
      lean = (band ? 21 : 10) + 2 * wave
      hip = v(
        half * (move - 0.5) * (band ? 0.22 : 0.32),
        (band ? 0.805 : 0.877) - 0.018 * wave,
        band ? -0.13 : -0.055,
      )
    }
    if (id === 28) {
      lean = 4
      // The first swing is the right foot (-X). Load the left foot (+X).
      hip = v(half * 0.085 * wave, 0.894 + 0.011 * wave, 0)
    }
    if (wall) {
      lean = 4
      hip = v(side * 0.092 * shift, heel + 0.792 - 0.002 * shift, footZ - 0.02)
    }
    if (supine) {
      // Rotate around the shoulder girdle, keeping it on the mat.
      lean = -89 - 24.7 * bridge
      hip = v(0, 0.13 + 0.214 * bridge, 0.123 - 0.048 * bridge)
    }
    if (plank) {
      lean = 85 + 4 * (1 - entry)
      hip = v(0, 0.349 + 0.005 * (1 - entry), 0.25).sub(v(0, 0.533, -0.025).applyQuaternion(xrot(lean)))
    }
    if (lateral) {
      const height = 0.18 + 0.197 * entry
      lean = (Math.acos((0.332 - height) / 0.573) - Math.atan2(0.21, 0.533)) / rad
      hip = v(0, height, 0.35 - 0.533 * Math.sin(lean * rad) - 0.21 * Math.cos(lean * rad))
    }
    frame = xrot(lean)
    if (lateral) frame.multiply(yrot(-side * 90))
    bone[''].position.copy(hip)
    for (const n of ['Pelvis', 'Spine', 'Spine1', 'Spine2']) set(n, frame)
    for (const n of ['Neck', 'Head'])
      set(
        n,
        lateral
          ? frame
          : xrot(
              supine
                ? n === 'Neck'
                  ? -130 + 35 * bridge
                  : -92
                : bird
                  ? 75
                  : plank
                    ? 80
                    : lean * (n === 'Head' ? 0.29 : 0.58),
            ),
      )
    for (const j of [-1, 1]) {
      const k = j === 1 ? 'L_' : 'R_'
      const arm = k + 'UpperArm',
        elbow = k + 'Forearm',
        wrist = k + 'Hand'
      function arms(upper, lower, palm = lower, index = v(0, 1, 0), flat = 0.35, twist = 0) {
        aim(arm, elbow, upper)
        aim(elbow, wrist, lower, j * twist)
        hand(k, palm, index, flat)
      }
      function legs(upper, lower, shoe) {
        aim(k + 'Thigh', k + 'Calf', upper)
        aim(k + 'Calf', k + 'Foot', lower)
        set(k + 'Foot', shoe)
      }
      if (id === 28) {
        const phase = (t + (j === -1 ? 0 : 0.5)) % 1,
          up = phase < 0.5 ? Math.sin(phase * 2 * Math.PI) ** 2 : 0
        const swing = Math.sin(t * 2 * Math.PI) * j
        leg(k, v(j * 0.105, 0.118 + 0.166 * up, 0.085 * up), v(0.03 * j, 0, 1))
        set(k + 'Foot', xrot(12 * up))
        arms(
          v(0.11 * j, -1, 0.68 * swing),
          v(-j * 0.1, -0.38 + 0.64 * swing, 1),
          v(0, -0.35 + 0.6 * swing, 1),
        )
      } else if (wall) {
        if (j !== side && shift) {
          leg(k, v(j * 0.116, 0.118 + (0.135 + 0.045 * rise) * shift, -0.22 * shift), v(j * 0.09, 0, 1))
          set(k + 'Foot', xrot(28 * shift))
        } else {
          leg(k, v(j * 0.116, heel, footZ), v(j * 0.09, 0, 1))
          set(k + 'Foot', xrot(toeAngle))
        }
        if (id === 36 && j === side)
          arms(v(j * 0.15, -1, -0.08), v(j * 0.05, -1, 0.25), v(0, -1, 0.17), v(0, 0, 1))
        else {
          // Keep the palms on the same plane while the heels lift.
          const s = world(bone[arm]),
            to = v(j * 0.213, 1.39, 0.483).sub(s)
          const d = to.length(),
            axis = to.normalize(),
            pole = v(j * 0.45, -1, 0)
          const a = point[arm].distanceTo(point[elbow]),
            b = point[elbow].distanceTo(point[wrist])
          const along = (a * a - b * b + d * d) / (2 * d)
          const u = pole
            .addScaledVector(axis, -axis.dot(pole))
            .normalize()
            .multiplyScalar(Math.sqrt(Math.max(0, a * a - along * along)))
            .addScaledVector(axis, along)
          arms(u, axis.multiplyScalar(d).sub(u), v(0, 1, 0), v(-j, 0, 0), 1)
        }
      } else if (supine) {
        if (id === 6) {
          const a = rad * (j === side ? 80 * reach : 0),
            b = rad * (j !== side ? 78 * reach : 0)
          legs(
            v(0.03 * j, Math.cos(a), Math.sin(a)),
            v(0, -0.025 * Math.sin(a), 1),
            xrot(-85 + 20 * reach * (j === side)),
          )
          arms(
            v(0.04 * j, Math.cos(b), -Math.sin(b)),
            v(0, Math.cos(b + 0.06), -Math.sin(b + 0.06)),
            v(0, Math.cos(b), -Math.sin(b)),
            v(0, -Math.sin(b), -Math.cos(b)),
            0.8,
          )
        } else {
          if (id === 4 && j !== side) {
            const a = rad * (35 - 9 * bridge)
            legs(
              v(0, Math.sin(a), Math.cos(a)),
              v(0, Math.sin(a - 0.06), Math.cos(a - 0.06)),
              xrot(-110),
            )
          } else {
            leg(
              k,
              v(0.138 * j, 0.118, id === 38 ? 0.59 : 0.49),
              v(j * (id === 38 ? 0.23 - 0.22 * squat : 0.045), 1, 0),
            )
            set(k + 'Foot', Q())
          }
          // The clavicles follow the neck on this rig. Solve the elbow height
          // after rotating the torso so the hands stay on the mat throughout.
          const dy = (0.055 - world(bone[arm]).y) / point[arm].distanceTo(point[elbow])
          arms(
            v(0.15 * j, dy, Math.sqrt(1 - dy * dy - 0.15 ** 2)),
            v(0.04 * j, -0.075, 1),
            v(0, -0.03, 1),
            v(-j, 0, 0),
            1,
          )
        }
      } else if (plank) {
        const y = world(bone[k + 'Thigh']).y
        const drop = (y - 0.225) / 0.796
        const thigh = drop * entry + ((1 - entry) * (y - 0.064)) / 0.399
        const calf = (y - 0.225 - 0.399 * thigh) / 0.397
        legs(v(0, -thigh, -Math.sqrt(1 - thigh ** 2)), v(0, -calf, -Math.sqrt(1 - calf ** 2)), xrot(79))
        arms(v(0, -1, 0), v(-0.09 * j, -0.075, 1), v(0, -0.03, 1), v(-j, 0, 0), 1, 55)
      } else if (lateral) {
        const drop = (world(bone[k + 'Thigh']).y - (j === side ? 0.091 : 0.214)) / 0.796
        const axis = v(0, -drop, -Math.sqrt(1 - drop ** 2))
        legs(axis, axis, xrot(90).multiply(yrot(-side * 90)))
        if (j === side) arms(v(0, -1, 0.04), v(-side, -0.035, 0), v(-side, 0, 0), v(0, 0, -1), 1)
        else
          arms(v(-side * 0.12, 0.08, -1), v(-side * 0.18, -0.73, -1), v(0, -0.54, -1), v(-side, 0, 0))
      } else if (bird) {
        const lift = j === side ? reach : 0,
          push = j === -side ? reach : 0
        // The planted shin stays horizontal while the opposite leg opens.
        const a = (lift * Math.PI) / 2
        const pinned = v(j * 0.103, 0.065, -0.21)
          .sub(world(bone[k + 'Thigh']))
          .normalize()
        aim(
          k + 'Thigh',
          k + 'Calf',
          v(pinned.x * (1 - lift), pinned.y * Math.cos(a), pinned.z * (1 - lift) - Math.sin(a)),
        )
        aim(k + 'Calf', k + 'Foot', v(0, 0.098 - 0.13 * lift + 0.075 * Math.sin(lift * Math.PI), -1))
        set(k + 'Foot', xrot(140 - 30 * lift).multiply(yrot(-j * 12)))
        const shoulder = world(bone[arm]),
          base = v(j * 0.213, 0.032, 0.322).sub(shoulder)
        let alpha = Math.atan2(base.z, -base.y) * (1 - push) + push * 1.57
        let flex = 0.095 * (1 - push) + 0.06 * Math.sin(push * Math.PI)
        aim(arm, elbow, v(base.x * 1.8, -Math.cos(alpha - flex), Math.sin(alpha - flex)), j * 10 * push)
        aim(
          elbow,
          wrist,
          v(base.x * 1.8, -Math.cos(alpha + flex), Math.sin(alpha + flex)),
          j * (65 - 60 * push),
        )
        hand(k, v(0, -0.048 + 0.048 * push, 1), v(-j * (1 - push), push, 0), 1)
      } else {
        const lead = j === half,
          f = step ? ramp(q, lead ? 0.05 : 0.5, lead ? 0.46 : 0.96) : 0
        const lift = step ? Math.sin(Math.PI * f) : 0
        const foot = v(
          step ? j * (band ? 0.175 : 0.087) + half * (band ? 0.22 : 0.32) * (f - 0.5) : j * 0.194,
          0.118 + 0.068 * lift,
          0,
        )
        // As the feet spread, guide each knee over its foot instead of
        // pulling it inward toward the moving pelvis.
        const spread = Math.abs(foot.x - hip.x)
        const pole = step
          ? (band ? 0.26 : 0.1) + Math.max(0, spread - (band ? 0.175 : 0.087)) * 2.5
          : 0.22
        leg(k, foot, v(j * pole, 0, 1))
        set(k + 'Foot', yrot(j * (step ? 0 : 9)).multiply(xrot(5 * lift)))
        const raise = step ? 1 : ramp(t, 0, 0.35) * (1 - ramp(t, 0.64, 1))
        const swing = step && !band ? j * half * wave : 0
        const a = rad * (step ? 19 + 12 * swing : 6 + 77 * raise),
          b = rad * (step ? 102 + 10 * swing : 14 + 81 * raise)
        aim(arm, elbow, v(j * (0.135 - 0.12 * raise), -Math.cos(a), Math.sin(a)), j * 6 * raise)
        const fore = v(-j * (step ? 0.37 : 0.17 * raise), -Math.cos(b), Math.sin(b))
        aim(elbow, wrist, fore, j * (step ? 0 : 48 * raise))
        hand(
          k,
          fore,
          v(-j * (step ? 0.15 : 0.87 * raise), Math.sin(b), Math.cos(b)),
          step ? 0 : 0.7 * raise,
        )
      }
    }
    scene.updateMatrixWorld(true)
    return { bone, hip }
  }
}
