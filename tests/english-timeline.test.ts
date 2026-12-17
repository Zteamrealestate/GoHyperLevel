import { expect, it } from 'vitest';
import { englishInboxEvent } from '../server/services/teaminbox-store.js';

it('renders historical and new status changes in English without altering notes', () => {
  const old = 'Status: Offen → Wartet auf Kontakt';
  expect(englishInboxEvent('status', old)).toBe('Status: Open → Waiting for contact');
  expect(englishInboxEvent('status', 'Status: Wartet auf Kontakt → Offen')).toBe('Status: Waiting for contact → Open');
  expect(englishInboxEvent('status', 'Status: Erledigt → Offen · Neue Nachricht')).toBe('Status: Done → Open · New message');
  expect(englishInboxEvent('note', old)).toBe(old);
  expect(englishInboxEvent('priority', 'Priorität: Normal → Hoch')).toBe('Priority: Normal → High');
});
