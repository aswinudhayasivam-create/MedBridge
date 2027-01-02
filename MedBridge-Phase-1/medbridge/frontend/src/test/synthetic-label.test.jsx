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

it('shows OCR differences without overwriting entered values or confirming them', async () => {
  const { extractCandidates } = await import('../lib/ocr');
  recognizeLabel.mockResolvedValueOnce('synthetic readable text');
  extractCandidates.mockReturnValueOnce({ name: 'Different fictional sample', batch: 'DEMO-OTHER', expiry: '2028-08-15' });
  const run = vi.fn().mockResolvedValue({ photoId: 10 });
  render(<MemoryRouter><DonationForm run={run} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Use synthetic sample details' }));
  const entered = screen.getByLabelText('Medicine name').value;
  fireEvent.click(screen.getByRole('button', { name: 'Continue →' }));
  fireEvent.change(screen.getByLabelText(/Synthetic PNG or JPEG/), {
    target: {files: [new File(['synthetic'], 'sample.png', { type: 'image/png' })]},
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Read label with OCR' }));
  expect(await screen.findByText(/Medicine name: Different fictional sample · Different from entry/)).toBeVisible();
  expect(screen.getByLabelText('Candidate medicine name')).toHaveValue(entered);
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Use suggestions' }));
  expect(screen.getByLabelText('Candidate medicine name')).toHaveValue('Different fictional sample');
  expect(screen.getByRole('checkbox')).not.toBeChecked();
});

it('keeps uncertain dates out of applied suggestions and explains shelf life even without suggestions', async () => {
  const { extractCandidates } = await import('../lib/ocr');
  const reader = await vi.importActual('../lib/ocr');
  for (const text of ['Sample drug\nEXP 05/08/2027', 'MFD 09/2025\nShelf life 24 months']) {
    recognizeLabel.mockResolvedValueOnce(text);
    extractCandidates.mockReturnValueOnce(reader.extractCandidates(text));
  }
  render(<MemoryRouter><DonationForm run={vi.fn().mockResolvedValue({ photoId: 11 })} /></MemoryRouter>);
  fireEvent.click(screen.getByText('Use synthetic sample details'));
  fireEvent.click(screen.getByText('Continue →'));
  fireEvent.change(screen.getByLabelText(/Synthetic PNG or JPEG/), {
    target: {files: [new File(['synthetic'], 'sample.png', { type: 'image/png' })]},
  });
  const scan = await screen.findByText('Read label with OCR');
  const entered = screen.getByLabelText('Candidate expiry').value;
  fireEvent.click(scan);
  expect(await screen.findByText(/Uncertain expiry/)).toBeVisible();
  fireEvent.click(screen.getByText('Use name and batch only'));
  expect(screen.getByLabelText('Candidate expiry')).toHaveValue(entered);
  expect(screen.getByText(/Uncertain expiry/)).toBeVisible();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(scan);
  expect(await screen.findByText(/manufacturing date and shelf life/)).toBeVisible();
  expect(screen.getByText(/OCR found no readable/)).toBeVisible();
  expect(screen.getByRole('checkbox')).not.toBeChecked();
});
