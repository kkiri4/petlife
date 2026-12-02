import { useState } from 'react';
import type { HealthRecord, RecordType, PetDoc, Task } from './types';
import { Icon, PetArt, Sheet, Field, Seg, Confirm, Row, Top, Empty, PetPicker, Toggle, useApp } from './ui';
import { RT, recordTitle, recordSub, fmtDate, fmtRel, today, addDays, uid, isActiveRx, OBS_KEYS, obsSummary, compressImage, copyText, daysBetween, neuterText } from './util';
import { petSummary } from './Pets';
import { storeUpload } from './files';
import type { DocFile } from './types';

type FDef = { k: string; l: string; t?: 'date' | 'text' | 'area' | 'num' | 'times'; ph?: string; req?: boolean };
const FORMS: Record<RecordType, FDef[]> = {
  visit: [{ k: 'date', l: 'Дата', t: 'date', req: true }, { k: 'clinic', l: 'Клиника' }, { k: 'doctor', l: 'Врач' }, { k: 'reason', l: 'Причина', ph: 'Осмотр' }, { k: 'result', l: 'Итоги приёма', t: 'area' }],
  vaccine: [{ k: 'date', l: 'Дата', t: 'date', req: true }, { k: 'name', l: 'Название прививки', req: true, ph: 'Комплексная' }, { k: 'drug', l: 'Препарат, серия', ph: 'Если есть в паспорте' }],
  treatment: [{ k: 'date', l: 'Дата', t: 'date', req: true }, { k: 'product', l: 'Средство' }, { k: 'against', l: 'От чего', ph: 'Клещи и блохи' }],
  test: [{ k: 'date', l: 'Дата', t: 'date', req: true }, { k: 'name', l: 'Название', req: true, ph: 'Анализ крови' }, { k: 'result', l: 'Результат', t: 'area' }, { k: 'comment', l: 'Комментарий', t: 'area' }],
  rx: [{ k: 'doctor', l: 'Врач' }, { k: 'drug', l: 'Препарат', req: true }, { k: 'dose', l: 'Дозировка — как в назначении', req: true }, { k: 'times', l: 'Время приёма', t: 'times', ph: '09:00, 21:00' }, { k: 'start', l: 'Начало', t: 'date', req: true }, { k: 'end', l: 'Окончание', t: 'date' }],
  weight: [{ k: 'date', l: 'Дата', t: 'date', req: true }, { k: 'value', l: 'Вес, кг', t: 'num', req: true, ph: '4.2' }],
  obs: [{ k: 'date', l: 'Дата', t: 'date', req: true }],
  illness: [{ k: 'title', l: 'Что случилось', req: true, ph: 'Операция, заболевание' }, { k: 'date', l: 'Начало', t: 'date', req: true }, { k: 'endDate', l: 'Окончание', t: 'date' }, { k: 'vet', l: 'Сведения от ветеринара', t: 'area' }, { k: 'comment', l: 'Комментарий', t: 'area' }],
  dental: [{ k: 'date', l: 'Дата', t: 'date', req: true }, { k: 'title', l: 'Что сделали', ph: 'Чистка зубов' }, { k: 'comment', l: 'Комментарий', t: 'area' }],
  neuter: [{ k: 'date', l: 'Дата', t: 'date', req: true }, { k: 'title', l: 'Процедура', ph: 'Стерилизация' }, { k: 'comment', l: 'Комментарий', t: 'area' }],
  repro: [{ k: 'date', l: 'Дата', t: 'date', req: true }, { k: 'title', l: 'Событие', ph: 'Течка' }, { k: 'comment', l: 'Комментарий', t: 'area' }],
};
const HAS_NEXT: RecordType[] = ['visit', 'vaccine', 'treatment', 'dental'];
const NEXT_LABEL: Partial<Record<RecordType, string>> = { visit: 'Повторный приём', vaccine: 'Следующая прививка', treatment: 'Следующая обработка', dental: 'Следующий визит' };
const HAS_FILE: RecordType[] = ['visit', 'test', 'rx', 'illness', 'vaccine'];

