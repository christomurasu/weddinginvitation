"use client"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { supabase } from "../../../lib/supabase"

type Gender = "m" | "f"
type PanelKey = "couple" | "event" | "gallery" | "rsvp"
type Avatar = { name: string; gender: Gender; x: number; y: number; tx: number; ty: number; up: boolean; flip: boolean; moving: boolean; say?: string; sayUntil?: number }

const W = 1600, H = 1100, SPEED = 170
const PLAZA = { x: 800, y: 560 }
const FOUNTAIN_R = 75
const SPOTS: { key: PanelKey; id: string; en: string; x: number; y: number; roof: string }[] = [
  { key: "couple", id: "Rumah Pengantin", en: "The Couple", x: 330, y: 340, roof: "#c0606a" },
  { key: "event", id: "Kapel", en: "Chapel", x: 800, y: 250, roof: "#5b6fa8" },
  { key: "gallery", id: "Galeri", en: "Gallery", x: 1270, y: 340, roof: "#6a9a5b" },
  { key: "rsvp", id: "Meja RSVP", en: "RSVP Desk", x: 1180, y: 900, roof: "#b08a3e" },
]
const BW = 200, BH = 130 // building body; door sits at (x, y)

const gold = "#e6c98a", navy = "rgba(22,30,58,0.92)"
const font = "'Cinzel', Georgia, serif"

function blocked(x: number, y: number) {
  if (x < 20 || y < 40 || x > W - 20 || y > H - 20) return true
  if (Math.hypot(x - PLAZA.x, (y - PLAZA.y) * 1.4) < FOUNTAIN_R + 10) return true
  return SPOTS.some(s => x > s.x - BW / 2 - 8 && x < s.x + BW / 2 + 8 && y > s.y - BH - 60 && y < s.y)
}

function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
}

