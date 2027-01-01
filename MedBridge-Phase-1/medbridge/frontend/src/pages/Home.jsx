import { Link } from 'react-router-dom';
import {
  ArrowRight,
  PackagePlus,
  ClipboardCheck,
  KeyRound,
  Leaf,
  HandHeart,
  Building2,
} from 'lucide-react';
import { AUTH_ENABLED } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const steps = [
  [
    PackagePlus,
    'Offer a sealed pack',
    'The donor adds a sample label, checks the batch and expiry, and describes how the pack was stored.',
  ],
  [
    ClipboardCheck,
    'Review the listing',
    'An administrator reviews the details. Verified NGOs can then browse nearby donations and request a quantity.',
  ],
  [
    KeyRound,
    'Confirm collection',
    'The donor accepts a request and schedules a handoff. The NGO enters the donor’s four-digit code to record collection.',
  ],
];
export default function Home() {
  const { session } = useAuth();
  return (
    <main>
      <section className="hero">
        <div className="wrap split">
          <div>
            <div className="kicker">
              <Leaf size={17} /> Medicine donation simulator
            </div>
            <h1>
              Unused medicine,
              <br />
              <em>offered with care.</em>
            </h1>
            <p>
              MedBridge lets donors offer unused medicine to NGOs, with an administrator reviewing every
              listing before it appears.
            </p>
            <div className="actions">
              <Link
                className="btn"
                to={session ? '/dashboard' : AUTH_ENABLED ? '/login' : '/preview/donor'}
              >
                {session ? 'Open dashboard' : AUTH_ENABLED ? 'Open workspace' : 'Preview the workspace'}{' '}
                <ArrowRight size={18} />
              </Link>
              <Link to="/#how-it-works">See the steps</Link>
            </div>
            <small>
              {AUTH_ENABLED
                ? 'Simulation only. Use fictional labels and details.'
                : 'Preview only. No medicine submissions or transfers are available.'}
            </small>
          </div>
          <img
            className="parcel"
            alt="An open donation box holding a sealed medicine pack and a review slip"
            src="/parcel.svg"
          />
        </div>
      </section>
      <section id="how-it-works" className="wrap section">
        <div className="kicker">How it works</div>
        <h2>From offer to collection</h2>
        <ol className="steps">
          {steps.map(([Icon, title, text], i) => (
            <li key={title}>
              <div>
                <Icon size={27} /> 0{i + 1}
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>
      <div className="wrap audiences" id="safety">
        {[
          [
            'donor',
            HandHeart,
            'Follow your donation',
            'Check label suggestions, see the reviewer’s decision and choose which request to accept. Only you can reveal the collection code.',
          ],
          [
            'NGO',
            Building2,
            'Find what your NGO needs',
            'After verification, search by medicine, filter by distance and shelf life, then follow each request through to collection.',
          ],
        ].map(([role, Icon, title, copy]) => (
          <section id={role.toLowerCase() + 's'} key={role}>
            <div className="kicker">
              <Icon size={22} /> For {role}s
            </div>
            <h2>{title}</h2>
            <p>{copy}</p>
            <Link to={'/preview/' + role.toLowerCase()}>
              Explore {role} dashboard <ArrowRight size={18} />
            </Link>
          </section>
        ))}
      </div>
    </main>
  );
}
