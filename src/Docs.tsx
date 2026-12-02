import { useState } from 'react';
import { storeUpload, useFileUrl, delFile } from './files';
import type { DocCategory, DocFile, PetDoc } from './types';
import { Icon, PetArt, Sheet, Field, Confirm, Row, Top, Empty, PetPicker, useApp } from './ui';
import { DOC_CAT, fmtDate, today, uid, readFile, compressImage, dataUrlToBlobUrl, recordTitle, daysBetween } from './util';

export function DocsScreen({ id }: { id: string }) {
  const { s, sheet, push } = useApp();
  const [cat, setCat] = useState<'all' | DocCategory>('all');
  const p = s.pets.find(x => x.id === id);
  if (!p) return null;
  const docs = s.docs.filter(d => d.petId === id).sort((a, b) => (b.issueDate || b.createdAt).localeCompare(a.issueDate || a.createdAt));
  const cats = (Object.keys(DOC_CAT) as DocCategory[]).filter(c => docs.some(d => d.category === c));
  const list = docs.filter(d => cat === 'all' || d.category === cat);
  return (
    <div className="screen">
      <Top backLabel={p.name} />
      <header className="page-head with-art"><PetArt pet={p} size={52} /><h1>Документы</h1></header>
      {cats.length > 1 && (
        <div className="chips scroll">
          <button className={'chip' + (cat === 'all' ? ' on' : '')} onClick={() => setCat('all')}>Все</button>
          {cats.map(c => <button key={c} className={'chip' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{DOC_CAT[c]}</button>)}
        </div>
      )}
      {list.length === 0 ? <Empty icon="doc" title="Документов пока нет" text="Сфотографируй ветпаспорт, договор страховки или справку — найдёшь за секунду." /> : (
        <div className="card list">
          {list.map(d => <Row key={d.id} icon="file" title={d.title} sub={docSub(d)} onClick={() => push({ n: 'doc', id: d.id })} />)}
        </div>
      )}
      <button className="btn primary wide" onClick={() => sheet(<DocForm petId={id} />)}><Icon n="plus" s={20} />Добавить документ</button>
      <p className="note center">Электронная копия не заменяет оригинал, когда он требуется</p>
    </div>
  );
}

const docSub = (d: PetDoc) => {
  const parts: string[] = [DOC_CAT[d.category]];
  if (d.expiry) {
    const n = daysBetween(today(), d.expiry);
    parts.push(n < 0 ? 'срок истёк' : `действует до ${fmtDate(d.expiry)}`);
  } else if (d.issueDate) parts.push(fmtDate(d.issueDate));
  if (!d.file) parts.push('без файла');
  return parts.join(' · ');
};

export function DocForm({ petId, doc, pickPet, preset }: { petId?: string; doc?: PetDoc; pickPet?: boolean; preset?: Partial<PetDoc> }) {
  const { s, mut, close, toast, push } = useApp();
  const [d, setD] = useState<PetDoc>(doc ?? { id: uid(), petId: petId || '', title: '', category: 'passport', createdAt: new Date().toISOString(), ...preset });
  const [busy, setBusy] = useState(false);
  const set = (x: Partial<PetDoc>) => setD({ ...d, ...x });
  const recs = s.records.filter(r => r.petId === d.petId).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
  const save = () => {
    if (!d.petId) return toast('Выбери питомца');
    if (!d.title.trim()) return toast('Как назвать документ?');
    mut(x => { const i = x.docs.findIndex(y => y.id === d.id); const v = { ...d, title: d.title.trim() }; if (i >= 0) x.docs[i] = v; else x.docs.push(v); });
    close(); toast('Документ сохранён');
    if (!doc && pickPet) push({ n: 'docs', id: d.petId });
  };
  return (
    <Sheet title={doc ? 'Изменить документ' : 'Новый документ'}>
      {pickPet && !doc && <Field label="Питомец"><PetPicker value={[d.petId]} onChange={v => set({ petId: v[0], recordId: undefined })} /></Field>}
      <FilePick value={d.file} busy={busy} onPick={async f => {
        setBusy(true);
        try {
          const file = await storeUpload(f, x => compressImage(x, 1600, 0.82));
          set({ file, title: d.title || f.name.replace(/\.[^.]+$/, '') });
        } catch (e) { toast((e as Error).message || 'Не удалось прочитать файл'); }
        setBusy(false);
      }} />
      <Field label="Название"><input value={d.title} onChange={e => set({ title: e.target.value })} placeholder="Ветпаспорт" /></Field>
      <Field label="Категория">
        <select value={d.category} onChange={e => set({ category: e.target.value as DocCategory, title: d.title || DOC_CAT[e.target.value as DocCategory] })}>
          {(Object.keys(DOC_CAT) as DocCategory[]).map(c => <option key={c} value={c}>{DOC_CAT[c]}</option>)}
        </select>
      </Field>
      {d.category === 'chip' && <Field label="Номер чипа" hint="Сверь с документом"><input inputMode="numeric" value={d.chip || ''} onChange={e => set({ chip: e.target.value })} placeholder="15 цифр" /></Field>}
      <div className="two">
        <Field label="Дата выдачи"><input type="date" max={today()} value={d.issueDate || ''} onChange={e => set({ issueDate: e.target.value || undefined })} /></Field>
        <Field label="Действует до"><input type="date" value={d.expiry || ''} onChange={e => set({ expiry: e.target.value || undefined })} /></Field>
      </div>
      {recs.length > 0 && (
        <Field label="Связать с записью о здоровье" hint="Необязательно">
          <select value={d.recordId || ''} onChange={e => set({ recordId: e.target.value || undefined })}>
            <option value="">Без связи</option>
            {recs.map(r => <option key={r.id} value={r.id}>{fmtDate(r.date)} — {recordTitle(r)}</option>)}
          </select>
        </Field>
      )}
      <button className="btn primary wide" onClick={save} disabled={busy}>Сохранить</button>
    </Sheet>
  );
}

function FilePick({ value, onPick, busy, label }: { value?: DocFile; onPick: (f: File) => void; busy?: boolean; label?: string }) {
  const { url } = useFileUrl(value);
  return (
    <label className="doc-drop">
      {value?.type.startsWith('image/') && url ? <img src={url} alt="" /> :
        <span><Icon n={value ? 'file' : 'camera'} s={28} /><small>{busy ? 'Загружаю…' : value ? value.name : (label || 'Фото или PDF')}</small></span>}
      <input type="file" accept="image/*,application/pdf,.pdf" onChange={e => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ''; }} />
    </label>
  );
}

