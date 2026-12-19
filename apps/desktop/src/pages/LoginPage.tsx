import React, { useState } from 'react'
import {
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  User,
  Sparkles,
  Eye,
  EyeOff,
  Store,
  Terminal,
  CheckCircle2,
} from 'lucide-react'
import logoImg from '../assets/alan-logo-white.png'
import clothesRackImg from '../assets/sidebar-clothes.png'
import { useAuthStore } from '../stores/authStore'
import { PremiumButton } from '../components/ui/PremiumButton'
import { toast } from 'sonner'

export const LoginPage: React.FC = () => {
  const { loginWithCredentials, loginWithGoogle, cancelGoogleLogin } = useAuthStore()

  const [email, setEmail] = useState('admin@alanmenswear.com')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [selectedRole, setSelectedRole] = useState<'Admin' | 'Cashier 1' | 'Cashier 2'>('Admin')
  const [isLoading, setIsLoading] = useState(false)
  const [isGoogleWaiting, setIsGoogleWaiting] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    try {
      const res = await loginWithCredentials(email, selectedRole, password)
      if (res.success) {
        if (res.offline) {
          toast.warning(`Signed in as ${selectedRole} in Offline Mode (server unavailable)`)
        } else {
          toast.success(`Signed in securely as ${selectedRole}`)
        }
      } else {
        toast.error(res.error || 'Authentication failed')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleGoogleSignIn = async () => {
    setIsGoogleWaiting(true)
    try {
      const res = await loginWithGoogle()
      if (res.success) {
        toast.success('Welcome back! Signed in with Google.')
      } else if (res.error) {
        toast.error(res.error)
      }
    } catch (e: any) {
      toast.error(e?.message || 'Google authentication error')
    } finally {
      setIsGoogleWaiting(false)
    }
  }

  const handleCancelGoogle = async () => {
    await cancelGoogleLogin()
    setIsGoogleWaiting(false)
    toast.info('Google sign-in cancelled.')
  }

  const selectDemoAccount = (role: 'Admin' | 'Cashier 1' | 'Cashier 2', mail: string) => {
    setSelectedRole(role)
    setEmail(mail)
  }

  return (
    <div className="min-h-screen w-screen flex items-center justify-center bg-[#0D1117] select-none relative overflow-hidden p-4 sm:p-8">
      {/* Background Ambient Radial Highlights */}
      <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-[#C9A45A]/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-white/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Main Luxury Split Panel Container */}
      <div className="w-full max-w-4xl h-[620px] bg-white rounded-3xl shadow-2xl border border-[#26303D] overflow-hidden flex flex-col md:flex-row relative z-10">
        {/* LEFT COLUMN: Alan Boutique Brand Showcase (Obsidian Charcoal) */}
        <div className="hidden md:flex md:w-[45%] bg-sidebar-gradient p-8 text-white flex-col justify-between relative overflow-hidden border-r border-[#1E2530]">
          {/* Subtle Radial Glow */}
          <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 bg-[radial-gradient(circle,rgba(201,164,90,0.22)_0%,transparent_70%)] pointer-events-none" />

          {/* Top Branding */}
          <div className="relative z-10 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#C9A45A]/15 border border-[#C9A45A]/40 flex items-center justify-center text-[#E5BB59]">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-[0.2em] uppercase text-white">
                ALAN
              </div>
              <div className="text-[10px] uppercase font-bold tracking-widest text-[#E5BB59]">
                Men's Wear Retail
              </div>
            </div>
          </div>

          {/* Centerpiece: White Alan Stag Logo & Boutique Tagline */}
          <div className="relative z-10 flex flex-col items-center text-center my-auto">
            <div className="relative w-32 h-32 mb-4 group cursor-pointer transition-transform duration-300 hover:scale-105">
              <img
                src={logoImg}
                alt="Alan Men's Wear Logo"
                className="w-full h-full object-contain drop-shadow-[0_8px_20px_rgba(0,0,0,0.8)]"
              />
            </div>
            <h2 className="text-xl font-black text-white tracking-wide">
              Tailored Style. Precision POS.
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-2 max-w-[260px] leading-relaxed">
              High-performance Windows Point of Sale and inventory terminal for Alan Men's Wear.
            </p>
          </div>

          {/* Bottom Apparel Graphic & Terminal Info */}
          <div className="relative z-10 border-t border-[#1E2530] pt-4">
            <div className="flex items-center justify-between text-[11px] text-[#8B949E] font-mono">
              <span className="flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5 text-[#C9A45A]" />
                <span>Station: Counter 01</span>
              </span>
              <span className="text-emerald-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>DB Online</span>
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Clean White Login Form */}
        <div className="flex-1 bg-white p-8 sm:p-10 flex flex-col justify-between overflow-y-auto">
          <div>
            {/* Header */}
            <div className="mb-6">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#A77B31] block mb-1">
                Alan Store Terminal Sign-In
              </span>
              <h2 className="text-2xl font-black text-[#111827] tracking-tight">
                Welcome Back
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Select your staff profile or enter store credentials
              </p>
            </div>

            {/* Quick Demo Role Selector Pills */}
            <div className="mb-5">
              <label className="text-[11px] font-bold text-slate-700 block mb-1.5">
                Quick Role Selection:
              </label>
              <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => selectDemoAccount('Admin', 'admin@alanmenswear.com')}
                  className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    selectedRole === 'Admin'
                      ? 'bg-gold-gradient text-[#0D1117] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  👑 Admin
                </button>
                <button
                  type="button"
                  onClick={() => selectDemoAccount('Cashier 1', 'cashier1@alanmenswear.com')}
                  className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    selectedRole === 'Cashier 1'
                      ? 'bg-gold-gradient text-[#0D1117] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  Cashier 1
                </button>
                <button
                  type="button"
                  onClick={() => selectDemoAccount('Cashier 2', 'cashier2@alanmenswear.com')}
                  className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    selectedRole === 'Cashier 2'
                      ? 'bg-gold-gradient text-[#0D1117] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  Cashier 2
                </button>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Email */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  Staff Email Address
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. admin@alanmenswear.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800 input-focus-glow transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 block">
                    Access PIN / Password
                  </label>
                  <a
                    href="#forgot"
                    onClick={(e) => {
                      e.preventDefault()
                      alert('To reset password, contact Store Manager or use Demo accounts.')
                    }}
                    className="text-[11px] font-semibold text-[#12833C] hover:underline cursor-pointer"
                  >
                    Forgot PIN?
                  </a>
                </div>
                <div className="relative">
                  <Lock className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter PIN or password..."
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800 input-focus-glow transition-all font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 transition"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Remember Me */}
              <div className="flex items-center justify-between pt-1 text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-slate-600 font-medium">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded text-[#12833C] focus:ring-[#12833C] h-4 w-4"
                  />
                  <span>Keep session active on this terminal</span>
                </label>
              </div>

              {/* Submit Button */}
              <PremiumButton
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isLoading}
                className="w-full mt-2"
                icon={<ArrowRight className="h-4 w-4" />}
              >
                Sign In as {selectedRole}
              </PremiumButton>
            </form>

            {/* Google OAuth Alternative */}
            <div className="mt-4 pt-4 border-t border-slate-200">
              {isGoogleWaiting ? (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col gap-2 shadow-2xs">
                  <div className="flex items-center gap-3">
                    <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin shrink-0" />
                    <div className="text-left flex-1 min-w-0">
                      <p className="text-xs font-bold text-emerald-950">Waiting for Google sign-in...</p>
                      <p className="text-[11px] text-emerald-700">Please complete authentication in your browser.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelGoogle}
                    className="self-end text-[11px] font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-md transition cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isLoading}
                  className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 shadow-2xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>Sign in with Google Workspace</span>
                </button>
              )}
            </div>
          </div>

          {/* Footer note */}
          <div className="text-center text-[10px] text-slate-400 pt-3">
            Alan Men's Wear POS • Flagship Edition • Windows 10/11
          </div>
        </div>
      </div>
    </div>
  )
}
