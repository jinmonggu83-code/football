import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { rig } from './rig.js'
import { floorDetails, guides } from './floor.js'
export async function setup(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: false,
  })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(26, 1, 0.1, 40)
  const bytes = Uint8Array.from(atob('__ATHLETE__'), (c) => c.charCodeAt(0))
  const { scene: model } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes.buffer, '')
  model.traverse((m) => {
    if (m.isMesh) {
      m.frustumCulled = false
      m.castShadow = true
      m.receiveShadow = true
      m.material.normalScale.set(0.55, 0.55)
    }
  })
  scene.add(model)
  const pose = rig(model)
  scene.add(new T.HemisphereLight(0xfffaff, 0xd0d8ea, 1.69))
  function light(x, y, z, color, i) {
    let l = new T.DirectionalLight(color, i)
    l.position.set(x, y, z)
    scene.add(l)
    return l
  }
  const sun = light(-3, 6, 3.4, 0xfff4e5, 2.24)
  light(2, 3, -3, 0xe1f2ff, 2.1)
  light(4, 1, 1, 0xfff3e6, 0.55)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -1.9,
    right: 1.9,
    top: 2.4,
    bottom: -1.4,
    near: 0.5,
    far: 15,
  })
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.normalBias = 0.009
  sun.shadow.bias = -0.00024
  const floor = new T.Mesh(
    new T.PlaneGeometry(15, 15),
    new T.ShadowMaterial({ color: 0x1e3345, opacity: 0.19 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)
  function resize(w, h, dpr = 1) {
    renderer.setPixelRatio(dpr)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
  }
  const marks = floorDetails(scene),
    show = guides(scene)
  const prop = (geometry, color) => {
    const object = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, roughness: 0.78 }))
    object.castShadow = true
    scene.add(object)
    return object
  }
  const band = prop(new T.CylinderGeometry(1, 1, 0.072, 48, 1, true), 0x009876)
  const cushion = prop(new T.SphereGeometry(1, 28, 20), 0xeea039)
  const rail = prop(new T.BoxGeometry(1.25, 0.24, 0.042), 0x497765)
  rail.position.set(0, 1.45, 0.53)
  rail.material.transparent = true
  rail.material.opacity = 0.34
  rail.material.depthWrite = false
  const posts = [-1, 1].map((j) => {
    const post = prop(new T.BoxGeometry(0.027, 1.45, 0.027), 0x748584)
    post.position.set(0.59 * j, 0.725, 0.537)
    return post
  })
  function draw(id, t, angle, pitch = 9, zoom = 1, guide = false, right = true, entry = 1) {
    const { bone, hip } = pose(id, t, right, entry)
    const mat = [2, 3, 4, 5, 6, 27, 38].includes(id)
    marks(bone, hip, mat)
    show(bone, guide)
    rail.visible = posts[0].visible = posts[1].visible = [36, 32, 37].includes(id)
    band.visible = id === 10
    cushion.visible = id === 38
    if (band.visible || cushion.visible) {
      const [left, right] = ['L_', 'R_'].map((k) =>
        bone[k + 'Calf']
          .getWorldPosition(new T.Vector3())
          .lerp(bone[k + 'Thigh'].getWorldPosition(new T.Vector3()), 0.25),
      )
      const width = left.distanceTo(right) / 2
      const obj = band.visible ? band : cushion
      obj.position.lerpVectors(left, right, 0.5)
      if (band.visible) band.scale.set(width + 0.085, 1, 0.116)
      else cushion.scale.set(Math.max(0.043, width - 0.03), 0.126, 0.119)
    }
    const a = (angle * Math.PI) / 180,
      p = (pitch * Math.PI) / 180
    // In a feet-first plank view the toes project below the rest of the body.
    const feetFirst = id === 2 || id === 3 ? Math.max(0, -Math.cos(a)) ** 2 : 0
    const center = new T.Vector3(
      0,
      mat ? 0.4 - 0.13 * feetFirst : 0.9,
      id === 5 ? -0.045 : id === 3 || id === 2 ? -0.115 : 0,
    )
    const height = mat
      ? Math.max(
          1.52 + 0.1 * feetFirst,
          (1.39 + (id === 5 ? 1.47 : id === 6 ? 1.22 : 1.04) * Math.abs(Math.sin(a))) / camera.aspect,
        )
      : 2.19
    const r = height / (2 * Math.tan((camera.fov * Math.PI) / 360)) / zoom
    camera.position
      .set(Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p))
      .multiplyScalar(r)
      .add(center)
    camera.lookAt(center)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    return { bone, hip }
  }
  return { draw, resize, renderer, camera, scene, model }
}
