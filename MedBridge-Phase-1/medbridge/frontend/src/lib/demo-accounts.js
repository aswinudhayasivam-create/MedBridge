// Intentionally public FICTIONAL credentials. Only exposed by isolated local or explicitly public synthetic demo entries.
export const demoAccounts = (__MEDBRIDGE_DEMO_SERVER__ || __MEDBRIDGE_PUBLIC_DEMO_BUILD__ || import.meta.env.MODE === 'test') ? [
  { label: 'Donor', name: 'Meera K', email: 'meera@medbridge.test', password: 'DemoDonor2026!' },
  { label: 'Verified NGO', name: 'Divya Rao · Verified test NGO', email: 'divya@medbridge.test', password: 'DemoNgo2026!' },
  { label: 'Pending NGO', name: 'Pending test NGO', email: 'pending@medbridge.test', password: 'DemoPending2026!' },
  { label: 'Admin', name: 'MedBridge Review Team', email: 'admin@medbridge.test', password: 'DemoAdmin2026!' },
] : [];
