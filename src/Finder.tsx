import { useLayoutEffect, useRef, useState } from 'react';
import { compare, currentDocument, openCopy, type Reader, type Report, type Source } from './scan';

const perPage = 6;
const directionLabels = { forward: 'Forward', backward: 'Reverse only', both: 'Both directions' };
export function Results({ report, open }: {
  report: Report; open: (id: string) => void;
}) {
  const [position, setPosition] = useState({ group: 0, offset: 0 });
  const { sources, groups, excluded, checked, missing, capped, partial } = report;
  const { group, offset } = position;
  const current = groups[group];
  const notEnough = sources.length - missing.length < 2;
  const heading = useRef<HTMLHeadingElement>(null);
  function page(nextGroup: number, nextOffset = 0) {
    setPosition({ group: nextGroup, offset: nextOffset });
    heading.current?.focus();
  }
  return <section className="results" aria-label="Comparison results">
    {partial && <div role="alert" className="finder-coverage-alert">
      <strong>Partial coverage</strong>
      {capped && <p>Reached the 2,000 Rem limit. Try smaller documents.</p>}
      {report.linksCapped && <p>Too many repeated or invalid child links. Try smaller documents.</p>}
      {missing.map(i => <p key={i}>Source {i + 1} is missing or no longer a document. Remove it and try again.</p>)}
      {excluded.unavailable > 0 && <p>{excluded.unavailable} inaccessible or moved. Their branches may be missing.</p>}
      {notEnough && <p>Comparison stopped. Two readable documents are required.</p>}
    </div>}
    <h2 ref={heading} tabIndex={-1} aria-live="polite">
      {current ? `Match ${group + 1} of ${groups.length}` : notEnough ? 'Not compared' :
        partial ? 'No matches in the checked portion' : 'No exact matches'}
    </h2>
    <details>
      <summary>{checked.toLocaleString()} Rem requested · Exclusions</summary>
      <dl>
        <dt>Portal branches</dt><dd>{excluded.portals}</dd>
        <dt>Repeated IDs</dt><dd>{excluded.repeated}</dd>
        <dt>Complex cards</dt><dd>{excluded.complex}</dd>
        <dt>Rich content</dt><dd>{excluded.rich}</dd>
        <dt>Paused or disabled</dt><dd>{excluded.inactive}</dd>
        <dt>Other notes or empty sides</dt><dd>{excluded.other}</dd>
        <dt>Unavailable (including sources)</dt><dd>{excluded.unavailable + missing.length}</dd>
      </dl>
    </details>
    {current && <>
      <article>
        <div className="meta">{directionLabels[current.direction]} · {current.copies.length} copies</div>
        <h3 dir="auto">{current.question}</h3>
        <p dir="auto" className="answer">{current.answer}</p>
        <ul aria-label="Open copies in context">
          {current.copies.slice(offset, offset + perPage).map(({ id, source }, i) =>
            <li key={id}><button className="copy" onClick={() => open(id)}>
              <span>{source + 1}. {sources[source].title}</span><span>Open {offset + i + 1} ↗</span>
            </button></li>)}
        </ul>
        {current.copies.length > perPage && <nav aria-label="Copies">
          <button disabled={!offset} onClick={() => page(group, offset - perPage)}>Earlier copies</button>
          <button disabled={offset + perPage >= current.copies.length} onClick={() => page(group, offset + perPage)}>More copies</button>
        </nav>}
      </article>
      {groups.length > 1 && <nav aria-label="Matches">
        <button disabled={!group} onClick={() => page(group - 1)}>Previous match</button>
        <button disabled={group === groups.length - 1} onClick={() => page(group + 1)}>Next match</button>
      </nav>}
    </>}
  </section>;
}

export function bindScanEscape(root: HTMLElement, cancel: () => void) {
  // Clicking static text moves focus to the widget document's body.
  const doc = root.ownerDocument;
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return;
    if (event.target !== doc.body && !root.contains(event.target as Node)) return;
    event.preventDefault();
    event.stopPropagation();
    cancel();
  };
  doc.addEventListener('keydown', onKeyDown);
  return () => doc.removeEventListener('keydown', onKeyDown);
}

