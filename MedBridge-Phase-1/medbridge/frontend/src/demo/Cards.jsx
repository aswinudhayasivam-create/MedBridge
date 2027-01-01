import { useState } from 'react';
import DateEntry from './DateEntry';
import { Badge, Field, Photo, Timeline, date, day, status } from './Shared';
export function MedicineCard({ medicine: m, admin, run, request, alreadyRequested }) {
  const [events, setEvents] = useState(null);
  const [note, setNote] = useState('');
  return (
    <article className="demo-card">
      <div className="demo-card-heading">
        <h2>{m.name}</h2>
        <Badge>{status(m.status)}</Badge>
      </div>
      <p>
        {m.medicine_form} · {m.quantity} {m.unit}
      </p>
      <dl className="demo-details">
        <dt>Expiry</dt>
        <dd>{day(m.expiry_date)}</dd>
        <dt>Batch</dt>
        <dd>{m.batch_no}</dd>
        <dt>Available</dt>
        <dd>
          {m.available ?? m.quantity - m.reserved} {m.unit}
        </dd>
        {m.distance !== undefined && (
          <>
            <dt>Distance</dt>
            <dd>{m.distance} km · approximate</dd>
          </>
        )}
      </dl>
      <small>Label details confirmed by donor</small>
      {request && (
        <button className="demo-primary" disabled={alreadyRequested} onClick={() => request(m)}>
          {alreadyRequested ? 'Already requested' : 'Request'}
        </button>
      )}
      {!request && (
        <>
          <button onClick={async () => setEvents(await run(`/medicines/${m.medicine_id}/events`))}>
            View timeline
          </button>
          {events && <Timeline items={events.map((e) => [e.message, e.created_at, e.event_id])} />}
        </>
      )}
      {admin && (
        <>
          <Photo id={m.photo_id} />
          <p>
            {m.sealed ? 'Sealed pack' : 'Unsealed pack'} ·{' '}
            {m.declared ? 'Declaration received' : 'Declaration missing'}
          </p>
          <p>Storage: {m.storage_note}</p>
          {m.status === 'LISTED' && (
            <>
              <Field label="Review note">
                <textarea
                  required
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Field>
              <div className="demo-actions">
                <button
                  onClick={() =>
                    run(`/medicines/${m.medicine_id}/review`, {
                      method: 'POST',
                      body: { approve: false, note },
                    })
                  }
                  disabled={!note.trim()}
                >
                  Reject
                </button>
                <button
                  className="demo-primary"
                  disabled={!note.trim()}
                  onClick={() =>
                    run(`/medicines/${m.medicine_id}/review`, {
                      method: 'POST',
                      body: { approve: true, note },
                    })
                  }
                >
                  Approve listing
                </button>
              </div>
            </>
          )}
        </>
      )}
    </article>
  );
}

