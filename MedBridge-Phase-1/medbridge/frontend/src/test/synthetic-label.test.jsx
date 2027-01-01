import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DonationForm from '../demo/DonationForm';
import { recognizeLabel } from '../lib/ocr';

vi.mock('../lib/ocr', () => ({ recognizeLabel: vi.fn(), extractCandidates: vi.fn() }));
vi.mock('../demo/Shared', async importOriginal => {
  const shared = await importOriginal();
  return { ...shared, Photo: () => <span>Sample preview</span> };
});

it('fills the dynamic sample, preserves user edits and requires manual confirmation after OCR failure', async () => {
  recognizeLabel.mockRejectedValueOnce(new Error('Local assets unavailable'));
  const run = vi.fn().mockResolvedValue({ photoId: 9 });
  render(<MemoryRouter><DonationForm run={run} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Use synthetic sample details' }));
  expect(screen.getByLabelText('Medicine name').value).toMatch(/^Fictional tablets 500 mg /);
  expect(screen.getByLabelText('Batch number').value).toMatch(/^DEMO-/);
  expect(Date.parse(screen.getByLabelText('Expiry date').value) - Date.now()).toBeGreaterThan(90 * 86400_000);
  fireEvent.click(screen.getByRole('button', { name: 'Continue →' }));
  expect(screen.getByRole('button', { name: 'Download synthetic sample label' })).toBeEnabled();
  fireEvent.change(screen.getByLabelText(/Synthetic PNG or JPEG/), {
    target: {files: [new File(['synthetic'], 'sample.png', { type: 'image/png' })]},
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Read label with OCR' }));
  expect(await screen.findByText(/Assisted OCR unavailable/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Continue →' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Candidate medicine name'), {target: {value: 'Manually reviewed sample'}});
  expect(screen.getByLabelText('Candidate medicine name')).toHaveValue('Manually reviewed sample');
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.getByRole('button', { name: 'Continue →' })).toBeEnabled();
});
