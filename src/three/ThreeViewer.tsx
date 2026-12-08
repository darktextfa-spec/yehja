import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import ProductArt from '../components/ProductArt'

function makeWatchFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 512
  const ctx = c.getContext('2d')!
  const bg = ctx.createRadialGradient(256, 200, 40, 256, 256, 300)
  bg.addColorStop(0, '#18262e'); bg.addColorStop(1, '#050a0e')
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 512)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#5cb8a6'
  ctx.font = '700 34px Vazirmatn, system-ui, sans-serif'
  ctx.fillText('سه‌شنبه ۱۸ آذر', 256, 128)
  ctx.fillStyle = '#f5a623'
  ctx.font = '800 148px Vazirmatn, system-ui, sans-serif'
  ctx.fillText('۲۱:۰۵', 256, 268)
  ctx.fillStyle = '#8dd3c2'
  ctx.font = '600 30px Vazirmatn, system-ui, sans-serif'
  ctx.fillText('۸٬۴۳۲ قدم · ۵٫۲ km', 256, 336)
  ctx.fillStyle = '#27645a'
  ctx.fillRect(116, 372, 280, 10)
  ctx.fillStyle = '#f5a623'
  ctx.fillRect(116, 372, 196, 10)
  ctx.fillStyle = '#3d9c8c'
  ctx.font = '700 22px Vazirmatn, system-ui, sans-serif'
  ctx.fillText('SpO₂ ۹۸٪ · نبض ۷۲', 256, 436)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function makeLogoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256; c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#f5a623'; ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#241708'; ctx.lineWidth = 20; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.beginPath(); ctx.moveTo(84, 132); ctx.lineTo(116, 164); ctx.lineTo(178, 96); ctx.stroke()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape()
  const x = -w / 2, y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y)
  return s
}

function buildWatch(scene: THREE.Scene) {
  const g = new THREE.Group()
  const caseMat = new THREE.MeshStandardMaterial({ color: '#39434e', metalness: 0.95, roughness: 0.32 })
  const strapMat = new THREE.MeshStandardMaterial({ color: '#173f39', metalness: 0.05, roughness: 0.72 })
  const darkMat = new THREE.MeshStandardMaterial({ color: '#10161c', metalness: 0.6, roughness: 0.4 })

  // بندها
  const strapGeo = new THREE.BoxGeometry(1.18, 1.55, 0.17)
  const strapTop = new THREE.Mesh(strapGeo, strapMat); strapTop.position.set(0, 1.62, 0); strapTop.rotation.x = 0.1
  const strapBottom = new THREE.Mesh(strapGeo, strapMat); strapBottom.position.set(0, -1.62, 0); strapBottom.rotation.x = -0.1
  // سوراخ‌های بند
  for (let i = 0; i < 4; i++) {
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), new THREE.MeshBasicMaterial({ color: '#0b2420' }))
    hole.position.set(0, -1.15 - i * 0.33, 0.088)
    g.add(hole.clone())
    hole.position.z = -0.088; hole.rotation.y = Math.PI
    g.add(hole)
  }
  g.add(strapTop, strapBottom)

  // بدنه
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.04, 0.44, 72), caseMat)
  body.rotation.x = Math.PI / 2
  g.add(body)
  // قاب (بزل)
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.075, 24, 72), darkMat)
  bezel.position.z = 0.22
  g.add(bezel)
  // صفحه نمایش با بافت کانواس
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.83, 48),
    new THREE.MeshBasicMaterial({ map: makeWatchFaceTexture() }),
  )
  face.position.z = 0.221
  g.add(face)
  // تاج دیجیتال + دکمه
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 24), new THREE.MeshStandardMaterial({ color: '#8b99a7', metalness: 1, roughness: 0.25 }))
  crown.rotation.z = Math.PI / 2; crown.position.set(1.09, 0.28, 0)
  const btn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.12), darkMat)
  btn.position.set(1.07, -0.28, 0)
  g.add(crown, btn)
  // شیشه (بازتاب)
  const glass = new THREE.Mesh(
    new THREE.CircleGeometry(0.83, 48),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.07, roughness: 0.05, metalness: 0 }),
  )
  glass.position.z = 0.235
  g.add(glass)
  scene.add(g)
  return g
}

