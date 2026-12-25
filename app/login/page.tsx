'use client'
import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, MapPin, Phone, Sparkles, ShieldCheck, Eye, EyeOff, Lock, Mail, User, ArrowRight } from 'lucide-react'

function createAmbientPlayer() {
  let ctx: AudioContext | null = null
  let timer: ReturnType<typeof setInterval> | null = null
  let running = false

  const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63, 293.66]
  let idx = 0

  function playNote(freq: number, duration = 1.6, vol = 0.035) {
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc2.type = 'triangle'
    osc.frequency.setValueAtTime(freq, now)
    osc2.frequency.setValueAtTime(freq * 2, now)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.18)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    osc.connect(gain)
    osc2.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc2.start(now)
    osc.stop(now + duration + 0.05)
    osc2.stop(now + duration + 0.05)
  }

  return {
    start() {
      if (running) return
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
      if (!AudioCtx) return
      ctx = new AudioCtx()
      if (ctx.state === 'suspended') ctx.resume()
      running = true
      playNote(notes[0], 1.8, 0.04)
      idx = 1
      timer = setInterval(() => {
        if (!running) return
        playNote(notes[idx % notes.length], 1.7, 0.032)
        idx++
      }, 1150)
    },
    stop() {
      running = false
      if (timer) clearInterval(timer)
      timer = null
      if (ctx) {
        try { ctx.close() } catch {}
        ctx = null
      }
    },
  }
}