export function RequestCard({ record: r, role, run }) {
  const [when, setWhen] = useState('');
  const [note, setNote] = useState('');
  const [code, setCode] = useState('');
  const [revealed, setRevealed] = useState('');
  const [immediate, setImmediate] = useState(true);
  const [cancelNote,setCancelNote] = useState('');
  const [cancelling,setCancelling] = useState(false);
  const donor = role === 'DONOR';
  return (
    <article className="demo-card">
      <div className="demo-card-heading">
        <h2>{r.medicine_name}</h2>
        <Badge>{status(r.status)}</Badge>
      </div>
      <h3>{r.org_name}</h3>
      <Badge>{r.verified ? 'Verified test NGO' : 'Pending verification'}</Badge>
      <dl className="demo-details">
        <dt>Registration</dt>
        <dd>{r.license_no}</dd>
        <dt>Quantity</dt>
        <dd>
          {r.quantity} {r.unit}
        </dd>
        <dt>NGO note</dt>
        <dd>{r.note}</dd>
      </dl>
      <Timeline
        items={[
          ['Request sent', r.requested_at],
          [r.status === 'DECLINED' ? 'Declined' : 'Donor accepted', r.approved_at],
          ['Collection scheduled', r.scheduled_at],
          ['Collection confirmed', r.completed_at],
        ]}
      />
      {donor && r.status === 'PENDING' && (
        <>
          <Field label="Decision note">
            <input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="demo-actions">
            <button
              disabled={!note.trim()}
              onClick={() =>
                run(`/requests/${r.request_id}/decision`, {
                  method: 'POST',
                  body: { approve: false, note },
                })
              }
            >
              Decline
            </button>
            <button
              className="demo-primary"
              disabled={!note.trim()}
              onClick={() =>
                run(`/requests/${r.request_id}/decision`, {
                  method: 'POST',
                  body: { approve: true, note },
                })
              }
            >
              Accept request
            </button>
          </div>
        </>
      )}
      {['PENDING','APPROVED'].includes(r.status) && (
        <div className="demo-actions">
          {cancelling ? (
            <form onSubmit={async e => {
              e.preventDefault();
              const result = await run(`/requests/${r.request_id}/cancel`, {method:'POST',body:{note:cancelNote}});
              if (result !== undefined) {setCancelling(false);setRevealed('');}
            }}>
              <Field label="Cancellation reason"><input required maxLength={300} value={cancelNote} onChange={e=>setCancelNote(e.target.value)} /></Field>
              <button type="button" onClick={()=>setCancelling(false)}>Keep request</button>
              <button type="submit" disabled={!cancelNote.trim()}>Confirm cancellation</button>
            </form>
          ) : <button type="button" onClick={()=>setCancelling(true)}>Cancel request</button>}
        </div>
      )}
      {r.status === 'APPROVED' && (
        <>
          <div className="demo-mint">
            <strong>{r.scheduled_for ? 'Collection scheduled' : 'Ready to schedule'}</strong>
            <p>{date(r.scheduled_for)}</p>
            <p>{r.collection_note || 'No collection instructions.'}</p>
            <small>Unscheduled reservations lapse after 7 days. Scheduled ones lapse 24 hours after the handoff code expires.</small>
          </div>
          {donor ? (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setRevealed('');
                  run(`/requests/${r.request_id}/schedule`, {
                    method: 'POST',
                    body: { immediate, when: immediate ? null : when, note },
                  });
                }}
              >
                <label className="demo-check">
                  <input
                    type="checkbox"
                    checked={immediate}
                    onChange={(e) => setImmediate(e.target.checked)}
                  />
                  Ready for collection now
                </label>
                {!immediate && (
                  <DateEntry
                    label="Collection time (IST, within 7 days)"
                    time
                    value={when}
                    onChange={(e) => setWhen(e.target.value)}
                  />
                )}
                <Field label="Collection instructions (no real addresses)">
                  <input
                    required
                    maxLength={200}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </Field>
                <button className="demo-primary">
                  {r.scheduled_for ? 'Reschedule and replace code' : 'Schedule collection'}
                </button>
              </form>
              {r.scheduled_for && (
                <div className="demo-code-panel">
                  <p>Donor only · private handoff code</p>
                  <button
                    onClick={async () => {
                      const value = await run(`/requests/${r.request_id}/code`);
                      if (value) setRevealed(value.code);
                    }}
                  >
                    Reveal my handoff code
                  </button>
                  {revealed && <output aria-label="Donor handoff code">{revealed}</output>}
                  <small>
                    Expires {date(r.code_expires)}. Five incorrect attempts lock the code. Reschedule to
                    replace it.
                  </small>
                </div>
              )}
            </>
          ) : (
            role === 'NGO' &&
            r.scheduled_for && (
              <form
                className="demo-code-panel"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const result = await run(`/requests/${r.request_id}/collect`, {
                    method: 'POST',
                    body: { code },
                  });
                  if (result !== undefined) setCode('');
                }}
              >
                <Field label="Donor's four-digit handoff code">
                  <input
                    type="password"
                    required
                    inputMode="numeric"
                    pattern="[0-9]{4}"
                    maxLength={4}
                    autoComplete="off"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  />
                </Field>
                <button className="demo-primary">Confirm collection</button>
                <small>Only a correct, unexpired code completes the simulated record.</small>
              </form>
            )
          )}
        </>
      )}
    </article>
  );
}
