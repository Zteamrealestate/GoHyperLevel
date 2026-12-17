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

export default {
 async fetch(request) {
  const url = new URL(request.url);
  if (url.pathname !== '/assets/TeamInboxKit-CEXB6txB.js' || request.method !== 'GET') return fetch(request);
  const headers = new Headers(request.headers);
  for (const k of ['if-none-match','if-modified-since','range','if-range']) headers.delete(k);
  const response = await fetch(new Request(request,{headers}));
  if(response.status !== 200 || !response.headers.get('content-type')?.includes('javascript')) return response;
  const js = await response.text();
  const marker = 'children:t.body}),e.jsx("span",{className:"tx-sys-time"';
  const out = new Headers(response.headers);
  for(const k of ['content-length','content-encoding','etag','last-modified','content-md5']) out.delete(k);
  out.set('cache-control','public, max-age=300, must-revalidate');
  if(js.split(marker).length !== 2) return new Response(js,{headers:out});
  const patched = js.replace('children:a(u==="waiting"?"Wartet":x)', 'children:u==="waiting"?"Waiting for contact":a(x)').replace(marker,()=>marker.replace('t.body','englishInboxEvent(t.type,t.body)'));
  out.set('x-inbox-language','en-v2');
  return new Response(patched+'\n'+"function englishInboxEvent(type, body) {\n    if (type === 'note' || !body)\n        return body;\n    const labels = {\n        Offen: 'Open', 'Wartet auf Kontakt': 'Waiting for contact', Erledigt: 'Done',\n        Niedrig: 'Low', Normal: 'Normal', Hoch: 'High', Dringend: 'Urgent',\n        'Neue Nachricht': 'New message', 'Antwort gesendet': 'Reply sent',\n        'Zurückstellen abgelaufen': 'Snooze expired', 'hat geantwortet': 'Replied',\n        'Zuständig am Kontakt': 'Contact owner', 'Geringste Auslastung': 'Least busy',\n        Reihum: 'Round robin', Zuweisungsregel: 'Assignment rule', Automatik: 'Automatic',\n        Antwort: 'Reply', niemand: 'Nobody',\n    };\n    const label = (value) => Object.hasOwn(labels, value) ? labels[value] : value;\n    if (type === 'snooze')\n        return body.replace(/^Zurückgestellt bis /, 'Snoozed until ').replace(/^Zurückstellen aufgehoben$/, 'Snooze cancelled');\n    if (type === 'auto' && body === 'Neu zugewiesen, weil die bisherige Person abwesend ist')\n        return 'Reassigned because the previous owner is away';\n    if (type === 'sla')\n        return body.replace(/^Erste Antwort überfällig \\(fällig /, 'First response overdue (due ').replace(/^Weitere Antwort überfällig \\(fällig /, 'Next response overdue (due ');\n    if (!['status', 'priority', 'assigned'].includes(type))\n        return body;\n    const [change, ...details] = body.split(' · ');\n    const reason = label(details.join(' · ')).replace(/^Keine Antwort seit (\\d+) Tagen$/, 'No reply for $1 days').replace(/^Regel „(.*)“$/, 'Rule “$1”');\n    const [from, to] = change.split(' → ');\n    if (!to)\n        return body;\n    const suffix = reason ? ' · ' + reason : '';\n    if (type === 'assigned')\n        return label(from) + ' → ' + (to === 'niemand' ? 'Nobody' : to) + suffix;\n    const prefix = type === 'priority' ? 'Priority' : 'Status';\n    return prefix + ': ' + label(from.replace(/^(Status|Priorität|Priority): /, '')) + ' → ' + label(to) + suffix;\n}\n"+'\n',{headers:out});
 }
};