const FILTERS: [string, string, RecordType[]][] = [
  ['all', 'Все', []], ['visit', 'Приёмы', ['visit']], ['vaccine', 'Прививка', ['vaccine']], ['treatment', 'Обработки', ['treatment']],
  ['test', 'Анализы', ['test']], ['weight', 'Вес', ['weight']], ['obs', 'Наблюдения', ['obs']],
];
const MORE: RecordType[] = ['rx', 'illness', 'dental', 'neuter', 'repro'];

export function HealthScreen({ id }: { id: string }) {
  const { s, sheet, push } = useApp();
  const [flt, setFlt] = useState<string>('all');
  const p = s.pets.find(x => x.id === id);
  if (!p) return null;
  const all = s.records.filter(r => r.petId === id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const rx = all.filter(isActiveRx);
  const t = today();
  const upcoming = all.flatMap(r => {
    const x: { r: HealthRecord; d: string; l: string }[] = [];
    if (r.date > t && r.type !== 'rx') x.push({ r, d: r.date, l: recordTitle(r) });
    if (r.nextDate && r.nextDate >= t && !all.some(o => o.type === r.type && o.date === r.nextDate)) x.push({ r, d: r.nextDate, l: NEXT_LABEL[r.type] || recordTitle(r) });
    return x;
  }).sort((a, b) => a.d.localeCompare(b.d))[0];
  const types = flt === 'all' ? null : (FILTERS.find(f => f[0] === flt)?.[2] ?? [flt as RecordType]);
  const list = all.filter(r => !types || types.includes(r.type));
  const weights = all.filter(r => r.type === 'weight').slice().reverse();

  return (
    <div className="screen">
      <Top backLabel={p.name} />
      <header className="page-head with-art"><PetArt pet={p} size={52} /><h1>Здоровье</h1></header>

      {rx.map(r => (
        <button key={r.id} className="card rx-card" onClick={() => push({ n: 'record', id: r.id })}>
          <span className="soon-ic"><Icon n="rx" s={24} /></span>
          <span className="row-main"><small className="eyebrow">Действующее назначение</small><b>{r.f.drug}</b><small>{[r.f.times, r.f.end && `до ${fmtDate(r.f.end)}`, 'по назначению врача'].filter(Boolean).join(' · ')}</small></span>
          <Icon n="chev" s={18} className="row-chev" />
        </button>
      ))}
      {upcoming && (
        <button className="card next-card" onClick={() => push({ n: 'record', id: upcoming.r.id })}>
          <span className="soon-ic"><Icon n={RT[upcoming.r.type].icon} s={24} /></span>
          <span className="row-main"><small className="eyebrow">Ближайшее</small><b>{upcoming.l}</b><small>{fmtRel(upcoming.d)}</small></span>
          <Icon n="chev" s={18} className="row-chev" />
        </button>
      )}

      <QuickObs petId={id} />

      <div className="h-sum">
        {(() => {
          const w = weights[weights.length - 1], wp = weights[weights.length - 2];
          const vac = all.filter(r => r.type === 'vaccine' && r.date <= t)[0];
          const vacNext = all.filter(r => r.type === 'vaccine' && r.nextDate && r.nextDate >= t).map(r => r.nextDate!).sort()[0];
          const tr = all.filter(r => r.type === 'treatment' && r.date <= t)[0];
          const trNext = all.filter(r => r.type === 'treatment' && r.nextDate && r.nextDate >= t).map(r => r.nextDate!).sort()[0];
          const nt = neuterText(p) || (all.some(r => r.type === 'neuter') ? 'да' : '');
          const tiles: [string, string, string, string, string?][] = [
            ['weight', 'scale', 'Вес', w ? `${w.f.value} кг` : '—', w ? (wp ? `${+(parseFloat(w.f.value) - parseFloat(wp.f.value)).toFixed(2) >= 0 ? '+' : ''}${+(parseFloat(w.f.value) - parseFloat(wp.f.value)).toFixed(2)} кг · ${fmtDate(w.date)}` : fmtDate(w.date)) : 'не записан'],
            ['vaccine', 'syringe', 'Прививки', vac ? (vac.f.name || 'Прививка') : '—', vacNext ? `следующая ${fmtDate(vacNext)}` : vac ? fmtDate(vac.date) : 'нет записей'],
            ['treatment', 'shield', 'Обработки', trNext ? fmtRel(trNext) : tr ? fmtDate(tr.date) : '—', trNext ? 'следующая' : tr ? (tr.f.against || 'последняя') : 'нет записей', trNext && daysBetween(t, trNext) <= 7 ? 'warn' : undefined],
            ['neuter', 'band', p.sex === 'm' ? 'Кастрация' : 'Стерилизация', nt ? nt[0].toUpperCase() + nt.slice(1) : 'Не указано', nt ? '' : 'укажи в профиле'],
          ];
          return tiles.map(([k, i, l, v, sub2, warn]) => (
            <button key={k} className={'h-tile' + (warn ? ' warn' : '') + (flt === k ? ' on' : '')} onClick={() => k === 'neuter' && !nt ? sheet(<NeuterSheet petId={id} />) : setFlt(flt === k ? 'all' : k)}>
              <span className="h-l"><Icon n={i} s={16} />{l}</span><b>{v}</b><small>{sub2}</small>
            </button>
          ));
        })()}
      </div>

      <div className="chips scroll" role="tablist">
        {FILTERS.map(([k, l]) => <button key={k} role="tab" aria-selected={flt === k} className={'chip' + (flt === k ? ' on' : '')} onClick={() => setFlt(k)}>{l}</button>)}
        <button className={'chip' + (MORE.includes(flt as RecordType) ? ' on' : '')} onClick={() => sheet(
          <Sheet title="Другие записи">
            <div className="card list flat">{MORE.map(k => <Row key={k} icon={RT[k].icon} title={RT[k].short} onClick={() => { setFlt(k); sheet(null); }} />)}</div>
          </Sheet>
        )}>{MORE.includes(flt as RecordType) ? RT[flt as RecordType].short : 'Ещё'}</button>
      </div>

      {flt === 'weight' && weights.length >= 2 && <WeightChart data={weights.map(w => ({ d: w.date, v: parseFloat(w.f.value) }))} />}

      {list.length === 0 ? (
        <Empty icon="heart" title={all.length ? 'Таких записей нет' : 'Записей пока нет'} text="Добавляй приёмы, прививки, вес и наблюдения — к приёму всё будет под рукой." />
      ) : (
        <div className="card list">
          {list.map(r => (
            <Row key={r.id} icon={RT[r.type].icon} title={recordTitle(r)} sub={(r.date > t ? 'Запланировано · ' : '') + recordSub(r)} onClick={() => push({ n: 'record', id: r.id })} />
          ))}
        </div>
      )}

      <div className="stack-btns">
        <button className="btn primary wide" onClick={() => sheet(<RecordTypePicker petId={id} />)}><Icon n="plus" s={20} />Добавить запись</button>
        <button className="btn outline wide" onClick={() => sheet(<Report petId={id} />)}><Icon n="doc" s={20} />Отчёт для ветеринара</button>
      </div>
    </div>
  );
}

function QuickObs({ petId }: { petId: string }) {
  const { s, mut, sheet, toast } = useApp();
  const p = s.pets.find(x => x.id === petId)!;
  const t = today();
  const obs = s.records.find(r => r.petId === petId && r.type === 'obs' && r.date === t);
  if (obs) return <div className="card quick-obs done"><Icon n="check" s={18} /><span>Сегодня: {obsSummary(obs)}</span><button className="link-btn small" onClick={() => sheet(<RecordForm type="obs" rec={obs} />)}>Изменить</button></div>;
  return (
    <div className="card quick-obs">
      <b>Как {p.name} сегодня?</b>
      <div className="row-btns">
        <button className="btn soft" onClick={() => { mut(d => { d.records.push({ id: uid(), petId, type: 'obs', date: t, f: { appetite: 'Обычный', activity: 'Обычная', sleep: 'Обычный', stool: 'Норма', urine: 'Норма', behavior: 'Обычное' }, createdAt: new Date().toISOString() }); }); toast('Записано: всё хорошо'); }}>Всё хорошо</button>
        <button className="btn outline" onClick={() => sheet(<RecordForm type="obs" petId={petId} />)}>Что-то не так</button>
      </div>
    </div>
  );
}

function NeuterSheet({ petId }: { petId: string }) {
  const { s, mut, close, sheet } = useApp();
  const p = s.pets.find(x => x.id === petId)!;
  return (
    <Sheet title={p.sex === 'm' ? 'Кастрирован?' : 'Стерилизована?'}>
      <p className="muted-text">Попадёт в отчёт для ветеринара и в профиль.</p>
      <div className="row-btns">
        <button className="btn outline" onClick={() => { mut(d => { d.pets.find(x => x.id === petId)!.neutered = 'no'; }); close(); }}>Нет</button>
        <button className="btn primary" onClick={() => { mut(d => { d.pets.find(x => x.id === petId)!.neutered = 'yes'; }); sheet(<RecordForm type="neuter" petId={petId} />); }}>Да, указать дату</button>
      </div>
    </Sheet>
  );
}

function WeightChart({ data }: { data: { d: string; v: number }[] }) {
  const W = 320, H = 130, pad = 22;
  const vs = data.map(x => x.v), min = Math.min(...vs), max = Math.max(...vs);
  const span = max - min || 1;
  const x = (i: number) => pad + (i * (W - pad * 2)) / (data.length - 1);
  const y = (v: number) => H - pad - ((v - min) / span) * (H - pad * 2);
  const path = data.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const last = data[data.length - 1], prev = data[data.length - 2];
  const diff = +(last.v - prev.v).toFixed(2);
  return (
    <div className="card chart">
      <div className="chart-head"><b>{last.v} кг</b><small>{diff === 0 ? 'без изменений' : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} кг с ${fmtDate(prev.d)}`}</small></div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Динамика веса">
        <path d={path} className="chart-line" />
        {data.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.v)} r={4} className="chart-dot" />)}
        <text x={pad} y={H - 4} className="chart-lbl">{fmtDate(data[0].d)}</text>
        <text x={W - pad} y={H - 4} textAnchor="end" className="chart-lbl">{fmtDate(last.d)}</text>
      </svg>
    </div>
  );
}

export function RecordTypePicker({ petId, pickPet }: { petId?: string; pickPet?: boolean }) {
  const { sheet } = useApp();
  const order: RecordType[] = ['visit', 'vaccine', 'treatment', 'test', 'rx', 'weight', 'obs', 'illness', 'dental', 'neuter', 'repro'];
  return (
    <Sheet title="Новая запись">
      <div className="card list flat">
        {order.map(k => <Row key={k} icon={RT[k].icon} title={RT[k].name} onClick={() => sheet(<RecordForm type={k} petId={petId} pickPet={pickPet} />)} />)}
      </div>
      <p className="note">Напоминание можно добавить при сохранение</p>
    </Sheet>
  );
}

export function RecordForm({ type, petId, rec, pickPet, preset }: { type: RecordType; petId?: string; rec?: HealthRecord; pickPet?: boolean; preset?: Record<string, string> }) {
  const { s, mut, close, toast, push } = useApp();
  const [pid, setPid] = useState(rec?.petId || petId || '');
  const [f, setF] = useState<Record<string, string>>(() => rec ? { ...rec.f, date: rec.date } : { date: today(), ...(type === 'rx' ? { start: today() } : {}), ...preset });
  const [next, setNext] = useState(rec?.nextDate || '');
  const [remind, setRemind] = useState(!rec);
  const [file, setFile] = useState<DocFile | null>(null);
  const [busyF, setBusyF] = useState(false);
  const def = FORMS[type];
  const set = (k: string, v: string) => setF({ ...f, [k]: v });
  const pet = s.pets.find(p => p.id === pid);

  const save = async () => {
    if (!pid) return toast('Выбери питомца');
    for (const d of def) if (d.req && !String(f[d.k] || '').trim()) return toast(`Заполни поле «${d.l}»`);
    if (type === 'weight' && !(parseFloat(String(f.value).replace(',', '.')) > 0)) return toast('Вес — числом, например 4.2');
    const { date, ...rest } = f;
    if (type === 'weight') rest.value = String(parseFloat(String(f.value).replace(',', '.')));
    const r: HealthRecord = {
      id: rec?.id || uid(), petId: pid, type, date: type === 'rx' ? (f.start || today()) : (date || today()), f: rest,
      nextDate: HAS_NEXT.includes(type) && next ? next : undefined, createdAt: rec?.createdAt || new Date().toISOString(),
    };
    const tasks: Task[] = [];
    if (remind) {
      if (r.nextDate && r.nextDate >= today())
        tasks.push({ id: uid(), title: `${NEXT_LABEL[type]}${type === 'vaccine' && f.name ? `: ${f.name}` : ''}`, time: '10:00', petIds: [pid], repeat: 'once', date: r.nextDate, recordId: r.id });
      if (type === 'rx') {
        const times = (f.times || '').split(/[,\s;]+/).filter(x => /^\d{1,2}:\d{2}$/.test(x));
        for (const tm of times.length ? times : ['']) tasks.push({ id: uid(), title: 'Дать лекарство · по назначению', time: tm ? tm.padStart(5, '0') : undefined, petIds: [pid], repeat: 'daily', date: r.f.start || today(), endDate: r.f.end || undefined, recordId: r.id });
      }
      if (r.date > today() && type !== 'rx')
        tasks.push({ id: uid(), title: RT[type].name, petIds: [pid], repeat: 'once', date: r.date, recordId: r.id });
    }
    let doc: PetDoc | null = null;
    if (file) doc = { id: uid(), petId: pid, title: type === 'test' ? (f.name || 'Анализ') : recordTitle(r), category: type === 'vaccine' ? 'vaccination' : 'tests', issueDate: r.date, file, recordId: r.id, createdAt: new Date().toISOString() };
    mut(d => {
      const i = d.records.findIndex(x => x.id === r.id);
      if (i >= 0) d.records[i] = r; else d.records.push(r);
      d.tasks.push(...tasks);
      if (doc) d.docs.push(doc);
      if (type === 'neuter' && r.date <= today()) d.pets.find(x => x.id === pid)!.neutered = 'yes';
    });
    close();
    const far = r.nextDate && daysBetween(today(), r.nextDate) > 30;
    toast(far ? `Напоминание на ${fmtDate(r.nextDate)}. В «Скоро» на главной появится за месяц` : tasks.length ? 'Сохранено, напоминание в делах' : 'Сохранено');
    if (!rec && pickPet) push({ n: 'health', id: pid });
  };

  return (
    <Sheet title={rec ? 'Изменить запись' : RT[type].name}>
      {pickPet && !rec ? <Field label="Питомец"><PetPicker value={[pid]} onChange={v => setPid(v[0])} /></Field> : pet && <p className="for-pet"><PetArt pet={pet} size={24} /> {pet.name}</p>}
      {type === 'rx' && <div className="card info small">Внеси данные из назначения врача. Приложение не подбирает препараты, дозировки и сроки.</div>}
      {def.map(d => (
        <Field key={d.k} label={d.l + (d.req ? '' : '')}>
          {d.t === 'area'
            ? <textarea rows={3} value={f[d.k] || ''} onChange={e => set(d.k, e.target.value)} placeholder={d.ph} />
            : <input type={d.t === 'date' ? 'date' : 'text'} inputMode={d.t === 'num' ? 'decimal' : undefined} value={f[d.k] || ''} onChange={e => set(d.k, e.target.value)} placeholder={d.ph} />}
        </Field>
      ))}
      {type === 'obs' && <>
        {OBS_KEYS.map(o => (
          <Field key={o.k} label={o.label}>
            <div className="chips wrap">{o.opts.map(v => <button type="button" key={v} className={'chip' + (f[o.k] === v ? ' on' : '')} onClick={() => set(o.k, f[o.k] === v ? '' : v)}>{v}</button>)}</div>
          </Field>
        ))}
        <Field label="Симптомы"><input value={f.symptoms || ''} onChange={e => set('symptoms', e.target.value)} placeholder="Если что-то заметила" /></Field>
        <Field label="Заметка"><textarea rows={2} value={f.note || ''} onChange={e => set('note', e.target.value)} /></Field>
      </>}
      {HAS_NEXT.includes(type) && <Field label={NEXT_LABEL[type]!} hint="Сверь срок с ветпаспортом, назначением врача или инструкцией средства">
        <input type="date" value={next} onChange={e => setNext(e.target.value)} />
        {!next && f.date && <div className="quick">
          {(type === 'vaccine' ? [[365, 'Через год']] : type === 'treatment' ? [[30, 'Через месяц'], [90, 'Через 3 месяца']] : [[14, 'Через 2 недели'], [30, 'Через месяц'], [180, 'Через полгода']]).map(([n, l]) => (
            <button key={l as string} type="button" className="chip" onClick={() => setNext(addDays(f.date, n as number))}>{l as string}</button>
          ))}
        </div>}
      </Field>}
      {HAS_FILE.includes(type) && !rec && (
        <Field label="Файл" hint="Попадёт в «Документы» автоматически">
          <label className="file-in">
            <Icon n="file" s={20} /><span>{busyF ? 'Загружаю…' : file ? file.name : 'Прикрепить фото или PDF'}</span>
            <input type="file" accept="image/*,application/pdf,.pdf" onChange={async e => {
              const x = e.target.files?.[0]; if (!x) return;
              setBusyF(true);
              try { setFile(await storeUpload(x, y => compressImage(y, 1400, 0.82))); }
              catch (er) { toast((er as Error).message || 'Не удалось прочитать файл'); }
              setBusyF(false); e.target.value = '';
            }} />
          </label>
        </Field>
      )}
      {!rec && (HAS_NEXT.includes(type) || type === 'rx') && <Toggle on={remind} onChange={setRemind} label={type === 'rx' ? 'Добавить приём в дела' : 'Создать напоминание'} sub={type === 'rx' ? 'Каждый день в указанное время до окончания' : 'Появится в делах и на главной'} />}
      <button className="btn primary wide" onClick={save}>Сохранить</button>
    </Sheet>
  );
}

export function RecordView({ id }: { id: string }) {
  const { s, sheet, mut, back, push, toast } = useApp();
  const r = s.records.find(x => x.id === id);
  if (!r) return <div className="screen"><Top /><Empty icon="heart" title="Запись удалена" /></div>;
  const p = s.pets.find(x => x.id === r.petId);
  const def = FORMS[r.type];
  const docs = s.docs.filter(d => d.recordId === r.id);
  const tasks = s.tasks.filter(t => t.recordId === r.id);
  const rows: [string, string][] = [];
  for (const d of def) {
    const v = d.k === 'date' ? r.date : r.f[d.k];
    if (v) rows.push([d.l, d.t === 'date' ? fmtDate(v) : d.t === 'num' ? `${v}` : v]);
  }
  if (r.type === 'obs') { for (const o of OBS_KEYS) if (r.f[o.k]) rows.push([o.label, r.f[o.k]]); if (r.f.symptoms) rows.push(['Симптомы', r.f.symptoms]); if (r.f.note) rows.push(['Заметка', r.f.note]); }
  if (r.nextDate) rows.push([NEXT_LABEL[r.type] || 'Следующая дата', fmtDate(r.nextDate)]);
  const text = `${p?.name}: ${recordTitle(r)}\n` + rows.map(([a, b]) => `${a}: ${b}`).join('\n');

  return (
    <div className="screen">
      <Top backLabel="Здоровье" right={<button className="icon-btn" onClick={() => sheet(<RecordForm type={r.type} rec={r} />)} aria-label="Изменить"><Icon n="edit" s={20} /></button>} />
      <header className="page-head rec-head">
        <span className="soon-ic big"><Icon n={RT[r.type].icon} s={28} /></span>
        <div><small className="eyebrow">{RT[r.type].name}{p && ` · ${p.name}`}</small><h1>{recordTitle(r)}</h1>{r.type === 'obs' && <p className="muted-text">{obsSummary(r)}</p>}</div>
      </header>
      <div className="card kv">{rows.map(([a, b]) => <div key={a}><small>{a}</small><span>{b}</span></div>)}</div>
      {docs.length > 0 && <>
        <h3 className="sub-h">Файлы</h3>
        <div className="card list">{docs.map(d => <Row key={d.id} icon="file" title={d.title} sub={d.file ? 'Открыть' : 'Без файла'} onClick={() => push({ n: 'doc', id: d.id })} />)}</div>
      </>}
      {tasks.length > 0 && <>
        <h3 className="sub-h">В делах</h3>
        <div className="card list">{tasks.map(t => <Row key={t.id} icon="cal" title={t.title} sub={[t.time, t.repeat === 'daily' ? 'каждый день' : fmtDate(t.date), t.endDate && `до ${fmtDate(t.endDate)}`].filter(Boolean).join(' · ')} />)}</div>
      </>}
      <div className="row-btns">
        <button className="btn outline" onClick={async () => toast(await copyText(text) ? 'Скопировано — можно отправить' : 'Не удалось скопировать')}><Icon n="copy" s={18} />Поделиться</button>
        <button className="btn ghost danger-text" onClick={() => sheet(
          <Confirm title="Удалить запись?" danger ok="Удалить"
            text={<>Запись исчезнет из истории здоровья{tasks.length ? ', связанные напоминания тоже' : ''}.{docs.length ? ' Файлы останутся в «Документах».' : ''}</>}
            onOk={() => { mut(d => { d.records = d.records.filter(x => x.id !== r.id); d.tasks = d.tasks.filter(t => t.recordId !== r.id); d.docs.forEach(x => { if (x.recordId === r.id) delete x.recordId; }); }); back(); toast('Запись удалена'); }} />
        )}><Icon n="trash" s={18} />Удалить</button>
      </div>
    </div>
  );
}

function Report({ petId }: { petId: string }) {
  const { s, toast } = useApp();
  const p = s.pets.find(x => x.id === petId)!;
  const [period, setPeriod] = useState<'30' | '90' | '365' | 'all'>('90');
  const [parts, setParts] = useState(new Set<string>(['rx', 'visit', 'test', 'weight', 'obs']));
  const opts: [string, string][] = [['rx', 'Назначения'], ['visit', 'Приёмы'], ['test', 'Анализы'], ['weight', 'Вес'], ['obs', 'Наблюдения'], ['vaccine', 'Прививки'], ['treatment', 'Обработки'], ['illness', 'Заболевания'], ['neuter', 'Стерилизация'], ['dental', 'Стоматология']];
  const from = period === 'all' ? undefined : addDays(today(), -Number(period));
  const body = petSummary(s, p, parts, from);
  const text = `Сводка для ветеринара · ${from ? `с ${fmtDate(from)} по ${fmtDate(today())}` : 'за всё время'}\n\n${body}\n\nСоставлено владельцем в Pet Life. Не является медицинским документом.`;
  return (
    <Sheet title="Отчёт для ветеринара">
      <Field label="Период"><Seg value={period} onChange={setPeriod} options={[['30', 'Месяц'], ['90', '3 месяца'], ['365', 'Год'], ['all', 'Всё']]} /></Field>
      <div className="chips wrap">
        {opts.map(([k, l]) => <button key={k} className={'chip' + (parts.has(k) ? ' on' : '')} aria-pressed={parts.has(k)} onClick={() => { const n = new Set(parts); n.has(k) ? n.delete(k) : n.add(k); setParts(n); }}>{parts.has(k) && <Icon n="check" s={14} />}{l}</button>)}
      </div>
      <pre className="preview">{text}</pre>
      <button className="btn primary wide" onClick={async () => toast(await copyText(text) ? 'Скопировано — можно отправить врачу' : 'Не удалось скопировать')}><Icon n="copy" s={20} />Скопировать отчёт</button>
      <p className="note">Формат PDF выберем позже. Сейчас — текст, который можно переслать в Telegram.</p>
    </Sheet>
  );
}
