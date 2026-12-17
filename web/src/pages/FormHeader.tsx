import { useEffect, useRef, useState } from 'react';
import { uploadFile } from './ContentKit';
import './FormHeader.css';

/** Selection stays in the header while its toolbar is being used. Only saved, server-sanitized HTML is loaded. */
export function HeaderEditor({ field, setField }: { field: any; setField: (patch: any) => void }) {
  const editor = useRef<HTMLDivElement>(null);
  const selection = useRef<Range | null>(null);
  const attachment = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState<string | null>(null);
  const [font, setFont] = useState('Segoe UI');
  const [size, setSize] = useState('24');
  const [active, setActive] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!editor.current) return;
    if (field.html) editor.current.innerHTML = field.html;
    else editor.current.textContent = field.label || '';
  }, [field.id]);
  const remember = () => {
    const s = window.getSelection();
    if (s?.rangeCount && editor.current?.contains(s.anchorNode)) {
      selection.current = s.getRangeAt(0).cloneRange();
      const element = s.anchorNode instanceof Element ? s.anchorNode : s.anchorNode?.parentElement;
      if (element) {
        const style = getComputedStyle(element);
        setFont(style.fontFamily.split(',')[0].replace(/["']/g, '').trim());
        setSize(String(Math.round(parseFloat(style.fontSize) * 0.75 * 2) / 2));
      }
      setActive(Object.fromEntries(['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'justifyLeft', 'justifyCenter', 'justifyRight'].map((cmd) => [cmd, document.queryCommandState(cmd)])));
    }
  };
  const restore = () => {
    editor.current?.focus();
    const s = window.getSelection();
    if (selection.current && editor.current?.contains(selection.current.commonAncestorContainer)) {
      s?.removeAllRanges(); s?.addRange(selection.current);
    }
  };
  const save = () => {
    if (editor.current) setField({ html: editor.current.innerHTML, label: (editor.current.textContent || '').slice(0, 500) });
    remember();
  };
  const command = (cmd: string, value?: string) => {
    restore(); document.execCommand(cmd, false, value); save();
  };
  const inlineStyle = (property: string, value: string) => {
    restore();
    const s = window.getSelection();
    if (!s?.rangeCount || !editor.current) return;
    const r = s.getRangeAt(0);
    if (!editor.current.contains(r.commonAncestorContainer)) return;
    const span = document.createElement('span');
    span.style.setProperty(property, value);
    span.append(r.extractContents());
    if (!span.textContent) span.append(document.createTextNode('\u200b'));
    r.insertNode(span); r.selectNodeContents(span); s.removeAllRanges(); s.addRange(r); save();
  };
  const lineHeight = (value: string) => {
    restore();
    const range = window.getSelection()?.rangeCount ? window.getSelection()!.getRangeAt(0) : null;
    if (!range || !editor.current) return;
    const blocks = [...editor.current.querySelectorAll<HTMLElement>('p,div,li,h1,h2,h3,h4,h5,h6,blockquote')].filter((el) => range.intersectsNode(el));
    if (blocks.length) blocks.forEach((el) => el.style.lineHeight = value);
    else {
      const block = document.createElement('div');
      block.style.lineHeight = value;
      while (editor.current.firstChild) block.append(editor.current.firstChild);
      editor.current.append(block);
    }
    save();
  };
  const addLink = (url: string, text?: string) => {
    if (!/^(https?:\/\/|mailto:|tel:|\/(?!\/))/i.test(url.trim())) { setError('Enter a valid web, email, or phone link.'); return; }
    restore();
    if (text && window.getSelection()?.isCollapsed) {
      document.execCommand('insertText', false, text);
      const r = window.getSelection()?.getRangeAt(0);
      if (r?.startContainer.nodeType === Node.TEXT_NODE) { r.setStart(r.startContainer, Math.max(0, r.startOffset - text.length)); }
    }
    command('createLink', url.trim()); setLink(null); setError('');
  };
  const buttons: [string, string, string][] = [
    ['bold', 'Bold', 'B'], ['italic', 'Italic', 'I'], ['underline', 'Underline', 'U'], ['strikeThrough', 'Strikethrough', 'S'],
    ['insertUnorderedList', 'Bulleted list', '• ≡'], ['insertOrderedList', 'Numbered list', '1. ≡'],
    ['outdent', 'Decrease indent', '⇤'], ['indent', 'Increase indent', '⇥'],
    ['justifyLeft', 'Align left', '≡'], ['justifyCenter', 'Align center', '≡'], ['justifyRight', 'Align right', '≡'],
    ['removeFormat', 'Clear formatting', 'A⌫'],
  ];
  return <div className="fh-editor">
    <div className="fh-toolbar" role="toolbar" aria-label="Header formatting">
      <select aria-label="Font" value={font} onChange={(e) => { setFont(e.target.value); command('fontName', e.target.value); }}>
        {['Segoe UI', 'Arial', 'Verdana', 'Georgia', 'Times New Roman', 'Courier New'].map((f) => <option key={f}>{f}</option>)}
      </select>
      <input aria-label="Font size" type="number" min="8" max="96" step="0.5" value={size} onChange={(e) => setSize(e.target.value)} onBlur={() => { const n = Number(size); if (n >= 8 && n <= 96) inlineStyle('font-size', `${n}pt`); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />
      {buttons.slice(0, 4).map(([cmd, title, glyph]) => <button key={cmd} type="button" title={title} aria-label={title} aria-pressed={active[cmd] || false} className={`fh-${cmd}`} onMouseDown={(e) => e.preventDefault()} onClick={() => command(cmd)}>{glyph}</button>)}
      <label className="fh-color" title="Highlight color">▰<input aria-label="Highlight color" type="color" defaultValue="#ffff00" onChange={(e) => command('hiliteColor', e.target.value)} /></label>
      <label className="fh-color" title="Text color">A<input aria-label="Text color" type="color" defaultValue="#111827" onChange={(e) => command('foreColor', e.target.value)} /></label>
      {buttons.slice(4).map(([cmd, title, glyph]) => <button key={cmd} type="button" title={title} aria-label={title} aria-pressed={active[cmd] || false} className={`fh-${cmd}`} onMouseDown={(e) => e.preventDefault()} onClick={() => command(cmd)}>{glyph}</button>)}
      <select aria-label="Line spacing" defaultValue="" onChange={(e) => lineHeight(e.target.value)}><option value="" disabled>↕ Spacing</option>{['1', '1.15', '1.5', '2', '2.5', '3'].map((v) => <option key={v}>{v}</option>)}</select>
      <button type="button" aria-label="Insert link" title="Insert link" onMouseDown={(e) => e.preventDefault()} onClick={() => { remember(); setLink('https://'); }}>🔗</button>
      <button type="button" aria-label="Remove link" title="Remove link" onMouseDown={(e) => e.preventDefault()} onClick={() => command('unlink')}>⛓</button>
      <button type="button" aria-label="Attach file" title="Attach file" disabled={busy} onMouseDown={(e) => e.preventDefault()} onClick={() => { remember(); attachment.current?.click(); }}>📎</button>
      <details className="fh-more"><summary aria-label="More formatting">•••</summary><div>{[['superscript', 'Superscript'], ['subscript', 'Subscript'], ['justifyFull', 'Justify'], ['undo', 'Undo'], ['redo', 'Redo']].map(([cmd, label]) => <button key={cmd} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => command(cmd)}>{label}</button>)}</div></details>
    </div>
    {link !== null && <div className="fh-link"><input aria-label="Link address" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" /><button type="button" className="btn small" onClick={() => addLink(link)}>Apply link</button><button type="button" className="btn small secondary" onClick={() => setLink(null)}>Cancel</button></div>}
    <input ref={attachment} type="file" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; setBusy(true); try { const u = await uploadFile(f); if (u) addLink(u.url, u.name); } finally { setBusy(false); e.target.value = ''; } }} />
    {error && <p role="alert">{error}</p>}
    <div ref={editor} className="fh-content" contentEditable suppressContentEditableWarning role="textbox" aria-label="Header text" aria-multiline="true" onInput={save} onKeyUp={remember} onMouseUp={remember} onBlur={remember} onPaste={(e) => { e.preventDefault(); command('insertText', e.clipboardData.getData('text/plain')); }} onDrop={(e) => e.preventDefault()} />
  </div>;
}
