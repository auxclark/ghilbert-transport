import { useEffect, useState } from 'react';
import { api, assetUrl } from '../api';

const STATUS_OPTIONS = ['pending', 'confirmed', 'out_for_delivery', 'delivered', 'cancelled'];
const STATUS_LABELS = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
const STATUS_COLORS = {
  pending: '#b3821e',
  confirmed: '#1a5fb3',
  out_for_delivery: '#8a3fb3',
  delivered: '#1a7a3c',
  cancelled: '#b3261e',
};

const emptyRooster = { name: '', breed: '', ageMonths: '', price: '', cost: '', description: '', imageUrl: '', stock: 1 };
const emptyClient = {
  name: '', email: '', phone: '', address: '', imageUrl: '', roosterName: '', quantity: 1, amount: '',
  dateDone: '', estimatedDeparture: '', estimatedArrival: '', notes: '',
};
const emptyManualBooking = { roosterId: '', quantity: 1, deliveryAddress: '', preferredDate: '', notes: '' };

const money = (n) => `₱${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : '—');
const fmtDateTime = (d) => (d ? new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
const toInputDateTime = (d) => (d ? new Date(d).toISOString().slice(0, 16) : '');
const initials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';

function Modal({ onClose, children, width = 480 }) {
  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(20,18,14,0.45)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 100,
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{ width: '100%', maxWidth: width, maxHeight: '85vh', overflowY: 'auto', padding: 24, position: 'relative' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          style={{ position: 'absolute', top: 14, right: 14, background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: 'var(--color-ink-soft)' }}
          aria-label="Close"
        >
          ✕
        </button>
        {children}
      </div>
    </div>
  );
}

function Avatar({ src, name, size = 72 }) {
  return (
    <div
      style={{
        width: size, height: size, borderRadius: '50%', overflow: 'hidden', flexShrink: 0,
        background: 'linear-gradient(135deg, #f0e9d6, #e0d3a8)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        border: '1px solid var(--color-border, #e5e5e5)',
        fontWeight: 700, color: '#7a6a3f', fontSize: size / 2.6,
      }}
    >
      {src ? (
        <img src={assetUrl(src)} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        initials(name)
      )}
    </div>
  );
}

function StatusPill({ status, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        cursor: 'pointer', border: `1px solid ${STATUS_COLORS[status]}`, color: STATUS_COLORS[status],
        background: `${STATUS_COLORS[status]}14`, textTransform: 'capitalize', display: 'inline-flex',
        alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 999, fontSize: 13,
      }}
    >
      {STATUS_LABELS[status]} <span style={{ fontSize: 10 }}>▾</span>
    </button>
  );
}

function StatusModal({ current, onSelect, onClose }) {
  return (
    <Modal onClose={onClose} width={320}>
      <h3 style={{ marginBottom: 4 }}>Update status</h3>
      <p style={{ fontSize: 13, color: 'var(--color-ink-soft)', marginBottom: 16 }}>Choose the new booking status.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {STATUS_OPTIONS.map((s) => (
          <button
            key={s}
            onClick={() => onSelect(s)}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '10px 14px', borderRadius: 10, cursor: 'pointer', textAlign: 'left',
              border: s === current ? `1.5px solid ${STATUS_COLORS[s]}` : '1px solid var(--color-border, #e5e5e5)',
              background: s === current ? `${STATUS_COLORS[s]}14` : 'transparent',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 8, height: 8, borderRadius: 999, background: STATUS_COLORS[s] }} />
              {STATUS_LABELS[s]}
            </span>
            {s === current && <span style={{ fontSize: 12, color: STATUS_COLORS[s] }}>Current</span>}
          </button>
        ))}
      </div>
    </Modal>
  );
}

export default function Admin() {
  const [passcode, setPasscode] = useState('');
  const [authed, setAuthed] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [tab, setTab] = useState('dashboard');

  const [bookings, setBookings] = useState([]);
  const [roosters, setRoosters] = useState([]);
  const [summary, setSummary] = useState(null);
  const [clients, setClients] = useState([]);
  const [revenue, setRevenue] = useState(null);
  const [revenuePeriod, setRevenuePeriod] = useState('monthly');

  const [newRooster, setNewRooster] = useState(emptyRooster);
  const [error, setError] = useState('');
  const [uploadingNew, setUploadingNew] = useState(false);
  const [uploadingId, setUploadingId] = useState(null);

  const [clientSearch, setClientSearch] = useState('');
  const [newClient, setNewClient] = useState(emptyClient);
  const [editingClientId, setEditingClientId] = useState(null);
  const [uploadingClientPhoto, setUploadingClientPhoto] = useState(false);
  const [profileClient, setProfileClient] = useState(null);
  const [statusModalBooking, setStatusModalBooking] = useState(null);
  const [bookingModalClient, setBookingModalClient] = useState(null);
  const [manualBooking, setManualBooking] = useState(emptyManualBooking);

  async function handleLogin(ev) {
    ev.preventDefault();
    setLoginError('');
    try {
      await api.adminLogin(passcode);
      setAuthed(true);
    } catch (err) {
      setLoginError(err.message);
    }
  }

  async function loadData() {
    try {
      const [b, r, s, c] = await Promise.all([
        api.getAllBookings(passcode),
        api.getRoosters(true),
        api.getSummary(passcode),
        api.getClients(passcode),
      ]);
      setBookings(b);
      setRoosters(r);
      setSummary(s);
      setClients(c);
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadRevenue() {
    try {
      const rev = await api.getRevenue(passcode);
      setRevenue(rev);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    if (authed) {
      loadData();
      loadRevenue();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed]);

  async function handleStatusSelect(status) {
    if (!statusModalBooking) return;
    try {
      await api.updateBookingStatus(passcode, statusModalBooking._id, status);
      setStatusModalBooking(null);
      loadData();
      loadRevenue();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddRooster(ev) {
    ev.preventDefault();
    setError('');
    try {
      await api.createRooster(passcode, {
        ...newRooster,
        ageMonths: Number(newRooster.ageMonths),
        price: Number(newRooster.price),
        cost: Number(newRooster.cost || 0),
        stock: Number(newRooster.stock),
      });
      setNewRooster(emptyRooster);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleNewRoosterPhoto(ev) {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    setError('');
    setUploadingNew(true);
    try {
      const { url } = await api.uploadImage(passcode, file);
      setNewRooster((prev) => ({ ...prev, imageUrl: url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingNew(false);
    }
  }

  async function handleExistingRoosterPhoto(rooster, ev) {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    setError('');
    setUploadingId(rooster._id);
    try {
      const { url } = await api.uploadImage(passcode, file);
      await api.updateRooster(passcode, rooster._id, { imageUrl: url });
      loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingId(null);
    }
  }

  async function handleToggleAvailable(rooster) {
    try {
      await api.updateRooster(passcode, rooster._id, { available: !rooster.available });
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteRooster(id) {
    if (!confirm('Remove this rooster listing?')) return;
    try {
      await api.deleteRooster(passcode, id);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleNewClientPhoto(ev) {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    setError('');
    setUploadingClientPhoto(true);
    try {
      const { url } = await api.uploadImage(passcode, file);
      setNewClient((prev) => ({ ...prev, imageUrl: url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingClientPhoto(false);
    }
  }

  async function handleClientFormSubmit(ev) {
    ev.preventDefault();
    setError('');
    try {
      const payload = {
        ...newClient,
        quantity: Number(newClient.quantity || 0),
        amount: Number(newClient.amount || 0),
        dateDone: newClient.dateDone || null,
        estimatedDeparture: newClient.estimatedDeparture || null,
        estimatedArrival: newClient.estimatedArrival || null,
      };
      if (editingClientId) {
        await api.updateClient(passcode, editingClientId, payload);
      } else {
        await api.createClient(passcode, payload);
      }
      setNewClient(emptyClient);
      setEditingClientId(null);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEditClient(c) {
    setTab('clients');
    setEditingClientId(c._id);
    setNewClient({
      name: c.name || '',
      email: c.email || '',
      phone: c.phone || '',
      address: c.address || '',
      imageUrl: c.imageUrl || '',
      roosterName: c.roosterName || '',
      quantity: c.quantity ?? 1,
      amount: c.amount ?? '',
      dateDone: toInputDate(c.dateDone),
      estimatedDeparture: toInputDateTime(c.estimatedDeparture),
      estimatedArrival: toInputDateTime(c.estimatedArrival),
      notes: c.notes || '',
    });
    setProfileClient(null);
  }

  async function handleDeleteClient(id) {
    if (!confirm('Delete this client record? Their past bookings stay on file.')) return;
    try {
      await api.deleteClient(passcode, id);
      setProfileClient(null);
      if (editingClientId === id) {
        setEditingClientId(null);
        setNewClient(emptyClient);
      }
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  // Merge booking-derived clients (from summary) with manually stored client records, keyed by email.
  function buildDirectory() {
    const byEmail = new Map();
    (summary?.clients || []).forEach((sc) => {
      byEmail.set(sc.email, {
        email: sc.email, name: sc.name, phone: sc.phone,
        ordersCount: sc.ordersCount, totalSpent: sc.totalSpent, orders: sc.orders, stored: null,
      });
    });
    clients.forEach((c) => {
      const existing = byEmail.get(c.email);
      if (existing) {
        existing.stored = c;
        existing.name = existing.name || c.name;
        existing.phone = existing.phone || c.phone;
      } else {
        byEmail.set(c.email, {
          email: c.email, name: c.name, phone: c.phone,
          ordersCount: 0, totalSpent: 0, orders: [], stored: c,
        });
      }
    });
    return Array.from(byEmail.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  function openBookingModalForClient(entry) {
    setManualBooking({ ...emptyManualBooking, deliveryAddress: entry.stored?.address || '' });
    setBookingModalClient(entry);
  }

  async function handleManualBookingSubmit(ev) {
    ev.preventDefault();
    setError('');
    try {
      await api.createBooking({
        roosterId: manualBooking.roosterId,
        quantity: Number(manualBooking.quantity || 1),
        customerName: bookingModalClient.name,
        email: bookingModalClient.email,
        phone: bookingModalClient.phone,
        deliveryAddress: manualBooking.deliveryAddress,
        preferredDate: manualBooking.preferredDate,
        notes: manualBooking.notes,
        clientId: bookingModalClient.stored?._id,
      });
      setBookingModalClient(null);
      setProfileClient(null);
      loadData();
      loadRevenue();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!authed) {
    return (
      <div className="container" style={{ padding: '72px 24px', maxWidth: 400 }}>
        <span className="eyebrow">Admin</span>
        <h1 style={{ fontSize: 'clamp(24px, 4vw, 28px)', margin: '10px 0 20px' }}>Enter passcode</h1>
        {loginError && <p className="alert alert-error">{loginError}</p>}
        <form onSubmit={handleLogin} className="card" style={{ padding: 22 }}>
          <div className="field">
            <label htmlFor="passcode">Admin passcode</label>
            <input
              id="passcode"
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" style={{ width: '100%' }}>Unlock</button>
        </form>
      </div>
    );
  }

  const directory = buildDirectory();
  const filteredDirectory = clientSearch
    ? directory.filter((c) =>
        [c.name, c.email, c.phone].some((v) => (v || '').toLowerCase().includes(clientSearch.toLowerCase()))
      )
    : directory;

  return (
    <div className="container" style={{ padding: '48px 24px 80px' }}>
      <span className="eyebrow">Admin</span>
      <h1 style={{ fontSize: 'clamp(24px, 4vw, 30px)', margin: '10px 0 20px' }}>Manage the shop</h1>

      {error && <p className="alert alert-error">{error}</p>}

      <div style={{ display: 'flex', gap: 10, marginBottom: 28, flexWrap: 'wrap' }}>
        {[
          ['dashboard', 'Dashboard'],
          ['bookings', 'Bookings'],
          ['clients', 'Clients'],
          ['roosters', 'Roosters'],
        ].map(([key, label]) => (
          <button
            key={key}
            className="btn"
            style={{ background: tab === key ? 'var(--color-ink)' : 'transparent', color: tab === key ? 'var(--color-bg)' : 'var(--color-ink)', border: '1px solid var(--color-ink)' }}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'dashboard' && summary && (
        <div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 14,
              marginBottom: 28,
            }}
          >
            <div className="card" style={{ padding: 18 }}>
              <p style={{ fontSize: 12, color: 'var(--color-ink-soft)', marginBottom: 6 }}>Total orders</p>
              <p style={{ fontSize: 26, fontWeight: 700 }}>{summary.totalOrders}</p>
            </div>
            <div className="card" style={{ padding: 18 }}>
              <p style={{ fontSize: 12, color: 'var(--color-ink-soft)', marginBottom: 6 }}>Revenue</p>
              <p style={{ fontSize: 26, fontWeight: 700 }}>{money(summary.revenue)}</p>
            </div>
            <div className="card" style={{ padding: 18 }}>
              <p style={{ fontSize: 12, color: 'var(--color-ink-soft)', marginBottom: 6 }}>Cost</p>
              <p style={{ fontSize: 26, fontWeight: 700 }}>{money(summary.cost)}</p>
            </div>
            <div className="card" style={{ padding: 18 }}>
              <p style={{ fontSize: 12, color: 'var(--color-ink-soft)', marginBottom: 6 }}>Profit</p>
              <p style={{ fontSize: 26, fontWeight: 700, color: summary.profit >= 0 ? '#1a7a3c' : '#b3261e' }}>
                {money(summary.profit)}
              </p>
            </div>
            <div className="card" style={{ padding: 18 }}>
              <p style={{ fontSize: 12, color: 'var(--color-ink-soft)', marginBottom: 6 }}>Clients</p>
              <p style={{ fontSize: 26, fontWeight: 700 }}>{summary.clientCount}</p>
            </div>
            <div className="card" style={{ padding: 18 }}>
              <p style={{ fontSize: 12, color: 'var(--color-ink-soft)', marginBottom: 6 }}>Roosters listed</p>
              <p style={{ fontSize: 26, fontWeight: 700 }}>{summary.roosterCount}</p>
            </div>
          </div>

          <div className="card" style={{ padding: 20, marginBottom: 20 }}>
            <h3 style={{ marginBottom: 14 }}>Orders by status</h3>
            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
              {Object.entries(summary.statusBreakdown).map(([status, count]) => (
                <div key={status} style={{ textAlign: 'center' }}>
                  <p style={{ fontSize: 20, fontWeight: 700 }}>{count}</p>
                  <p style={{ fontSize: 12, color: 'var(--color-ink-soft)', textTransform: 'capitalize' }}>
                    {status.replace(/_/g, ' ')}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <h3>Revenue over time</h3>
              <div style={{ display: 'flex', gap: 8 }}>
                {['monthly', 'yearly'].map((p) => (
                  <button
                    key={p}
                    className="btn"
                    style={{ padding: '6px 14px', fontSize: 13, background: revenuePeriod === p ? 'var(--color-ink)' : 'transparent', color: revenuePeriod === p ? 'var(--color-bg)' : 'var(--color-ink)', border: '1px solid var(--color-ink)' }}
                    onClick={() => setRevenuePeriod(p)}
                  >
                    {p === 'monthly' ? 'Monthly' : 'Yearly'}
                  </button>
                ))}
              </div>
            </div>
            {!revenue && <p style={{ color: 'var(--color-ink-soft)' }}>Loading…</p>}
            {revenue && (() => {
              const rows = revenuePeriod === 'monthly' ? revenue.monthly : revenue.yearly;
              if (rows.length === 0) return <p style={{ color: 'var(--color-ink-soft)' }}>No revenue recorded yet.</p>;
              const max = Math.max(1, ...rows.map((r) => r.revenue));
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {rows.map((r) => (
                    <div key={r.period}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                        <span>{r.period}</span>
                        <span style={{ fontWeight: 600 }}>
                          {money(r.revenue)}{' '}
                          <span style={{ color: 'var(--color-ink-soft)', fontWeight: 400 }}>
                            · {r.orders} order{r.orders !== 1 ? 's' : ''}
                          </span>
                        </span>
                      </div>
                      <div style={{ height: 8, borderRadius: 999, background: '#eee2c9' }}>
                        <div style={{ height: '100%', borderRadius: 999, width: `${(r.revenue / max) * 100}%`, background: 'var(--color-ink)' }} />
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {tab === 'bookings' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {bookings.length === 0 && <p style={{ color: 'var(--color-ink-soft)' }}>No bookings yet.</p>}
          {bookings.map((b) => (
            <div key={b._id} className="card" style={{ padding: 18, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
              <div>
                <strong>{b.customerName}</strong> — {b.roosterNameAtBooking} × {b.quantity}
                <p style={{ fontSize: 13, color: 'var(--color-ink-soft)' }}>{b.email} · {b.phone}</p>
                <p style={{ fontSize: 13, color: 'var(--color-ink-soft)' }}>{b.deliveryAddress}</p>
                <p style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--color-ink-soft)' }}>
                  Preferred: {fmtDate(b.preferredDate)}
                </p>
              </div>
              <StatusPill status={b.status} onClick={() => setStatusModalBooking(b)} />
            </div>
          ))}
        </div>
      )}

      {tab === 'clients' && (
        <div>
          <div className="card" style={{ padding: 22, marginBottom: 24 }}>
            <h3 style={{ marginBottom: 4 }}>{editingClientId ? 'Edit client record' : 'Add a client record'}</h3>
            <p style={{ fontSize: 13, color: 'var(--color-ink-soft)', marginBottom: 16 }}>
              Store past clients from paper records, or add new ones manually. Photo is optional.
            </p>
            <form onSubmit={handleClientFormSubmit}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
                <Avatar src={newClient.imageUrl} name={newClient.name} size={64} />
                <label className="btn btn-outline" style={{ padding: '9px 14px', fontSize: 13, cursor: 'pointer', margin: 0 }}>
                  {uploadingClientPhoto ? 'Uploading…' : newClient.imageUrl ? 'Change photo' : 'Add photo (optional)'}
                  <input type="file" accept="image/*" onChange={handleNewClientPhoto} disabled={uploadingClientPhoto} style={{ display: 'none' }} />
                </label>
                {newClient.imageUrl && (
                  <button type="button" className="btn btn-outline" style={{ padding: '9px 14px', fontSize: 13 }} onClick={() => setNewClient({ ...newClient, imageUrl: '' })}>
                    Remove
                  </button>
                )}
              </div>
              <div className="form-row-2">
                <div className="field">
                  <label>Name</label>
                  <input value={newClient.name} onChange={(e) => setNewClient({ ...newClient, name: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Email</label>
                  <input type="email" value={newClient.email} onChange={(e) => setNewClient({ ...newClient, email: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Phone</label>
                  <input value={newClient.phone} onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Address</label>
                  <input value={newClient.address} onChange={(e) => setNewClient({ ...newClient, address: e.target.value })} />
                </div>
                <div className="field">
                  <label>Rooster (optional)</label>
                  <input value={newClient.roosterName} onChange={(e) => setNewClient({ ...newClient, roosterName: e.target.value })} />
                </div>
                <div className="field">
                  <label>Quantity</label>
                  <input type="number" min="0" value={newClient.quantity} onChange={(e) => setNewClient({ ...newClient, quantity: e.target.value })} />
                </div>
                <div className="field">
                  <label>Amount (₱)</label>
                  <input type="number" min="0" value={newClient.amount} onChange={(e) => setNewClient({ ...newClient, amount: e.target.value })} />
                </div>
                <div className="field">
                  <label>Date it was done</label>
                  <input type="date" value={newClient.dateDone} onChange={(e) => setNewClient({ ...newClient, dateDone: e.target.value })} />
                </div>
                <div className="field">
                  <label>Estimated departure</label>
                  <input type="datetime-local" value={newClient.estimatedDeparture} onChange={(e) => setNewClient({ ...newClient, estimatedDeparture: e.target.value })} />
                </div>
                <div className="field">
                  <label>Estimated arrival</label>
                  <input type="datetime-local" value={newClient.estimatedArrival} onChange={(e) => setNewClient({ ...newClient, estimatedArrival: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label>Notes</label>
                <textarea rows={2} value={newClient.notes} onChange={(e) => setNewClient({ ...newClient, notes: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-primary">{editingClientId ? 'Save changes' : 'Add client'}</button>
                {editingClientId && (
                  <button type="button" className="btn btn-outline" onClick={() => { setEditingClientId(null); setNewClient(emptyClient); }}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <input
            placeholder="Search clients by name, email, or phone…"
            value={clientSearch}
            onChange={(e) => setClientSearch(e.target.value)}
            style={{ width: '100%', marginBottom: 18, padding: '10px 14px', borderRadius: 10, border: '1px solid var(--color-border, #e5e5e5)' }}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {filteredDirectory.length === 0 && <p style={{ color: 'var(--color-ink-soft)' }}>No clients found.</p>}
            {filteredDirectory.map((c) => (
              <div
                key={c.email}
                className="card"
                style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, cursor: 'pointer' }}
                onClick={() => setProfileClient(c)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Avatar src={c.stored?.imageUrl} name={c.name} size={44} />
                  <div>
                    <strong>{c.name}</strong>
                    {c.stored && <span className="tag" style={{ marginLeft: 8, fontSize: 11 }}>on file</span>}
                    <p style={{ fontSize: 13, color: 'var(--color-ink-soft)' }}>{c.email} · {c.phone}</p>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ fontSize: 13, color: 'var(--color-ink-soft)' }}>{c.ordersCount} order{c.ordersCount !== 1 ? 's' : ''}</p>
                  <p style={{ fontWeight: 700 }}>{money(c.totalSpent)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'roosters' && (
        <div>
          <form onSubmit={handleAddRooster} className="card" style={{ padding: 22, marginBottom: 28 }}>
            <h3 style={{ marginBottom: 16 }}>Add a rooster</h3>
            <div className="form-row-2">
              <div className="field">
                <label>Name</label>
                <input value={newRooster.name} onChange={(e) => setNewRooster({ ...newRooster, name: e.target.value })} required />
              </div>
              <div className="field">
                <label>Breed</label>
                <input value={newRooster.breed} onChange={(e) => setNewRooster({ ...newRooster, breed: e.target.value })} required />
              </div>
              <div className="field">
                <label>Age (months)</label>
                <input type="number" min="0" value={newRooster.ageMonths} onChange={(e) => setNewRooster({ ...newRooster, ageMonths: e.target.value })} required />
              </div>
              <div className="field">
                <label>Price (₱)</label>
                <input type="number" min="0" value={newRooster.price} onChange={(e) => setNewRooster({ ...newRooster, price: e.target.value })} required />
              </div>
              <div className="field">
                <label>Cost (₱)</label>
                <input type="number" min="0" value={newRooster.cost} onChange={(e) => setNewRooster({ ...newRooster, cost: e.target.value })} placeholder="What it costs you" required />
              </div>
              <div className="field">
                <label>Stock</label>
                <input type="number" min="0" value={newRooster.stock} onChange={(e) => setNewRooster({ ...newRooster, stock: e.target.value })} required />
              </div>
              <div className="field">
                <label>Photo (optional)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div
                    style={{
                      width: 64, height: 64, borderRadius: 10, overflow: 'hidden', flexShrink: 0,
                      background: 'linear-gradient(135deg, #f0e9d6, #e7dfc8)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      border: '1px solid var(--color-border, #e5e5e5)',
                    }}
                  >
                    {newRooster.imageUrl ? (
                      <img src={assetUrl(newRooster.imageUrl)} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <span style={{ fontSize: 11, color: 'var(--color-ink-soft)' }}>No photo</span>
                    )}
                  </div>
                  <label className="btn btn-outline" style={{ padding: '9px 14px', fontSize: 13, cursor: 'pointer', margin: 0 }}>
                    {uploadingNew ? 'Uploading…' : 'Choose photo'}
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleNewRoosterPhoto}
                      disabled={uploadingNew}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>
              </div>
            </div>
            <div className="field">
              <label>Description</label>
              <textarea rows={2} value={newRooster.description} onChange={(e) => setNewRooster({ ...newRooster, description: e.target.value })} />
            </div>
            <button className="btn btn-primary" disabled={uploadingNew}>Add Rooster</button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {roosters.map((r) => (
              <div key={r._id} className="card" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div
                    style={{
                      width: 48, height: 48, borderRadius: 8, overflow: 'hidden', flexShrink: 0,
                      background: 'linear-gradient(135deg, #f0e9d6, #e7dfc8)',
                    }}
                  >
                    {r.imageUrl && (
                      <img src={assetUrl(r.imageUrl)} alt={r.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    )}
                  </div>
                  <div>
                    <strong>{r.name}</strong> — {r.breed} · price {money(r.price)} · cost {money(r.cost)} · profit {money(r.price - (r.cost || 0))} · stock {r.stock}
                    {!r.available && <span className="tag" style={{ marginLeft: 8, borderColor: '#ccc', color: '#999' }}>unavailable</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <label className="btn btn-outline" style={{ padding: '7px 12px', fontSize: 13, cursor: 'pointer', margin: 0 }}>
                    {uploadingId === r._id ? 'Uploading…' : 'Change photo'}
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handleExistingRoosterPhoto(r, e)}
                      disabled={uploadingId === r._id}
                      style={{ display: 'none' }}
                    />
                  </label>
                  <button className="btn btn-outline" style={{ padding: '7px 12px', fontSize: 13 }} onClick={() => handleToggleAvailable(r)}>
                    {r.available ? 'Mark Unavailable' : 'Mark Available'}
                  </button>
                  <button className="btn btn-outline" style={{ padding: '7px 12px', fontSize: 13 }} onClick={() => handleDeleteRooster(r._id)}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {statusModalBooking && (
        <StatusModal current={statusModalBooking.status} onSelect={handleStatusSelect} onClose={() => setStatusModalBooking(null)} />
      )}

      {profileClient && (
        <Modal onClose={() => setProfileClient(null)} width={580}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 18 }}>
            <Avatar src={profileClient.stored?.imageUrl} name={profileClient.name} size={72} />
            <div>
              <h3 style={{ marginBottom: 2 }}>{profileClient.name}</h3>
              <p style={{ fontSize: 13, color: 'var(--color-ink-soft)' }}>{profileClient.email}</p>
              <p style={{ fontSize: 13, color: 'var(--color-ink-soft)' }}>{profileClient.phone}</p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 24, marginBottom: 18, padding: '14px 0', borderTop: '1px solid var(--color-border, #eee)', borderBottom: '1px solid var(--color-border, #eee)' }}>
            <div>
              <p style={{ fontSize: 12, color: 'var(--color-ink-soft)' }}>Orders</p>
              <p style={{ fontWeight: 700, fontSize: 18 }}>{profileClient.ordersCount}</p>
            </div>
            <div>
              <p style={{ fontSize: 12, color: 'var(--color-ink-soft)' }}>Total spent</p>
              <p style={{ fontWeight: 700, fontSize: 18 }}>{money(profileClient.totalSpent)}</p>
            </div>
            {profileClient.ordersCount > 1 && (
              <div>
                <p style={{ fontSize: 12, color: 'var(--color-ink-soft)' }}>Status</p>
                <p style={{ fontWeight: 700, fontSize: 18, color: '#1a7a3c' }}>Repeat client</p>
              </div>
            )}
          </div>

          {profileClient.stored && (
            <div style={{ marginBottom: 20 }}>
              <h4 style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--color-ink-soft)', marginBottom: 10 }}>
                Record details
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 20px', fontSize: 13 }}>
                <div><span style={{ color: 'var(--color-ink-soft)' }}>Address:</span> {profileClient.stored.address || '—'}</div>
                <div><span style={{ color: 'var(--color-ink-soft)' }}>Date done:</span> {fmtDate(profileClient.stored.dateDone)}</div>
                <div><span style={{ color: 'var(--color-ink-soft)' }}>Est. departure:</span> {fmtDateTime(profileClient.stored.estimatedDeparture)}</div>
                <div><span style={{ color: 'var(--color-ink-soft)' }}>Est. arrival:</span> {fmtDateTime(profileClient.stored.estimatedArrival)}</div>
              </div>
              {profileClient.stored.notes && (
                <p style={{ fontSize: 13, marginTop: 8 }}><span style={{ color: 'var(--color-ink-soft)' }}>Notes:</span> {profileClient.stored.notes}</p>
              )}
            </div>
          )}

          <h4 style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--color-ink-soft)', marginBottom: 10 }}>
            Booking history {profileClient.ordersCount > 0 && `(${profileClient.ordersCount})`}
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 22 }}>
            {profileClient.orders.length === 0 && <p style={{ fontSize: 13, color: 'var(--color-ink-soft)' }}>No bookings on record yet.</p>}
            {profileClient.orders
              .slice()
              .sort((a, b) => new Date(b.date) - new Date(a.date))
              .map((o) => (
                <div
                  key={o.id}
                  style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13,
                    padding: '10px 12px', borderRadius: 8, background: '#faf6ea',
                  }}
                >
                  <div>
                    <strong>{o.rooster}</strong> × {o.quantity}
                    <p style={{ color: 'var(--color-ink-soft)', fontSize: 12 }}>{fmtDate(o.date)}</p>
                  </div>
                  <span style={{ color: STATUS_COLORS[o.status] || 'var(--color-ink-soft)', textTransform: 'capitalize', fontSize: 12 }}>
                    {o.status.replace(/_/g, ' ')}
                  </span>
                  <span style={{ fontWeight: 600 }}>{money(o.amount)}</span>
                </div>
              ))}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={() => openBookingModalForClient(profileClient)}>
              {profileClient.ordersCount > 0 ? 'New repeat booking' : 'New booking for this client'}
            </button>
            {profileClient.stored && (
              <>
                <button className="btn btn-outline" onClick={() => startEditClient(profileClient.stored)}>Edit record</button>
                <button className="btn btn-outline" onClick={() => handleDeleteClient(profileClient.stored._id)}>Delete record</button>
              </>
            )}
          </div>
        </Modal>
      )}

      {bookingModalClient && (
        <Modal onClose={() => setBookingModalClient(null)} width={440}>
          <h3 style={{ marginBottom: 4 }}>New booking</h3>
          <p style={{ fontSize: 13, color: 'var(--color-ink-soft)', marginBottom: 16 }}>
            For {bookingModalClient.name} ({bookingModalClient.email})
          </p>
          <form onSubmit={handleManualBookingSubmit}>
            <div className="field">
              <label>Rooster</label>
              <select value={manualBooking.roosterId} onChange={(e) => setManualBooking({ ...manualBooking, roosterId: e.target.value })} required>
                <option value="">Select a rooster…</option>
                {roosters.filter((r) => r.available && r.stock > 0).map((r) => (
                  <option key={r._id} value={r._id}>{r.name} — {money(r.price)} ({r.stock} in stock)</option>
                ))}
              </select>
            </div>
            <div className="form-row-2">
              <div className="field">
                <label>Quantity</label>
                <input type="number" min="1" value={manualBooking.quantity} onChange={(e) => setManualBooking({ ...manualBooking, quantity: e.target.value })} required />
              </div>
              <div className="field">
                <label>Preferred date</label>
                <input type="date" value={manualBooking.preferredDate} onChange={(e) => setManualBooking({ ...manualBooking, preferredDate: e.target.value })} required />
              </div>
            </div>
            <div className="field">
              <label>Delivery address</label>
              <input value={manualBooking.deliveryAddress} onChange={(e) => setManualBooking({ ...manualBooking, deliveryAddress: e.target.value })} required />
            </div>
            <div className="field">
              <label>Notes</label>
              <textarea rows={2} value={manualBooking.notes} onChange={(e) => setManualBooking({ ...manualBooking, notes: e.target.value })} />
            </div>
            <button className="btn btn-primary" style={{ width: '100%' }}>Create booking</button>
          </form>
        </Modal>
      )}
    </div>
  );
}