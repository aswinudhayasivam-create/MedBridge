import { useEffect, useState, useRef } from 'react';
import { Link, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Brand } from '../components/Layout';
import {
  Bell,
  CircleHelp,
  ClipboardList,
  Home,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  Truck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { demoRequest } from '../lib/demo-api.js';
import { PUBLIC_DEMO_ENABLED } from '../lib/public-demo-api.js';
import { LOCAL_AUTH_ENABLED } from '../lib/api.js';
import './demo.css';

import Login from './Login';
import DonationForm from './DonationForm';
import { Badge, Empty, Field, Photo, date, day, status } from './Shared';
import { MedicineCard, RequestCard } from './Cards';
import { downloadCollectionsCsv } from '../lib/csv.js';
export default function DemoApp() {
  const { session, logout, refreshProfile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [summaryData, setSummary] = useState(null),
    [recordData, setRecords] = useState({ path: '', token: '', items: [] }),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [paging, setPaging] = useState(false);
  const [search, setSearch] = useState('');
  const sequence = useRef(0);
  const [more, setMore] = useState(false);
  const [filters, setFilters] = useState({ radius: 10, months: 0, category: '' });
  const [selected, setSelected] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const role = session?.user.role,
    path = location.pathname;
  const summary = summaryData && summaryData.token === session?.token ? summaryData.data : null;
  const records =
    recordData.path === path && recordData.token === session?.token ? recordData.items : [];
  const key = JSON.stringify([session?.token, path, filters]);
  const visible = useRef(key);
  visible.current = key;
  const listPage = path === '/donations' ? { route: 'medicines', id: 'medicine_id' }
    : ['/requests','/collections'].includes(path) ? { route: 'requests', id:'request_id' }
    : path === '/admin' && role === 'ADMIN' ? { route:'accounts', id:'user_id' } : null;
  const pageUrl = (before) => '/api/demo/' + listPage.route + '?' + new URLSearchParams({
    limit:50, ...(path === '/collections' ? {collection:true} : {}), ...(before ? {before} : {})
  });
  async function loadNext() {
    if (!listPage || paging || !records.length) return;
    const currentKey = key;
    const id = ++sequence.current;
    setPaging(true);
    try {
      const next = await demoRequest(pageUrl(records.at(-1)[listPage.id]), session.token);
      if (visible.current === currentKey && sequence.current === id) {
        setRecords(old => ({ ...old, items:[...old.items,...next] }));
        setHasMore(next.length === 50);
      }
    } catch(err) {
      if (visible.current === currentKey && sequence.current === id) setError(err.message);
    } finally { setPaging(false); }
  }
  async function reload() {
    if (!session || visible.current !== key) return;
    const id = ++sequence.current;
    try {
      const data = await demoRequest('/api/demo/summary', session.token);
      if (id !== sequence.current) return;
      setSummary({ token: session.token, data });
      let items = [];
      if (path === '/browse' && role === 'NGO' && data.user.verified)
        items = await demoRequest('/api/demo/browse?' + new URLSearchParams(filters), session.token);
      if (listPage) items = await demoRequest(pageUrl(), session.token);
      if (path === '/notifications')
        items = await demoRequest('/api/demo/notifications', session.token);
      if (id === sequence.current) {
        setRecords({ path, token: session.token, items });
        setHasMore(Boolean(listPage && items.length===50));
      }
    } catch (err) {
      if (id === sequence.current) {
        if (err.status === 401) logout();
        else setError(err.message);
      }
    } finally {
      if (id === sequence.current) setLoading(false);
    }
  }
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
    setMore(false);
    setHasMore(false);
    setError('');
    setMessage('');
    setSelected(null);
    setLoading(true);
    reload();
    return () => {
      sequence.current++;
    };
  }, [key]);
  async function run(route, options) {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await demoRequest('/api/demo' + route, session.token, options);
      if (options?.method === 'POST' && visible.current === key) {
        setMessage(
          route === '/photos'
            ? 'Label uploaded. Check the details before continuing.'
            : 'Changes saved.',
        );
        await reload();
      }
      return result;
    } catch (err) {
      if (err.status === 401) logout();
      else if (visible.current === key) {
        setError(err.message);
        window.scrollTo?.({ top: 0 });
      }
    } finally {
      setBusy(false);
    }
  }
  if (!session) return <Login />;
  if (['/', '/login', '/register'].includes(path) || path.startsWith('/dashboard/'))
    return <Navigate to="/dashboard" replace />;
  const links =
    role === 'DONOR'
      ? [
          ['/dashboard', Home, 'Dashboard'],
          ['/donations/new', Plus, 'New donation'],
          ['/donations', ClipboardList, 'My donations'],
          ['/requests', Users, 'NGO requests'],
          ['/collections', Truck, 'Collections'],
        ]
      : role === 'ADMIN'
        ? [
            ['/dashboard', Home, 'Overview'],
            ['/donations', ShieldCheck, 'Medicine review'],
            ['/admin', Users, 'NGO applications'],
            ['/requests', ClipboardList, 'Request monitor'],
          ]
        : [
            ['/dashboard', Home, 'Dashboard'],
            ['/browse', Search, 'Browse donations'],
            ['/requests', ClipboardList, 'My requests'],
            ['/collections', Truck, 'Collections'],
          ];
  links.push(['/notifications', Bell, 'Notifications'], ['/help', CircleHelp, 'Help']);
  const medicines = path === '/donations' ? records : summary?.medicines || [],
    requests = ['/requests','/collections'].includes(path) ? records : summary?.requests || [],
    current = summary?.user;
  const counts = summary?.counts || {};
  const stats =
    role === 'DONOR'
      ? [
          ['Donations', counts.medicines ?? medicines.length],
          ['In review', counts.listed ?? medicines.filter((m) => m.status === 'LISTED').length],
          ['Approved', counts.approved ?? medicines.filter((m) => m.status === 'APPROVED').length],
          ['Simulated collections', counts.collected ?? requests.filter((r) => r.status === 'COLLECTED').length],
        ]
      : role === 'NGO'
        ? [
            ['Available nearby', summary?.eligible || 0],
            [
              'Active requests',
              counts.active ?? requests.filter((r) => ['PENDING', 'APPROVED'].includes(r.status)).length,
            ],
            ['Received', counts.collected ?? requests.filter((r) => r.status === 'COLLECTED').length],
            ['Notifications', summary?.unread || 0],
          ]
        : [
            ['Accounts', counts.accounts ?? summary?.accounts?.length ?? 0],
            ['Medicine records', counts.medicines ?? medicines.length],
            ['Pending review', counts.listed ?? medicines.filter((m) => m.status === 'LISTED').length],
            ['Requests', counts.requests ?? requests.length],
          ];
  const recent = requests.filter(
    (r) => path !== '/collections' || ['APPROVED', 'COLLECTED','CANCELLED'].includes(r.status),
  );
  const results = records.filter((m) => m.name?.toLowerCase().includes(search.trim().toLowerCase()));
  const allowed = links.some(([to]) => to === path);
  const requested = new Set(requests.map((r) => r.medicine_id));
  return (
    <div className="demo-shell">
      <aside className="demo-sidebar">
        <div className="demo-logo">
          <Brand />
        </div>
        <nav aria-label="Demo workspace">
          {links.map(([to, Icon, label]) => (
            <NavLink end key={to} to={to}>
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="demo-profile">
          <strong>{current?.name || session.user.name}</strong>
          <small>{current?.org_name || role}</small>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </aside>
      <main className="demo-main">
        <header className="demo-topbar">
          <Link to={path === '/dashboard' ? '/' : '/dashboard'}>
            {path === '/dashboard' ? '← Home' : '← Dashboard'}
          </Link>
          <Badge>{PUBLIC_DEMO_ENABLED ? "Public demo" : "Simulation"}</Badge>
          <Link to="/notifications" aria-label={`Notifications, ${summary?.unread || 0} unread`}>
            <Bell size={20} />
            <span>{summary?.unread || 0}</span>
          </Link>
        </header>
        {PUBLIC_DEMO_ENABLED && <p className="demo-muted">Shared fictional simulation. Never enter real names, addresses, medicine or personal information. No actual collection occurs.</p>}
        <div className="demo-content" aria-busy={busy}>
          {error && (
            <div role="alert" className="demo-error">
              {error}{' '}
              <button
                onClick={() => {
                  setError('');
                  setLoading(true);
                  reload();
                }}
              >
                Refresh data
              </button>
            </div>
          )}
          {message && (
            <div role="status" className="demo-mint">
              {message}
            </div>
          )}
          {loading && (
            <p className="notice" role="status">
              Loading workspace…
            </p>
          )}
          {!allowed && (
            <>
              <h1>Page unavailable</h1>
              <p>This page is outside your workspace.</p>
              <Link className="btn" to="/dashboard">
                Open dashboard
              </Link>
            </>
          )}
          {allowed && (
            <fieldset disabled={busy} className="workspace-body">
              {path === '/dashboard' && (
                <>
                  <h1>
                    {role === 'DONOR'
                      ? `Welcome, ${(current?.name || session.user.name).split(' ')[0]}`
                      : role === 'ADMIN'
                        ? 'Review desk'
                        : current?.org_name || 'NGO workspace'}
                  </h1>
                  <p className="demo-muted">
                    {
                      {
                        DONOR: 'Track listings and respond to requests from NGOs.',
                        ADMIN: 'Review new donations and NGO applications.',
                        NGO: 'Find available medicines and track your requests.',
                      }[role]
                    }
                  </p>
                  {role === 'NGO' && (
                    <div className="demo-mint">
                      <strong>
                        {current?.verified ? 'Verified test NGO' : 'Verification required'}
                      </strong>
                      <p>
                        {current?.verified
                          ? 'You can browse approved listings and send requests.'
                          : 'Browse and collection permissions remain restricted.'}
                      </p>
                      {!current?.verified && (
                        <button onClick={() => run('/ngo-application', { method: 'POST' })}>
                          Apply for verification
                        </button>
                      )}
                      <button
                        onClick={async () => {
                          try {
                            await refreshProfile();
                            await reload();
                          } catch (err) {
                            setError(err.message);
                          }
                        }}
                      >
                        Refresh profile
                      </button>
                    </div>
                  )}
                  <div className="demo-stats">
                    {stats.map(([label, count], index) => {
                      const Icon = [ClipboardList, Users, ShieldCheck, Truck][index];
                      return (
                        <article className="demo-card" key={label}>
                          <Icon size={20} />
                          <strong>{count}</strong>
                          <small>{label}</small>
                        </article>
                      );
                    })}
                  </div>
                  <div className="demo-grid two">
                    <section className="demo-card">
                      <h2>{role === 'DONOR' ? 'Recent donations' : 'Recent requests'}</h2>
                      {role === 'DONOR' ? (
                        medicines.length ? (
                          <div className="demo-table">
                            {medicines.slice(0, 5).map((m) => (
                              <Link to="/donations" key={m.medicine_id}>
                                <strong>{m.name}</strong>
                                <span>{day(m.expiry_date)}</span>
                                <Badge>{status(m.status)}</Badge>
                              </Link>
                            ))}
                          </div>
                        ) : (
                          <Empty />
                        )
                      ) : requests.length ? (
                        requests.slice(0, 4).map((r) => (
                          <p key={r.request_id}>
                            {r.medicine_name} · {status(r.status)}
                          </p>
                        ))
                      ) : (
                        <Empty />
                      )}
                    </section>
                    <section className="demo-mint">
                      <h2>
                        {role === 'DONOR'
                          ? 'Offer a donation'
                          : role === 'ADMIN'
                            ? 'Review the queue'
                            : 'Browse nearby listings'}
                      </h2>
                      <p>Use sample data only. No medicine changes hands.</p>
                      <Link
                        className="demo-primary"
                        to={
                          role === 'DONOR'
                            ? '/donations/new'
                            : role === 'ADMIN'
                              ? '/donations'
                              : '/browse'
                        }
                      >
                        {role === 'DONOR'
                          ? '+ New donation'
                          : role === 'ADMIN'
                            ? 'Review submissions'
                            : 'Browse approved donations'}
                      </Link>
                    </section>
                  </div>
                </>
              )}
              {path === '/donations/new' &&
                (role === 'DONOR' ? (
                  <DonationForm run={run} />
                ) : (
                  <Empty>This screen is for donors.</Empty>
                ))}
              {path === '/donations' && (
                <>
                  <h1>{role === 'ADMIN' ? 'Medicine review' : 'My donations'}</h1>
                  <p className="demo-muted">
                    {role === 'ADMIN'
                      ? 'Check the label, shelf life and storage before making a decision.'
                      : 'Follow each listing from submission through review.'}
                  </p>
                  <div className="demo-grid two">
                    {medicines.map((m) => (
                      <MedicineCard
                        key={m.medicine_id}
                        medicine={m}
                        admin={role === 'ADMIN'}
                        run={run}
                      />
                    ))}
                  </div>
                  {!loading && !medicines.length && <Empty />}
                </>
              )}
              {path === '/browse' && (
                <>
                  <h1>Browse donations</h1>
                  <p className="demo-muted">Approved listings within 10 km of your test area</p>
                  {current?.verified && role === 'NGO' ? (
                    <>
                      <div className="demo-filters">
                        <label>
                          Search by medicine
                          <input
                            type="search"
                            value={search}
                            onChange={(e) => {
                              setSearch(e.target.value);
                              setSelected(null);
                            }}
                          />
                        </label>
                        <button
                          className={
                            filters.radius === 10 && !filters.months && !filters.category
                              ? 'active'
                              : ''
                          }
                          onClick={() => {
                            setSearch('');
                            setFilters({ radius: 10, months: 0, category: '' });
                          }}
                        >
                          All eligible
                        </button>
                        <button
                          aria-pressed={filters.radius === 5}
                          className={filters.radius === 5 ? 'active' : ''}
                          onClick={() => setFilters((s) => ({ ...s, radius: s.radius === 5 ? 10 : 5 }))}
                        >
                          Within 5 km
                        </button>
                        <button
                          aria-pressed={!!filters.months}
                          className={filters.months ? 'active' : ''}
                          onClick={() => setFilters((s) => ({ ...s, months: s.months ? 0 : 6 }))}
                        >
                          Expiry &gt; 6 months
                        </button>
                        <label>
                          Category{' '}
                          <select
                            value={filters.category}
                            onChange={(e) => setFilters((s) => ({ ...s, category: e.target.value }))}
                          >
                            <option value="">All categories</option>
                            {['General', 'Vitamin', 'Allergy', 'Rehydration'].map((v) => (
                              <option key={v}>{v}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                      {selected ? (
                        <form
                          className="demo-card demo-form"
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const value = await run(`/medicines/${selected.medicine_id}/requests`, {
                              method: 'POST',
                              body: { quantity: Number(quantity), note },
                            });
                            if (value) {
                              setSelected(null);
                              navigate('/requests');
                            }
                          }}
                        >
                          <h2>Request {selected.name}</h2>
                          <p>
                            {selected.available} {selected.unit} available · {selected.distance} km away
                          </p>
                          <Photo id={selected.photo_id} />
                          <Field label="Quantity requested">
                            <input
                              required
                              type="number"
                              min="1"
                              max={selected.available}
                              value={quantity}
                              onChange={(e) => setQuantity(e.target.value)}
                            />
                          </Field>
                          <Field label="Note to the donor">
                            <textarea
                              required
                              maxLength={500}
                              value={note}
                              onChange={(e) => setNote(e.target.value)}
                            />
                          </Field>
                          <div className="demo-actions">
                            <button type="button" onClick={() => setSelected(null)}>
                              Back
                            </button>
                            <button className="demo-primary">Send request</button>
                          </div>
                        </form>
                      ) : (
                        <div className="demo-grid three">
                          {!loading &&
                            results.map((m) => (
                              <MedicineCard
                                key={m.medicine_id}
                                medicine={m}
                                run={run}
                                alreadyRequested={Boolean(m.already_requested) || requested.has(m.medicine_id)}
                                request={(m) => {
                                  setSelected(m);
                                  setQuantity(1);
                                  setNote('');
                                }}
                              />
                            ))}
                        </div>
                      )}
                      {!selected && !loading && !results.length && (
                        <Empty>No approved eligible listings match these filters.</Empty>
                      )}
                    </>
                  ) : (
                    <div className="demo-mint">
                      Verification is required before browsing or requesting. Apply from your dashboard.
                    </div>
                  )}
                </>
              )}
              {['/requests', '/collections'].includes(path) && (
                <>
                  <h1>
                    {path === '/requests'
                      ? role === 'DONOR'
                        ? 'NGO requests'
                        : role === 'ADMIN'
                          ? 'Request monitor'
                          : 'My requests'
                      : 'Collection & handoff'}
                  </h1>
                  <p className="demo-muted">
                    Use fictional collection instructions. Times are shown in India Standard Time.
                  </p>
                  {path === '/collections' && role === 'NGO' && recent.some(r => r.status === 'COLLECTED') && (
                    <div className="demo-actions">
                      <button type="button" onClick={() => {
                        try { downloadCollectionsCsv(recent); }
                        catch { setError('Collection export is unavailable in this browser.'); }
                      }}>Download displayed collections (CSV)</button>
                    </div>
                  )}
                  <div className="demo-grid two">
                    {recent.map((r) => (
                      <RequestCard key={r.request_id} record={r} role={role} run={run} />
                    ))}
                  </div>
                  {!loading && !recent.length && (
                    <Empty>No {path === '/collections' ? 'collections' : 'requests'} yet.</Empty>
                  )}
                </>
              )}
              {path === '/admin' && (
                <>
                  <h1>NGO applications & accounts</h1>
                  {role === 'ADMIN' ? (
                    <>
                      <div className="demo-grid two">
                        {records.map((u) => (
                          <article className="demo-card" key={u.user_id}>
                            <h2>{u.org_name || u.name}</h2>
                            <p>{u.email}</p>
                            <Badge>
                              {u.role} · {u.verified ? 'Verified' : u.application_status || 'Account'}
                            </Badge>
                            {u.role === 'NGO' && u.application_status && (
                              <div className="demo-actions">
                                <button
                                  onClick={() =>
                                    run(`/ngos/${u.user_id}/review`, {
                                      method: 'POST',
                                      body: {
                                        approve: false,
                                        note: 'Verification declined. Check your application details.',
                                      },
                                    })
                                  }
                                >
                                  Reject or revoke
                                </button>
                                <button
                                  className="demo-primary"
                                  onClick={() =>
                                    run(`/ngos/${u.user_id}/review`, {
                                      method: 'POST',
                                      body: {
                                        approve: true,
                                        note: 'Verification granted for the simulation.',
                                      },
                                    })
                                  }
                                >
                                  Approve NGO
                                </button>
                              </div>
                            )}
                          </article>
                        ))}
                      </div>
                      <h2>Audit events</h2>
                      <div className="demo-card">
                        {summary?.audit?.map((e) => (
                          <p key={e.event_id}>
                            <strong>{e.actor}</strong> · {e.message}
                            <small>{date(e.created_at)}</small>
                          </p>
                        ))}
                      </div>
                    </>
                  ) : (
                    <Empty>Administrator access is required.</Empty>
                  )}
                </>
              )}
              {listPage && hasMore && <button type="button" disabled={paging || loading} onClick={loadNext}>{paging ? 'Loading…' : 'Load more records'}</button>}
              {path === '/notifications' && (
                <>
                  <h1>Notifications</h1>
                  <p className="demo-muted">Updates about your listings, requests and account.</p>
                  {summary?.unread > 0 && (
                    <button onClick={() => run('/notifications/read-all', { method: 'POST' })}>
                      Mark all as read
                    </button>
                  )}
                  <div className="demo-card demo-notifications">
                    {records.map((n) => (
                      <article key={n.notif_id} className={n.read ? '' : 'unread'}>
                        <Bell size={18} />
                        <div>
                          <strong>{n.message}</strong>
                          <small>{date(n.sent_at)}</small>
                        </div>
                        {!n.read && (
                          <button
                            aria-label={`Mark read, notification ${n.notif_id}`}
                            onClick={() => run(`/notifications/${n.notif_id}/read`, { method: 'POST' })}
                          >
                            Mark read
                          </button>
                        )}
                      </article>
                    ))}
                    {!loading && !records.length && <Empty />}
                  </div>
                </>
              )}
              {path === '/help' && (
                <div className="demo-card">
                  <h1>Workspace help</h1>
                  <p>
                    All accounts, labels and collection records are fictional. A demo administrator
                    reviews submissions; this is not medical advice or regulatory clearance.
                  </p>
                  <p>
                    Use only synthetic labels. The browser may suggest label details with assisted
                    on-device OCR; the donor always confirms them. Handoff codes expire and are attempt
                    limited.
                  </p>
                  {LOCAL_AUTH_ENABLED && role !== 'ADMIN' && !session.user.email?.endsWith('@medbridge.test') && <p><Link to="/account-security">Manage account recovery</Link></p>}
                  <p>
                    Records persist in isolated MySQL. Refreshing the browser ends your in-memory
                    session; sign in again to see your records.
                  </p>
                </div>
              )}
            </fieldset>
          )}
          <footer className="demo-footer">
            All records are synthetic. Not a medical service. No physical redistribution.
          </footer>
        </div>
      </main>
      <nav
        className="demo-bottom"
        onKeyDown={(e) => {
          if (e.key === 'Escape') setMore(false);
        }}
        aria-label="Mobile demo navigation"
      >
        {links
          .slice(0, 3)
          .concat([['/notifications', Bell, 'Alerts']])
          .map(([to, Icon, label]) => (
            <NavLink end key={to} to={to}>
              <Icon size={19} />
              <span>
                {{
                  '/dashboard': 'Home',
                  '/donations/new': 'Offer',
                  '/donations': role === 'ADMIN' ? 'Review' : 'Listings',
                  '/admin': 'NGOs',
                  '/browse': 'Browse',
                  '/requests': 'Requests',
                }[to] || label}
              </span>
            </NavLink>
          ))}
        <button
          aria-expanded={more}
          aria-controls="demo-extra-navigation"
          onClick={() => setMore(!more)}
        >
          <Users size={19} />
          <span>More</span>
        </button>
      </nav>
      {more && (
        <nav
          id="demo-extra-navigation"
          className="demo-mobile-more"
          aria-label="More demo pages"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setMore(false);
              document.querySelector('[aria-controls=demo-extra-navigation]')?.focus();
            }
          }}
        >
          {links.map(([to, Icon, label]) => (
            <NavLink end key={to} to={to} onClick={() => setMore(false)}>
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            Sign out
          </button>
          <button onClick={() => setMore(false)}>Close menu</button>
        </nav>
      )}
    </div>
  );
}
