import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// Approximate W610 silhouette and illustrative electronics, dimensions in millimetres.
// The temple shells, optics, circuit boards and power pack are separate rigid objects.
function surface(color, metalness = 0.14, roughness = 0.29) {
  return new T.MeshStandardMaterial({ color, metalness, roughness })
}
function mount(parent, obj, x = 0, y = 0, z = 0) {
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
function group(parent, ...pos) {
  return mount(parent, new T.Group(), ...pos)
}
function solid(parent, geometry, material, ...pos) {
  return mount(parent, new T.Mesh(geometry, material), ...pos)
}
function box(parent, mat, w, h, d, x, y, z, r = 0.15) {
  return solid(parent, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), mat, x, y, z)
}
function disc(parent, mat, r, d, x, y, z) {
  const m = solid(parent, new T.CylinderGeometry(r, r, d, 48), mat, x, y, z)
  m.rotation.x = Math.PI / 2
  return m
}
function ring(parent, mat, r, t, x, y, z) {
  return solid(parent, new T.TorusGeometry(r, t, 10, 56), mat, x, y, z)
}
function outline(parent, shape, depth, round, mat) {
  let mesh = new T.ExtrudeGeometry(shape, {
    depth,
    bevelThickness: round,
    bevelSize: round,
    bevelSegments: 5,
    steps: 1,
    curveSegments: 18,
  })
  mesh.translate(0, 0, -depth / 2)
  mesh.deleteAttribute('normal')
  mesh.deleteAttribute('uv')
  mesh = mergeVertices(mesh)
  mesh.computeVertexNormals()
  return solid(parent, mesh, mat)
}
// The virtual softboxes are reflected by the convex face of each lens and by
// the bevels of the frame. Use position as well as normal for the long highlights.
function studio(material, isLens = false) {
  material.customProgramCacheKey = () => (isLens ? 'glass' : 'acetate')
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 pStudio;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n pStudio=position;')
    shader.fragmentShader =
      'varying vec3 pStudio;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        isLens
          ? `
        vec2 uvL=pStudio.xy/vec2(25.,20.);
        float along=uvL.x-uvL.y*.31+normal.x*.36;
        float soft=exp(-2.1*pow(abs(along+.05),2.)-1.5*pow(abs(uvL.y-.93),2.));
        float sheen=smoothstep(-.76,-.73,along)*(1.-smoothstep(-.05,-.025,along))*smoothstep(-.32,1.4,uvL.y);
        float edge=smoothstep(.7,1.,length(uvL*vec2(.76,.85)));
        outgoingLight=outgoingLight*(.39+.53*smoothstep(-1.,1.,uvL.y))*(1.-edge*.59)
            +vec3(.7,.8,.98)*(soft*.21+sheen*.12)+vec3(.06,.075,.1)*pow(1.-abs(normal.z),2.);
      #include <opaque_fragment>`
          : `
        vec3 nStudio=normalize(normal);
        float k=(vViewPosition.x-.48*vViewPosition.y)*.027+nStudio.x*.53;
        float strip=pow(.5+.5*cos(k*3.42-1.1),13.);
        float edge=pow(1.-abs(nStudio.z),2.8);
        float stripe=pow(max(0.,dot(nStudio,normalize(vec3(-.28,.64,.71)))),82.);
        float upper=smoothstep(-12.,24.,pStudio.y);
        outgoingLight=outgoingLight*.28+vec3(.8,.87,1.)*(.088*strip*(.13+upper)+.22*edge+.57*stripe);
      #include <opaque_fragment>`,
      )
  }
}
function buildRim() {
  const contour = new T.Shape()
  contour.moveTo(0, 14.8)
  contour.bezierCurveTo(9, 14.8, 19, 22.1, 44, 22.1)
  contour.bezierCurveTo(57, 22.1, 66, 21.3, 71.2, 20)
  contour.quadraticCurveTo(72.8, 19.6, 72.8, 17.4)
  contour.lineTo(72.8, 9.8)
  contour.bezierCurveTo(72.8, 7, 68.6, 9, 67.4, 5)
  contour.bezierCurveTo(63, -12, 63, -18, 52.7, -21)
  contour.bezierCurveTo(44.4, -23.8, 31.8, -24, 25, -22)
  contour.bezierCurveTo(13.7, -18.5, 10, -6, 6.3, 4.4)
  contour.quadraticCurveTo(4.8, 8.7, 0, 8.7)
  const half = contour.getPoints(20)
  const shape = new T.Shape([
    ...half,
    ...half
      .slice(1, -1)
      .reverse()
      .map((p) => new T.Vector2(-p.x, p.y)),
  ])
  const window = new T.Shape()
  window.moveTo(13, 9.2)
  window.bezierCurveTo(19, 16, 41, 19.8, 54, 17.1)
  window.bezierCurveTo(63, 15.3, 62.5, 7.7, 61, 0)
  window.bezierCurveTo(58, -14, 57, -16.3, 46, -18.6)
  window.bezierCurveTo(40.1, -19.6, 33, -20.3, 26.9, -18.3)
  window.bezierCurveTo(19, -16.2, 14, -6.2, 11.6, 3.0)
  window.quadraticCurveTo(10.7, 6.7, 13, 9.2)
  const glass = window.getPoints(20)
  for (const side of [-1, 1]) shape.holes.push(new T.Path(glass.map((v) => new T.Vector2(side * v.x, v.y))))
  return { shape, window }
}
function templeShape() {
  const t = new T.Shape()
  t.moveTo(0, 5.6)
  t.bezierCurveTo(14, 6, 49, 6.1, 66, 4.8)
  t.bezierCurveTo(87, 3, 98, 4.5, 118, -11)
  t.bezierCurveTo(133, -22, 134, -27, 130, -29)
  t.bezierCurveTo(124, -32, 119, -24, 110, -19)
  t.bezierCurveTo(87, -6, 84, -10, 67, -8)
  t.bezierCurveTo(51, -6.5, 38, -7.1, 0, -6.6)
  t.lineTo(0, 5.6)
  return t
}
function makeOptics(parent, chrome, ink, blue, side) {
  const base = group(parent, side * 66.8, 14.35, 2.32)
  disc(base, ink, 4.45, 1.3, 0, 0, 0.1)
  ring(base, chrome, 4.03, 0.24, 0, 0, 0.9)
  const parts = []
  const glass = surface(0x0c253c, 0.52, 0.13)
  const coating = surface(0x18234a, 0.67, 0.12)
  for (let i = 0; i < 5; i++) {
    const p = group(base)
    parts.push(p)
    const radius = [3.3, 2.85, 3.05, 3.5, 4.05][i]
    const mat = [ink, coating, glass, ink, ink][i]
    if (i < 4) {
      disc(p, mat, radius, 0.65, 0, 0, 1)
      ring(p, i === 1 ? blue : chrome, radius - 0.15, 0.12, 0, 0, 1.37)
    } else {
      ring(p, ink, 3.35, 0.7, 0, 0, 1.23)
      ring(p, chrome, 3.35, 0.29, 0, 0, 1.87)
      disc(p, glass, 2.84, 0.45, 0, 0, 1.68)
      disc(p, coating, 2.32, 0.16, 0, 0, 1.98)
      ring(p, side === -1 ? blue : chrome, 1.73, 0.09, 0, 0, 2.09)
      disc(p, ink, 1.3, 0.11, 0, 0, 2.1)
      disc(p, blue, 0.6, 0.1, -0.5, 0.59, 2.21)
      disc(p, surface(0xf7ffff), 0.22, 0.1, 0.77, -0.49, 2.22)
    }
  }
  return parts
}
// Bake fixed PCB details into a single draw per material. Only indexed meshes
// within the same rigid part are combined, so the chip and mic can still travel.
function batchContacts(part) {
  const batches = new Map()
  for (const child of part.children) {
    if (!child.isMesh || !child.geometry.index) continue
    if (!batches.has(child.material)) batches.set(child.material, [])
    batches.get(child.material).push(child)
  }
  for (const [material, meshes] of batches) {
    if (meshes.length < 2) continue
    const geometries = meshes.map((mesh) => {
      mesh.updateMatrix()
      return mesh.geometry.applyMatrix4(mesh.matrix)
    })
    solid(part, mergeGeometries(geometries), material)
    part.remove(...meshes)
    for (const geometry of geometries) geometry.dispose()
  }
}
function makeBoard(root, black, steel, gold) {
  const pcb = group(root)
  box(pcb, surface(0x0c3936, 0.32), 62, 10, 1, 0, 0, 0, 0.45)
  // Copper pads, contact fingers, and precise repeated surface-mount components.
  const trace = surface(0x418575, 0.56)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 22; i++) {
      box(pcb, i % 4 ? steel : gold, 0.82, 0.54, 0.52, -28 + 2.62 * i, 3.83 * s, 0.66, 0)
      box(pcb, trace, 0.16, 1.3, 0.08, -28 + 2.62 * i, 2.8 * s, 0.53, 0)
    }
    ring(pcb, gold, 0.8, 0.22, 29.4 * s, 0, 0.58)
    disc(pcb, black, 0.56, 0.12, 29.4 * s, 0, 0.6)
  }
  for (const i of [-20, 0, 12, 23]) {
    box(pcb, black, 6, 5.6, 1.65, i, 0, 1.18, 0.28)
    for (let j = 0; j < 6; j++) box(pcb, steel, 0.45, 0.13, 0.04, i - 2.35 + j * 0.8, 0.8, 2.04, 0)
  }
  const chip = group(pcb, -10, 0, 1.2)
  box(chip, steel, 8.7, 8.7, 0.98, 0, 0, 0, 0.38)
  box(chip, black, 7.6, 7.6, 0.7, 0, 0, 0.68, 0.27)
  for (let i = -4; i <= 4; i++)
    for (const s of [-1, 1]) {
      box(chip, gold, 0.36, 1, 0.21, i * 0.82, s * 4.4, 0, 0)
      box(chip, gold, 1, 0.36, 0.21, s * 4.4, i * 0.82, 0, 0)
    }
  for (const s of [-1, 1]) box(chip, steel, 0.86, 3.84, 0.15, s * 0.83, 0, 1.1, 0).rotation.z = -s * 0.46
  const mic = group(pcb, -26.2, 0, 0.92)
  box(mic, steel, 3.8, 4, 1.85, 0, 0, 0, 0.42)
  disc(mic, black, 0.61, 0.19, 0, 0, 1)
  batchContacts(pcb)
  batchContacts(chip)
  return { pcb, chip, mic }
}

