import { englishSource } from './source-text.js';
export { englishSource } from './source-text.js';
import { ACTIVITY_TEXT_EN } from './activity-text-en.js';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const frames = Object.entries(ACTIVITY_TEXT_EN).map(([de, en]) => ({
  de, en, re: new RegExp('^' + de.split(/(\{\d+\})/).map((p) => /^\{\d+\}$/.test(p) ? '([\\s\\S]*?)' : escape(p)).join('') + '$'),
})).sort((a, b) => b.de.replace(/\{\d+\}/g, '').length - a.de.replace(/\{\d+\}/g, '').length);



/** Match complete generated frames, never translate arbitrary fragments in names, notes or messages. */
export function englishActivity(type: string, summary: string): string {
  if (!type || !summary || summary.length > 20000) return summary;
  for (const f of frames) {
    const match = f.re.exec(summary);
    if (!match) continue;
    const values = match.slice(1);
    if (type === 'contact.created') values[0] = englishSource(values[0]);
    return f.en.replace(/\{(\d+)\}/g, (_, i: string) => values[Number(i)] ?? '');
  }
  return summary;
}

export const STOCK_TEXT_EN: Record<string, string> = {
  'Keine Neuigkeit verpassen': 'Never miss an update',
  'Benachrichtigungen': 'Notifications',
  'Wir schicken dir eine kurze Mitteilung, wenn es etwas Neues gibt. Abbestellen geht jederzeit in den Browser-Einstellungen.': 'We will send you a short notification when there is an update. You can unsubscribe at any time in your browser settings.',
  'Fragen? Schreib uns!': 'Questions? Chat with us!',
  'Hallo 👋 Wie können wir helfen?': 'Hi 👋 How can we help?',
  'Vielen Dank für Ihren Anruf. Auf Wiederhören!': 'Thank you for calling. Goodbye!',
  'Guten Tag, Sie sprechen mit dem digitalen Assistenten von {{location.name}}. Wie kann ich Ihnen helfen?': 'Hello, you are speaking with the digital assistant at {{location.name}}. How can I help you?',
  'Hallo, Sie haben {{location.name}} erreicht. Gerade ist leider niemand erreichbar. Bitte hinterlassen Sie nach dem Signalton Ihren Namen und Ihre Nummer – wir rufen zurück.': 'Hello, you have reached {{location.name}}. Nobody is available right now. Please leave your name and number after the tone and we will call you back.',
  'Vorabankündigung: SEPA-Lastschrift am {{due_date}}': 'Advance notice: SEPA direct debit on {{due_date}}',
  'Hallo {{contact.first_name|}},\n\nam {{due_date}} ziehen wir {{total}} per SEPA-Lastschrift von deinem Konto {{iban}} ein:\n\n{{items}}\n\nMandatsreferenz: {{mandate_reference}}\nGläubiger-ID: {{creditor_id}}\n\nBitte sorge zum Fälligkeitstag für ausreichende Deckung. Bei Fragen antworte einfach auf diese E-Mail.\n\nViele Grüße\n{{location.name}}': 'Hello {{contact.first_name|}},\n\nOn {{due_date}}, we will collect {{total}} by SEPA direct debit from your account {{iban}}:\n\n{{items}}\n\nMandate reference: {{mandate_reference}}\nCreditor ID: {{creditor_id}}\n\nPlease ensure sufficient funds are available on the due date. If you have any questions, reply to this email.\n\nKind regards\n{{location.name}}',
  'Alles fürs Team': 'Everything for the team',
};
const SETTINGS_FIELDS = new Set(['title', 'text', 'button', 'greeting', 'default_greeting', 'goodbye', 'prenotify_subject', 'prenotify_body', 'topic']);
export function englishStockText(value: string): string { return STOCK_TEXT_EN[value] ?? value; }
export function englishStockSettings<T extends Record<string, any>>(settings: T): T {
  return Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, typeof value === 'string' && SETTINGS_FIELDS.has(key) ? englishStockText(value) : value])) as T;
}

const KIDS: Record<string, string> = { Notiz: 'note', Notizen: 'notes', Aufgabe: 'task', Aufgaben: 'tasks', Termin: 'appointment', Termine: 'appointments', Konversation: 'conversation', Konversationen: 'conversations', Nachricht: 'message', Nachrichten: 'messages', Aktivität: 'activity', Aktivitäten: 'activities', 'Formular-Einsendung': 'form submission', 'Formular-Einsendungen': 'form submissions', Seite: 'page', Seiten: 'pages', Version: 'version', Versionen: 'versions', 'Workflow-Lauf': 'workflow run', 'Workflow-Läufe': 'workflow runs', Element: 'element', Elemente: 'elements', Rechnung: 'invoice', Rechnungen: 'invoices' };
function englishKids(text: string): string { return text.replace(/weitere Einträge/g, 'additional entries').replace(/(\d+) ([^,]+)/g, (_, n, word) => `${n} ${KIDS[word] ?? word}`); }

/** English API views of legacy system data. Stored records and user-authored content remain untouched. */
export function englishSystemResponse<T>(body: T, path: string): T {
  const settings = /^\/api\/(?:settings|me|locations?|telephony|voice-ai|voice|contact-push|sepa)(?:\/|$)/.test(path);
  const chat = /^\/api\/team-chat/.test(path);
  const walk = (value: any, container = ''): any => {
    if (Array.isArray(value)) return value.map((x) => walk(x, container));
    if (!value || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) return value;
    const out: Record<string, any> = Object.create(null);
    for (const [key, v] of Object.entries(value)) {
      // Notes, messages, code and custom fields may contain any language by design.
      if (['custom', 'data', 'answers', 'notes', 'messages', 'content', 'html', 'code'].includes(key)) { out[key] = v; continue; }
      if (key === 'name' && v === 'Allgemein' && (value.is_default === 1 || value.is_default === true || container === 'projects')) out[key] = 'General';
      else if (key === 'project_name' && v === 'Allgemein') out[key] = 'General';
      else if (key === 'description' && v === 'Aufgaben ohne eigenes Projekt' && (value.is_default || container === 'projects')) out[key] = 'Tasks without a separate project';
      else if (key === 'source' && typeof v === 'string') { out[key] = englishSource(v); if (out[key] !== v) out.source_raw = v; }
      else if (key === 'summary' && typeof v === 'string' && typeof value.type === 'string' && 'contact_id' in value) out[key] = englishActivity(value.type, v);
      else if (key === 'kids_text' && typeof v === 'string') out[key] = englishKids(v);
      else if ((settings && SETTINGS_FIELDS.has(key) || chat && key === 'topic') && typeof v === 'string') out[key] = englishStockText(v);
      else out[key] = walk(v, key);
    }
    if (/^(Instagram|Messenger|Facebook|WhatsApp|Telegram)-Kontakt$/.test(out.first_name ?? '') && !out.last_name && /^(instagram|messenger|facebook|whatsapp|telegram)$/i.test(value.source || value.last_channel || '')) { out.first_name = out.first_name.replace(/-Kontakt$/, ' contact'); if (out.name === value.first_name) out.name = out.first_name; }
    return out;
  };
  return walk(body);
}