function drawMap(lang: "id" | "en") {
  const c = document.createElement("canvas")
  c.width = W; c.height = H
  const g = c.getContext("2d")!
  const r = rng(7)
  g.fillStyle = "#93bd72"; g.fillRect(0, 0, W, H)
  for (let i = 0; i < 2500; i++) { g.fillStyle = r() > 0.5 ? "#86b066" : "#a3c983"; g.fillRect(r() * W, r() * H, 3, 2) }

  // paths
  const paths = () => { SPOTS.forEach(s => { g.beginPath(); g.moveTo(PLAZA.x, PLAZA.y); g.lineTo(s.x, s.y + 30); g.stroke() }); g.beginPath(); g.moveTo(PLAZA.x, PLAZA.y); g.lineTo(PLAZA.x, H); g.stroke() }
  g.lineCap = "round"
  g.strokeStyle = "#c8b896"; g.lineWidth = 78; paths()
  g.strokeStyle = "#e7dcc3"; g.lineWidth = 66; paths()
  g.fillStyle = "#c8b896"; g.beginPath(); g.ellipse(PLAZA.x, PLAZA.y, 215, 160, 0, 0, 7); g.fill()
  g.fillStyle = "#e7dcc3"; g.beginPath(); g.ellipse(PLAZA.x, PLAZA.y, 205, 150, 0, 0, 7); g.fill()
  g.strokeStyle = "rgba(160,140,110,0.25)"; g.lineWidth = 1
  for (let i = 1; i < 6; i++) { g.beginPath(); g.ellipse(PLAZA.x, PLAZA.y, i * 36, i * 26, 0, 0, 7); g.stroke() }

  // fountain
  g.fillStyle = "#b9b2a6"; g.beginPath(); g.ellipse(PLAZA.x, PLAZA.y, FOUNTAIN_R + 8, (FOUNTAIN_R + 8) / 1.4, 0, 0, 7); g.fill()
  g.fillStyle = "#6fb9e0"; g.beginPath(); g.ellipse(PLAZA.x, PLAZA.y, FOUNTAIN_R, FOUNTAIN_R / 1.4, 0, 0, 7); g.fill()
  g.fillStyle = "#d8d2c6"; g.fillRect(PLAZA.x - 8, PLAZA.y - 40, 16, 40)
  g.fillStyle = "#a6dcf5"; g.beginPath(); g.ellipse(PLAZA.x, PLAZA.y - 42, 22, 9, 0, 0, 7); g.fill()

  // flowers around plaza
  for (let i = 0; i < 160; i++) {
    const a = r() * 7, d = 225 + r() * 40
    g.fillStyle = ["#fff", "#f7c6d0", "#f5e08a", "#fff"][i % 4]
    g.beginPath(); g.arc(PLAZA.x + Math.cos(a) * d, PLAZA.y + Math.sin(a) * d * 0.75, 3, 0, 7); g.fill()
  }

  // trees (kept off paths/plaza/buildings)
  const trees: [number, number][] = []
  for (let i = 0; i < 400 && trees.length < 90; i++) {
    const x = r() * W, y = 60 + r() * (H - 60)
    const nearPath = [...SPOTS.map(s => [s.x, s.y + 30]), [PLAZA.x, H]].some(([sx, sy]) => {
      const dx = sx - PLAZA.x, dy = sy - PLAZA.y, t = Math.max(0, Math.min(1, ((x - PLAZA.x) * dx + (y - PLAZA.y) * dy) / (dx * dx + dy * dy)))
      return Math.hypot(x - PLAZA.x - t * dx, y - PLAZA.y - t * dy) < 75
    })
    if (nearPath || Math.hypot(x - PLAZA.x, y - PLAZA.y) < 290 || SPOTS.some(s => Math.abs(x - s.x) < 150 && y > s.y - 230 && y < s.y + 60)) continue
    trees.push([x, y])
  }
  trees.sort((a, b) => a[1] - b[1]).forEach(([x, y]) => {
    g.fillStyle = "rgba(0,0,0,0.15)"; g.beginPath(); g.ellipse(x, y, 22, 7, 0, 0, 7); g.fill()
    g.fillStyle = "#6b4a2f"; g.fillRect(x - 4, y - 22, 8, 22)
    ;[["#3f7a3a", 0, -40, 24], ["#4e9045", -10, -48, 16], ["#5ea653", 6, -54, 12]].forEach(([col, dx, dy, rad]) => {
      g.fillStyle = col as string; g.beginPath(); g.arc(x + (dx as number), y + (dy as number), rad as number, 0, 7); g.fill()
    })
  })

  // buildings
  SPOTS.forEach(s => {
    const L = s.x - BW / 2, T = s.y - BH
    g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(L + 8, s.y - 6, BW, 14)
    g.fillStyle = "#f3ead8"; g.fillRect(L, T, BW, BH)
    g.fillStyle = "#e0d4bb"; g.fillRect(L, s.y - 14, BW, 14)
    g.fillStyle = s.roof
    g.beginPath(); g.moveTo(L - 18, T + 6); g.lineTo(s.x, T - 80); g.lineTo(L + BW + 18, T + 6); g.closePath(); g.fill()
    g.fillStyle = "rgba(0,0,0,0.15)"; g.beginPath(); g.moveTo(s.x, T - 80); g.lineTo(L + BW + 18, T + 6); g.lineTo(s.x, T + 6); g.fill()
    g.fillStyle = "#9bc6e0"; [L + 30, L + BW - 60].forEach(wx => g.fillRect(wx, T + 30, 30, 34))
    g.fillStyle = "#5a3d28"; g.beginPath(); g.moveTo(s.x - 20, s.y); g.lineTo(s.x - 20, s.y - 52); g.arc(s.x, s.y - 52, 20, Math.PI, 0); g.lineTo(s.x + 20, s.y); g.fill()
    const label = lang === "id" ? s.id : s.en
    g.font = `700 15px ${font}`
    const tw = g.measureText(label).width + 24
    g.fillStyle = "#1e2848"; g.fillRect(s.x - tw / 2, T - 6, tw, 26)
    g.strokeStyle = gold; g.lineWidth = 1.5; g.strokeRect(s.x - tw / 2 + 3, T - 3, tw - 6, 20)
    g.fillStyle = gold; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(label, s.x, T + 7)
  })

  // hedge border
  g.strokeStyle = "#3d6b35"; g.lineWidth = 36; g.strokeRect(0, 0, W, H)
  return c
}

