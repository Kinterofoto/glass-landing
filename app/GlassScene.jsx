'use client'

import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

export default function GlassScene() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.outputColorSpace = THREE.SRGBColorSpace

    const scene = new THREE.Scene()
    // a subtle studio gradient instead of a flat color: refraction is invisible
    // against uniform backgrounds — the glass needs something to stretch and compress
    {
      const c = document.createElement('canvas')
      c.width = c.height = 512
      const g = c.getContext('2d')
      const grad = g.createRadialGradient(190, 150, 60, 256, 256, 520)
      grad.addColorStop(0, '#f2f1ec')
      grad.addColorStop(0.55, '#e7e6e1')
      grad.addColorStop(1, '#d3d2cb')
      g.fillStyle = grad
      g.fillRect(0, 0, 512, 512)
      const bgTex = new THREE.CanvasTexture(c)
      bgTex.colorSpace = THREE.SRGBColorSpace
      scene.background = bgTex
    }

    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
    camera.position.set(0, 0, 14)

    // custom studio environment: narrow colored strips paint thin spectral
    // bands onto the glass; black flags give the dark liquid sweeps
    function makeStudioEnv() {
      const env = new THREE.Scene()
      env.background = new THREE.Color(0x5a5a58)
      const panel = (color, intensity, w, h, pos, lookAt = [0, 0, 0]) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(w, h),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) })
        )
        m.position.set(...pos)
        m.lookAt(...lookAt)
        env.add(m)
      }
      // soft white key above — small so the faces stay clear, not milky
      panel(0xffffff, 4, 5, 2.5, [0, 9, 2])
      // narrow saturated strips → thin spectral BANDS on the curves, not broad washes
      panel(0xff3ae8, 11, 0.7, 13, [8, 2, 4])    // magenta
      panel(0x2ee6ff, 10, 0.7, 13, [-8, -2, 4])  // cyan
      panel(0xffc229, 9, 0.6, 13, [6, -5, 5])    // gold
      panel(0x46ff8e, 7, 0.5, 13, [-6, 5, -3])   // green
      panel(0x7a5cff, 6, 0.5, 13, [0, -8, -4])   // violet rim
      // hot white strip for the sharp specular line
      panel(0xffffff, 26, 0.5, 12, [3, 6, 8])
      // black flags: dark liquid streaks at grazing angles are what make
      // glass read as glass — an all-bright studio gives a milky ghost
      panel(0x000000, 0, 8, 14, [9, 4, -2])
      panel(0x000000, 0, 7, 14, [-9, -4, -1])
      panel(0x000000, 0, 14, 5, [0, -6, 6])
      panel(0x000000, 0, 1.2, 12, [2, 8, 6])   // thin dark line beside the hot strip
      panel(0x000000, 0, 7, 2.5, [0, 3, 10])   // camera-side flag → dark sweeps on front faces
      return env
    }
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(makeStudioEnv(), 0.06).texture

    // ---- the word, drawn into the scene so the prism truly refracts it ----
    function makeTextTexture(text) {
      const c = document.createElement('canvas')
      c.width = 4096
      c.height = 1024
      const g = c.getContext('2d')
      g.fillStyle = '#101010'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      let size = 700
      do {
        g.font = `500 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`
        size -= 10
      } while (g.measureText(text).width > c.width * 0.96)
      g.fillText(text, c.width / 2, c.height / 2 + size * 0.04)
      const tex = new THREE.CanvasTexture(c)
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
      return tex
    }

    const textTex = makeTextTexture('ephemeral')
    const textPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      // alphaTest (not transparent) keeps the plane in the opaque pass,
      // which is what the transmission buffer samples — otherwise the glass goes milky
      new THREE.MeshBasicMaterial({ map: textTex, alphaTest: 0.5 })
    )
    textPlane.position.z = 0
    scene.add(textPlane)

    // ---- organic surface: a smooth-noise normal map so refraction wobbles ----
    function makeWobbleNormalMap() {
      const S = 512
      const h = document.createElement('canvas')
      h.width = h.height = S
      const hg = h.getContext('2d')
      hg.fillStyle = '#808080'
      hg.fillRect(0, 0, S, S)
      for (let i = 0; i < 90; i++) {
        const x = Math.random() * S, y = Math.random() * S
        const r = 40 + Math.random() * 150
        const lum = Math.random() > 0.5 ? 255 : 0
        const a = 0.1 + Math.random() * 0.14
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          const grad = hg.createRadialGradient(x + dx * S, y + dy * S, 0, x + dx * S, y + dy * S, r)
          grad.addColorStop(0, `rgba(${lum},${lum},${lum},${a})`)
          grad.addColorStop(1, `rgba(${lum},${lum},${lum},0)`)
          hg.fillStyle = grad
          hg.fillRect(0, 0, S, S)
        }
      }
      const height = hg.getImageData(0, 0, S, S).data
      const n = document.createElement('canvas')
      n.width = n.height = S
      const ng = n.getContext('2d')
      const out = ng.createImageData(S, S)
      const px = (x, y) => height[(((y + S) % S) * S + ((x + S) % S)) * 4]
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        // wide sampling stride reads the broad waves, not pixel noise
        const dx = (px(x + 6, y) - px(x - 6, y)) / 255
        const dy = (px(x, y + 6) - px(x, y - 6)) / 255
        const i = (y * S + x) * 4
        out.data[i] = 128 + dx * 127
        out.data[i + 1] = 128 - dy * 127
        out.data[i + 2] = 255
        out.data[i + 3] = 255
      }
      ng.putImageData(out, 0, 0)
      const tex = new THREE.CanvasTexture(n)
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping
      tex.repeat.set(1.2, 1.2)
      return tex
    }
    const wobbleMap = makeWobbleNormalMap()

    // ---- gel-box geometry, the Apple liquid-glass lens profile in 3D ----
    // a superellipsoid: faces stay near-flat in the center (content reads clean)
    // and curve toward the rim, concentrating refraction at the edges; a high
    // exponent keeps the silhouette rigid and sharp
    function makeGelBox(w, h, d, seg = 72, p = 24) {
      let geo = new THREE.BoxGeometry(w, h, d, seg, seg, seg)
      geo = mergeVertices(geo) // weld duplicated edge vertices so normals are smooth
      const pos = geo.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) / (w / 2), y = pos.getY(i) / (h / 2), z = pos.getZ(i) / (d / 2)
        const r = (Math.abs(x) ** p + Math.abs(y) ** p + Math.abs(z) ** p) ** (1 / p)
        pos.setXYZ(i, x / r * (w / 2), y / r * (h / 2), z / r * (d / 2))
      }
      geo.computeVertexNormals()
      return geo
    }

    // ---- the dispersive glass slab ----
    const glassMat = new THREE.MeshPhysicalMaterial({
      transmission: 1,
      thickness: 2.4,
      roughness: 0.06,          // slight blur melts the RGB samples into smooth spectra
      ior: 1.52,
      dispersion: 7,            // chromatic splitting — the redshift look
      iridescence: 0.35,        // barely-there film: color should come from dispersion
      iridescenceIOR: 1.42,     //   at the breaks, not paint the whole surface
      iridescenceThicknessRange: [100, 2400],
      attenuationColor: new THREE.Color(0xdde7ee), // cool body with slight absorption:
      attenuationDistance: 3.5,                    // interior reads a touch darker than the bg
      normalMap: wobbleMap,     // a whisper of organic life over the rigid form
      normalScale: new THREE.Vector2(0.3, 0.3),
      clearcoat: 1,             // polished outer skin
      clearcoatRoughness: 0.03,
      metalness: 0,
      envMapIntensity: 0.35,
      specularIntensity: 0.7,
    })
    const slab = new THREE.Mesh(makeGelBox(5.4, 1.9, 1.9), glassMat)
    slab.position.z = 2
    const restRot = new THREE.Euler(0.42, -0.35, -0.34) // diagonal pose from the reference
    slab.rotation.copy(restRot)
    scene.add(slab)

    // soft directional light for the bright face
    const key = new THREE.DirectionalLight(0xffffff, 1.6)
    key.position.set(4, 6, 6)
    scene.add(key)

    // ---- sizing: text plane fills the viewport at z=0 ----
    let baseScale = 1
    function resize() {
      const w = window.innerWidth, h = window.innerHeight
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      const dist = camera.position.z - textPlane.position.z
      const visH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist
      const visW = visH * camera.aspect
      // word spans ~92% of viewport width, keep canvas aspect (4:1)
      const pw = visW * 0.92
      textPlane.scale.set(pw, pw / 4, 1)
      // scale the slab down on narrow screens
      const s = Math.min(1, w / 1100)
      baseScale = 0.55 + 0.45 * s
    }
    window.addEventListener('resize', resize)
    resize()

    // ---- interaction: pointer tilts the slab, hover "liquifies" the glass ----
    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2(10, 10)
    let targetTiltX = 0, targetTiltY = 0
    let hover = 0, hoverTarget = 0

    const onPointerMove = (e) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1
      const ny = -(e.clientY / window.innerHeight) * 2 + 1
      pointer.set(nx, ny)
      targetTiltY = nx * 0.28
      targetTiltX = -ny * 0.22
    }
    const onPointerLeave = () => { hoverTarget = 0; targetTiltX = 0; targetTiltY = 0 }
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerleave', onPointerLeave)

    // ---- scroll: slab rotates through the runway, dispersion swells mid-way ----
    let scrollT = 0
    function readScroll() {
      const max = document.documentElement.scrollHeight - window.innerHeight
      scrollT = max > 0 ? window.scrollY / max : 0
      const caption = document.getElementById('caption')
      if (caption) caption.classList.toggle('on', scrollT > 0.25)
    }
    window.addEventListener('scroll', readScroll, { passive: true })
    readScroll()

    const clock = new THREE.Clock()
    let raf
    function animate() {
      const t = clock.getElapsedTime()

      // hover detection
      raycaster.setFromCamera(pointer, camera)
      hoverTarget = raycaster.intersectObject(slab).length ? 1 : 0
      hover += (hoverTarget - hover) * 0.06

      // liquid-glass response: refraction deepens and splits under the cursor
      glassMat.dispersion = 7 + hover * 4 + Math.sin(scrollT * Math.PI) * 3
      glassMat.ior = 1.52 + hover * 0.28
      glassMat.thickness = 2.4 + hover * 1.2
      glassMat.iridescence = 0.35 + hover * 0.3
      // the surface flows: slow drift at rest, liquid churn under the cursor
      const flow = 0.008 + hover * 0.03
      wobbleMap.offset.x += flow * 0.016
      wobbleMap.offset.y += flow * 0.011
      const ns = 0.3 + hover * 0.1 + Math.sin(scrollT * Math.PI) * 0.1
      glassMat.normalScale.set(ns, ns)
      // gel press: the slab swells slightly under the cursor, like Apple's touch response
      slab.scale.setScalar(baseScale * (1 + hover * 0.045))

      // pose: rest + gentle float + pointer tilt + scroll revolution
      const float = Math.sin(t * 0.7) * 0.03
      slab.rotation.x += ((restRot.x + targetTiltX + float + scrollT * 1.2) - slab.rotation.x) * 0.05
      slab.rotation.y += ((restRot.y + targetTiltY + scrollT * Math.PI * 1.6) - slab.rotation.y) * 0.05
      slab.rotation.z += ((restRot.z + Math.sin(t * 0.5) * 0.02) - slab.rotation.z) * 0.05
      slab.position.y = Math.sin(t * 0.9) * 0.07 - scrollT * 0.4
      slab.position.z = 2 + Math.sin(scrollT * Math.PI) * 1.1

      // slight camera drift for parallax
      camera.position.x += (pointer.x === 10 ? 0 : pointer.x * 0.25 - camera.position.x) * 0.04
      camera.position.y += (pointer.y === 10 ? 0 : pointer.y * 0.15 - camera.position.y) * 0.04
      camera.lookAt(0, 0, 0)

      renderer.render(scene, camera)
      raf = requestAnimationFrame(animate)
    }
    animate()

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('scroll', readScroll)
      pmrem.dispose()
      slab.geometry.dispose()
      glassMat.dispose()
      textPlane.geometry.dispose()
      textPlane.material.dispose()
      textTex.dispose()
      wobbleMap.dispose()
      renderer.dispose()
    }
  }, [])

  return <canvas id="scene" ref={canvasRef} />
}
