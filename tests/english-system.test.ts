import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestApp } from './helpers.js';
import { englishActivity, englishSource, englishStockSettings, englishSystemResponse, STOCK_TEXT_EN } from '../server/i18n/system-english.js';
import { ACTIVITY_TEXT_EN } from '../server/i18n/activity-text-en.js';
import { logActivity } from '../server/services/contacts.js';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

it('translates generated frames while preserving captured customer text and non-ASCII names', () => {
  expect(englishActivity('contact.created', 'Kontakt angelegt (Formular: Buyer Putting Offer - 1st Step)')).toBe('Contact created (Form: Buyer Putting Offer - 1st Step)');
  expect(englishActivity('form.submitted', 'Formular „Für Müller & Söhne“ ausgefüllt')).toBe('Form “Für Müller & Söhne” submitted');
  expect(englishActivity('tag.added', 'Tag „Käufer für München“ hinzugefügt')).toBe('Tag “Käufer für München” added');
  expect(englishActivity('note.added', 'Private Notiz vom Kunden')).toBe('Private Notiz vom Kunden');
  expect(englishSource('Formular: Haus für Müller')).toBe('Form: Haus für Müller');
});

it('only localizes known system fields and keeps raw sources available for editing', () => {
  const body = { source: 'Formular: Buyer', custom: { source: 'Formular: User text' }, notes: [{ body: 'Notiz hinzugefügt' }], messages: [{ body: 'Kontakt angelegt (manuell)' }], activities: [{ type: 'form.submitted', contact_id: 'c', summary: 'Formular „Buyer“ ausgefüllt', data: { answers: { title: 'Keine Neuigkeit verpassen' } } }], kids_text: '2 Notizen, weitere Einträge' };
  const out = englishSystemResponse(body, '/api/contacts/c');
  expect(out.source).toBe('Form: Buyer');
  expect((out as any).source_raw).toBe(body.source);
  expect(out.custom).toBe(body.custom);
  expect(out.notes).toBe(body.notes);
  expect(out.messages).toBe(body.messages);
  expect(out.activities[0].summary).toBe('Form “Buyer” submitted');
  expect(out.activities[0].data).toBe(body.activities[0].data);
  expect(out.kids_text).toBe('2 notes, additional entries');
  expect(body.source).toBe('Formular: Buyer');
});

it('localizes an old conversation placeholder even when its contact source is not selected by the inbox query', () => {
  const value = Object.assign(Object.create(null), { first_name: 'Instagram-Kontakt', last_name: '', last_channel: 'instagram', contact_id: 'c' });
  expect(englishSystemResponse(value, '/api/conversations').first_name).toBe('Instagram contact');
});

it('displays the untouched default project in English without changing custom project names', () => {
  const raw = [{ id: 'p', is_default: 1, name: 'Allgemein', description: 'Aufgaben ohne eigenes Projekt' }, { id: 'c', is_default: 0, name: 'Für Müller', description: 'Custom description' }];
  const view = englishSystemResponse(raw, '/api/pm/projects');
  expect(view[0]).toMatchObject({ name: 'General', description: 'Tasks without a separate project' });
  expect(view[1]).toEqual(raw[1]);
  expect(raw[0].name).toBe('Allgemein');
});

it('translates stock defaults without changing merge fields or customized copy', () => {
  for (const [de, en] of Object.entries(STOCK_TEXT_EN)) expect(en.match(/\{\{[^}]+\}\}/g)?.sort() ?? []).toEqual(de.match(/\{\{[^}]+\}\}/g)?.sort() ?? []);
  expect(englishStockSettings({ greeting: 'Hallo 👋 Wie können wir helfen?', goodbye: 'My customized goodbye', secret: 'Benachrichtigungen' })).toEqual({ greeting: 'Hi 👋 How can we help?', goodbye: 'My customized goodbye', secret: 'Benachrichtigungen' });
});

it('translates every shipped helpdesk category while keeping its canonical value', async () => {
  const { defaultHelpdeskSettings } = await import('../server/services/helpdesk.js');
  const { setLocale, tr } = await import('../web/src/i18n/index');
  const raw = defaultHelpdeskSettings().categories;
  await setLocale('en', { remember: false, also: ['helpdesk'] });
  try {
    const options = raw.map((value) => [value, tr('helpdesk')(value)]);
    expect(options.map(([value]) => value)).toEqual(raw);
    expect(options.map(([, label]) => label).join(' ')).not.toMatch(/Allgemein|Technik|Rechnung|Reklamation/);
  } finally { await setLocale('de', { remember: false }); }
});

