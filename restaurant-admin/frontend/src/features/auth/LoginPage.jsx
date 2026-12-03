import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import {
  UtensilsCrossed,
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
import { loginCredentials } from '@/mock/auth'
import { fetchPublicTrackingSettings, loginRequest, resolveMediaUrl } from '@/lib/api'
import { getDefaultPath, hasPermission, ROUTE_PERMISSIONS } from '@/lib/permissions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ThemeToggle } from '@/components/layout/ThemeToggle'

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
  const [email, setEmail] = useState('admin@restaurant.com')
  const [password, setPassword] = useState('admin123')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [branding, setBranding] = useState(null)
  const [logoFailed, setLogoFailed] = useState(false)

  const from = location.state?.from?.pathname || '/'
  const restaurantName = branding?.restaurantName?.trim() || 'Restaurant'
  const logoUrl = resolveMediaUrl(branding?.logoUrl?.trim() || '')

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

  const fillDemo = (cred) => {
    setEmail(cred.email)
    setPassword(cred.password)
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10">
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/0.5)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.5)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-primary/25 blur-3xl" />
        <div className="absolute -right-32 -bottom-32 h-96 w-96 rounded-full bg-orange-500/20 blur-3xl" />
      </div>

      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      <div className="relative z-10 w-full max-w-[26rem]">
        {/* Brand */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="relative mb-4">
            <div className="absolute inset-0 rounded-2xl bg-primary/40 blur-xl" />
            <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-orange-600 text-primary-foreground shadow-lg">
              {logoUrl && !logoFailed ? (
                <img src={logoUrl} alt={`${restaurantName} logo`} className="h-full w-full rounded-2xl object-contain p-1" onError={() => setLogoFailed(true)} />
              ) : (
                <UtensilsCrossed className="h-8 w-8" />
              )}
            </div>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{restaurantName} Admin</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Restaurant management portal
          </p>
        </div>

        {/* Form card */}
        <div className="rounded-3xl border bg-card/80 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-semibold">Welcome back</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Sign in to continue to your dashboard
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
                  placeholder="admin@restaurant.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="h-11 rounded-xl pl-10"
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
                  autoComplete="current-password"
                  className="h-11 rounded-xl pr-11 pl-10"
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
              className="group h-11 w-full rounded-xl text-sm font-semibold"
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

          {/* Demo accounts */}
          <div className="mt-6">
            <div className="mb-3 flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                Quick demo access
              </span>
              <div className="h-px flex-1 bg-border" />
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {loginCredentials.map((cred) => {
                const active = email === cred.email && password === cred.password
                return (
                  <button
                    key={cred.email}
                    type="button"
                    title={cred.email}
                    onClick={() => fillDemo(cred)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium capitalize transition-colors ${
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'bg-background hover:border-primary/50 hover:bg-muted'
                    }`}
                  >
                    {cred.role}
                  </button>
                )
              })}
            </div>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">
              Tap a role to fill its credentials
            </p>
          </div>
        </div>

        {/* Feature strip */}
        {/* <div className="mt-6 grid grid-cols-4 gap-2">
          {FEATURES.map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex flex-col items-center gap-1.5 rounded-2xl border bg-card/50 px-2 py-3 text-center backdrop-blur"
            >
              <Icon className="h-4 w-4 text-primary" />
              <span className="text-[10px] leading-tight font-medium text-muted-foreground">
                {label}
              </span>
            </div>
          ))}
        </div> */}
      </div>
    </div>
  )
}