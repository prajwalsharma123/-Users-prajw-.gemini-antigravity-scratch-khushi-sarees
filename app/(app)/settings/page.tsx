'use client'
import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'

export default function SettingsPage() {
  const [form, setForm] = useState({
    name: 'KHUSHI SAREES',
    address: 'Main Road, Kothur',
    city: 'Hyderabad',
    state: 'Telangana',
    pincode: '509228',
    phone: '9010235773',
    email: '',
    gstin: '',
    services: 'Silk, Banarasi, Kanjivaram & Designer Sarees, Dresses, Kurtis, Leggings, Pants & T-Shirts',
    motto: 'We Are Always Here For You — Quality Fashion & Trusted Value',
    financial_year_start: '2024-04-01',
    currency: 'INR',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')

  useEffect(() => {
    fetch('/api/settings')
      .then(r => r.json())
      .then(d => {
        if (d && d.name) setForm(prev => ({ ...prev, ...d }))
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setSavedMsg('')
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    setSaving(false)
    if (res.ok) setSavedMsg('Business settings updated successfully!')
  }

  if (loading) return <div className="p-8 text-center text-stone-400">Loading settings…</div>

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>Business Settings</h1>
        <p className="text-sm text-stone-500 mt-0.5">Configure shop branding, Main Road Kothur Hyderabad address, motto &amp; services (embedded in every QR code &amp; invoice)</p>
      </div>

      {savedMsg && <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm">{savedMsg}</div>}

      <form onSubmit={handleSubmit} className="card p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label>Shop / Business Name *</label><input required value={form.name || ''} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
          <div><label>GSTIN</label><input value={form.gstin || ''} onChange={e => setForm({ ...form, gstin: e.target.value })} placeholder="27AAAAA0000A1Z5" /></div>
          <div><label>Phone Number</label><input value={form.phone || ''} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label>Email</label><input type="email" value={form.email || ''} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
        </div>

        <div><label>Shop Address (Shown in QR &amp; Invoices)</label><input value={form.address || ''} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="Main Road, Kothur" /></div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div><label>City</label><input value={form.city || ''} onChange={e => setForm({ ...form, city: e.target.value })} placeholder="Hyderabad" /></div>
          <div><label>State</label><input value={form.state || ''} onChange={e => setForm({ ...form, state: e.target.value })} placeholder="Telangana" /></div>
          <div><label>Pincode</label><input value={form.pincode || ''} onChange={e => setForm({ ...form, pincode: e.target.value })} /></div>
        </div>

        <div>
          <label>Our Motto (Shown when customers scan QR)</label>
          <input value={form.motto || ''} onChange={e => setForm({ ...form, motto: e.target.value })} />
        </div>

        <div>
          <label>Services / Products We Sell (Shown when customers scan QR)</label>
          <textarea rows={2} value={form.services || ''} onChange={e => setForm({ ...form, services: e.target.value })} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label>Financial Year Start</label><input type="date" value={form.financial_year_start || '2024-04-01'} onChange={e => setForm({ ...form, financial_year_start: e.target.value })} /></div>
          <div><label>Currency</label><input value={form.currency || 'INR'} onChange={e => setForm({ ...form, currency: e.target.value })} /></div>
        </div>

        <div className="pt-3 border-t flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
            <Save size={16} /> {saving ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  )
}