export function Finder({ api }: { api: Reader }) {
  const [sources, setSources] = useState<Source[]>([]);
  const [report, setReport] = useState<Report>();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState<'add' | 'scan' | 'open'>();
  const active = useRef<AbortController>();
  const panel = useRef<HTMLElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const compareButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => () => active.current?.abort(), []);
  useLayoutEffect(() => {
    if (active.current && !busy && !report && !status) {
      (sources.length === 5 ? compareButton : addButton).current?.focus();
    }
  }, [sources, busy, report, status]);

  function update(next: Source[]) {
    setReport(undefined);
    setStatus('');
    setSources(next);
  }
  function cancel() {
    active.current?.abort();
    setBusy(undefined);
    setStatus('Comparison canceled. No results kept.');
    compareButton.current?.focus();
  }
  async function run(action: 'add' | 'scan' | 'open', id?: string) {
    if (busy) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setBusy(action);
    setStatus('');
    try {
      if (action === 'add') {
        const source = await currentDocument(api, signal);
        if (signal.aborted) return;
        if (!source) setStatus('Open a document in the editor first.');
        else if (sources.some(item => item.id === source.id)) setStatus('Already added. Open a different document.');
        else update([...sources, source]);
      } else if (action === 'scan') {
        setReport(undefined);
        const result = await compare(api, sources, signal, n => setStatus(`Comparing… ${n.toLocaleString()} Rem requested`));
        if (!signal.aborted) {
          setStatus('');
          setSources(result.sources);
          setReport(result);
        }
      } else if (id && !await openCopy(api, id, signal) && !signal.aborted) {
        setStatus('Copy unavailable. Compare again to refresh the report.');
      }
    } catch {
      if (!signal.aborted) setStatus('Could not read the requested notes. Check access and try again.');
    } finally {
      if (!signal.aborted) {
        setBusy(undefined);
        if (action === 'add' && addButton.current && !addButton.current.disabled) addButton.current.focus();
      }
    }
  }
  const scanning = busy === 'scan';
  useLayoutEffect(() => {
    if (scanning && panel.current) return bindScanEscape(panel.current, cancel);
  }, [scanning]);
  return <main className="finder" ref={panel}>
    <h1>Duplicate cards</h1>
    <p className="intro">Find identical questions, answers and directions across 2–5 documents.</p>
    <section aria-label="Source documents">
      <header>
        <h2>Documents <span>{sources.length} / 5</span></h2>
        {!!sources.length && <button className="text" disabled={!!busy} onClick={() => update([])}>Clear all</button>}
      </header>
      <ol>
        {sources.map((source, i) => <li key={source.id}>
          <span className="number">{i + 1}</span><span dir="auto">{source.title}</span>
          <button className="text" aria-label={`Remove source ${i + 1}: ${source.title}`} disabled={!!busy} onClick={() => {
            update(sources.filter(item => item !== source));
          }}>Remove</button>
        </li>)}
      </ol>
      <button className="add" ref={addButton} disabled={!!busy || sources.length >= 5} onClick={() => run('add')}>
        {busy === 'add' ? 'Reading document…' : sources.length === 5 ? '5 documents added' : '+ Add current document'}
      </button>
      {sources.length < 2 && <p className="hint">{sources.length ? 'Open another document, then add it here.' : 'Open a document in the editor to get started.'}</p>}
    </section>
    <button className="primary" ref={compareButton} disabled={sources.length < 2 || (!!busy && !scanning)}
      onClick={() => scanning ? cancel() : run('scan')}>
      {scanning ? 'Cancel' : report ? 'Compare again' : 'Compare cards'}
    </button>
    <div role="status">{status}</div>
    {report && <Results report={report} open={id => run('open', id)} />}
    <footer>Read only · Basic text cards · 2,000 Rem limit</footer>
  </main>;
}
