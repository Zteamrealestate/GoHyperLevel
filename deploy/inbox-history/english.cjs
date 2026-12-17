function englishInboxEvent(type, body) {
    if (type === 'note' || !body)
        return body;
    const labels = {
        Offen: 'Open', 'Wartet auf Kontakt': 'Waiting for contact', Erledigt: 'Done',
        Niedrig: 'Low', Normal: 'Normal', Hoch: 'High', Dringend: 'Urgent',
        'Neue Nachricht': 'New message', 'Antwort gesendet': 'Reply sent',
        'Zurückstellen abgelaufen': 'Snooze expired', 'hat geantwortet': 'Replied',
        'Zuständig am Kontakt': 'Contact owner', 'Geringste Auslastung': 'Least busy',
        Reihum: 'Round robin', Zuweisungsregel: 'Assignment rule', Automatik: 'Automatic',
        Antwort: 'Reply', niemand: 'Nobody',
    };
    const label = (value) => Object.hasOwn(labels, value) ? labels[value] : value;
    if (type === 'snooze')
        return body.replace(/^Zurückgestellt bis /, 'Snoozed until ').replace(/^Zurückstellen aufgehoben$/, 'Snooze cancelled');
    if (type === 'auto' && body === 'Neu zugewiesen, weil die bisherige Person abwesend ist')
        return 'Reassigned because the previous owner is away';
    if (type === 'sla')
        return body.replace(/^Erste Antwort überfällig \(fällig /, 'First response overdue (due ').replace(/^Weitere Antwort überfällig \(fällig /, 'Next response overdue (due ');
    if (!['status', 'priority', 'assigned'].includes(type))
        return body;
    const [change, ...details] = body.split(' · ');
    const reason = label(details.join(' · ')).replace(/^Keine Antwort seit (\d+) Tagen$/, 'No reply for $1 days').replace(/^Regel „(.*)“$/, 'Rule “$1”');
    const [from, to] = change.split(' → ');
    if (!to)
        return body;
    const suffix = reason ? ' · ' + reason : '';
    if (type === 'assigned')
        return label(from) + ' → ' + (to === 'niemand' ? 'Nobody' : to) + suffix;
    const prefix = type === 'priority' ? 'Priority' : 'Status';
    return prefix + ': ' + label(from.replace(/^(Status|Priorität|Priority): /, '')) + ' → ' + label(to) + suffix;
}
const fs = require('node:fs');
const path = 'dist-server/server/services/teaminbox-store.js';
const source = fs.readFileSync(path,'utf8');
const needle = '...r, mentions: safe(r.mentions, []), data: safe(r.data, {})';
if (!source.includes('function englishInboxEvent(')) {
  if (source.split(needle).length !== 2) throw Error('Unexpected timeline version');
  const updated = source.replace(needle, '...r, body: englishInboxEvent(r.type, r.body), mentions: safe(r.mentions, []), data: safe(r.data, {})') + '\n' + englishInboxEvent.toString() + '\n';
  fs.writeFileSync(path+'.new',updated);
  fs.renameSync(path+'.new',path);
}
console.log('English timeline installed',englishInboxEvent('status','Status: Offen → Wartet auf Kontakt'),englishInboxEvent('status','Status: Wartet auf Kontakt → Offen'));