// Rigid meshes keep the same local vertices across all poses. Cache small
// local boxes once, then test exact vertices only where the silhouette can
// grow. Using the boxes alone would add empty space around rotated temples.
function makeBoundsVisitor(bounds) {
  const cache = new WeakMap()
  const point = new T.Vector3()
  const world = new T.Box3()
  const blockSize = 64
  return (mesh) => {
    if (!mesh.isMesh) return
    const { geometry, matrixWorld } = mesh
    const { position } = geometry.attributes
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    if (bounds.containsBox(world.copy(geometry.boundingBox).applyMatrix4(matrixWorld))) return
    let blocks = cache.get(geometry)
    if (!blocks) {
      blocks = []
      for (let start = 0; start < position.count; start += blockSize) {
        const box = new T.Box3()
        const end = Math.min(start + blockSize, position.count)
        for (let i = start; i < end; i++) box.expandByPoint(point.fromBufferAttribute(position, i))
        blocks.push({ start, end, box })
      }
      cache.set(geometry, blocks)
    }
    for (const { start, end, box } of blocks) {
      if (bounds.containsBox(world.copy(box).applyMatrix4(matrixWorld))) continue
      for (let i = start; i < end; i++) {
        bounds.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(matrixWorld))
      }
    }
  }
}

export function buildModel(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  })
  renderer.setClearColor(0xffffff, 0)
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-120, 120, 110, -110, 0.1, 1400)
  camera.position.z = 600
  const rig = group(scene)
  const model = group(rig)
  const env = new RoomEnvironment()
  const pmrem = new T.PMREMGenerator(renderer)
  const environment = pmrem.fromScene(env, 0.035)
  scene.environment = environment.texture
  env.dispose()
  pmrem.dispose()
  scene.environmentIntensity = 1.05
  const light = (color, power, x, y, z) => mount(scene, new T.DirectionalLight(color, power), x, y, z)
  light(0xf7fafe, 2.1, 20, 90, 60)
  light(0xd9e7ff, 2.5, -80, 70, -42)
  light(0xfff0d3, 1.3, 110, 40, 20)
  const black = surface(0x0b0c0f, 0.22, 0.21)
  const matte = surface(0x16171a, 0.26, 0.38)
  const dark = surface(0x111316, 0.48, 0.31)
  const steel = surface(0xb8bec7, 0.88, 0.27)
  const gold = surface(0xffbc60, 0.8, 0.25)
  const chrome = surface(0xe7eaee, 0.91, 0.12)
  const blue = surface(0x056acb, 0.42, 0.15)
  const { shape, window } = buildRim()
  const frame = outline(model, shape, 3, 1.35, black)
  const lensMat = surface(0x1d2431, 0.43, 0.145)
  studio(lensMat, true)
  studio(black)
  studio(matte)
  lensMat.transparent = true
  lensMat.side = T.DoubleSide
  const lenses = [],
    optics = [],
    temples = []
  for (const s of [-1, 1]) {
    const lens = outline(model, window, 1.05, 0.52, lensMat)
    lens.geometry.translate(-36, 0, 0)
    const verts = lens.geometry.attributes.position
    for (let i = 0; i < verts.count; i++) {
      const u = verts.getX(i),
        v = verts.getY(i)
      verts.setZ(i, verts.getZ(i) + 1.5 - (u * u + v * v) * 0.0036)
    }
    lens.geometry.computeVertexNormals()
    lens.scale.set(s * 1.025, 1.025, 1)
    lenses.push(lens)
    optics.push(makeOptics(model, chrome, black, blue, s))
    const arm = group(model)
    const shell = outline(arm, templeShape(), 3.4, 1.28, matte)
    shell.position.z = 2
    const underside = outline(arm, templeShape(), 1, 0.8, dark)
    const hinge = group(model, 69 * s, 14, -5.4)
    box(hinge, black, 9.4, 13.7, 9.8, 0, 0, 0, 1.4)
    for (const h of [-1, 1]) box(hinge, chrome, 0.36, 0.55, 6.2, s * 4.71, h * 0.86, 0, 0.16)
    const screw = disc(hinge, steel, 1.37, 0.62, 0, 6.86, 0)
    screw.rotation.x = 0
    box(hinge, dark, 1.68, 0.15, 0.23, 0, 7.2, 0, 0.06)
    const button = box(arm, black, 14, 1, 2.9, 22, 6.94, 1.5, 0.46)
    box(arm, steel, 6, 0.15, 0.33, 22, 7.45, 1.5, 0.02)
    for (const dir of [-1, 1])
      box(arm, steel, 1.08, 5.3, 0.36, 9 + dir * 1.08, 0, 5, 0.1).rotation.z = -dir * 0.44
    for (let j = 0; j < 9; j++) box(arm, black, 0.58, 2, 0.15, 57 + j, 0, 5, 0.18)
    const { pcb, chip, mic } = makeBoard(arm, dark, steel, gold)
    const battery = group(arm)
    box(battery, surface(0xaeb7c4, 0.74, 0.33), 42, 10, 3.8, 0, 0, 0, 1.3)
    box(battery, matte, 6, 9.8, 3.9, -18, 0, 0, 0.77)
    for (let i = 0; i < 2; i++) box(battery, gold, 3.6, 1, 0.85, -22, 1.5 - i * 3, 0, 0.22)
    for (let i = 0; i < 3; i++) box(battery, matte, 10, 0.3, 0.07, -6, 1.6 - i * 0.75, 1.95, 0)
    const driver = group(arm)
    disc(driver, dark, 5.75, 2, 0, 0, 0)
    disc(driver, steel, 5.4, 0.4, 0, 0, 1.11)
    ring(driver, black, 4, 0.7, 0, 0, 1.5)
    disc(driver, black, 3.4, 0.4, 0, 0, 1.47)
    disc(driver, matte, 2.3, 0.5, 0, 0, 1.62)
    ring(driver, gold, 2.6, 0.15, 0, 0, 1.77)
    temples.push({ s, arm, shell, underside, button, pcb, chip, mic, battery, driver })
  }
  // Keyframes: yaw, elevation, roll, lens travel, camera travel, arm gap, board, audio.
  const poses = [
    [-0.3, 0.18, -0.078, 0, 0, 0, 0, 0],
    [-0.55, 0.32, 0.04, 0, 1, 10, 0, 0],
    [-0.33, 0.38, 0.075, 1, 0.5, 14, 0.03, 0],
    [-0.83, 0.63, -0.14, 0.7, 0.3, 17, 1, 0.42],
    [-1.13, 0.5, -0.1, 0.39, 0.13, 15, 0.68, 1],
    [-0.3, 0.18, -0.078, 0, 0, 0, 0, 0],
  ]
  const bounds = new T.Box3()
  const fitVisibleMesh = makeBoundsVisitor(bounds)
  const center = new T.Vector3()
  const size = new T.Vector3()
  const projected = new T.Vector3()
  const right = temples[1]
  const targets = [
    [],
    [optics[0][4], optics[1][4]],
    [lenses[0], frame],
    [right.chip, right.mic],
    [right.driver, right.battery],
    [],
  ]
  let w = 1,
    h = 1
  function resize() {
    const rect = canvas.getBoundingClientRect()
    w = Math.max(rect.width, 1)
    h = Math.max(rect.height, 1)
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    renderer.setSize(w, h, false)
  }
  resize()
  function render(t, finish) {
    const idx = Math.min(4, Math.floor(t)),
      phase = t - idx
    const v = poses[idx].map((n, k) => T.MathUtils.lerp(n, poses[idx + 1][k], phase))
    const [yaw, elev, roll, drop, zoom, open, logic, power] = v
    rig.rotation.set(elev, yaw, roll, 'ZXY')
    lensMat.color.set({ smoke: 0x182435, clear: 0x9bbccf, amber: 0xde7c21 }[finish])
    lensMat.opacity = finish === 'clear' ? 0.37 : finish === 'smoke' ? 0.94 : 0.86
    lensMat.metalness = finish === 'smoke' ? 0.4 : 0.18
    for (const [i, { s, arm, shell, underside, pcb, chip, mic, battery, driver }] of temples.entries()) {
      const xpl = s === 1 ? logic : 0
      const audio = s === 1 ? power : 0
      const spread = Math.max(xpl, audio)
      lenses[i].position.set(s * (36 + drop * 5), -drop * 39, 1.1 + drop * 35)
      lenses[i].rotation.x = -drop * 0.19
      optics[i].forEach((part, j) => {
        const travel = zoom * (i === 0 ? 1 : 0.31)
        part.position.set(0, travel * (j + 1) * 7, travel * (j + 1) * 11 + j * 0.16)
        part.scale.setScalar(1 + travel * (0.28 + j * 0.106))
      })
      arm.rotation.y = (s * Math.PI) / 2
      arm.position.set(s * (69 + open * 0.84), 14 + open * 0.79, -11 - open * 1.42)
      arm.scale.x = s
      shell.position.z = 2 + spread * 4
      underside.position.z = -2 - spread * 9
      pcb.visible = battery.visible = driver.visible = spread > 0.12
      pcb.position.set(34, 1 + 39 * xpl, 1 + 17 * xpl)
      chip.position.set(-7, 16 * xpl, 1.2 + 9 * xpl)
      mic.position.set(-26, 2 * xpl, 1 + 9 * xpl)
      battery.position.set(38 + 31 * audio, -1 - 19 * audio, 1 + 37 * audio)
      driver.position.set(72 + 30 * audio, -1 + 26 * audio, 1 + 28 * audio)
      driver.scale.setScalar(1 + 0.46 * audio)
      battery.rotation.z = -0.1 * audio
    }
    rig.position.set(0, 0, 0)
    rig.updateMatrixWorld(true)
    bounds.makeEmpty()
    rig.traverseVisible(fitVisibleMesh)
    bounds.getCenter(center)
    bounds.getSize(size)
    rig.position.copy(center).multiplyScalar(-1)
    const width = Math.max(size.x, (size.y * w) / h) * 1.08
    camera.left = -width / 2
    camera.right = width / 2
    camera.top = (width * h) / (2 * w)
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    return targets[Math.round(t)].map((obj) => {
      if (obj === frame) projected.set(0, 12, 2).applyMatrix4(obj.matrixWorld)
      else obj.getWorldPosition(projected)
      projected.project(camera)
      return [(projected.x + 1) / 2, (1 - projected.y) / 2]
    })
  }
  function dispose() {
    const materials = new Set()
    rig.traverse((obj) => {
      if (!obj.isMesh) return
      obj.geometry.dispose()
      materials.add(obj.material)
    })
    for (const material of materials) material.dispose()
    scene.environment = null
    environment.dispose()
    renderer.dispose()
  }
  return { render, resize, dispose }
}
