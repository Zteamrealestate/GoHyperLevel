import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestApp } from './helpers.js';
import { sanitizeHtml } from '../server/services/wiki-markdown.js';
import { upgradeContentField } from '../server/services/form-fields.js';
import { buildScreens } from '../server/services/form-logic.js';

describe('form header and image content', () => {
  let t: Awaited<ReturnType<typeof startTestApp>>;
  beforeAll(async () => { t = await startTestApp(); await t.setup(); }, 60000);
  afterAll(async () => { await t?.close(); });
  it('preserves formatting and images across save, renders them, and never requires or stores answers for them', async () => {
    const html = '<div style="font-family:Segoe UI;font-size:13.5pt;line-height:1.5;text-align:center"><b>Buyer offer</b><u>Start here</u><span style="color:#aa0000;background-color:#ffff00">Hello</span><a href="https://example.com">Details</a></div><ol><li>First</li></ol>';
    const created = await t.api.post('/api/forms', { name: 'Content', fields: [
      { id: 'header', name: 'header', type: 'heading', label: 'Buyer offer', html, required: true },
      { id: 'photo', name: 'photo', type: 'image', label: 'A home', src: 'https://example.com/home.png', required: true },
      { id: 'name', name: 'first_name', type: 'text', label: 'Name', required: true },
    ] });
    expect(created.status).toBe(200);
    const form = (await t.api.get(`/api/forms/${created.data.id}`)).data;
    expect(form.fields[0].html).toContain('font-size:13.5pt');
    expect(form.fields[1]).toMatchObject({ type: 'image', src: 'https://example.com/home.png', required: false });
    expect(buildScreens(form.fields, 'typeform').map((s) => s.fields.map((f) => f.id))).toEqual([['header', 'photo', 'name']]);
    const page = await (await t.api.raw(`/f/${form.id}`)).text();
    expect(page).toContain('<img src="https://example.com/home.png" alt="A home"');
    expect(page).toContain('font-family:Segoe UI');
    expect(page).toContain('<u>Start here</u>');
    expect((await t.api.post(`/api/public/forms/${form.id}/submit`, { first_name: 'Buyer' })).status).toBe(200);
    const subs = (await t.api.get(`/api/forms/${form.id}/submissions`)).data;
    expect(subs[0].data).not.toHaveProperty('A home');
    expect(subs[0].data).not.toHaveProperty('Buyer offer');
  });
  it('reads older encoded headers and images without exposing their metadata as text', () => {
    const header = upgradeContentField({ id: 'h', type: 'heading', name: 'header', label: 'ZH1:[["span",{"font-weight":"bold"},"",["span",{"font-size":"21px"},"","OFFER TIME!"]]]' });
    expect(header.html).toContain('font-weight:bold');
    expect(header.html).toContain('font-size:21px');
    expect(header.label).toBe('OFFER TIME!');
    const image = upgradeContentField({ id: 'i', type: 'heading', name: 'image', label: 'ZI1:["/uploads/home.png",53,"center",""]' });
    expect(image).toMatchObject({ type: 'image', src: '/uploads/home.png', image_width: 53, image_align: 'center' });
  });
  it('rejects active HTML, unsafe URLs, event handlers and CSS while keeping presentation', () => {
    const safe = sanitizeHtml('<script>alert(1)</script><svg onload="alert(1)"></svg><img src=x onerror=alert(1)><a href="jav&#x61;script:alert(1)" onclick="alert(1)">Click</a><span style="font-size:13.5pt;background-image:url(https://evil.test);color:#ff0000;position:fixed">Text</span>', 'form');
    expect(safe).not.toMatch(/script|onload|onerror|onclick|background-image|position|<img|<svg/);
    expect(safe).toContain('font-size:13.5pt;color:#ff0000');
  });
});
