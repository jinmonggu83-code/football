import * as T from 'three'
export function floorDetails(scene) {
  function plane(n, size, paint, order) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = n
    const c = canvas.getContext('2d')
    c.translate(n / 2, n / 2)
    paint(c)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const obj = new T.Mesh(
      new T.PlaneGeometry(size, size),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    )
    obj.rotation.x = -Math.PI / 2
    obj.position.y = 0.001
    obj.renderOrder = order
    scene.add(obj)
    return obj
  }
  const ring = plane(
    1024,
    2.6,
    (c) => {
      function arc(r, color, lw, a = 0, b = Math.PI * 2) {
        c.beginPath()
        c.arc(0, 0, r, a, b)
        c.lineWidth = lw
        c.strokeStyle = color
        c.stroke()
      }
      arc(426, '#46546446', 1.8)
      arc(386, '#ffffff99', 3)
      for (let i = 0; i < 120; i++) {
        c.rotate(Math.PI / 60)
        c.fillStyle = i % 10 ? '#53637160' : '#3a48588a'
        c.fillRect(-1.1, 426, 2.2, i % 10 ? 7 : 16)
      }
      arc(427, '#ff5b28', 6, 1.45, 1.69)
      c.fillStyle = '#ff5b28'
      c.beginPath()
      c.moveTo(0, 398)
      c.lineTo(-10, 416)
      c.lineTo(10, 416)
      c.fill()
    },
    -3,
  )
  const contacts = Array.from({ length: 7 }, () =>
    plane(
      128,
      1,
      (c) => {
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 64)
        g.addColorStop(0, '#13263999')
        g.addColorStop(0.42, '#13263945')
        g.addColorStop(1, '#13263900')
        c.fillStyle = g
        c.fillRect(-64, -64, 128, 128)
      },
      -2,
    ),
  )
  return (bone, hip, bird) => {
    const base = contacts[6]
    base.position.set(hip.x, 0.002, hip.z + 0.03)
    base.scale.set(1.38, bird ? 2.55 : 1.1, 1)
    base.material.opacity = 0.35
    ring.scale.setScalar(bird ? 1.23 : 1)
    let i = 0
    for (let k of ['L_', 'R_'])
      for (let n of ['Foot', 'Calf', 'Hand']) {
        const p = bone[k + n].getWorldPosition(new T.Vector3()),
          o = contacts[i++],
          foot = n === 'Foot',
          hand = n === 'Hand'
        const h = Math.max(0, p.y - (foot ? 0.12 : hand ? 0.04 : 0.055))
        o.position.set(p.x, 0.002, p.z + (foot ? (bird ? -0.075 : 0.055) : hand ? 0.06 : 0))
        o.scale.set((hand ? 0.19 : 0.28) + h, (foot ? 0.5 : 0.29) + h, 1)
        o.material.opacity = 0.76 * Math.max(0, 1 - h * 5)
      }
  }
}
export function guides(scene) {
  const group = new T.Group()
  scene.add(group)
  const stick = new T.CylinderGeometry(1, 1, 1, 10),
    circle = new T.SphereGeometry(1, 14, 10)
  const up = new T.Vector3(0, 1, 0),
    nodes = []
  function mesh(g, color, order) {
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, transparent: true }),
    )
    m.renderOrder = order
    group.add(m)
    return m
  }
  for (const k of ['R_', 'L_']) {
    const color = k === 'L_' ? 0xff6027 : 0x0082be
    for (let chain of [['Hand', 'Forearm', 'UpperArm', 'Thigh', 'Calf', 'Foot']]) {
      chain.forEach((s, i) => {
        nodes.push({
          a: k + s,
          b: i ? k + chain[i - 1] : null,
          line: i ? mesh(stick, color, 8) : null,
          dot: mesh(circle, color, 10),
          border: mesh(circle, 0xffffff, 9),
        })
      })
    }
  }
  return (bone, visible) => {
    group.visible = visible
    if (!visible) return
    for (const n of nodes) {
      const a = bone[n.a].getWorldPosition(new T.Vector3())
      n.dot.position.copy(a)
      n.dot.scale.setScalar(0.019)
      n.border.position.copy(a)
      n.border.scale.setScalar(0.026)
      if (!n.b) continue
      const b = bone[n.b].getWorldPosition(new T.Vector3()),
        diff = b.clone().sub(a)
      n.line.position.lerpVectors(a, b, 0.5)
      n.line.scale.set(0.006, diff.length(), 0.006)
      n.line.quaternion.setFromUnitVectors(up, diff.normalize())
    }
  }
}
