import { useState } from 'react';
import type { Memory } from './types';
import { Icon, PetArt, Sheet, Field, Seg, Confirm, Top, Empty, PetPicker, PhotoInput, Toggle, useApp } from './ui';
import { fmtDate, today, uid, plural } from './util';

export function DiaryScreen({ id }: { id: string }) {
  const { s, sheet, push } = useApp();
  const [view, setView] = useState<'feed' | 'photo'>('feed');
  const p = s.pets.find(x => x.id === id);
  if (!p) return null;
  const mems = s.memories.filter(m => m.petIds.includes(id)).sort((a, b) => b.date.localeCompare(a.date));
  const photos = mems.filter(m => m.photo);
  return (
    <div className="screen">
      <Top backLabel={p.name} />
      <header className="page-head with-art"><PetArt pet={p} size={52} /><h1>Дневник жизни</h1></header>
      {(() => {
        const md = today().slice(5), y = Number(today().slice(0, 4));
        const old = mems.filter(m => m.date.slice(5) === md && m.date.slice(0, 4) !== today().slice(0, 4));
        if (!old.length) return null;
        return (
          <button className="card on-this-day" onClick={() => push({ n: 'memory', id: old[0].id })}>
            <small className="eyebrow">В этот день · {(() => { const n = y - Number(old[0].date.slice(0, 4)); return `${n} ${plural(n, ['год', 'года', 'лет'])} назад`; })()}</small>
            {old[0].photo && <img src={old[0].photo} alt="" />}
            <span>{old[0].text}</span>
          </button>
        );
      })()}
      <Seg value={view} onChange={setView} options={[['feed', 'Лента'], ['photo', 'Фото']]} />
      {mems.length === 0 ? <Empty icon="photo" title="Здесь будет история" text="Первый день дома, смешные привычки, важные даты — то, что хочется помнить." /> :
        view === 'feed' ? (
          <div className="feed">
            {mems.map((m, i) => <MemoryCard key={m.id} m={m} tilt={i % 2 ? 0.8 : -0.8} self={id} onClick={() => push({ n: 'memory', id: m.id })} />)}
          </div>
        ) : photos.length ? (
          <div className="photo-grid">{photos.map(m => <button key={m.id} onClick={() => push({ n: 'memory', id: m.id })}><img src={m.photo} alt={m.text.slice(0, 40)} /></button>)}</div>
        ) : <Empty icon="camera" title="Фото пока нет" text="Добавь воспоминание с фотографией." />}
      <p className="note center"><Icon n="lock" s={14} /> Видно только тебе</p>
      <button className="btn primary wide" onClick={() => sheet(<MemoryForm petId={id} />)}><Icon n="plus" s={20} />Добавить воспоминание</button>
    </div>
  );
}

function MemoryCard({ m, onClick, tilt, self }: { m: Memory; onClick: () => void; tilt: number; self: string }) {
  const { s } = useApp();
  const others = m.petIds.filter(x => x !== self).map(x => s.pets.find(p => p.id === x)).filter(Boolean);
  return (
    <button className={'card mem' + (m.photo ? ' has-photo' : '')} style={{ ['--tilt' as string]: `${tilt}deg` }} onClick={onClick}>
      {m.photo && <img src={m.photo} alt="" />}
      <span className="mem-body">
        <small className="mem-date">{fmtDate(m.date)}{m.important && <span className="star"><Icon n="star" s={14} />Важное</span>}</small>
        <span className="mem-text">{m.text}</span>
        {others.length > 0 && <span className="mem-with">{others.map(p => <PetArt key={p!.id} pet={p!} size={22} />)} вместе с {others.map(p => p!.name).join(', ')}</span>}
      </span>
    </button>
  );
}

export function MemoryForm({ petId, mem, pickPet }: { petId?: string; mem?: Memory; pickPet?: boolean }) {
  const { mut, close, toast, push } = useApp();
  const [m, setM] = useState<Memory>(mem ?? { id: uid(), petIds: petId ? [petId] : [], date: today(), text: '', important: false, createdAt: new Date().toISOString() });
  const set = (x: Partial<Memory>) => setM({ ...m, ...x });
  const save = () => {
    if (!m.petIds.length) return toast('Про кого это воспоминание?');
    if (!m.text.trim() && !m.photo) return toast('Добавь фото или пару слов');
    mut(d => { const i = d.memories.findIndex(x => x.id === m.id); const v = { ...m, text: m.text.trim() }; if (i >= 0) d.memories[i] = v; else d.memories.push(v); });
    close(); toast('Сохранено в дневник');
    if (!mem && pickPet) push({ n: 'diary', id: m.petIds[0] });
  };
  return (
    <Sheet title={mem ? 'Изменить воспоминание' : 'Новое воспоминание'}>
      <PhotoInput value={m.photo} onChange={v => set({ photo: v })} label="Фото — по желания" />
      <Field label="Что произошло"><textarea rows={3} value={m.text} onChange={e => set({ text: e.target.value })} placeholder="Сегодня впервые…" /></Field>
      <Field label="Дата" hint="Можно указать прошлую"><input type="date" max={today()} value={m.date} onChange={e => set({ date: e.target.value || today() })} /></Field>
      <Field label="Кто в воспоминании" hint="Одна запись появится у всех выбранных"><PetPicker value={m.petIds} onChange={v => set({ petIds: v })} multi lock={pickPet ? undefined : petId} /></Field>
      <Toggle on={m.important} onChange={v => set({ important: v })} label="Важный момент" sub="Отметится звёздочкой" />
      <button className="btn primary wide" onClick={save}>Сохранить</button>
    </Sheet>
  );
}

export function MemoryView({ id }: { id: string }) {
  const { s, sheet, mut, back, toast } = useApp();
  const m = s.memories.find(x => x.id === id);
  if (!m) return <div className="screen"><Top /><Empty icon="photo" title="Воспоминание удалено" /></div>;
  const pets = m.petIds.map(x => s.pets.find(p => p.id === x)).filter(Boolean);
  return (
    <div className="screen">
      <Top backLabel="Дневник" right={<button className="icon-btn" onClick={() => sheet(<MemoryForm mem={m} />)} aria-label="Изменить"><Icon n="edit" s={20} /></button>} />
      {m.photo && <div className="mem-photo"><img src={m.photo} alt="" /></div>}
      <div className="card mem-full">
        <small className="mem-date">{fmtDate(m.date)}{m.important && <span className="star"><Icon n="star" s={14} />Важное</span>}</small>
        <p>{m.text}</p>
        <div className="mem-with">{pets.map(p => <PetArt key={p!.id} pet={p!} size={28} />)} {pets.map(p => p!.name).join(', ')}</div>
      </div>
      <p className="note center"><Icon n="lock" s={14} /> Видно только тебе. Публикация в сообществе — отдельно и только по твоему решению.</p>
      <button className="btn ghost wide danger-text" onClick={() => sheet(
        <Confirm title="Удалить воспоминание?" danger ok="Удалить" text={pets.length > 1 ? 'Это общее воспоминание — оно исчезнет из дневников всех питомцев.' : 'Запись и фото удалятся.'}
          onOk={() => { mut(d => { d.memories = d.memories.filter(x => x.id !== m.id); }); back(); toast('Удалено'); }} />
      )}><Icon n="trash" s={18} />Удалить</button>
    </div>
  );
}
