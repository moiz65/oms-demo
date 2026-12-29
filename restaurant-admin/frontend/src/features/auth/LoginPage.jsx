import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  ArrowRight,
  Loader2,
  ShoppingBag,
  BarChart3,
  Store,
  Users,
} from 'lucide-react'
import { useAppDispatch } from '@/store/hooks'
import { loginSuccess } from '@/store/slices/authSlice'
import { setSelectedBranchId } from '@/store/slices/branchesSlice'
import { fetchPublicTrackingSettings, loginRequest, resolveMediaUrl } from '@/lib/api'
import { getDefaultPath, hasPermission, ROUTE_PERMISSIONS } from '@/lib/permissions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ThemeToggle } from '@/components/layout/ThemeToggle'

// ✅ Apni image yahan import karein
import logoImage from '@/assets/logo.png'

const FEATURES = [
  { icon: ShoppingBag, label: 'Live orders' },
  { icon: Store, label: 'Multi-branch' },
  { icon: Users, label: 'Customers' },
  { icon: BarChart3, label: 'HQ reports' },
]

export default function LoginPage() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [branding, setBranding] = useState(null)

  const from = location.state?.from?.pathname || '/'
  const restaurantName = branding?.restaurantName?.trim() || 'Restaurant'
  const brandingLogo = resolveMediaUrl(branding?.logoUrl?.trim() || '')

  useEffect(() => {
    let active = true
    fetchPublicTrackingSettings()
      .then((settings) => {
        if (active) setBranding(settings)
      })
      .catch((error) => {
        if (active) console.error('Unable to load restaurant branding', error)
      })
    return () => { active = false }
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const { token, user } = await loginRequest(email, password)
      dispatch(loginSuccess({ token, user }))
      if (user.branchIds?.length === 1) {
        dispatch(setSelectedBranchId(user.branchIds[0]))
      }
      toast.success(`Welcome back, ${user.name}!`)
      const required =
        ROUTE_PERMISSIONS[from] ||
        Object.entries(ROUTE_PERMISSIONS)
          .filter(([route]) => route !== '/' && from.startsWith(`${route}/`))
          .sort((a, b) => b[0].length - a[0].length)[0]?.[1]
      const dest =
        from && from !== '/login' && (!required || hasPermission(user.permissions, required))
          ? from
          : getDefaultPath(user.permissions)
      navigate(dest, { replace: true })
    } catch {
      toast.error('Invalid email or password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10">
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/0.5)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.5)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-blue-500/50 blur-3xl" />
        <div className="absolute -right-32 -bottom-32 h-96 w-96 rounded-full bg-blue-500/50 blur-3xl" />
      </div>

      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      <div className="relative z-10 w-full max-w-[26rem]">
        {/* Brand */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="relative mb-4">
            <div className="absolute inset-0 rounded-2xl bg-primary/30 blur-xl" />
            <img
              src="https://psyche.digiouspos.com/wp-content/uploads/2026/12/qyXdTw.png"
              alt={`${restaurantName} logo`}
              className="relative h-20 w-20 rounded-2xl border border-border bg-card object-contain p-2 shadow-lg"
            />
          </div>
        </div>

        {/* ===== Form card wrapper with pulsing glow behind ===== */}
        <div className="relative">
          {/* Pulsing glow blobs behind the card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 -left-10 -z-10 h-72 w-72 rounded-full bg-[#349dff] opacity-50 blur-3xl animate-glow-pulse motion-reduce:animate-none"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-10 -z-10 h-72 w-72 rounded-full bg-[#5ab1ff] opacity-50 blur-3xl animate-glow-pulse [animation-delay:1000ms] motion-reduce:animate-none"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#8ac8ff] opacity-50 blur-3xl animate-glow-pulse [animation-delay:2000ms] motion-reduce:animate-none"
          />

          {/* Form card */}
          <div className="relative rounded-3xl border bg-card/80 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-semibold">Welcome Back 👋</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Enter your credentials to access your account
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="example@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="off"
                    className="h-11 rounded-xl pl-10 focus-visible:ring-blue-500/40"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    className="h-11 rounded-xl pr-11 pl-10 focus-visible:ring-blue-500/40"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="group h-11 w-full rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:ring-blue-500/50"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in
                    <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </Button>
            </form>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          © All rights reserved | Powered by <a href="https://digioussolutions.com" target="_blank" rel="noopener noreferrer"><span className="font-semibold text-foreground">Digious Solutions</span></a>
        </p>
      </div>
    </div>
  )
}