export default function LoginPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [hasUsers, setHasUsers] = useState<boolean | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [musicOn, setMusicOn] = useState(false)
  const playerRef = useRef<ReturnType<typeof createAmbientPlayer> | null>(null)

  useEffect(() => {
    playerRef.current = createAmbientPlayer()
    fetch('/api/auth/status')
      .then(r => r.json())
      .then(d => {
        setHasUsers(d.hasUsers)
        if (!d.hasUsers) setMode('register')
      })
      .catch(() => setHasUsers(true))

    return () => {
      playerRef.current?.stop()
    }
  }, [])

  function toggleMusic() {
    if (musicOn) {
      playerRef.current?.stop()
      setMusicOn(false)
    } else {
      playerRef.current?.start()
      setMusicOn(true)
    }
  }

  function ensureMusicStarts() {
    if (!musicOn) {
      try {
        playerRef.current?.start()
        setMusicOn(true)
      } catch {}
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    ensureMusicStarts()
    setLoading(true)
    setError('')

    const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login'
    const payload = mode === 'register' ? { name, email, password } : { email, password }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      setError(data.error || 'Authentication failed')
      setLoading(false)
      return
    }

    window.location.href = '/dashboard'
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center p-3 sm:p-6 md:p-10 relative overflow-hidden"
      style={{
        background: 'radial-gradient(circle at top left, #7E1F2A 0%, #4A1015 48%, #260709 100%)',
      }}
    >
      {/* Decorative soft gold ambient glows */}
      <div
        className="pointer-events-none absolute -top-28 -left-28 w-80 h-80 rounded-full blur-3xl opacity-20"
        style={{ background: '#D4AF37' }}
      />
      <div
        className="pointer-events-none absolute -bottom-32 -right-24 w-96 h-96 rounded-full blur-3xl opacity-15"
        style={{ background: '#D4AF37' }}
      />

      {/* Top Right Music Toggle */}
      <button
        type="button"
        onClick={toggleMusic}
        className="fixed top-3 right-3 sm:top-5 sm:right-5 z-20 flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold shadow-lg transition-all backdrop-blur-md"
        style={{
          background: musicOn ? '#D4AF37' : 'rgba(255,255,255,0.12)',
          color: musicOn ? '#3D0E0E' : '#FAF7F0',
          border: '1px solid rgba(212,175,55,0.55)',
        }}
      >
        {musicOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
        <span className="hidden sm:inline">{musicOn ? 'Welcome Music: On' : 'Play Welcome Music'}</span>
      </button>

      <div
        className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-2xl border animate-ks-fade-up"
        style={{ borderColor: 'rgba(212,175,55,0.4)' }}
      >
        {/* Left Brand Showcase with Animated Logo */}
        <div
          className="lg:col-span-7 p-6 sm:p-8 md:p-10 text-white flex flex-col justify-between gap-6"
          style={{ background: 'linear-gradient(160deg, #4A1015 0%, #2D090C 100%)' }}
        >
          {/* Animated Logo Frame */}
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wider uppercase" style={{ background: 'rgba(212,175,55,0.15)', color: '#F2D57E', border: '1px solid rgba(212,175,55,0.35)' }}>
              <Sparkles size={12} /> Tradition • Style • You
            </div>

            <div className="animate-ks-float relative rounded-2xl overflow-hidden shadow-2xl border-2 bg-[#FAF5EB] p-2 sm:p-3" style={{ borderColor: '#D4AF37' }}>
              <img
                src="/logo-banner.jpg"
                alt="Khushi Sarees — Tradition, Style, You"
                className="w-full h-auto max-h-64 object-contain rounded-xl mx-auto"
              />
              {/* Subtle animated gold shimmer sweep */}
              <div
                className="pointer-events-none absolute inset-y-0 w-24 animate-ks-shimmer opacity-30"
                style={{ background: 'linear-gradient(90deg, transparent, rgba(212,175,55,0.7), transparent)' }}
              />
            </div>
          </div>

          {/* Showroom Details */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t text-xs text-amber-100/90" style={{ borderColor: 'rgba(212,175,55,0.2)' }}>
            <div className="flex items-start gap-2">
              <MapPin size={15} className="flex-shrink-0 mt-0.5" style={{ color: '#D4AF37' }} />
              <span><strong>Showroom</strong><br />Main Road, Kothur, Hyderabad</span>
            </div>
            <div className="flex items-start gap-2">
              <Sparkles size={15} className="flex-shrink-0 mt-0.5" style={{ color: '#D4AF37' }} />
              <span><strong>Collections</strong><br />Sarees, Suits, Lehengas, Kurtis &amp; More</span>
            </div>
            <div className="flex items-start gap-2">
              <Phone size={15} className="flex-shrink-0 mt-0.5" style={{ color: '#D4AF37' }} />
              <span><strong>Customer Care</strong><br />9010235773</span>
            </div>
          </div>
        </div>

        {/* Right Login Form */}
        <div className="lg:col-span-5 p-6 sm:p-8 md:p-10 flex flex-col justify-center" style={{ background: '#FAF7F0' }}>
          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-[#EFE6D5]" style={{ color: '#6B1A1A' }}>
              <ShieldCheck size={13} style={{ color: '#B8960C' }} /> Secure ERP Portal
            </div>
            <h1 className="text-2xl font-extrabold mt-2.5" style={{ color: '#6B1A1A' }}>
              {mode === 'register' ? (hasUsers === false ? 'Create Owner Account' : 'Create Staff Account') : 'Welcome Back'}
            </h1>
            <p className="text-xs text-stone-500 mt-1">
              {hasUsers === false && mode === 'register'
                ? 'First-time setup: create your KHUSHI SAREES owner login to begin.'
                : 'Sign in to access AI POS billing, barcodes, stock, cash/bank tally & accounting.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl text-xs font-medium text-red-700 bg-red-50 border border-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label>Full Name</label>
                <div className="relative">
                  <User size={15} className="absolute left-3 top-3 text-stone-400" />
                  <input
                    type="text"
                    value={name}
                    onFocus={ensureMusicStarts}
                    onChange={e => setName(e.target.value)}
                    required
                    placeholder="Khushi Sarees Owner"
                    className="pl-9 rounded-xl"
                  />
                </div>
              </div>
            )}

            <div>
              <label>Email Address</label>
              <div className="relative">
                <Mail size={15} className="absolute left-3 top-3 text-stone-400" />
                <input
                  type="email"
                  value={email}
                  onFocus={ensureMusicStarts}
                  onChange={e => setEmail(e.target.value)}
                  required
                  placeholder="owner@khushisarees.com"
                  className="pl-9 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label>Password</label>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-3 text-stone-400" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  minLength={4}
                  placeholder="••••••••"
                  className="pl-9 pr-10 rounded-xl"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(v => !v)}
                  className="absolute right-3 top-2.5 text-stone-400 hover:text-stone-700"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 shadow-md"
              style={{ width: '100%' }}
            >
              {loading ? 'Signing in…' : mode === 'register' ? 'Create Account & Enter ERP' : 'Sign In to KHUSHI SAREES'}
              {!loading && <ArrowRight size={16} />}
            </button>
          </form>

          <div className="mt-5 text-center text-xs text-stone-500">
            {mode === 'login' ? (
              <button
                type="button"
                onClick={() => { setMode('register'); setError('') }}
                className="hover:underline font-medium"
                style={{ color: '#6B1A1A' }}
              >
                Create a new staff / owner account
              </button>
            ) : hasUsers ? (
              <button
                type="button"
                onClick={() => { setMode('login'); setError('') }}
                className="hover:underline font-medium"
                style={{ color: '#6B1A1A' }}
              >
                Already have an account? Sign In
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
