import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

function DashboardContent({ role, preview, user, signOut, refreshProfile }) {
  const location = useLocation();
  const [profileMessage, setProfileMessage] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    setRefreshing(true);
    try {
      await refreshProfile();
      setProfileMessage('Local profile refreshed from the server.');
    } catch (error) {
      setProfileMessage(error.message);
    } finally {
      setRefreshing(false);
    }
  }
  const isNgo = role === 'NGO';
  const verified = Boolean(user?.verified);
  return (
    <main className="wrap section overview">
      <Link to="/">
        <ArrowLeft size={16} /> Back to MedBridge
      </Link>
      <div className="kicker">{isNgo ? 'NGO PORTAL' : 'DONOR PORTAL'}</div>
      <h1>
        {preview ? (isNgo ? 'Requesting a donation' : 'Offering a donation') : 'Welcome, ' + user.name}
      </h1>
      {preview ? (
        <p className="notice" role="status">
          Read-only workspace. No records, accounts, or medicine submissions have been created.
        </p>
      ) : (
        <>
          <p role="status">{profileMessage || location.state?.authMessage}</p>
          <h2>
            {isNgo ? (verified ? 'Verified organization' : 'Awaiting verification') : 'Account created'}
          </h2>
          <p>
            {isNgo && !verified
              ? 'NGO privileges remain restricted until verification is completed.'
              : 'You’re signed in to the local account service.'}
          </p>
        </>
      )}
      <div className="steps">
        {(isNgo
          ? [
              [
                'NGO verification workflow',
                'Submit your test organization details for an administrator to review.',
              ],
              ['Browse available packs', 'Filter by distance, category or remaining shelf life.'],
              ['Confirm receipt', 'Send a quantity and note. Enter the donor’s code at collection.'],
            ]
          : [
              ['Prepare a listing', 'Use the sample label, enter the quantity and check the expiry.'],
              [
                'Track review',
                'See the decision in your notifications. Approved listings appear to verified NGOs.',
              ],
              [
                'Plan collection',
                'Accept a request, set the collection time and reveal the code when ready.',
              ],
            ]
        ).map(([title, description]) => (
          <article key={title}>
            <h3>{title}</h3>
            <p>{description}</p>
          </article>
        ))}
      </div>
      <div className="actions">
        {!preview && (
          <>
            <button onClick={refresh} disabled={refreshing}>
              {refreshing ? 'Refreshing…' : 'Refresh local profile'}
            </button>
            <button onClick={signOut}>Sign out</button>
            {!user.email?.toLowerCase().endsWith('@medbridge.test') &&
              <Link to="/account-security">Manage account recovery</Link>}
          </>
        )}
        <Link className="btn" to="/">
          Back to homepage
        </Link>
      </div>
    </main>
  );
}
export function DashboardPreview() {
  const { role } = useParams();
  if (!['donor', 'ngo'].includes(role)) return <Navigate to="/" replace />;
  return <DashboardContent role={role.toUpperCase()} preview />;
}

export function Dashboard() {
  const { session, logout, refreshProfile } = useAuth();
  const { role } = useParams();
  const navigate = useNavigate();
  if (!session) return <Navigate to="/login" replace />;
  if (!['DONOR', 'NGO'].includes(session.user.role)) return <Navigate to="/" replace />;
  if (role && role.toUpperCase() !== session.user.role)
    return <Navigate to={`/dashboard/${session.user.role.toLowerCase()}`} replace />;
  return (
    <DashboardContent
      role={session.user.role}
      user={session.user}
      refreshProfile={refreshProfile}
      signOut={() => {
        logout();
        navigate('/');
      }}
    />
  );
}