function buildBackpack(scene: THREE.Scene) {
  const g = new THREE.Group()
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#3d2c15', metalness: 0.05, roughness: 0.78 })
  const pocketMat = new THREE.MeshStandardMaterial({ color: '#57452a', metalness: 0.05, roughness: 0.7 })
  const strapMat = new THREE.MeshStandardMaterial({ color: '#221507', roughness: 0.85 })
  const accentMat = new THREE.MeshStandardMaterial({ color: '#f5a623', metalness: 0.35, roughness: 0.4, emissive: '#3a2604' })

  // بدنه اصلی (اکسترود با گوشه‌های گرد)
  const bodyGeo = new THREE.ExtrudeGeometry(roundedRectShape(2.35, 2.9, 0.62), {
    depth: 0.95, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 5, curveSegments: 24,
  })
  bodyGeo.center()
  const body = new THREE.Mesh(bodyGeo, bodyMat)
  g.add(body)

  // جیب جلو
  const pocketGeo = new THREE.ExtrudeGeometry(roundedRectShape(1.5, 1.15, 0.3), {
    depth: 0.38, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3, curveSegments: 20,
  })
  pocketGeo.center()
  const pocket = new THREE.Mesh(pocketGeo, pocketMat)
  pocket.position.set(0, -0.72, 0.72)
  g.add(pocket)

  // خط زیپ جیب (باکس نازک کهربایی‌کم‌رنگ)
  const zip = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.045, 0.02), new THREE.MeshStandardMaterial({ color: '#8a6f45', roughness: 0.6 }))
  zip.position.set(0, -0.42, 0.925)
  g.add(zip)

  // زیپ اصلی بدنه
  const mainZip = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.05, 0.02), new THREE.MeshStandardMaterial({ color: '#8a6f45', roughness: 0.6 }))
  mainZip.position.set(0, 0.35, 0.525)
  g.add(mainZip)

  // دسته بالایی
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.075, 16, 40, Math.PI), strapMat)
  handle.position.set(0, 1.52, 0)
  g.add(handle)

  // بندهای شانه (پشت کوله)
  const strapGeo = new THREE.TorusGeometry(0.78, 0.15, 14, 40, Math.PI * 0.85)
  const s1 = new THREE.Mesh(strapGeo, strapMat); s1.position.set(-0.62, 0.15, -0.52); s1.rotation.set(0.35, 0.25, Math.PI * 0.08)
  const s2 = new THREE.Mesh(strapGeo, strapMat); s2.position.set(0.62, 0.15, -0.52); s2.rotation.set(0.35, -0.25, -Math.PI * 0.08)
  g.add(s1, s2)

  // لوگوی «یه جا»
  const logo = new THREE.Mesh(new THREE.CircleGeometry(0.23, 32), new THREE.MeshBasicMaterial({ map: makeLogoTexture() }))
  logo.position.set(0, 0.78, 0.53)
  g.add(logo)

  // پورت USB روی جیب
  const usb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.02), accentMat)
  usb.position.set(0, -0.82, 0.925)
  g.add(usb)

  g.scale.setScalar(0.92)
  scene.add(g)
  return g
}

export default function ThreeViewer({ model, className = '' }: { model: 'watch' | 'backpack'; className?: string }) {
  const mountRef = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    let raf = 0
    try {
      const scene = new THREE.Scene()
      const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true })
      const pmrem = new THREE.PMREMGenerator(gl)
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture

      const camera = new THREE.PerspectiveCamera(36, mount.clientWidth / Math.max(mount.clientHeight, 1), 0.1, 100)
      camera.position.set(0.4, 0.55, 5.6)

      gl.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      gl.setSize(mount.clientWidth, mount.clientHeight)
      gl.shadowMap.enabled = true
      mount.appendChild(gl.domElement)

      const key = new THREE.DirectionalLight('#ffffff', 1.5); key.position.set(4, 6, 5); key.castShadow = true
      const rim = new THREE.DirectionalLight('#ffd9a0', 1.1); rim.position.set(-5, 3, -4)
      const fill = new THREE.HemisphereLight('#fff4e0', '#1d3a34', 0.75)
      scene.add(key, rim, fill)

      const product = model === 'watch' ? buildWatch(scene) : buildBackpack(scene)

      // سایه‌ی تماسی روی زمین
      const shadowTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 128
        const ctx = c.getContext('2d')!
        const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 64)
        grad.addColorStop(0, 'rgba(0,0,0,.45)'); grad.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128)
        return new THREE.CanvasTexture(c)
      })()
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, 4.4),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
      )
      ground.rotation.x = -Math.PI / 2; ground.position.y = -2.35
      scene.add(ground)

      const controls = new OrbitControls(camera, gl.domElement)
      controls.enableDamping = true
      controls.dampingFactor = 0.06
      controls.enablePan = false
      controls.minDistance = 3.4
      controls.maxDistance = 8.5
      controls.autoRotate = true
      controls.autoRotateSpeed = 1.6
      controls.target.set(0, -0.1, 0)

      const onResize = () => {
        const w = mount.clientWidth, h = Math.max(mount.clientHeight, 1)
        camera.aspect = w / h; camera.updateProjectionMatrix(); gl.setSize(w, h)
      }
      const ro = new ResizeObserver(onResize)
      ro.observe(mount)

      const tick = () => {
        controls.update()
        product.position.y = Math.sin(performance.now() / 900) * 0.045
        gl.render(scene, camera)
        raf = requestAnimationFrame(tick)
      }
      tick()

      return () => {
        cancelAnimationFrame(raf)
        ro.disconnect()
        controls.dispose()
        scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh
          if (mesh.geometry) mesh.geometry.dispose()
          const mat = mesh.material as THREE.Material | THREE.Material[] | undefined
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose()); else mat?.dispose()
        })
        gl.dispose()
        pmrem.dispose()
        if (gl.domElement.parentNode === mount) mount.removeChild(gl.domElement)
      }
    } catch {
      setFailed(true)
      return undefined
    }
  }, [model])

  if (failed) {
    return (
      <div className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-brand-950/5 ${className}`}>
        <ProductArt model={model} className="h-48 w-48" />
        <p className="text-[11px] text-brand-800/60">نمایشگر سه‌بعدی در این مرورگر پشتیبانی نمی‌شود.</p>
      </div>
    )
  }
  return <div ref={mountRef} className={`h-full w-full touch-none ${className}`} aria-label="نمایشگر سه‌بعدی محصول — برای چرخش بکشید" />
}
