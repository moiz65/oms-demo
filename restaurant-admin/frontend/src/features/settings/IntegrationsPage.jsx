import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { CheckCircle2, ExternalLink, Loader2, PlugZap, Trash2, Mail, Eye, EyeOff, AlertCircle, CheckCircle, TestTube, Plus, Pencil, Info } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useAppSelector } from '@/store/hooks'
import { selectAuth } from '@/store/selectors'
import { usePermission } from '@/hooks/usePermission'
import axios from 'axios'
import {
  connectMetaPixel,
  disconnectMetaPixel,
  fetchMetaPixelIntegration,
  setMetaPixelEnabled,
} from '@/lib/api'

const EMPTY_EMAIL_FORM = {
  name: '',
  type: 'smtp',
  display_name: '',
  email: '',
  smtp_host: '',
  smtp_port: 587,
  smtp_secure: true,
  username: '',
  password: '',
  reply_to: '',
  bcc_emails: '',
  rate_limit: 100,
  rate_limit_window: 3600
}

const GMAIL_DEFAULTS = { smtp_host: 'smtp.gmail.com', smtp_port: 587, smtp_secure: false }

const EMAIL_TYPE_LABELS = { smtp: 'SMTP', gmail: 'Gmail' }

function SecretField({ id, name, label, value, onChange, placeholder, disabled, required, visible, onToggle }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete="new-password"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  )
}

