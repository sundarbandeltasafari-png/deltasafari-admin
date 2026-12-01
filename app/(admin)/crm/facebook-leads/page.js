'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import {
    getFacebookLeadSettingsUrl,
    updateFacebookLeadSettingsUrl,
    testFacebookConnectionUrl,
    subscribeFacebookPageUrl,
    getFacebookLeadFormsUrl,
    syncFacebookFormLeadsUrl,
    simulateFacebookLeadUrl,
    getFacebookLeadsLogUrl
} from '@/app/routes/whatsappRoutes';
import { axiosGet, axiosPost } from '@/libs/axiosHelper';
import { showMessage } from '@/libs/commonHelper';

export default function FacebookLeadsIntegrationPage() {
    const token = useSelector((state) => state.adminAuth?.token);

    const baseServerUrl = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3002/').replace(/\/+$/, '');
    const webhookUrl = `${baseServerUrl}/webhook/facebook-leads`;

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [testingConn, setTestingConn] = useState(false);
    const [subscribing, setSubscribing] = useState(false);
    const [loadingForms, setLoadingForms] = useState(false);
    const [syncingForm, setSyncingForm] = useState(false);
    const [simulating, setSimulating] = useState(false);
    const [showSetupGuide, setShowSetupGuide] = useState(false);

    const [settings, setSettings] = useState({
        is_enabled: 1,
        page_id: '',
        page_name: '',
        page_access_token: '',
        page_access_token_masked: '',
        has_page_access_token: false,
        app_secret: '',
        app_secret_masked: '',
        has_app_secret: false,
        verify_token: 'deltasafari_fb_leads_2026',
        graph_api_version: 'v21.0',
        default_lead_type: 'hot',
        auto_send_whatsapp: 1,
        whatsapp_welcome_mode: 'text',
        whatsapp_template_name: '',
        whatsapp_template_language: 'en_US',
        whatsapp_welcome_text: '',
        webhook_subscribed: 0,
        last_webhook_at: null
    });

    const [stats, setStats] = useState({
        total_leads: 0,
        processed_leads: 0,
        failed_leads: 0,
        whatsapp_welcomes_sent: 0,
        today_leads: 0
    });

    const [forms, setForms] = useState([]);
    const [selectedFormId, setSelectedFormId] = useState('');
    const [manualFormId, setManualFormId] = useState('');
    const [syncLimit, setSyncLimit] = useState(25);

    const [logs, setLogs] = useState([]);
    const [logSearch, setLogSearch] = useState('');
    const [loadingLogs, setLoadingLogs] = useState(false);

    const [simForm, setSimForm] = useState({
        full_name: 'Facebook Test Traveler',
        phone_number: '',
        email: '',
        destination: 'Sundarban 2N/3D Safari',
        travel_date: '',
        guests: '2',
        campaign_name: 'Sundarban Lead Gen Campaign',
        ad_name: 'Sundarban Boat Safari Ad'
    });

    const fetchSettings = async () => {
        if (!token) return;
        try {
            const res = await axiosGet(getFacebookLeadSettingsUrl, token);
            if (res?.status && res?.settings) {
                setSettings((prev) => ({
                    ...prev,
                    ...res.settings,
                    page_access_token: '',
                    app_secret: ''
                }));
                if (res.stats) setStats(res.stats);
            }
        } catch (err) {
            console.error('Error loading Facebook Lead settings:', err);
        }
    };

    const fetchLogs = async (searchVal = logSearch) => {
        if (!token) return;
        setLoadingLogs(true);
        try {
            const url = `${getFacebookLeadsLogUrl}?limit=30&search=${encodeURIComponent(searchVal || '')}`;
            const res = await axiosGet(url, token);
            if (res?.status) {
                setLogs(Array.isArray(res.logs) ? res.logs : []);
                if (res.stats) setStats(res.stats);
            }
        } catch (err) {
            console.error('Error loading Facebook lead logs:', err);
        } finally {
            setLoadingLogs(false);
        }
    };

    useEffect(() => {
        if (!token) return;
        setLoading(true);
        Promise.all([fetchSettings(), fetchLogs('')]).finally(() => setLoading(false));
    }, [token]);

    const handleCopy = (value, label) => {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard.writeText(value);
            showMessage(`${label} copied to clipboard!`, 'success');
        }
    };

    const handleSaveSettings = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await axiosPost(updateFacebookLeadSettingsUrl, settings, token);
            if (res?.status) {
                showMessage(res.msg || 'Settings saved!', 'success');
                if (res.settings) {
                    setSettings((prev) => ({
                        ...prev,
                        ...res.settings,
                        page_access_token: '',
                        app_secret: ''
                    }));
                }
            } else {
                showMessage(res?.msg || 'Failed to save settings.', 'error');
            }
        } catch (err) {
            showMessage(err?.message || 'Error saving settings.', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleTestConnection = async () => {
        setTestingConn(true);
        try {
            const res = await axiosPost(testFacebookConnectionUrl, {
                page_id: settings.page_id,
                page_access_token: settings.page_access_token,
                graph_api_version: settings.graph_api_version
            }, token);
            if (res?.status) {
                showMessage(res.msg || 'Meta Page connected!', 'success');
                if (res.page?.name) {
                    setSettings((prev) => ({ ...prev, page_name: res.page.name }));
                }
            } else {
                showMessage(res?.msg || 'Meta connection failed.', 'error');
            }
        } catch (err) {
            showMessage(err?.message || 'Meta connection test failed.', 'error');
        } finally {
            setTestingConn(false);
        }
    };

    const handleSubscribePage = async () => {
        setSubscribing(true);
        try {
            const res = await axiosPost(subscribeFacebookPageUrl, {}, token);
            if (res?.status) {
                showMessage(res.msg || 'Page subscribed to leadgen webhook!', 'success');
                setSettings((prev) => ({ ...prev, webhook_subscribed: 1 }));
            } else {
                showMessage(res?.msg || 'Subscription failed.', 'error');
            }
        } catch (err) {
            showMessage(err?.message || 'Error subscribing page.', 'error');
        } finally {
            setSubscribing(false);
        }
    };

    const handleLoadForms = async () => {
        setLoadingForms(true);
        try {
            const res = await axiosGet(getFacebookLeadFormsUrl, token);
            if (res?.status && Array.isArray(res.forms)) {
                setForms(res.forms);
                if (res.forms.length > 0 && !selectedFormId) {
                    setSelectedFormId(res.forms[0].id);
                }
                showMessage(`Loaded ${res.forms.length} Lead Form(s) from your Page.`, 'success');
            } else {
                showMessage(res?.msg || 'Could not load Lead Forms.', 'error');
            }
        } catch (err) {
            showMessage(err?.message || 'Error loading Lead Forms.', 'error');
        } finally {
            setLoadingForms(false);
        }
    };

    const handleSyncForm = async () => {
        const targetFormId = (selectedFormId || manualFormId || '').trim();
        if (!targetFormId) {
            showMessage('Please select a form or enter a Form ID.', 'error');
            return;
        }
        const matchedForm = forms.find((f) => f.id === targetFormId);
        setSyncingForm(true);
        try {
            const res = await axiosPost(syncFacebookFormLeadsUrl, {
                form_id: targetFormId,
                form_name: matchedForm?.name || null,
                limit: syncLimit
            }, token);
            if (res?.status) {
                showMessage(res.msg || 'Leads synced successfully!', 'success');
                fetchLogs();
            } else {
                showMessage(res?.msg || 'Failed to sync form leads.', 'error');
            }
        } catch (err) {
            showMessage(err?.message || 'Error syncing form leads.', 'error');
        } finally {
            setSyncingForm(false);
        }
    };

    const handleSimulateLead = async (e) => {
        e.preventDefault();
        if (!simForm.phone_number.trim()) {
            showMessage('Enter a phone number to simulate a Facebook lead.', 'error');
            return;
        }
        setSimulating(true);
        try {
            const res = await axiosPost(simulateFacebookLeadUrl, simForm, token);
            if (res?.status) {
                showMessage(res.msg || 'Test Facebook lead synced to CRM!', 'success');
                fetchLogs();
            } else {
                showMessage(res?.msg || 'Simulation failed.', 'error');
            }
        } catch (err) {
            showMessage(err?.message || 'Simulation error.', 'error');
        } finally {
            setSimulating(false);
        }
    };

    const formatDateTime = (ts) => {
        if (!ts) return '—';
        try {
            return new Date(ts).toLocaleString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: true
            });
        } catch (e) {
            return String(ts);
        }
    };

    if (loading) {
        return (
            <div className="container-xxl flex-grow-1 container-p-y text-center py-5">
                <div className="spinner-border text-primary" role="status"></div>
                <p className="text-muted mt-2">Loading Facebook Lead Ads integration...</p>
            </div>
        );
    }

    return (
        <div className="container-xxl flex-grow-1 container-p-y">
            {/* Header */}
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
                <div>
                    <div className="d-flex align-items-center gap-2 mb-1">
                        <span className="badge bg-primary bg-opacity-10 text-primary rounded-pill px-3 py-1 fw-semibold">
                            <i className="ri ri-facebook-circle-fill me-1"></i> Direct Meta Integration
                        </span>
                        {Number(settings.webhook_subscribed) === 1 && (
                            <span className="badge bg-success bg-opacity-10 text-success rounded-pill px-2.5 py-1 fw-semibold">
                                <i className="ri ri-checkbox-circle-fill me-1"></i> Page Subscribed
                            </span>
                        )}
                    </div>
                    <h4 className="fw-bold mb-1 text-dark">Facebook &amp; Instagram Lead Ads → CRM</h4>
                    <p className="text-muted small mb-0">
                        Automatically pull Meta Lead Ad submissions into Lead Follow-ups, assign to staff via round-robin, and send instant WhatsApp welcomes.
                    </p>
                </div>
                <div className="d-flex gap-2 flex-wrap">
                    <button
                        type="button"
                        className="btn btn-outline-primary rounded-pill px-3"
                        onClick={() => setShowSetupGuide((prev) => !prev)}
                    >
                        <i className="ri ri-book-open-line me-1"></i> {showSetupGuide ? 'Hide Setup Guide' : 'Meta Setup Guide'}
                    </button>
                    <Link href="/crm/followups" className="btn btn-primary rounded-pill px-3">
                        <i className="ri ri-calendar-check-line me-1"></i> View Lead Follow-ups
                    </Link>
                </div>
            </div>

            {/* Collapsible 5-Step Setup Guide */}
            {showSetupGuide && (
                <div className="card border-0 shadow-sm rounded-4 mb-4 bg-primary bg-opacity-10">
                    <div className="card-body p-4">
                        <h6 className="fw-bold text-primary mb-2">
                            <i className="ri ri-guide-line me-1"></i> 5-Step Meta Direct Lead Integration Checklist
                        </h6>
                        <ol className="small text-dark mb-0 ps-3 d-flex flex-column gap-1.5">
                            <li><strong>Meta Business Settings → System Users:</strong> Create/select an Admin System User, assign your Facebook Page &amp; Meta App, and generate a never-expiring token with <code>leads_retrieval</code>, <code>pages_show_list</code>, <code>pages_read_engagement</code>, and <code>pages_manage_metadata</code>.</li>
                            <li><strong>Meta Business Settings → Integrations → Leads Access:</strong> Grant CRM / Leads Access for your Facebook Page to both your Meta App and System User.</li>
                            <li><strong>Save Credentials Below:</strong> Paste your Facebook Page ID, System User Access Token, and App Secret below, then click <em>Save Settings</em> and <em>Test Connection</em>.</li>
                            <li><strong>Meta App Dashboard → Webhooks → Page:</strong> Set Callback URL to <code>{webhookUrl}</code> and Verify Token to <code>{settings.verify_token}</code>, then subscribe to the <code>leadgen</code> field.</li>
                            <li><strong>Click &ldquo;Subscribe Page to Webhook&rdquo; below:</strong> Links your Page to the webhook so real-time leads arrive instantly. Switch Meta App to <strong>Live</strong> mode and test with Meta&apos;s Lead Ads Testing Tool.</li>
                        </ol>
                    </div>
                </div>
            )}

            {/* Stats Row */}
            <div className="row g-3 mb-4">
                <div className="col-6 col-md-3">
                    <div className="card border-0 shadow-sm rounded-4 p-3 h-100">
                        <span className="text-muted small fw-semibold">Total Synced Leads</span>
                        <h3 className="fw-bold text-primary mb-0 mt-1">{stats.processed_leads}</h3>
                        <small className="text-muted">All-time from Meta</small>
                    </div>
                </div>
                <div className="col-6 col-md-3">
                    <div className="card border-0 shadow-sm rounded-4 p-3 h-100">
                        <span className="text-muted small fw-semibold">Today&apos;s FB Leads</span>
                        <h3 className="fw-bold text-danger mb-0 mt-1">{stats.today_leads}</h3>
                        <small className="text-muted">Added to Follow-ups</small>
                    </div>
                </div>
                <div className="col-6 col-md-3">
                    <div className="card border-0 shadow-sm rounded-4 p-3 h-100">
                        <span className="text-muted small fw-semibold">WhatsApp Welcomes</span>
                        <h3 className="fw-bold text-success mb-0 mt-1">{stats.whatsapp_welcomes_sent}</h3>
                        <small className="text-muted">Auto-messages sent</small>
                    </div>
                </div>
                <div className="col-6 col-md-3">
                    <div className="card border-0 shadow-sm rounded-4 p-3 h-100">
                        <span className="text-muted small fw-semibold">Last Lead Received</span>
                        <h6 className="fw-bold text-dark mb-0 mt-2">{formatDateTime(settings.last_webhook_at)}</h6>
                        <small className="text-muted">{settings.page_name || 'Not verified yet'}</small>
                    </div>
                </div>
            </div>

            {/* Webhook Endpoint Info Bar */}
            <div className="card border-0 shadow-sm rounded-4 mb-4">
                <div className="card-body p-3 p-md-4">
                    <div className="row g-3 align-items-center">
                        <div className="col-md-7">
                            <label className="form-label small fw-bold text-uppercase text-muted mb-1">
                                Meta Webhook Callback URL (Paste in Meta Developers → Webhooks → Page)
                            </label>
                            <div className="input-group">
                                <input type="text" className="form-control font-monospace small bg-light" value={webhookUrl} readOnly />
                                <button type="button" className="btn btn-outline-primary" onClick={() => handleCopy(webhookUrl, 'Webhook URL')}>
                                    <i className="ri ri-file-copy-line"></i> Copy
                                </button>
                            </div>
                        </div>
                        <div className="col-md-5">
                            <label className="form-label small fw-bold text-uppercase text-muted mb-1">
                                Webhook Verify Token
                            </label>
                            <div className="input-group">
                                <input type="text" className="form-control font-monospace small bg-light" value={settings.verify_token} readOnly />
                                <button type="button" className="btn btn-outline-secondary" onClick={() => handleCopy(settings.verify_token, 'Verify Token')}>
                                    <i className="ri ri-file-copy-line"></i> Copy
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="row g-4 mb-4">
                {/* Left Column: Credentials & Automation Settings */}
                <div className="col-lg-7">
                    <div className="card border-0 shadow-sm rounded-4 h-100">
                        <div className="card-header bg-transparent border-bottom py-3 d-flex justify-content-between align-items-center">
                            <h5 className="mb-0 fw-bold">
                                <i className="ri ri-settings-3-line text-primary me-1"></i> Meta Credentials &amp; Lead Automation
                            </h5>
                            <div className="form-check form-switch mb-0">
                                <input
                                    className="form-check-input"
                                    type="checkbox"
                                    id="fbEnableSwitch"
                                    checked={Number(settings.is_enabled) === 1}
                                    onChange={(e) => setSettings((prev) => ({ ...prev, is_enabled: e.target.checked ? 1 : 0 }))}
                                />
                                <label className="form-check-label small fw-semibold" htmlFor="fbEnableSwitch">
                                    {Number(settings.is_enabled) === 1 ? 'Active' : 'Paused'}
                                </label>
                            </div>
                        </div>

                        <form onSubmit={handleSaveSettings} className="card-body p-4">
                            <div className="row g-3">
                                <div className="col-md-6">
                                    <label className="form-label small fw-bold text-secondary">Facebook Page ID</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder="e.g. 104829384712345"
                                        value={settings.page_id}
                                        onChange={(e) => setSettings((prev) => ({ ...prev, page_id: e.target.value }))}
                                    />
                                </div>
                                <div className="col-md-6">
                                    <label className="form-label small fw-bold text-secondary">Graph API Version</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder="v21.0"
                                        value={settings.graph_api_version}
                                        onChange={(e) => setSettings((prev) => ({ ...prev, graph_api_version: e.target.value }))}
                                    />
                                </div>

                                <div className="col-12">
                                    <label className="form-label small fw-bold text-secondary d-flex justify-content-between">
                                        <span>System User / Page Access Token</span>
                                        {settings.has_page_access_token && (
                                            <span className="badge bg-label-success">Saved: {settings.page_access_token_masked}</span>
                                        )}
                                    </label>
                                    <textarea
                                        rows={2}
                                        className="form-control font-monospace small"
                                        placeholder={settings.has_page_access_token ? 'Leave blank to keep existing saved token, or paste a new one...' : 'Paste your never-expiring Meta System User / Page Access Token'}
                                        value={settings.page_access_token}
                                        onChange={(e) => setSettings((prev) => ({ ...prev, page_access_token: e.target.value }))}
                                    />
                                </div>

                                <div className="col-md-6">
                                    <label className="form-label small fw-bold text-secondary d-flex justify-content-between">
                                        <span>Meta App Secret</span>
                                        {settings.has_app_secret && (
                                            <span className="badge bg-label-info">Saved</span>
                                        )}
                                    </label>
                                    <input
                                        type="password"
                                        className="form-control"
                                        placeholder={settings.has_app_secret ? 'Saved (leave blank to keep)' : 'Optional (verifies webhook signature)'}
                                        value={settings.app_secret}
                                        onChange={(e) => setSettings((prev) => ({ ...prev, app_secret: e.target.value }))}
                                    />
                                </div>

                                <div className="col-md-6">
                                    <label className="form-label small fw-bold text-secondary">Webhook Verify Token</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        value={settings.verify_token}
                                        onChange={(e) => setSettings((prev) => ({ ...prev, verify_token: e.target.value }))}
                                    />
                                </div>

                                <hr className="my-2" />

                                <div className="col-md-6">
                                    <label className="form-label small fw-bold text-secondary">Default Lead Temperature in Follow-ups</label>
                                    <select
                                        className="form-select"
                                        value={settings.default_lead_type}
                                        onChange={(e) => setSettings((prev) => ({ ...prev, default_lead_type: e.target.value }))}
                                    >
                                        <option value="hot">🔥 Hot Lead (High Priority)</option>
                                        <option value="warm">☀️ Warm Lead</option>
                                        <option value="cold">❄️ Cold Lead</option>
                                    </select>
                                </div>

                                <div className="col-md-6 d-flex align-items-end">
                                    <div className="form-check form-switch p-2 border rounded-3 w-100 ps-5 bg-light">
                                        <input
                                            className="form-check-input"
                                            type="checkbox"
                                            id="autoWaSwitch"
                                            checked={Number(settings.auto_send_whatsapp) === 1}
                                            onChange={(e) => setSettings((prev) => ({ ...prev, auto_send_whatsapp: e.target.checked ? 1 : 0 }))}
                                        />
                                        <label className="form-check-label small fw-bold text-dark" htmlFor="autoWaSwitch">
                                            <i className="ri ri-whatsapp-fill text-success me-1"></i> Auto-Send WhatsApp Welcome
                                        </label>
                                    </div>
                                </div>

                                {Number(settings.auto_send_whatsapp) === 1 && (
                                    <>
                                        <div className="col-md-4">
                                            <label className="form-label small fw-bold text-secondary">WhatsApp Mode</label>
                                            <select
                                                className="form-select"
                                                value={settings.whatsapp_welcome_mode}
                                                onChange={(e) => setSettings((prev) => ({ ...prev, whatsapp_welcome_mode: e.target.value }))}
                                            >
                                                <option value="template">Meta Approved Template (Recommended)</option>
                                                <option value="text">Direct Text Message</option>
                                            </select>
                                        </div>

                                        {settings.whatsapp_welcome_mode === 'template' && (
                                            <>
                                                <div className="col-md-5">
                                                    <label className="form-label small fw-bold text-secondary">Approved Template Name</label>
                                                    <input
                                                        type="text"
                                                        className="form-control"
                                                        placeholder="e.g. fb_lead_welcome"
                                                        value={settings.whatsapp_template_name}
                                                        onChange={(e) => setSettings((prev) => ({ ...prev, whatsapp_template_name: e.target.value }))}
                                                    />
                                                </div>
                                                <div className="col-md-3">
                                                    <label className="form-label small fw-bold text-secondary">Language</label>
                                                    <input
                                                        type="text"
                                                        className="form-control"
                                                        placeholder="en_US"
                                                        value={settings.whatsapp_template_language}
                                                        onChange={(e) => setSettings((prev) => ({ ...prev, whatsapp_template_language: e.target.value }))}
                                                    />
                                                </div>
                                            </>
                                        )}

                                        <div className="col-12">
                                            <label className="form-label small fw-bold text-secondary">
                                                Welcome Message Text <span className="text-muted fw-normal">(Supports <code>{'{{name}}'}</code> and <code>{'{{destination}}'}</code>)</span>
                                            </label>
                                            <textarea
                                                rows={3}
                                                className="form-control small"
                                                value={settings.whatsapp_welcome_text}
                                                onChange={(e) => setSettings((prev) => ({ ...prev, whatsapp_welcome_text: e.target.value }))}
                                            />
                                        </div>
                                    </>
                                )}
                            </div>

                            <div className="d-flex flex-wrap gap-2 mt-4 pt-3 border-top">
                                <button type="submit" disabled={saving} className="btn btn-primary rounded-pill px-4">
                                    {saving ? 'Saving...' : 'Save Settings'}
                                </button>
                                <button type="button" disabled={testingConn} onClick={handleTestConnection} className="btn btn-outline-info rounded-pill px-3">
                                    <i className="ri ri-plug-line me-1"></i> {testingConn ? 'Testing...' : 'Test Connection'}
                                </button>
                                <button type="button" disabled={subscribing} onClick={handleSubscribePage} className="btn btn-outline-success rounded-pill px-3">
                                    <i className="ri ri-notification-3-line me-1"></i> {subscribing ? 'Subscribing...' : 'Subscribe Page to Webhook'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>

                {/* Right Column: Manual Form Sync & Test Simulator */}
                <div className="col-lg-5 d-flex flex-column gap-4">
                    {/* Pull / Backfill From Form */}
                    <div className="card border-0 shadow-sm rounded-4">
                        <div className="card-header bg-transparent border-bottom py-3 d-flex justify-content-between align-items-center">
                            <h6 className="mb-0 fw-bold">
                                <i className="ri ri-download-cloud-2-line text-primary me-1"></i> Pull Leads from Facebook Form
                            </h6>
                            <button type="button" disabled={loadingForms} onClick={handleLoadForms} className="btn btn-xs btn-outline-primary rounded-pill px-2.5">
                                {loadingForms ? 'Loading...' : 'Load Page Forms'}
                            </button>
                        </div>
                        <div className="card-body p-3">
                            {forms.length > 0 && (
                                <div className="mb-2">
                                    <label className="form-label small fw-semibold text-secondary">Select Lead Form</label>
                                    <select
                                        className="form-select form-select-sm"
                                        value={selectedFormId}
                                        onChange={(e) => setSelectedFormId(e.target.value)}
                                    >
                                        <option value="">-- Choose a form --</option>
                                        {forms.map((f) => (
                                            <option key={f.id} value={f.id}>
                                                {f.name} ({f.leads_count || 0} leads) — {f.status}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                            <div className="row g-2 align-items-end">
                                <div className="col-8">
                                    <label className="form-label small fw-semibold text-secondary">Or Enter Form ID Directly</label>
                                    <input
                                        type="text"
                                        className="form-control form-control-sm"
                                        placeholder="Meta Lead Form ID"
                                        value={manualFormId}
                                        onChange={(e) => setManualFormId(e.target.value)}
                                    />
                                </div>
                                <div className="col-4">
                                    <label className="form-label small fw-semibold text-secondary">Limit</label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={100}
                                        className="form-control form-control-sm"
                                        value={syncLimit}
                                        onChange={(e) => setSyncLimit(Number(e.target.value) || 25)}
                                    />
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={syncingForm}
                                onClick={handleSyncForm}
                                className="btn btn-sm btn-primary w-100 rounded-pill mt-3"
                            >
                                <i className="ri ri-refresh-line me-1"></i> {syncingForm ? 'Syncing Leads...' : 'Sync Recent Leads (No Duplicates)'}
                            </button>
                        </div>
                    </div>

                    {/* End-to-End Test Lead Simulator */}
                    <div className="card border-0 shadow-sm rounded-4">
                        <div className="card-header bg-transparent border-bottom py-3">
                            <h6 className="mb-0 fw-bold">
                                <i className="ri ri-flask-line text-warning me-1"></i> Test CRM Flow (Simulate Facebook Lead)
                            </h6>
                        </div>
                        <form onSubmit={handleSimulateLead} className="card-body p-3">
                            <div className="row g-2">
                                <div className="col-6">
                                    <input
                                        type="text"
                                        className="form-control form-control-sm"
                                        placeholder="Full Name"
                                        value={simForm.full_name}
                                        onChange={(e) => setSimForm((p) => ({ ...p, full_name: e.target.value }))}
                                        required
                                    />
                                </div>
                                <div className="col-6">
                                    <input
                                        type="text"
                                        className="form-control form-control-sm"
                                        placeholder="Phone (10 digits) *"
                                        value={simForm.phone_number}
                                        onChange={(e) => setSimForm((p) => ({ ...p, phone_number: e.target.value }))}
                                        required
                                    />
                                </div>
                                <div className="col-6">
                                    <input
                                        type="text"
                                        className="form-control form-control-sm"
                                        placeholder="Destination / Package"
                                        value={simForm.destination}
                                        onChange={(e) => setSimForm((p) => ({ ...p, destination: e.target.value }))}
                                    />
                                </div>
                                <div className="col-6">
                                    <input
                                        type="date"
                                        className="form-control form-control-sm"
                                        value={simForm.travel_date}
                                        onChange={(e) => setSimForm((p) => ({ ...p, travel_date: e.target.value }))}
                                    />
                                </div>
                            </div>
                            <button type="submit" disabled={simulating} className="btn btn-sm btn-warning text-dark fw-semibold w-100 rounded-pill mt-3">
                                <i className="ri ri-send-plane-fill me-1"></i> {simulating ? 'Sending Test Lead...' : 'Send Test Lead to Follow-ups & WhatsApp'}
                            </button>
                        </form>
                    </div>
                </div>
            </div>

            {/* Synced Facebook Leads Log Table */}
            <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                <div className="card-header bg-transparent border-bottom py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
                    <h5 className="mb-0 fw-bold">
                        <i className="ri ri-list-check-2 text-primary me-1"></i> Incoming Facebook Leads Log
                    </h5>
                    <div className="d-flex gap-2">
                        <input
                            type="text"
                            className="form-control form-control-sm rounded-pill px-3"
                            placeholder="Search name, phone, campaign..."
                            value={logSearch}
                            onChange={(e) => setLogSearch(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') fetchLogs(e.target.value); }}
                        />
                        <button type="button" className="btn btn-sm btn-outline-secondary rounded-pill px-3" onClick={() => fetchLogs(logSearch)}>
                            <i className="ri ri-refresh-line"></i>
                        </button>
                    </div>
                </div>

                <div className="table-responsive">
                    {loadingLogs ? (
                        <div className="text-center py-4">
                            <div className="spinner-border spinner-border-sm text-primary"></div>
                        </div>
                    ) : logs.length === 0 ? (
                        <div className="text-center py-5 text-muted">
                            <i className="ri ri-facebook-circle-line fs-1 opacity-50 d-block mb-2"></i>
                            <p className="mb-0">No Facebook leads received yet. Configure Meta above or send a test lead.</p>
                        </div>
                    ) : (
                        <table className="table table-hover align-middle mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th className="ps-4">Lead &amp; Phone</th>
                                    <th>Campaign / Ad / Form</th>
                                    <th>CRM Status</th>
                                    <th>WhatsApp Welcome</th>
                                    <th>Assigned Staff</th>
                                    <th className="pe-4">Received At</th>
                                </tr>
                            </thead>
                            <tbody>
                                {logs.map((row) => (
                                    <tr key={row.id}>
                                        <td className="ps-4">
                                            <div className="fw-bold text-dark">{row.lead_name || 'Unknown'}</div>
                                            <small className="text-success font-monospace">{row.phone ? `+${row.phone}` : 'No phone'}</small>
                                            {row.email && <small className="text-muted d-block">{row.email}</small>}
                                        </td>
                                        <td>
                                            <div className="small fw-semibold text-dark">{row.campaign_name || row.form_name || 'Meta Lead Form'}</div>
                                            <small className="text-muted d-block">
                                                {row.ad_name ? `Ad: ${row.ad_name}` : `Lead ID: ${row.leadgen_id}`}
                                            </small>
                                        </td>
                                        <td>
                                            {row.status === 'processed' ? (
                                                <div className="d-flex flex-column align-items-start gap-1">
                                                    <span className="badge bg-label-success rounded-pill">Synced to CRM</span>
                                                    {row.current_lead_type && (
                                                        <span className={`badge rounded-pill ${row.current_lead_type === 'hot' ? 'bg-danger' : row.current_lead_type === 'warm' ? 'bg-warning text-dark' : 'bg-info'}`}>
                                                            {String(row.current_lead_type).toUpperCase()}
                                                        </span>
                                                    )}
                                                </div>
                                            ) : (
                                                <div>
                                                    <span className="badge bg-label-danger rounded-pill">{row.status}</span>
                                                    {row.error_message && <small className="text-danger d-block">{row.error_message}</small>}
                                                </div>
                                            )}
                                        </td>
                                        <td>
                                            {Number(row.whatsapp_sent) === 1 ? (
                                                <span className="badge bg-label-success rounded-pill">
                                                    <i className="ri ri-whatsapp-fill me-1"></i> Sent
                                                </span>
                                            ) : row.whatsapp_error ? (
                                                <span className="badge bg-label-warning rounded-pill" title={row.whatsapp_error}>
                                                    Not Sent
                                                </span>
                                            ) : (
                                                <span className="badge bg-label-secondary rounded-pill">Disabled</span>
                                            )}
                                        </td>
                                        <td>
                                            <span className="small fw-semibold">{row.assigned_user_name?.trim() || 'Unassigned'}</span>
                                        </td>
                                        <td className="pe-4">
                                            <small className="text-muted">{formatDateTime(row.created_at)}</small>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}
