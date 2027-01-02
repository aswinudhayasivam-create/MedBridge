import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DateEntry from './DateEntry';
import { recognizeLabel, extractCandidates } from '../lib/ocr';
import { compareLabelField } from '../lib/label-comparison.js';
import { downloadSyntheticLabel, syntheticSample } from '../lib/synthetic-label.js';
import { Field, Photo } from './Shared';
export default function DonationForm({ run }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [sample] = useState(() => syntheticSample());
  const [sampleError, setSampleError] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [ocr, setOcr] = useState({ state: 'idle', progress: 0 });
  const [form, setForm] = useState({
    name: '',
    form: 'Tablets',
    category: 'General',
    quantity: 1,
    unit: 'strips',
    expiry: '',
    batch: '',
    storage: '',
    sealed: false,
    declared: false,
    photoConfirmed: false,
  });
  const change = (key) => (e) =>
    setForm((s) => ({
      ...s,
      ...(['batch', 'expiry', 'name'].includes(key) ? { photoConfirmed: false } : {}),
      [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value,
    }));
  async function upload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhoto(null);
    setForm((old) => ({ ...old, photoConfirmed: false }));
    setUploading(true);
    setOcr({ state: 'idle', progress: 0 });
    const data = new FormData();
    data.append('file', file);
    try {
      const result = await run('/photos', { method: 'POST', body: data });
      if (!result) {
        event.target.value = '';
        return;
      }
      setPhoto(result);
      setForm((s) => ({ ...s, photoConfirmed: false }));
      setLabelFile(file);
    } finally {
      setUploading(false);
    }
  }
  const [labelFile, setLabelFile] = useState(null);
  async function scan(file) {
    setForm(old => ({ ...old, photoConfirmed: false }));
    setOcr({ state: 'running', progress: 0 });
    try {
      const text = await recognizeLabel(file, progress => setOcr({ state: 'running', progress }));
      const found = extractCandidates(text);
      if (found.name || found.batch || found.expiry) {
        setOcr({ state: 'suggested', found });
      } else setOcr({ state: 'empty', found });
    } catch {
      setOcr({ state: 'failed', progress: 0 });
    }
  }
  async function advance(event) {
    event.preventDefault();
    if (step < 3) {
      window.scrollTo?.({ top: 0 });
      setStep(step + 1);
      return;
    }
    const result = await run('/medicines', {
      method: 'POST',
      body: { ...form, quantity: Number(form.quantity), photoId: photo?.photoId },
    });
    if (result) navigate('/donations');
  }
  return (
    <>
      <h1>New donation</h1>
      <p className="demo-muted">Step {step + 1} of 4 · Sample labels only</p>
      <div className="demo-steps">
        {['Basics', 'Label photo', 'Condition', 'Review & submit'].map((label, i) => (
          <span key={label} className={i <= step ? 'active' : ''}>
            {i + 1} <b>{label}</b>
          </span>
        ))}
      </div>
      <form className="demo-card demo-form" onSubmit={advance}>
        {step === 0 && (
          <>
            <button
              type="button"
              onClick={() => setForm(current => ({ ...current, ...sample, form: 'Tablets', photoConfirmed: false }))}
            >
              Use synthetic sample details
            </button>
            <Field label="Medicine name">
              <input required maxLength={200} value={form.name} onChange={change('name')} />
            </Field>
            <div className="demo-grid two">
              <Field label="Form">
                <select value={form.form} onChange={change('form')}>
                  {['Tablets', 'Capsules', 'Sachets', 'Other'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </Field>
              <Field label="Category">
                <select value={form.category} onChange={change('category')}>
                  {['General', 'Vitamin', 'Allergy', 'Rehydration'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </Field>
              <Field label="Quantity">
                <input
                  required
                  type="number"
                  min="1"
                  max="100000"
                  value={form.quantity}
                  onChange={change('quantity')}
                />
              </Field>
              <Field label="Unit">
                <select value={form.unit} onChange={change('unit')}>
                  {['strips', 'tablets', 'capsules', 'sachets', 'packs'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </Field>
              <DateEntry label="Expiry date" value={form.expiry} onChange={change('expiry')} />
              <Field label="Batch number">
                <input required maxLength={100} value={form.batch} onChange={change('batch')} />
              </Field>
            </div>
            <small>Use a sample with at least three months before expiry.</small>
          </>
        )}
        {step === 1 && (
          <>
            <h2>Check the label</h2>
            <p>
              Upload only a computer-created sample label. No real prescriptions or patient information.
            </p>
            <button
              type="button"
              className="demo-primary"
              onClick={() => {
                try { downloadSyntheticLabel(sample); setSampleError(false); }
                catch { setSampleError(true); }
              }}
            >
              Download synthetic sample label
            </button>
            <small>Sample batch {sample.batch} · expiry {sample.expiry}. Use the matching sample details or enter your own.</small>
            {sampleError && <p role="alert">Sample label unavailable. Try another browser or upload your own fictional PNG or JPEG.</p>}
            <Field label="Synthetic PNG or JPEG, under 1 MB">
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={upload}
                disabled={uploading || ocr.state === 'running'}
              />
            </Field>
            {uploading && <p role="status">Validating image…</p>}
            {photo && (
              <>
                <Photo id={photo.photoId} />
                <button
                  type="button"
                  disabled={ocr.state === 'running'}
                  onClick={() => scan(labelFile)}
                >
                  Read label with OCR
                </button>
                <small>
                  Optional. The reader and English model are served by MedBridge, not an external service.
                  Your browser processes the image locally. You can always enter details manually.
                </small>
                {ocr.state === 'running' && (
                  <p role="status">Reading the label in your browser… {Math.round(ocr.progress * 100)}%</p>
                )}
                {ocr.found?.expiryNotice && <p role="alert">{ocr.found.expiryNotice}</p>}
                {ocr.state === 'suggested' && (
                  <div className="demo-mint">
                    <strong>Assisted OCR suggestion · confirm the details</strong>
                    <ul aria-label="OCR comparison">
                      {[[ 'name', 'Medicine name' ], [ 'batch', 'Batch number' ], [ 'expiry', 'Expiry date' ]].map(([key, label]) => {
                        const comparison = compareLabelField(form[key], ocr.found[key]);
                        return <li key={key}>{label}: {ocr.found[key] || 'Not readable'} · {comparison}</li>;
                      })}
                    </ul>
                    <p>Check any differences against your synthetic label before choosing whether to replace your entries.</p>
                    {(!ocr.found.expiryNotice || ocr.found.name || ocr.found.batch) && <button
                      type="button"
                      onClick={() => {
                        setForm((old) => ({
                          ...old,
                          name: ocr.found.name || old.name,
                          batch: ocr.found.batch || old.batch,
                          expiry: ocr.found.expiryNotice ? old.expiry : ocr.found.expiry || old.expiry,
                          photoConfirmed: false,
                        }));
                        setOcr({ ...ocr, state: 'applied' });
                      }}
                    >
                      {ocr.found.expiryNotice ? 'Use name and batch only' : 'Use suggestions'}
                    </button>}
                  </div>
                )}
                {ocr.state === 'empty' && (
                  <div className="demo-mint">
                    <strong>OCR found no readable details · enter them manually</strong>
                    <p>Check the uploaded synthetic label against the name, batch and expiry below.</p>
                  </div>
                )}
                {ocr.state === 'failed' && (
                  <div className="demo-mint">
                    <strong>Assisted OCR unavailable · enter the details manually</strong>
                    <p>Check the uploaded synthetic label against the name, batch and expiry below.</p>
                  </div>
                )}
                <Field label="Candidate medicine name">
                  <input maxLength={200} required value={form.name} onChange={change('name')} />
                </Field>
                <Field label="Candidate batch">
                  <input maxLength={100} required value={form.batch} onChange={change('batch')} />
                </Field>
                <DateEntry label="Candidate expiry" value={form.expiry} onChange={change('expiry')} />
                <label className="demo-check">
                  <input
                    type="checkbox"
                    required
                    checked={form.photoConfirmed}
                    onChange={change('photoConfirmed')}
                  />
                  I manually checked these details against my synthetic label.
                </label>
              </>
            )}
          </>
        )}
        {step === 2 && (
          <>
            <h2>Condition & declaration</h2>
            <label className="demo-check">
              <input type="checkbox" required checked={form.sealed} onChange={change('sealed')} />
              The sample pack is sealed and unopened.
            </label>
            <Field label="Storage conditions">
              <textarea required maxLength={300} value={form.storage} onChange={change('storage')} />
            </Field>
            <label className="demo-check">
              <input type="checkbox" required checked={form.declared} onChange={change('declared')} />
              This is synthetic demo data. No physical medicine, medical data or real address is
              involved.
            </label>
          </>
        )}
        {step === 3 && (
          <>
            <h2>Check your donation</h2>
            <dl className="demo-details">
              <dt>Medicine</dt>
              <dd>{form.name}</dd>
              <dt>Quantity</dt>
              <dd>
                {form.quantity} {form.unit}
              </dd>
              <dt>Expiry</dt>
              <dd>{form.expiry}</dd>
              <dt>Batch</dt>
              <dd>{form.batch}</dd>
              <dt>Storage</dt>
              <dd>{form.storage}</dd>
            </dl>
            <div className="demo-mint">
              An administrator reviews this listing before NGOs can see it.
            </div>
          </>
        )}
        <div className="demo-actions">
          {step > 0 && (
            <button
              type="button"
              onClick={() => {
                setStep(step - 1);
                window.scrollTo?.({ top: 0 });
              }}
            >
              ← Back
            </button>
          )}
          <button className="demo-primary" disabled={step === 1 && (!photo || !form.photoConfirmed || ocr.state === 'running')}>
            {step === 3 ? 'Submit for review' : 'Continue →'}
          </button>
        </div>
      </form>
    </>
  );
}