export default function IntegrationsPage() {
  const { token } = useAppSelector(selectAuth)
  const { canManage } = usePermission()
  const canEdit = canManage('settings')
  const [integration, setIntegration] = useState(null)
  const [pixelId, setPixelId] = useState('')
  const [accessToken, setAccessToken] = useState('')
  const [testEventCode, setTestEventCode] = useState('')
  const [testEventConfirmed, setTestEventConfirmed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Email Configuration States
  const [emailTab, setEmailTab] = useState('list')
  const [emailConfigs, setEmailConfigs] = useState([])
  const [emailLoading, setEmailLoading] = useState(false)
  const [showPassword, setShowPassword] = useState({})
  const [editingConfig, setEditingConfig] = useState(null)
  const [formData, setFormData] = useState(EMPTY_EMAIL_FORM)
  const isEditing = Boolean(editingConfig)

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

  useEffect(() => {
    let cancelled = false
    Promise.all([
      fetchMetaPixelIntegration(token).then((result) => {
        if (!cancelled) {
          setIntegration(result)
          setPixelId(result.pixelId || '')
        }
      }),
      fetchEmailConfigurations()
    ]).catch((error) => {
      if (!cancelled) toast.error(error.message || 'Failed to load integrations')
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [token])

  const fetchEmailConfigurations = async () => {
    try {
      setEmailLoading(true)
      const response = await axios.get(`${API_URL}/email/configurations`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      setEmailConfigs(response.data.data || [])
    } catch (error) {
      console.error('Failed to load email configurations:', error)
      toast.error('Failed to load email configurations')
    } finally {
      setEmailLoading(false)
    }
  }

  const handleConnect = async (event) => {
    event.preventDefault()
    if (!testEventConfirmed) {
      toast.error('Confirm the Meta test event before connecting')
      return
    }
    setSaving(true)
    try {
      const result = await connectMetaPixel(token, {
        pixelId,
        accessToken,
        testEventCode: testEventCode.trim(),
      })
      setIntegration(result)
      setPixelId(result.pixelId)
      setAccessToken('')
      setTestEventCode('')
      setTestEventConfirmed(false)
      toast.success('Meta Pixel verified and connected')
    } catch (error) {
      toast.error(error.message || 'Could not connect Meta Pixel')
    } finally {
      setSaving(false)
    }
  }

  const handleEnabledChange = async (enabled) => {
    setSaving(true)
    try {
      setIntegration(await setMetaPixelEnabled(token, enabled))
      toast.success(enabled ? 'Meta Pixel enabled' : 'Meta Pixel disabled')
    } catch (error) {
      toast.error(error.message || 'Could not update Meta Pixel')
    } finally {
      setSaving(false)
    }
  }

  const handleDisconnect = async () => {
    if (!window.confirm('Disconnect Meta Pixel and remove its saved access token?')) return
    setSaving(true)
    try {
      setIntegration(await disconnectMetaPixel(token))
      setPixelId('')
      setAccessToken('')
      toast.success('Meta Pixel disconnected')
    } catch (error) {
      toast.error(error.message || 'Could not disconnect Meta Pixel')
    } finally {
      setSaving(false)
    }
  }

  // Email Configuration Handlers
  const handleEmailInputChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const handleEmailTypeChange = (e) => {
    const type = e.target.value
    setFormData(prev => ({
      ...prev,
      type,
      ...(type === 'gmail' ? GMAIL_DEFAULTS : { smtp_host: '', smtp_port: 587, smtp_secure: true })
    }))
  }

  const resetEmailForm = () => {
    setFormData(EMPTY_EMAIL_FORM)
    setEditingConfig(null)
    setShowPassword({})
    setEmailTab('list')
  }

  const handleEmailEdit = (config) => {
    setEditingConfig(config)
    setFormData({
      ...EMPTY_EMAIL_FORM,
      name: config.name || '',
      type: config.type,
      display_name: config.display_name || '',
      email: config.email || '',
      smtp_host: config.smtp_host || '',
      smtp_port: config.smtp_port || 587,
      smtp_secure: Boolean(config.smtp_secure),
      username: config.username || '',
      reply_to: config.reply_to || '',
      bcc_emails: config.bcc_emails || '',
      rate_limit: config.rate_limit ?? 100,
      rate_limit_window: config.rate_limit_window ?? 3600
    })
    setShowPassword({})
    setEmailTab('add')
  }

  const handleEmailSubmit = async (e) => {
    e.preventDefault()
    const headers = { Authorization: `Bearer ${token}` }
    // Blank secrets are omitted so the stored values are kept when editing
    const payload = { ...formData }
    if (!payload.password) delete payload.password
    try {
      setEmailLoading(true)
      if (isEditing) {
        await axios.put(`${API_URL}/email/configurations/${editingConfig.id}`, payload, { headers })
        toast.success('Email configuration updated')
      } else {
        await axios.post(`${API_URL}/email/configurations`, payload, { headers })
        toast.success('Email configuration created')
      }
      resetEmailForm()
      fetchEmailConfigurations()
    } catch (error) {
      console.error('Failed to save configuration:', error)
      toast.error('Failed to save configuration: ' + (error.response?.data?.message || error.message))
    } finally {
      setEmailLoading(false)
    }
  }

  const handleEmailActivate = async (id) => {
    try {
      setEmailLoading(true)
      await axios.post(`${API_URL}/email/configurations/${id}/activate`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      })
      toast.success('Configuration activated!')
      fetchEmailConfigurations()
    } catch (error) {
      toast.error('Failed to activate: ' + error.response?.data?.message)
    } finally {
      setEmailLoading(false)
    }
  }

  const handleEmailTest = async (id) => {
    const testEmail = prompt('Enter your email to test:')
    if (!testEmail) return

    try {
      setEmailLoading(true)
      await axios.post(`${API_URL}/email/configurations/${id}/test`,
        { recipientEmail: testEmail },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      toast.success('Test email sent! Check your inbox.')
    } catch (error) {
      toast.error('Failed to send test email: ' + error.response?.data?.message)
    } finally {
      setEmailLoading(false)
    }
  }

  const handleEmailDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this configuration?')) return

    try {
      setEmailLoading(true)
      await axios.delete(`${API_URL}/email/configurations/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      toast.success('Configuration deleted!')
      fetchEmailConfigurations()
    } catch (error) {
      toast.error('Failed to delete: ' + error.response?.data?.message)
    } finally {
      setEmailLoading(false)
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
  }

  return (
    <div>
      <PageHeader
        title="Integration Settings"
        description="Connect third-party services used by your restaurant website and marketing"
      />
      <div className="flex gap-6">
        <Card className="max-w-3xl mb-6">
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <CardTitle className="flex items-center gap-2"><PlugZap className="h-5 w-5" /> Meta Pixel</CardTitle>
                <CardDescription>
                  Verify your Pixel ID and Conversions API token. The token is encrypted and never returned to the browser.
                </CardDescription>
              </div>
              {integration?.connected ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" /> Connected
                </span>
              ) : (
                <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">Not connected</span>
              )}
            </div>
          </CardHeader>
          <CardContent className="grid gap-6">
            <form onSubmit={handleConnect} className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="meta-pixel-id">Meta Pixel ID</Label>
                <Input
                  id="meta-pixel-id"
                  inputMode="numeric"
                  autoComplete="off"
                  value={pixelId}
                  onChange={(event) => setPixelId(event.target.value)}
                  placeholder="e.g. 123456789012345"
                  disabled={!canEdit || saving}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="meta-access-token">Conversions API access token</Label>
                <Input
                  id="meta-access-token"
                  type="password"
                  autoComplete="new-password"
                  value={accessToken}
                  onChange={(event) => setAccessToken(event.target.value)}
                  placeholder={integration?.tokenConfigured ? 'Saved securely — leave blank to keep current token' : 'Paste the token from Events Manager'}
                  disabled={!canEdit || saving}
                  required={!integration?.tokenConfigured || pixelId !== integration.pixelId}
                />
                <p className="text-xs text-muted-foreground">
                  Generate this in Meta Events Manager → your Pixel → Settings → Conversions API. The browser sends it only to the backend, which uses it for the test event.
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="meta-test-event-code">Test Event Code</Label>
                <Input
                  id="meta-test-event-code"
                  autoComplete="off"
                  value={testEventCode}
                  onChange={(event) => setTestEventCode(event.target.value)}
                  placeholder="Copy from Events Manager → Test Events"
                  disabled={!canEdit || saving}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Connecting sends a synthetic <code>MetaPixelConnectionTest</code> event using this code.
                  Meta says test-code events are not dropped and may be used for Ads measurement.
                </p>
              </div>
              <label className="flex items-start gap-2 text-sm">
                <Checkbox
                  checked={testEventConfirmed}
                  onCheckedChange={(checked) => setTestEventConfirmed(checked === true)}
                  disabled={!canEdit || saving}
                />
                <span>
                  I understand Meta may use this test event for Ads measurement. It includes a synthetic hashed email identifier; no real customer or visitor information is sent.
                </span>
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={!canEdit || saving || !testEventConfirmed}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}
                  Verify &amp; connect
                </Button>
                <a
                  href="https://business.facebook.com/events_manager"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                >
                  Open Events Manager <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </form>

            {integration?.connected ? (
              <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-5">
                <div>
                  <p className="font-medium">{integration.pixelName || 'Meta Pixel'} · {integration.pixelId}</p>
                  <p className="text-sm text-muted-foreground">Verified {integration.verifiedAt ? new Date(integration.verifiedAt).toLocaleString() : ''}</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="meta-enabled">Enabled</Label>
                    <Switch
                      id="meta-enabled"
                      checked={integration.enabled}
                      onCheckedChange={handleEnabledChange}
                      disabled={!canEdit || saving || !testEventConfirmed}
                    />
                  </div>
                  <Button type="button" variant="outline" onClick={handleDisconnect} disabled={!canEdit || saving}>
                    <Trash2 className="h-4 w-4" /> Disconnect
                  </Button>
                </div>
              </div>
            ) : null}
            <p className="text-xs text-muted-foreground">
              Before connecting, set <code>META_CREDENTIALS_ENCRYPTION_KEY</code> in the admin backend environment and run database migrations.
            </p>
            <div>
              <Button asChild variant="link" className="px-0">
                <Link to="/marketing/integrations">View enabled marketing integrations</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="max-w-3xl">
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <CardTitle className="flex items-center gap-2"><Mail className="h-5 w-5" /> Email Configuration</CardTitle>
                <CardDescription>
                  Manage SMTP and Gmail email configurations for sending transactional emails from your restaurant system.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid gap-6">
            {/* Email Tabs */}
            <div className="flex gap-2 border-b">
              <button
                type="button"
                onClick={resetEmailForm}
                className={`px-4 py-2 font-medium text-sm border-b-2 transition ${emailTab === 'list'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
              >
                <span className="flex items-center gap-2"><Mail className="h-4 w-4" /> Configurations</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingConfig(null)
                  setFormData(EMPTY_EMAIL_FORM)
                  setEmailTab('add')
                }}
                className={`px-4 py-2 font-medium text-sm border-b-2 transition ${emailTab === 'add'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
              >
                <span className="flex items-center gap-2">
                  {isEditing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  {isEditing ? 'Edit Configuration' : 'Add New'}
                </span>
              </button>
            </div>

            {/* Configurations List */}
            {emailTab === 'list' && (
              <div className="space-y-4">
                {emailLoading ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading...
                  </div>
                ) : emailConfigs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No configurations yet. Create one to get started!</p>
                ) : (
                  emailConfigs.map(config => (
                    <div
                      key={config.id}
                      className={`border rounded-lg p-4 ${config.is_active ? 'border-green-200 bg-green-50 dark:bg-green-950/20' : 'border-border bg-background'
                        }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-medium">{config.name}</h3>
                            {config.is_active && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/30 dark:text-green-200">
                                <CheckCircle2 className="h-3 w-3" /> ACTIVE
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">
                            <strong>{EMAIL_TYPE_LABELS[config.type] || config.type}</strong> • {config.email}
                          </p>
                          {config.last_tested_at && (
                            <p className="text-xs text-muted-foreground mt-2">
                              Last tested: {new Date(config.last_tested_at).toLocaleString()}
                              {config.last_tested_success ? (
                                <span className="inline-flex items-center gap-1 ml-2 text-green-600 dark:text-green-400">
                                  <CheckCircle className="h-3 w-3" /> Success
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 ml-2 text-red-600 dark:text-red-400">
                                  <AlertCircle className="h-3 w-3" /> Failed
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {!config.is_active && (
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => handleEmailActivate(config.id)}
                              disabled={!canEdit || emailLoading}
                            >
                              Activate
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEmailEdit(config)}
                            disabled={!canEdit || emailLoading}
                          >
                            <Pencil className="h-4 w-4 mr-1" /> Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEmailTest(config.id)}
                            disabled={!canEdit || emailLoading}
                          >
                            <TestTube className="h-4 w-4 mr-1" /> Test
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleEmailDelete(config.id)}
                            disabled={!canEdit || emailLoading}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Add Configuration Form */}
            {emailTab === 'add' && (
              <form onSubmit={handleEmailSubmit} className="space-y-4 max-w-2xl">
                <div className="grid gap-2">
                  <Label htmlFor="email-name">Configuration Name *</Label>
                  <Input
                    id="email-name"
                    name="name"
                    value={formData.name}
                    onChange={handleEmailInputChange}
                    placeholder="e.g., Company Gmail"
                    disabled={!canEdit || emailLoading}
                    required
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="email-type">Email Type *</Label>
                  <select
                    id="email-type"
                    name="type"
                    value={formData.type}
                    onChange={handleEmailTypeChange}
                    disabled={!canEdit || emailLoading || isEditing}
                    className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="smtp">SMTP Email</option>
                    <option value="gmail">Gmail</option>
                  </select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="email-display">Display Name *</Label>
                  <Input
                    id="email-display"
                    name="display_name"
                    value={formData.display_name}
                    onChange={handleEmailInputChange}
                    placeholder="e.g., Order Notifications"
                    disabled={!canEdit || emailLoading}
                    required
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="email-address">Email Address *</Label>
                  <Input
                    id="email-address"
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleEmailInputChange}
                    placeholder="sender@example.com"
                    disabled={!canEdit || emailLoading}
                    required
                  />
                </div>

                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="smtp-host">SMTP Host *</Label>
                      <Input
                        id="smtp-host"
                        name="smtp_host"
                        value={formData.smtp_host}
                        onChange={handleEmailInputChange}
                        placeholder="smtp.gmail.com"
                        disabled={!canEdit || emailLoading}
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="smtp-port">SMTP Port *</Label>
                      <Input
                        id="smtp-port"
                        name="smtp_port"
                        type="number"
                        value={formData.smtp_port}
                        onChange={handleEmailInputChange}
                        placeholder="587"
                        disabled={!canEdit || emailLoading}
                        required
                      />
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="smtp-username">{formData.type === 'gmail' ? 'Gmail Address *' : 'Username/Email *'}</Label>
                    <Input
                      id="smtp-username"
                      name="username"
                      value={formData.username}
                      onChange={handleEmailInputChange}
                      placeholder="your-email@gmail.com"
                      disabled={!canEdit || emailLoading}
                      required
                    />
                  </div>

                  <SecretField
                    id="smtp-password"
                    name="password"
                    label={`${formData.type === 'gmail' ? 'App Password' : 'Password/App Password'}${isEditing ? '' : ' *'}`}
                    value={formData.password}
                    onChange={handleEmailInputChange}
                    placeholder={isEditing && editingConfig.has_password ? 'Saved securely — leave blank to keep current password' : (formData.type === 'gmail' ? '16-character App Password' : 'Password')}
                    disabled={!canEdit || emailLoading}
                    required={!isEditing}
                    visible={showPassword.password}
                    onToggle={() => setShowPassword(prev => ({ ...prev, password: !prev.password }))}
                  />

                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="smtp-secure"
                      name="smtp_secure"
                      checked={formData.smtp_secure}
                      onCheckedChange={(checked) => setFormData(prev => ({ ...prev, smtp_secure: checked === true }))}
                      disabled={!canEdit || emailLoading}
                    />
                    <Label htmlFor="smtp-secure">Use secure connection (SSL/TLS, port 465). Leave off for port 587 (STARTTLS).</Label>
                  </div>
                  {formData.type === 'gmail' && (
                    <p className="text-xs text-muted-foreground">
                      Gmail needs 2-Step Verification and a Google App Password (Google Account → Security → App passwords). Your normal Gmail password will not work.
                    </p>
                  )}
                </>
                <div className="grid gap-2">
                  <Label htmlFor="email-reply">Reply-To Email (Optional)</Label>
                  <Input
                    id="email-reply"
                    name="reply_to"
                    type="email"
                    value={formData.reply_to}
                    onChange={handleEmailInputChange}
                    placeholder="support@example.com"
                    disabled={!canEdit || emailLoading}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="email-bcc">BCC Emails (Optional, comma-separated)</Label>
                  <Input
                    id="email-bcc"
                    name="bcc_emails"
                    value={formData.bcc_emails}
                    onChange={handleEmailInputChange}
                    placeholder="admin@example.com, manager@example.com"
                    disabled={!canEdit || emailLoading}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="rate-limit">Rate Limit (emails/window)</Label>
                    <Input
                      id="rate-limit"
                      name="rate_limit"
                      type="number"
                      value={formData.rate_limit}
                      onChange={handleEmailInputChange}
                      min="1"
                      disabled={!canEdit || emailLoading}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="rate-window">Rate Window (seconds)</Label>
                    <Input
                      id="rate-window"
                      name="rate_limit_window"
                      type="number"
                      value={formData.rate_limit_window}
                      onChange={handleEmailInputChange}
                      min="1"
                      disabled={!canEdit || emailLoading}
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <Button
                    type="submit"
                    disabled={!canEdit || emailLoading}
                    className="gap-2"
                  >
                    {emailLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Mail className="h-4 w-4" />
                        {isEditing ? 'Update Configuration' : 'Save Configuration'}
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={resetEmailForm}
                    disabled={emailLoading}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}

            <p className="flex items-start gap-2 text-xs text-muted-foreground border-t pt-4">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Configure your email provider first, then activate it to use it for all transactional emails in the system. At least one active configuration is required.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