export function DocView({ id }: { id: string }) {
  const { s, sheet, mut, back, toast, push } = useApp();
  const d = s.docs.find(x => x.id === id);
  const { url, missing } = useFileUrl(d?.file);
  if (!d) return <div className="screen"><Top /><Empty icon="doc" title="Документ удалён" /></div>;
  const rec = d.recordId ? s.records.find(r => r.id === d.recordId) : undefined;
  return (
    <div className="screen">
      <Top backLabel="Документы" right={<button className="icon-btn" onClick={() => sheet(<DocForm doc={d} />)} aria-label="Изменить"><Icon n="edit" s={20} /></button>} />
      <header className="page-head"><small className="eyebrow">{DOC_CAT[d.category]}</small><h1>{d.title}</h1></header>
      <div className="doc-preview">
        {d.file && missing ? <div className="pdf-card muted"><Icon n="file" s={40} /><b>Файл не найден на этом устройстве</b><small>Прикрепи его заново</small></div> :
          d.file?.type.startsWith('image/') ? (url ? <img src={url} alt={d.title} /> : <div className="pdf-card muted"><small>Загружаю…</small></div>) :
          d.file ? <div className="pdf-view">{url && <iframe src={url} title={d.file.name} />}<a className="pdf-card" href={url} target="_blank" rel="noopener"><Icon n="file" s={32} /><b>{d.file.name}</b><small>{d.file.size ? `${(d.file.size / 1e6).toFixed(1).replace('.', ',')} МБ · ` : ''}Открыть PDF</small></a></div> :
            <div className="pdf-card muted"><Icon n="file" s={40} /><b>Файл не прикреплён</b><small>Демо-запись или пока без скана</small></div>}
      </div>
      <div className="card kv">
        {d.chip && <div><small>Номер чипа</small><span>{d.chip}</span></div>}
        {d.issueDate && <div><small>Дата выдачи</small><span>{fmtDate(d.issueDate)}</span></div>}
        {d.expiry && <div><small>Действует до</small><span>{fmtDate(d.expiry)}</span></div>}
        <div><small>Добавлен</small><span>{fmtDate(d.createdAt.slice(0, 10))}</span></div>
      </div>
      {rec && <div className="card list"><Row icon="heart" title={recordTitle(rec)} sub={`Связанная запись · ${fmtDate(rec.date)}`} onClick={() => push({ n: 'record', id: rec.id })} /></div>}
      <div className="row-btns">
        <label className="btn outline">
          <Icon n="camera" s={18} />{d.file ? 'Заменить файл' : 'Прикрепить7файл'}
          <input type="file" hidden accept="image/*,application/pdf,.pdf" onChange={async e => {
            const f = e.target.files?.[0]; if (!f) return;
            try {
              const file = await storeUpload(f, x => compressImage(x, 1600, 0.82));
              const old = d.file?.key;
              mut(x => { x.docs.find(y => y.id === d.id)!.file = file; }); toast('Файл обновлён');
              if (old) delFile(old);
            } catch (er) { toast((er as Error).message || 'Не удалось прочитать файл'); }
            e.target.value = '';
          }} />
        </label>
        <button className="btn ghost danger-text" onClick={() => sheet(
          <Confirm title="Удалить документ?" text="Документ и его файл удалятся с этого устройства." ok="Удалить" danger
            onOk={() => { if (d.file?.key) delFile(d.file.key); mut(x => { x.docs = x.docs.filter(y => y.id !== d.id); }); back(); toast('Документ удалён'); }} />
        )}><Icon n="trash" s={18} />Удалить</button>
      </div>
      <p className="note center">Файлы хранятся только на этом устройстве. Отправка файла — в версии для Telegram.</p>
    </div>
  );
}
