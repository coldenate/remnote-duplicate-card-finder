import { useState } from 'react';
import { render } from 'react-dom';
import { RemType } from '@remnote/plugin-sdk';
import { Finder } from '../src/Finder';
import { fixture } from './fixture';

function Demo() {
  const [visible, show] = useState(true);
  const [current, select] = useState('bio');
  const [copy, highlight] = useState('');
  const [f] = useState(() => {
    const data = fixture(RemType, id => {
      const source = data.rows.get(id)!.parent!;
      data.select(source);
      select(source);
      highlight(id);
    });
    data.courses('backward');
    const read = data.api.rem.findMany;
    data.api.rem.findMany = async ids => {
      const { promise, resolve } = Promise.withResolvers<void>();
      setTimeout(resolve, 350);
      await promise;
      return read(ids);
    };
    return data;
  });
  const course = f.rows.get(current)!;
  return <div style={{ display: 'flex', flexWrap: 'wrap', maxWidth: 1040, margin: 'auto' }}>
    <section style={{ flex: '1 1 370px', padding: 16 }} aria-label="Synthetic editor">
      <strong>Synthetic editor</strong>
      <p>{f.sources.map(({ id, title }) => <button key={id} onClick={() => {
        f.select(id); select(id); highlight('');
      }}>{title}</button>)}
      <button onClick={() => document.body.classList.toggle('dark')}>Toggle theme</button>
      <button onClick={() => show(!visible)}>{visible ? 'Close finder' : 'Reopen finder'}</button></p>
      <h2>{course.text?.join('')}</h2>
      {course.children?.map(id => {
        const row = f.rows.get(id)!;
        return <p key={id} style={{ background: copy === id ? 'var(--notice)' : undefined }}>
          {copy === id && 'Opened: '}{row.text?.join('')} {id.endsWith('-water') ? '←' : '→'} {row.backText?.join('')}
        </p>;
      })}
    </section>
    {visible && <div style={{ flex: '1 1 360px', minWidth: 0, border: '1px solid var(--line)' }}>
      <Finder api={f.api} />
    </div>}
  </div>;
}
render(<Demo />, document.getElementById('root'));
