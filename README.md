# MedBridge

**Medicine donation, with a review step before any request.** December 2026 review build.

MedBridge is a prototype for coordinating donated surplus medicine. Instead of sending an unreviewed offer directly to a receiver, the donor records the label and condition, an administrator reviews the offer, and an eligible fictional NGO requests stock. The donor accepts a quantity and the NGO records a simulated collection with a one-time handoff code.

**Synthetic data only.** The prototype does not establish medicine authenticity or safety, verify an NGO's legal status, or authorize physical redistribution. Do not enter real medical data, identity documents or addresses. There are no payments.

## What the working build does

1. **Donor:** uploads the included synthetic label. Tesseract.js suggests name, batch and expiry in the browser. The donor must confirm or correct the details before submitting; manual entry remains available.
2. **Administrator:** reviews the submitted label, declared conditions and expiry, then approves or rejects the fictional offer with a note.
3. **NGO:** a verified fictional account can find approved stock by distance, category and expiry. A pending account cannot browse or request.
4. **Handoff:** the donor accepts a request and reserves quantity. The donor schedules a simulation and shares a private, expiring, attempt-limited code. The verified NGO records collection; the backend stores the resulting state and timeline.

The repository contains the Java app under `MedBridge-Phase-1/medbridge/`, despite that directory's historical name. The separate Flask/React experiment remains on `rebuild/flask-react` and is not used for this demonstration.

## Stack

React, React Router, Vite, Tailwind CSS tooling, Lucide icons and Tesseract.js in the browser; Java 17, Spring Boot, Spring Security, JDBC/JPA and MySQL 8.4 on the backend. Browser OCR runs on-device, using static worker and language assets; the separate synthetic label upload lets the demo administrator review it. This revision was prepared with material AI assistance.

## Run locally

Requirements: Java 17, Maven, Node 24 with npm, PowerShell 7 and Docker with the MySQL 8.4 image available. Install frontend dependencies once:

```powershell
Push-Location MedBridge-Phase-1/medbridge/frontend
npm ci
Pop-Location
```

From the repository root, start the isolated loopback database and backend:

```powershell
pwsh -File ./scripts/phase5-demo.ps1 -Action Database
pwsh -File ./scripts/phase5-demo.ps1 -Action Backend
```

From a second terminal:

```powershell
pwsh -File ./scripts/phase5-demo.ps1 -Action Frontend
```

Open `http://127.0.0.1:5173/login`, choose a fictional role, then select **Login**. The role selector is local-only. Download the synthetic sample on step 2 of **New donation**. Use separate sign-ins for each role. On browser refresh, sign in again; the database records persist. Stop the processes with Ctrl+C and use `-Action StopDatabase` to stop MySQL without removing data.

Backend and frontend tests run with `mvn verify` in `backend` (Docker is required for the Testcontainers checks) and `npm test` plus `npm run test:safety` in `frontend`. The quick start above also needs Docker, because the local database is a MySQL container.

## Hosted status and limits

WHO guidance discourages donating patient-returned medicines and asks for a year of shelf life on arrival for donated stock. This is a synthetic workflow prototype: it has not established that the model is lawful or safe, and real use would need pharmacist and legal review.

The earlier temporary review deployment expired; its URL is not a supported way to run the project. The source and offline/local walkthrough remain usable. Before a real pilot, MedBridge would need pharmacy and legal review, verified partner institutions, storage and custody rules, image retention controls and field testing. The prototype does not claim clinical or environmental outcomes.
