/**
 * Admin Settings Page Component
 * 
 * Complete settings page with Integrations section for Email Configuration
 * Ready to integrate into your admin dashboard
 * 
 * File Location: restaurant-admin/frontend/src/pages/AdminSettings.jsx
 */

import React, { useState } from 'react'
import EmailSettings from './settings/EmailSettings'
import './AdminSettings.css'

const AdminSettings = () => {
  const [activeTab, setActiveTab] = useState('integrations')

  return (
    <div className="admin-settings-container">
      <div className="settings-header">
        <h1>⚙️ Admin Settings</h1>
        <p>Manage your Restaurant OMS configuration</p>
      </div>

      {/* Settings Navigation */}
      <div className="settings-nav">
        <div className="nav-tabs">
          <button
            className={`nav-tab ${activeTab === 'general' ? 'active' : ''}`}
            onClick={() => setActiveTab('general')}
          >
            <span className="icon">⚙️</span>
            <span className="label">General Settings</span>
          </button>

          <button
            className={`nav-tab ${activeTab === 'integrations' ? 'active' : ''}`}
            onClick={() => setActiveTab('integrations')}
          >
            <span className="icon">🔗</span>
            <span className="label">Integrations</span>
          </button>

          <button
            className={`nav-tab ${activeTab === 'email' ? 'active' : ''}`}
            onClick={() => setActiveTab('email')}
          >
            <span className="icon">📧</span>
            <span className="label">Email Configuration</span>
          </button>

          <button
            className={`nav-tab ${activeTab === 'security' ? 'active' : ''}`}
            onClick={() => setActiveTab('security')}
          >
            <span className="icon">🔐</span>
            <span className="label">Security</span>
          </button>
        </div>
      </div>

      {/* Settings Content */}
      <div className="settings-content">
        {/* General Settings Tab */}
        {activeTab === 'general' && (
          <div className="tab-content">
            <div className="content-header">
              <h2>General Settings</h2>
              <p>Configure basic restaurant settings</p>
            </div>

            <div className="settings-form">
              <div className="form-group">
                <label>Restaurant Name</label>
                <input
                  type="text"
                  placeholder="Enter restaurant name"
                  defaultValue="Restaurant OMS"
                />
              </div>

              <div className="form-group">
                <label>Restaurant Email</label>
                <input
                  type="email"
                  placeholder="contact@restaurant.com"
                />
              </div>

              <div className="form-group">
                <label>Currency</label>
                <select defaultValue="PKR">
                  <option value="PKR">PKR (Pakistani Rupee)</option>
                  <option value="USD">USD (US Dollar)</option>
                  <option value="EUR">EUR (Euro)</option>
                </select>
              </div>

              <div className="form-group">
                <label>Timezone</label>
                <select defaultValue="Asia/Karachi">
                  <option value="Asia/Karachi">Asia/Karachi</option>
                  <option value="Asia/Lahore">Asia/Lahore</option>
                  <option value="UTC">UTC</option>
                </select>
              </div>

              <button className="btn btn-primary">Save Changes</button>
            </div>
          </div>
        )}

        {/* Integrations Tab */}
        {activeTab === 'integrations' && (
          <div className="tab-content">
            <div className="content-header">
              <h2>Integrations</h2>
              <p>Connect external services to your restaurant</p>
            </div>

            <div className="integrations-grid">
              <div className="integration-card">
                <div className="integration-icon">📧</div>
                <div className="integration-info">
                  <h3>Email Configuration</h3>
                  <p>Setup Gmail, SMTP, or Karoo email</p>
                  <button
                    className="btn btn-secondary"
                    onClick={() => setActiveTab('email')}
                  >
                    Configure →
                  </button>
                </div>
              </div>

              <div className="integration-card">
                <div className="integration-icon">💳</div>
                <div className="integration-info">
                  <h3>Payment Gateway</h3>
                  <p>Connect Stripe, JazzCash, or PayPal</p>
                  <button className="btn btn-secondary" disabled>
                    Coming Soon
                  </button>
                </div>
              </div>

              <div className="integration-card">
                <div className="integration-icon">📍</div>
                <div className="integration-info">
                  <h3>Maps & Location</h3>
                  <p>Integrate Google Maps for delivery</p>
                  <button className="btn btn-secondary" disabled>
                    Coming Soon
                  </button>
                </div>
              </div>

              <div className="integration-card">
                <div className="integration-icon">📱</div>
                <div className="integration-info">
                  <h3>SMS Notifications</h3>
                  <p>Setup SMS alerts for orders</p>
                  <button className="btn btn-secondary" disabled>
                    Coming Soon
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Email Configuration Tab */}
        {activeTab === 'email' && (
          <div className="tab-content">
            <div className="content-header">
              <h2>📧 Email Configuration</h2>
              <p>Setup and manage your email providers</p>
            </div>

            <div className="email-settings-wrapper">
              <EmailSettings />
            </div>
          </div>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <div className="tab-content">
            <div className="content-header">
              <h2>Security Settings</h2>
              <p>Manage security and authentication</p>
            </div>

            <div className="settings-form">
              <div className="form-group">
                <label>Two-Factor Authentication</label>
                <div className="toggle-group">
                  <input type="checkbox" id="2fa" />
                  <label htmlFor="2fa" className="toggle-label">
                    Enable 2FA
                  </label>
                </div>
                <p className="help-text">
                  Require a second verification method for admin login
                </p>
              </div>

              <div className="form-group">
                <label>Session Timeout (minutes)</label>
                <input
                  type="number"
                  placeholder="30"
                  defaultValue="30"
                />
                <p className="help-text">
                  Admin session will expire after this duration of inactivity
                </p>
              </div>

              <div className="form-group">
                <label>IP Whitelist</label>
                <textarea
                  placeholder="192.168.1.1
10.0.0.1
203.123.45.67"
                />
                <p className="help-text">
                  Only allow admin access from these IP addresses (one per line)
                </p>
              </div>

              <button className="btn btn-primary">Save Security Settings</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default AdminSettings
