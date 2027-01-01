import { useState, useEffect } from 'react';
import { Leaf, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { demoRequest } from '../lib/demo-api';
export const status = (value) =>
  ({
    LISTED: 'Submitted for review',
    APPROVED: 'Approved',
    PENDING: 'Donor review',
    DECLINED: 'Declined',
    COLLECTED: 'Collected',
    CANCELLED: 'Cancelled',
    REJECTED: 'Rejected',
  })[value] || value;
export const date = (value) =>
  value
    ? new Date(/T.*[Z+]/.test(value) ? value : value + '+05:30').toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      }) + ' IST'
    : 'Not yet';
export const day = (value) => (value ? String(value).slice(0, 10) : 'Not yet');
export function Badge({ children }) {
  return <span className="demo-pill">{children}</span>;
}
export function Empty({ children = 'No records yet. Your activity will appear here.' }) {
  return (
    <div className="demo-empty">
      <Leaf size={28} />
      <p>{children}</p>
    </div>
  );
}
export function Field({ label, children }) {
  return (
    <label className="demo-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Timeline({ items }) {
  return (
    <ol className="demo-timeline">
      {items.map(([label, time, eventKey], index) => (
        <li key={eventKey ?? index} className={time ? 'done' : ''}>
          <span>{time ? <Check size={13} /> : '○'}</span>
          <div>
            <strong>{label}</strong>
            <small>{time ? date(time) : 'Not yet'}</small>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Photo({ id }) {
  const { session } = useAuth();
  const [url, setUrl] = useState('');
  const [state, setState] = useState('loading');
  useEffect(() => {
    let active = true,
      objectUrl;
    if (!id) {
      setState('error');
      return undefined;
    }
    setState('loading');
    const load = () => demoRequest(`/api/demo/photos/${id}`, session.token, { binary: true });
    load()
      .catch(() => load())
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (active) {
          setUrl(objectUrl);
          setState('ok');
        } else URL.revokeObjectURL(objectUrl);
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, session.token]);
  if (state === 'ok' && url)
    return (
      <img
        className="demo-label-photo"
        src={url}
        alt="Uploaded synthetic medicine label; details confirmed by the donor"
      />
    );
  return (
    <span className="demo-muted">
      {state === 'error' ? 'Synthetic label preview unavailable' : 'Loading synthetic label…'}
    </span>
  );
}