function drawAvatar(g: CanvasRenderingContext2D, a: Avatar, t: number, me: boolean) {
  const step = a.moving ? Math.sin(t / 80) : 0
  g.save(); g.translate(a.x, a.y)
  g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.ellipse(0, 0, 11, 4, 0, 0, 7); g.fill()
  if (a.flip) g.scale(-1, 1)
  const bob = Math.abs(step) * -2
  // legs
  g.fillStyle = "#2a2a35"
  g.fillRect(-5, -11 + step * 2, 4, 11 - step * 2); g.fillRect(1, -11 - step * 2, 4, 11 + step * 2)
  // long hair behind (f)
  const hy = -36 + bob
  if (a.gender === "f") { g.fillStyle = "#3b2a22"; g.beginPath(); g.ellipse(0, hy + 8, 12, 16, 0, 0, 7); g.fill() }
  // body
  if (a.gender === "m") {
    g.fillStyle = "#2b2f45"; g.fillRect(-9, -27 + bob, 18, 18)
    if (!a.up) { g.fillStyle = "#fff"; g.beginPath(); g.moveTo(-4, -27 + bob); g.lineTo(4, -27 + bob); g.lineTo(0, -19 + bob); g.fill() }
  } else {
    g.fillStyle = "#f4f1fb"; g.beginPath(); g.moveTo(-6, -27 + bob); g.lineTo(6, -27 + bob); g.lineTo(13, -6); g.lineTo(-13, -6); g.closePath(); g.fill()
    g.strokeStyle = "#cfc6e2"; g.lineWidth = 1; g.stroke()
  }
  // head
  g.fillStyle = "#f3d2b3"; g.beginPath(); g.arc(0, hy, 10, 0, 7); g.fill()
  g.fillStyle = a.gender === "m" ? "#2a211c" : "#3b2a22"
  if (a.up) { g.beginPath(); g.arc(0, hy, 10.5, 0, 7); g.fill() }
  else {
    g.beginPath(); g.arc(0, hy - 2, 10.5, Math.PI * 1.05, Math.PI * 1.95); g.fill()
    g.fillStyle = "#2a211c"; g.fillRect(2, hy, 2, 3); g.fillRect(-4, hy, 2, 3)
  }
  g.restore()

  g.font = `600 11px ${font}`; g.textAlign = "center"; g.textBaseline = "middle"
  const nw = g.measureText(a.name).width + 12
  g.fillStyle = me ? "rgba(120,90,30,0.85)" : "rgba(22,30,58,0.8)"; g.fillRect(a.x - nw / 2, a.y - 64, nw, 16)
  g.fillStyle = "#f6ecd6"; g.fillText(a.name, a.x, a.y - 56)

  if (a.say && a.sayUntil! > t) {
    g.font = `13px Georgia, serif`
    const sw = Math.min(220, g.measureText(a.say).width + 16)
    g.fillStyle = "#fff"; g.strokeStyle = "#1e2848"; g.lineWidth = 1.5
    g.beginPath(); g.roundRect(a.x - sw / 2, a.y - 96, sw, 26, 8); g.fill(); g.stroke()
    g.fillStyle = "#1e2848"; g.fillText(a.say, a.x, a.y - 83, sw - 12)
  }
}

