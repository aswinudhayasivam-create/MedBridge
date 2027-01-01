import { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { REVIEW_ENABLED } from '../lib/review-api';
import { AUTH_ENABLED } from '../lib/api';
const repo = 'https://github.com/aswinudhayasivam-create/MedBridge';
export function Brand() {
  return (
    <Link aria-label="MedBridge homepage" className="brand" to="/">
      <img src="/favicon.svg" alt="" width="40" height="40" />
      MedBridge
    </Link>
  );
}
export function Header() {
  const [open, set] = useState(false),
    toggle = useRef(null);
  const { session, logout } = useAuth();
  return (
    <header className="site-header">
      <div
        className="wrap nav-row"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            set(false);
            toggle.current.focus();
          }
        }}
      >
        <Brand />
        <button
          type="button"
          className="menu"
          ref={toggle}
          aria-controls="navigation"
          aria-expanded={open}
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav
          id="navigation"
          aria-label="Main navigation"
          className={open ? 'open' : ''}
          onClick={() => set(false)}
        >
          <Link to="/#how-it-works">How it works</Link>
          <Link to="/#donors">For donors</Link>
          <Link to="/#ngos">For NGOs</Link>
          {session ? (
            <>
              <button onClick={logout}>Sign out</button>
              <Link className="btn" to="/dashboard">
                Dashboard
              </Link>
            </>
          ) : REVIEW_ENABLED ? (
            <Link className="btn" to="/login">
              Log in
            </Link>
          ) : (
            <>
              <Link to="/login">{AUTH_ENABLED ? 'Log in' : 'Sign-in preview'}</Link>
              <Link className="btn" to="/register">
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <Brand />
        <p>
          Use fictional labels and details only. No real medicine transfers, medical advice or payments.
        </p>
        <nav aria-label="Footer">
          <Link to="/">Home</Link>
          <Link to="/#how-it-works">How it works</Link>
          <a href={repo}>
            Source code <ArrowUpRight size={16} />
          </a>
          <a href={repo + '/issues'}>
            Contact via GitHub <ArrowUpRight size={16} />
          </a>
        </nav>
      </div>
    </footer>
  );
}
export function PageLayout({ children }) {
  const { logoutNotice } = useAuth();
  return (
    <>
      <Header />
      {logoutNotice && <p className="wrap notice" role="status">{logoutNotice}</p>}
      {children}
      <Footer />
    </>
  );
}