it('keeps captured placeholders consistent in every generated activity translation', () => {
  for (const [de, en] of Object.entries(ACTIVITY_TEXT_EN)) expect(en.match(/\{\d+\}/g)?.sort() ?? [], de).toEqual(de.match(/\{\d+\}/g)?.sort() ?? []);
});

it('has no untranslated German labels in direct tab arrays', () => {
  const failures: string[] = [];
  const german = new Set(['Bericht', 'Werbung: CPL & ROAS', 'Tracking & Werbekonten', 'Wasserfall', 'Hebel', 'Prognose', 'Pro Kunde', 'Steuern', 'Zufriedenheit (CSAT)', 'Weiterempfehlung (NPS)', 'E-Mail']);
  const scan = (dir: string) => {
    for (const file of readdirSync(dir)) {
      const path = join(dir, file);
      if (statSync(path).isDirectory()) { scan(path); continue; }
      if (!path.endsWith('.tsx')) continue;
      const sf = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const visit = (n: ts.Node) => {
        if (ts.isJsxAttribute(n) && n.name.getText(sf) === 'tabs' && n.initializer && ts.isJsxExpression(n.initializer) && n.initializer.expression && ts.isArrayLiteralExpression(n.initializer.expression)) {
          for (const row of n.initializer.expression.elements) if (ts.isArrayLiteralExpression(row) && row.elements[1] && ts.isStringLiteral(row.elements[1]) && german.has(row.elements[1].text)) failures.push(`${path}: ${row.elements[1].text}`);
        }
        ts.forEachChild(n, visit);
      };
      visit(sf);
    }
  };
  scan('web/src');
  expect(failures).toEqual([]);
});

describe('English API views of legacy activity', () => {
  let t: Awaited<ReturnType<typeof startTestApp>>;
  beforeAll(async () => { t = await startTestApp(); await t.setup(); }, 60000);
  afterAll(async () => { await t?.close(); });
  it('fixes the screenshot in contacts, activity and dashboard without rewriting canonical contact data', async () => {
    const c = (await t.api.post('/api/contacts', { first_name: 'Buyer', source: 'Formular: Buyer form' })).data;
    t.app.db.insert('activities', { id: 'legacy_form', location_id: t.api.location, contact_id: c.id, type: 'form.submitted', summary: 'Formular „Buyer form“ ausgefüllt', data: {}, created_at: new Date().toISOString() });
    logActivity(t.app, t.api.location, c.id, 'tag.added', 'Tag „Buyer“ hinzugefügt');
    const en = (await t.api.get(`/api/contacts/${c.id}`, { 'x-pghl-lang': 'en' })).data;
    expect(en.source).toBe('Form: Buyer form');
    expect(en.source_raw).toBe('Formular: Buyer form');
    expect(en.activities.map((a: any) => a.summary)).toContain('Form “Buyer form” submitted');
    expect(en.activities.some((a: any) => a.summary === 'Tag “Buyer” added')).toBe(true);
    const raw = (await t.api.get(`/api/contacts/${c.id}`)).data;
    expect(raw.source).toBe('Formular: Buyer form');
    expect(raw.activities.find((a: any) => a.id === 'legacy_form').summary).toBe('Formular „Buyer form“ ausgefüllt');
    const dashboard = (await t.api.get('/api/dashboard', { 'x-pghl-lang': 'en' })).data;
    expect(dashboard.sources.some((s: any) => s.source === 'Form: Buyer form')).toBe(true);
  });  it('renames only the untouched built-in German team channel', async () => {
    t.app.db.insert('teamchat_channels', { id: 'legacy_general', location_id: t.api.location, kind: 'public', name: 'allgemein', topic: 'Alles fürs Team', dm_key: null, created_by: null, created_by_name: 'HyperLevel', slack_mirror: 0, archived_at: null, last_message_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    const channels = (await t.api.get('/api/team-chat/channels', { 'x-pghl-lang': 'en' })).data.channels;
    expect(channels.find((c: any) => c.id === 'legacy_general')).toMatchObject({ name: 'general', topic: 'Everything for the team' });
  });

});