export default function Town({ weddingId, code, guestName, partner1, partner2, date, lang, panels }: {
  weddingId: string; code: string; guestName: string; partner1: string; partner2: string; date: string; lang: "id" | "en"
  panels: Record<PanelKey, ReactNode>
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [gender, setGender] = useState<Gender | null>(null)
  const [panel, setPanel] = useState<PanelKey | "chat" | null>(null)
  const [near, setNear] = useState<PanelKey | null>(null)
  const [online, setOnline] = useState(1)
  const [chat, setChat] = useState<{ name: string; text: string }[]>([])
  const [unread, setUnread] = useState(0)
  const [draft, setDraft] = useState("")
  const sayRef = useRef<(text: string) => void>(() => {})
  const panelRef = useRef(panel)
  useEffect(() => { panelRef.current = panel }, [panel])

  useEffect(() => {
    if (!gender) return
    const canvas = canvasRef.current!
    const g = canvas.getContext("2d")!
    const map = drawMap(lang)
    const me: Avatar = { name: guestName, gender, x: PLAZA.x + (Math.random() - 0.5) * 120, y: PLAZA.y + 170, tx: 0, ty: 0, up: false, flip: false, moving: false }
    const others = new Map<string, Avatar>()
    const keys = new Set<string>()
    let target: { x: number; y: number } | null = null
    let joy: { sx: number; sy: number; dx: number; dy: number; active: boolean } | null = null
    const cam = { x: 0, y: 0, z: 1 }
    let raf = 0, last = performance.now(), lastSent = 0, sentX = 0, sentY = 0, nearKey: PanelKey | null = null

    // --- realtime: presence (who's here) + broadcast (moves, chat)
    const myId = `${code}-${Math.random().toString(36).slice(2, 6)}`
    const ch = supabase.channel(`town:${weddingId}`, { config: { presence: { key: myId } } })
    let joined = false
    const sendMove = () => joined && ch.send({ type: "broadcast", event: "move", payload: { id: myId, x: Math.round(me.x), y: Math.round(me.y) } })
    ch.on("presence", { event: "sync" }, () => {
      const state = ch.presenceState<{ name: string; gender: Gender; x: number; y: number }>()
      let fresh = false
      for (const [k, [p]] of Object.entries(state)) {
        if (k === myId || others.has(k)) continue
        others.set(k, { name: String(p.name).slice(0, 30), gender: p.gender === "f" ? "f" : "m", x: p.x, y: p.y, tx: p.x, ty: p.y, up: false, flip: false, moving: false })
        fresh = true
      }
      for (const k of others.keys()) if (!state[k]) others.delete(k)
      setOnline(Object.keys(state).length)
      if (fresh) sendMove() // let newcomers see where I am now
    })
    ch.on("broadcast", { event: "move" }, ({ payload }) => {
      const o = others.get(payload.id)
      if (o) { o.tx = +payload.x || o.tx; o.ty = +payload.y || o.ty }
    })
    ch.on("broadcast", { event: "chat" }, ({ payload }) => {
      const o = others.get(payload.id)
      if (!o) return
      const text = String(payload.text).slice(0, 120)
      o.say = text; o.sayUntil = performance.now() + 5000
      setChat(c => [...c.slice(-49), { name: o.name, text }])
      if (panelRef.current !== "chat") setUnread(n => n + 1)
    })
    ch.subscribe(s => { if (s === "SUBSCRIBED") { joined = true; ch.track({ name: guestName, gender, x: Math.round(me.x), y: Math.round(me.y) }) } })
    sayRef.current = text => {
      me.say = text; me.sayUntil = performance.now() + 5000
      setChat(c => [...c.slice(-49), { name: guestName, text }])
      if (joined) ch.send({ type: "broadcast", event: "chat", payload: { id: myId, text } })
    }

    // --- input
    const typing = (e: Event) => (e.target as HTMLElement).closest?.("input,textarea")
    const kd = (e: KeyboardEvent) => { if (!typing(e)) { keys.add(e.key.toLowerCase()); target = null } }
    const ku = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase())
    const pd = (e: PointerEvent) => { canvas.setPointerCapture(e.pointerId); joy = { sx: e.clientX, sy: e.clientY, dx: 0, dy: 0, active: false } }
    const pm = (e: PointerEvent) => {
      if (!joy) return
      joy.dx = e.clientX - joy.sx; joy.dy = e.clientY - joy.sy
      if (Math.hypot(joy.dx, joy.dy) > 12) { joy.active = true; target = null }
    }
    const pu = (e: PointerEvent) => {
      if (joy && !joy.active) target = { x: e.clientX / cam.z + cam.x, y: e.clientY / cam.z + cam.y }
      joy = null
    }
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku)
    canvas.addEventListener("pointerdown", pd); canvas.addEventListener("pointermove", pm)
    canvas.addEventListener("pointerup", pu); canvas.addEventListener("pointercancel", pu)

    const frame = (now: number) => {
      const dt = Math.min(50, now - last) / 1000; last = now
      const dpr = window.devicePixelRatio || 1, vw = window.innerWidth, vh = window.innerHeight
      if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) { canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr) }

      // movement
      let vx = (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0)
      let vy = (keys.has("arrowdown") || keys.has("s") ? 1 : 0) - (keys.has("arrowup") || keys.has("w") ? 1 : 0)
      if (joy?.active) { vx = joy.dx; vy = joy.dy }
      else if (target) { vx = target.x - me.x; vy = target.y - me.y; if (Math.hypot(vx, vy) < 4) { target = null; vx = vy = 0 } }
      const len = Math.hypot(vx, vy)
      me.moving = len > 0
      if (len) {
        const k = Math.min(1, joy?.active ? len / 50 : 1) * SPEED * dt / len
        const nx = me.x + vx * k, ny = me.y + vy * k
        const mx = !blocked(nx, me.y), my = !blocked(me.x, ny)
        if (mx) me.x = nx
        if (my) me.y = ny
        if (!mx && !my) target = null
        if (Math.abs(vx) > 0.1 * len) me.flip = vx < 0
        me.up = vy < -0.3 * len
      }
      for (const o of others.values()) {
        const dx = o.tx - o.x, dy = o.ty - o.y
        o.moving = Math.hypot(dx, dy) > 1.5
        if (o.moving) { if (Math.abs(dx) > 1) o.flip = dx < 0; o.up = dy < -Math.abs(dx) * 0.3 }
        o.x += dx * Math.min(1, dt * 8); o.y += dy * Math.min(1, dt * 8)
      }

      // network (10/s max, only when moved)
      if (now - lastSent > 100 && Math.hypot(me.x - sentX, me.y - sentY) > 1) { lastSent = now; sentX = me.x; sentY = me.y; sendMove() }

      // spot proximity
      const n = SPOTS.find(s => Math.hypot(me.x - s.x, me.y - (s.y + 25)) < 70)?.key ?? null
      if (n !== nearKey) { nearKey = n; setNear(n) }

      // camera
      cam.z = vw < 700 ? 1 : 1.3
      const cw = vw / cam.z, chh = vh / cam.z
      cam.x = W > cw ? Math.max(0, Math.min(W - cw, me.x - cw / 2)) : (W - cw) / 2
      cam.y = H > chh ? Math.max(0, Math.min(H - chh, me.y - chh / 2)) : (H - chh) / 2

      // draw world
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.fillStyle = "#2d4a2a"; g.fillRect(0, 0, vw, vh)
      g.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, -cam.x * dpr * cam.z, -cam.y * dpr * cam.z)
      g.drawImage(map, 0, 0)
      // fountain sparkle
      for (let i = 0; i < 6; i++) {
        const a = now / 400 + i, rr = 20 + ((now / 20 + i * 15) % 40)
        g.fillStyle = "rgba(255,255,255,0.7)"; g.beginPath(); g.arc(PLAZA.x + Math.cos(a) * rr, PLAZA.y + Math.sin(a) * rr / 1.4, 2, 0, 7); g.fill()
      }
      if (target) { g.strokeStyle = gold; g.lineWidth = 2; g.beginPath(); g.ellipse(target.x, target.y, 10, 4, 0, 0, 7); g.stroke() }
      ;[...others.values(), me].sort((a, b) => a.y - b.y).forEach(a => drawAvatar(g, a, now, a === me))

      // screen-space UI: joystick + minimap
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (joy?.active) {
        const l = Math.min(50, Math.hypot(joy.dx, joy.dy)), ang = Math.atan2(joy.dy, joy.dx)
        g.fillStyle = "rgba(255,255,255,0.15)"; g.strokeStyle = "rgba(255,255,255,0.5)"; g.lineWidth = 2
        g.beginPath(); g.arc(joy.sx, joy.sy, 50, 0, 7); g.fill(); g.stroke()
        g.fillStyle = "rgba(246,236,214,0.9)"; g.beginPath(); g.arc(joy.sx + Math.cos(ang) * l, joy.sy + Math.sin(ang) * l, 22, 0, 7); g.fill()
      }
      const mw = 120, mh = mw * H / W, mx0 = vw - mw - 12, my0 = 50
      g.globalAlpha = 0.9; g.drawImage(map, mx0, my0, mw, mh); g.globalAlpha = 1
      g.strokeStyle = gold; g.lineWidth = 1.5; g.strokeRect(mx0, my0, mw, mh)
      g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = 1; g.strokeRect(mx0 + cam.x * mw / W, my0 + cam.y * mh / H, cw * mw / W, chh * mh / H)
      for (const o of others.values()) { g.fillStyle = "#fff"; g.fillRect(mx0 + o.x * mw / W - 1.5, my0 + o.y * mh / H - 1.5, 3, 3) }
      g.fillStyle = gold; g.beginPath(); g.arc(mx0 + me.x * mw / W, my0 + me.y * mh / H, 3, 0, 7); g.fill()

      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      supabase.removeChannel(ch)
      window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku)
      canvas.removeEventListener("pointerdown", pd); canvas.removeEventListener("pointermove", pm)
      canvas.removeEventListener("pointerup", pu); canvas.removeEventListener("pointercancel", pu)
    }
  }, [gender, lang, guestName, weddingId, code])

  const L = lang === "id"
    ? { choose: "Pilih karakter", m: "Pria", f: "Wanita", enter: "Masuk", chat: "Chat", send: "Kirim", hint: "Geser layar / tap untuk berjalan", couple: "Pasangan", event: "Acara", gallery: "Galeri", rsvp: "RSVP", empty: "Belum ada pesan. Sapa tamu lain!" }
    : { choose: "Choose your character", m: "Gentleman", f: "Lady", enter: "Enter", chat: "Chat", send: "Send", hint: "Drag or tap to walk", couple: "Couple", event: "Event", gallery: "Gallery", rsvp: "RSVP", empty: "No messages yet. Say hi!" }
  const btn = { background: navy, border: `1px solid ${gold}55`, color: gold, fontFamily: font, letterSpacing: "0.08em", cursor: "pointer" } as const
  const nearSpot = SPOTS.find(s => s.key === near)

  return (
    <div style={{ position: "fixed", inset: 0, overflow: "hidden", background: "#1e2848", touchAction: "none", userSelect: "none" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700&display=swap'); html,body{margin:0;overflow:hidden;overscroll-behavior:none}`}</style>
      <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block" }} />

      {!gender && (
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, background: "radial-gradient(circle,#2c3a66,#141a33)", color: gold, fontFamily: font, textAlign: "center", padding: 24 }}>
          <p style={{ fontSize: 12, letterSpacing: "0.3em", opacity: 0.8 }}>THE WEDDING OF</p>
          <h1 style={{ fontSize: 34, margin: 0 }}>{partner1} & {partner2}</h1>
          <p style={{ letterSpacing: "0.2em" }}>{date}</p>
          <p style={{ marginTop: 24, color: "#f6ecd6" }}>Dear {guestName},</p>
          <p style={{ fontSize: 13, letterSpacing: "0.15em" }}>{L.choose}</p>
          <p style={{ fontSize: 11, opacity: 0.6, margin: 0 }}>{L.hint}</p>
          <div style={{ display: "flex", gap: 12 }}>
            {(["m", "f"] as const).map(gd => (
              <button key={gd} onClick={() => setGender(gd)} style={{ ...btn, padding: "14px 22px", fontSize: 15 }}>{gd === "m" ? "🤵 " + L.m : "👰 " + L.f}</button>
            ))}
          </div>
        </div>
      )}

      {gender && (
        <>
          <div style={{ ...btn, position: "absolute", top: 12, left: 12, maxWidth: "calc(100% - 170px)", padding: "8px 12px", cursor: "default" }}>
            <div style={{ fontSize: 13 }}>{partner1} & {partner2}</div>
            <div style={{ fontSize: 11, opacity: 0.8 }}>{date}</div>
          </div>
          <div style={{ ...btn, position: "absolute", top: 12, right: 12, padding: "6px 12px", fontSize: 13, cursor: "default" }}>● {online}</div>

          {nearSpot && !panel && (
            <button onClick={() => setPanel(nearSpot.key)} style={{ ...btn, position: "absolute", left: "50%", bottom: 130, transform: "translateX(-50%)", padding: "12px 24px", fontSize: 15, borderRadius: 30, border: `1.5px solid ${gold}` }}>
              {L.enter} {lang === "id" ? nearSpot.id : nearSpot.en}
            </button>
          )}

          <button onClick={() => { setPanel("chat"); setUnread(0) }} style={{ ...btn, position: "absolute", left: 12, bottom: 76, padding: "10px 18px", borderRadius: 30, fontSize: 14 }}>
            💬 {L.chat}{unread > 0 && <span style={{ marginLeft: 8, background: gold, color: "#1e2848", borderRadius: 10, padding: "0 7px" }}>{unread}</span>}
          </button>

          <div style={{ position: "absolute", left: 8, right: 80, bottom: 14, display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 6, maxWidth: 520 }}>
            {(["couple", "event", "gallery", "rsvp"] as const).map(k => (
              <button key={k} onClick={() => setPanel(k)} style={{ ...btn, padding: "14px 0", fontSize: 12 }}>{L[k].toUpperCase()}</button>
            ))}
          </div>
        </>
      )}

      {panel && (
        <div onClick={() => setPanel(null)} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "flex-end", justifyContent: "center", touchAction: "auto", userSelect: "text" }}>
          <div onClick={e => e.stopPropagation()} style={{ width: "100%", maxWidth: 480, maxHeight: "85dvh", display: "flex", flexDirection: "column", background: "#f5f0e8", borderTop: `3px solid ${gold}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#1e2848", color: gold, fontFamily: font, padding: "12px 16px", letterSpacing: "0.1em" }}>
              <span>{panel === "chat" ? L.chat : L[panel]}</span>
              <button onClick={() => setPanel(null)} aria-label="Close" style={{ background: "none", border: "none", color: gold, fontSize: 20, cursor: "pointer" }}>✕</button>
            </div>
            {panel === "chat" ? (
              <>
                <div style={{ flex: 1, overflowY: "auto", padding: 16, minHeight: 200, fontFamily: "Georgia, serif", fontSize: 14, color: "#3a3a3a" }}>
                  {chat.length === 0 && <p style={{ opacity: 0.6, textAlign: "center" }}>{L.empty}</p>}
                  {chat.map((m, i) => <p key={i} style={{ margin: "0 0 8px" }}><b>{m.name}:</b> {m.text}</p>)}
                </div>
                <form onSubmit={e => { e.preventDefault(); const t = draft.trim().slice(0, 120); if (t) { sayRef.current(t); setDraft("") } }} style={{ display: "flex", borderTop: "1px solid #ddd" }}>
                  <input value={draft} onChange={e => setDraft(e.target.value)} maxLength={120} placeholder="..." style={{ flex: 1, padding: 12, border: "none", fontSize: 16, background: "#fff", color: "#333" }} />
                  <button style={{ ...btn, padding: "0 18px", border: "none" }}>{L.send}</button>
                </form>
              </>
            ) : (
              <div style={{ overflowY: "auto", padding: 20 }}>{panels[panel]}</div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
