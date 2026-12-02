/**
 * Email Settings Admin Component
 * 
 * This component allows admins to manage email configurations directly from the dashboard.
 * Supports Gmail (OAuth) and SMTP email providers.
 * 
 * File: restaurant-admin/frontend/src/pages/settings/EmailSettings.tsx (or .jsx)
 */

import React, { useState, useEffect } from 'react'
import axios from 'axios'

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api'

export const EmailSettings = () => {
  const [configurations, setConfigurations] = useState([])
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('list')
  const [formData, setFormData] = useState({
    name: '',
    type: 'gmail', // 'gmail' or 'smtp'
    display_name: '',
    email: '',
    smtp_host: '',
    smtp_port: 587,
    smtp_secure: true,
    username: '',
    password: '',
    gmail_access_token: '',
    gmail_refresh_token: '',
    reply_to: '',
    bcc_emails: '',
    rate_limit: 100,
    rate_limit_window: 3600
  })

  // Load all configurations
  useEffect(() => {
    fetchConfigurations()
  }, [])

  const fetchConfigurations = async () => {
    try {
      setLoading(true)
      const response = await axios.get(`${API_URL}/email/configurations`)
      setConfigurations(response.data.data || [])
    } catch (error) {
      console.error('Failed to load configurations:', error)
      alert('Failed to load email configurations')
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      setLoading(true)
      
      await axios.post(`${API_URL}/email/configurations`, formData)
      
      alert('✅ Email configuration created successfully!')
      setFormData({
        name: '',
        type: 'gmail',
        display_name: '',
        email: '',
        smtp_host: '',
        smtp_port: 587,
        smtp_secure: true,
        username: '',
        password: '',
        gmail_access_token: '',
        gmail_refresh_token: '',
        reply_to: '',
        bcc_emails: '',
        rate_limit: 100,
        rate_limit_window: 3600
      })
      setActiveTab('list')
      fetchConfigurations()
    } catch (error) {
      console.error('Failed to create configuration:', error)
      alert('❌ Failed to create configuration: ' + error.response?.data?.message)
    } finally {
      setLoading(false)
    }
  }

  const handleActivate = async (id) => {
    try {
      setLoading(true)
      await axios.post(`${API_URL}/email/configurations/${id}/activate`)
      alert('✅ Configuration activated!')
      fetchConfigurations()
    } catch (error) {
      alert('❌ Failed to activate: ' + error.response?.data?.message)
    } finally {
      setLoading(false)
    }
  }

  const handleTest = async (id) => {
    const testEmail = prompt('Enter your email to test:')
    if (!testEmail) return

    try {
      setLoading(true)
      await axios.post(`${API_URL}/email/configurations/${id}/test`, {
        recipientEmail: testEmail
      })
      alert('✅ Test email sent! Check your inbox.')
    } catch (error) {
      alert('❌ Failed to send test email: ' + error.response?.data?.message)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this configuration?')) return

    try {
      setLoading(true)
      await axios.delete(`${API_URL}/email/configurations/${id}`)
      alert('✅ Configuration deleted!')
      fetchConfigurations()
    } catch (error) {
      alert('❌ Failed to delete: ' + error.response?.data?.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ padding: '20px' }}>
      <h1>📧 Email Configuration</h1>

      <div style={{ marginBottom: '20px' }}>
        <button
          onClick={() => setActiveTab('list')}
          style={{
            padding: '8px 16px',
            marginRight: '10px',
            backgroundColor: activeTab === 'list' ? '#007bff' : '#e9ecef',
            color: activeTab === 'list' ? 'white' : 'black',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          📋 Configurations
        </button>
        <button
          onClick={() => setActiveTab('add')}
          style={{
            padding: '8px 16px',
            backgroundColor: activeTab === 'add' ? '#007bff' : '#e9ecef',
            color: activeTab === 'add' ? 'white' : 'black',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          ➕ Add New
        </button>
      </div>

      {/* Configurations List */}
      {activeTab === 'list' && (
        <div>
          {loading ? (
            <p>Loading...</p>
          ) : configurations.length === 0 ? (
            <p style={{ color: '#666' }}>No configurations yet. Create one to get started!</p>
          ) : (
            <div>
              {configurations.map(config => (
                <div
                  key={config.id}
                  style={{
                    border: '1px solid #ddd',
                    borderRadius: '8px',
                    padding: '15px',
                    marginBottom: '15px',
                    backgroundColor: config.is_active ? '#f0f7ff' : '#fff'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h3 style={{ margin: '0 0 5px 0' }}>
                        {config.name}
                        {config.is_active && <span style={{ marginLeft: '10px', color: 'green', fontSize: '12px' }}>● ACTIVE</span>}
                      </h3>
                      <p style={{ margin: '5px 0', fontSize: '14px', color: '#666' }}>
                        Type: <strong>{config.type}</strong> | Email: <strong>{config.email}</strong>
                      </p>
                      {config.last_tested_at && (
                        <p style={{ margin: '5px 0', fontSize: '12px', color: '#999' }}>
                          Last tested: {new Date(config.last_tested_at).toLocaleString()}
                          {config.last_tested_success ? ' ✅' : ' ❌'}
                        </p>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      {!config.is_active && (
                        <button
                          onClick={() => handleActivate(config.id)}
                          style={{
                            padding: '6px 12px',
                            backgroundColor: '#28a745',
                            color: 'white',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontSize: '12px'
                          }}
                        >
                          Activate
                        </button>
                      )}
                      <button
                        onClick={() => handleTest(config.id)}
                        style={{
                          padding: '6px 12px',
                          backgroundColor: '#ffc107',
                          color: 'black',
                          border: 'none',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          fontSize: '12px'
                        }}
                      >
                        Test
                      </button>
                      <button
                        onClick={() => handleDelete(config.id)}
                        style={{
                          padding: '6px 12px',
                          backgroundColor: '#dc3545',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          fontSize: '12px'
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add Configuration Form */}
      {activeTab === 'add' && (
        <form onSubmit={handleSubmit} style={{ maxWidth: '600px' }}>
          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Configuration Name *</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="e.g., Company Gmail"
              required
              style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
            />
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Email Type *</label>
            <select
              name="type"
              value={formData.type}
              onChange={handleInputChange}
              style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
            >
              <option value="gmail">Gmail (OAuth2)</option>
              <option value="smtp">SMTP Email</option>
            </select>
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Display Name *</label>
            <input
              type="text"
              name="display_name"
              value={formData.display_name}
              onChange={handleInputChange}
              placeholder="e.g., Restaurant Orders"
              required
              style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
            />
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Email Address *</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              placeholder="e.g., orders@example.com"
              required
              style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
            />
          </div>

          {formData.type === 'gmail' ? (
            <>
              <div style={{ backgroundColor: '#e7f3ff', padding: '10px', borderRadius: '4px', marginBottom: '15px' }}>
                <p style={{ margin: '0', fontSize: '12px', color: '#004085' }}>
                  <strong>Gmail Setup:</strong> You need OAuth tokens from Google Cloud Console
                </p>
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Gmail Access Token *</label>
                <textarea
                  name="gmail_access_token"
                  value={formData.gmail_access_token}
                  onChange={handleInputChange}
                  placeholder="ya29.a0AfH6SMBx..."
                  required={formData.type === 'gmail'}
                  style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd', minHeight: '60px' }}
                />
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Gmail Refresh Token</label>
                <textarea
                  name="gmail_refresh_token"
                  value={formData.gmail_refresh_token}
                  onChange={handleInputChange}
                  placeholder="1//0gw..."
                  style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd', minHeight: '60px' }}
                />
              </div>
            </>
          ) : (
            <>
              <div style={{ backgroundColor: '#e7f3ff', padding: '10px', borderRadius: '4px', marginBottom: '15px' }}>
                <p style={{ margin: '0', fontSize: '12px', color: '#004085' }}>
                  <strong>SMTP Setup:</strong> Enter your email provider's SMTP details
                </p>
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>SMTP Host *</label>
                <input
                  type="text"
                  name="smtp_host"
                  value={formData.smtp_host}
                  onChange={handleInputChange}
                  placeholder="e.g., smtp.gmail.com or mail.yourdomain.com"
                  required={formData.type === 'smtp'}
                  style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
                />
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>SMTP Port *</label>
                <input
                  type="number"
                  name="smtp_port"
                  value={formData.smtp_port}
                  onChange={handleInputChange}
                  placeholder="587 or 465"
                  required={formData.type === 'smtp'}
                  style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
                />
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'flex', alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    name="smtp_secure"
                    checked={formData.smtp_secure}
                    onChange={handleInputChange}
                    style={{ marginRight: '8px' }}
                  />
                  <span>Use SSL/TLS (Secure)</span>
                </label>
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Username/Email *</label>
                <input
                  type="text"
                  name="username"
                  value={formData.username}
                  onChange={handleInputChange}
                  placeholder="Your SMTP username or email"
                  required={formData.type === 'smtp'}
                  style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
                />
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Password *</label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder="Your SMTP password"
                  required={formData.type === 'smtp'}
                  style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
                />
              </div>
            </>
          )}

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Reply-To Email</label>
            <input
              type="email"
              name="reply_to"
              value={formData.reply_to}
              onChange={handleInputChange}
              placeholder="e.g., support@example.com"
              style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
            />
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>BCC Emails (comma-separated)</label>
            <input
              type="text"
              name="bcc_emails"
              value={formData.bcc_emails}
              onChange={handleInputChange}
              placeholder="e.g., admin@example.com,log@example.com"
              style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
            />
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Rate Limit (emails per window)</label>
            <input
              type="number"
              name="rate_limit"
              value={formData.rate_limit}
              onChange={handleInputChange}
              placeholder="100"
              style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
            />
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Rate Limit Window (seconds)</label>
            <input
              type="number"
              name="rate_limit_window"
              value={formData.rate_limit_window}
              onChange={handleInputChange}
              placeholder="3600 (1 hour)"
              style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '10px',
              backgroundColor: '#007bff',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: loading ? 'not-allowed' : 'pointer',
              fontSize: '16px',
              fontWeight: 'bold',
              opacity: loading ? 0.6 : 1
            }}
          >
            {loading ? 'Creating...' : '✅ Create Configuration'}
          </button>
        </form>
      )}
    </div>
  )
}

export default EmailSettings
