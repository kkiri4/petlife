import { useState } from 'react';
import type { State, Trip } from './types';
import { Icon, PetArt, Sheet, Field, Seg, Confirm, Top, Empty, PhotoInput, useApp } from './ui';
import { today, uid, addDays, fmtDate, fmtRel, daysBetween, occursOn, petNames, personName, supplyDays, supplyLow, ageText, speciesText, isActiveRx, copyText, nowTime, doneOf, weekday, plural } from './util';
import { tasksOn, TaskRow } from './Home';
import { PurchaseSheet } from './Supplies';
import { normFood, hasFood } from './Care';

/* ---------- Инструкция для помощника ---------- */
export function buildInstruction(s: State, tr: Trip) {
  const L: string[] = [];
  const pets = s.pets.filter(p => tr.petIds.includes(p.id));
  L.push(`Инструкция для ${personName(s, tr.helperId)}`, `${fmtDate(tr.start)} — ${fmtDate(tr.end)}`, '');
  const days: string[] = [];
  for (let d = tr.start; d <= tr.end; d = addDays(d, 1)) days.push(d);
  const tasks = s.tasks.filter(t => t.petIds.some(id => tr.petIds.includes(id)) && days.some(d => occursOn(t, d)))
    .sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const daily = tasks.filter(t => t.repeat === 'daily' && t.date <= tr.start && (!t.endDate || t.endDate >= tr.end));
  const other = tasks.filter(t => !daily.includes(t));
  L.push('РАСПИСАНИЕ');
  if (daily.length) { L.push('Каждый день:'); for (const t of daily) L.push(`• ${t.time || 'в течение дня'} — ${t.title.toLowerCase()} (${petNames(s, t.petIds)})`); }
  for (const t of other) {
    const when = t.repeat === 'once' ? fmtDate(t.date) : t.repeat === 'weekly' ? `по ${weekday(t.date).toLowerCase()}` : `каждый день${t.endDate ? ` до ${fmtDate(t.endDate)}` : ''}${t.date > tr.start ? ` с ${fmtDate(t.date)}` : ''}`;
    L.push(`• ${when}${t.time ? `, ${t.time}` : ''} — ${t.title.toLowerCase()} (${petNames(s, t.petIds)})`);
  }
  if (!tasks.length) L.push('Дел в приложении нет — уточни у хозяина.');
  for (const p of pets) {
    L.push('', `${p.name.toUpperCase()} — ${[speciesText(p).toLowerCase(), p.breed, ageText(p)].filter(Boolean).join(', ')}`);
    const f = normFood(p.food);
    for (const i of f.items) L.push(`${i.kind === 'treat' ? 'Лакомство' : 'Еда'}: ${i.name}${i.amount ? ` — ${i.amount}` : ''}`);
    if (f.feedTimes.length) L.push(`Кормить в ${f.feedTimes.join(', ')}`);
    if (f.water) L.push(`Вода: ${f.water}`);
    if (f.limits) L.push(`НЕЛЬЗЯ: ${f.limits}`);
    if (f.transition) L.push(`Сейчас переходим на новый корм «${f.transition.toName}» — пропорции по дням в делах`);
    const a = p.about;
    if (a.character) L.push(`Характер: ${a.character}`);
    if (a.fears) L.push(`Боится: ${a.fears}`);
    if (a.care) L.push(`Особенности: ${a.care}`);
    if (a.important) L.push(`Важно: ${a.important}`);
    const rx = s.records.filter(r => r.petId === p.id && isActiveRx(r));
    for (const r of rx) L.push(`Лекарство по назначению врача: ${r.f.drug}, ${r.f.dose}${r.f.times ? `, в ${r.f.times}` : ''}${r.f.end ? `, до ${fmtDate(r.f.end)}` : ''}`);
  }
  const sup = s.supplies.filter(x => !x.petIds.length || x.petIds.some(i => tr.petIds.includes(i)));
  if (sup.length) { L.push('', 'ЗАПАСЫ'); for (const x of sup) L.push(`• ${x.name}${x.where ? ` — ${x.where}` : ''}`); }
  if (tr.note) L.push('', 'ВАЖНО', tr.note);
  if (tr.contacts) L.push('', 'КОНТАКТЫ', tr.contacts);
  L.push('', 'Отмечай сделанное в Pet Life — я увижу, что всё в порядке. Спасибо!');
  return L.join('\n');
}

export function AwayScreen() {
  const { s, sheet } = useApp();
  const t = today();
  const trips = s.trips.slice().sort((a, b) => a.start.localeCompare(b.start));
  const current = trips.find(x => x.end >= t);
  const past = trips.filter(x => x.end < t);
  return (
    <div className="screen">
      <Top backLabel="Уход" />
      <header className="page-head"><h1>Мы уезжаем</h1><p className="muted-text">Передай заботу помощнику без длинных сообщений: инструкция соберётся из того, что уже есть в приложении.</p></header>
      {current ? <TripView tr={current} /> : (
        <div className="card welcome">
          <h2>Собираешься уехать?</h2>
          <p>Выбери даты и помощника. Проверим запасы, соберём расписание и особенности питомцев, дадим помощнику доступ на время отъезда.</p>
          <button className="btn primary wide" onClick={() => sheet(<TripForm />)}><Icon n="plus" s={20} />Запланировать отъезд</button>
        </div>
      )}
      {past.length > 0 && <>
        <h2 className="sec-title">Прошлые</h2>
        <div className="card list">{past.reverse().map(x => (
          <div key={x.id} className="row"><span className="row-ic"><Icon n="pin" /></span><span className="row-main"><b>{fmtDate(x.start)} — {fmtDate(x.end)}</b><small>{personName(s, x.helperId)} · фотоотчётов: {x.reports.length}</small></span></div>
        ))}</div>
      </>}
    </div>
  );
}

function TripView({ tr }: { tr: Trip }) {
  const { s, mut, sheet, toast } = useApp();
  const [showText, setShow] = useState(false);
  const t = today();
  const active = tr.start <= t;
  const helper = s.people.find(p => p.id === tr.helperId);
  const until = daysBetween(t, tr.end);
  const text = buildInstruction(s, tr);
  const pets = s.pets.filter(p => tr.petIds.includes(p.id));

  // проверки перед отъездом
  const checks: { k: string; warn: boolean; text: string; act?: [string, () => void] }[] = [];
  for (const x of s.supplies.filter(x => !x.petIds.length || x.petIds.some(i => tr.petIds.includes(i)))) {
    const n = supplyDays(x);
    if (n < until) checks.push({ k: x.id, warn: true, text: `${x.name}: хватит примерно на ${n} ${plural(n, ['день', 'дня', 'дней'])}, а нужно до ${fmtDate(tr.end)}`, act: ['Купила', () => sheet(<PurchaseSheet sup={x} />)] });
  }
  if (helper?.pending) checks.push({ k: 'pending', warn: true, text: `${helper.name} ещё не открыл(а) приглашение — без этого не увидит дела и не сможет отмечать` });
  for (const p of pets) if (!hasFood(p.food)) checks.push({ k: 'f' + p.id, warn: true, text: `Не указано питание ${p.name} — помощнику будет непонятно, чем кормить` });
  const rx = s.records.filter(r => tr.petIds.includes(r.petId) && isActiveRx(r) && (!r.f.end || r.f.end >= tr.start));
  for (const r of rx) checks.push({ k: r.id, warn: false, text: `Назначение «${r.f.drug}» на время отъезда попадёт в инструкцию и в дела помощника` });
  if (!checks.some(c => c.warn)) checks.unshift({ k: 'ok', warn: false, text: 'Запасов хватает до возвращения' });

  // во время отъезда
  const todays = tasksOn(s, t, 'all').filter(x => x.petIds.some(i => tr.petIds.includes(i)));
  const missed = todays.filter(x => x.time && x.time < nowTime() && !doneOf(s, `${x.id}|${t}`));

  return (
    <>
      <div className="card trip-head">
        <div><small className="eyebrow">{active ? 'Сейчас' : `Через ${daysBetween(t, tr.start)} ${plural(daysBetween(t, tr.start), ['день', 'дня', 'дней'])}`}</small>
          <h2>{fmtDate(tr.start)} — {fmtDate(tr.end)}</h2>
          <p className="muted-text">Помощник: {personName(s, tr.helperId)}{helper?.until ? ` · доступ до ${fmtDate(helper.until)}, потом закроется сам` : ''}</p></div>
        <div className="trip-pets">{pets.map(p => <PetArt key={p.id} pet={p} size={36} />)}</div>
        <div className="row-btns">
          <button className="btn outline" onClick={() => sheet(<TripForm trip={tr} />)}><Icon n="edit" s={18} />Изменить</button>
          <button className="btn ghost danger-text" onClick={() => sheet(<Confirm title={active ? 'Завершить отъезд?' : 'Отменить отъезд?'} ok={active ? 'Завершить' : 'Отменить'} danger
            text="Временный доступ помощника закроется." onOk={() => { mut(d => { if (active) { const x = d.trips.find(y => y.id === tr.id)!; x.end = addDays(t, -1); } else d.trips = d.trips.filter(y => y.id !== tr.id); const h = d.people.find(p => p.id === tr.helperId); if (h?.role === 'sitter') d.people = d.people.filter(p => p.id !== h.id); }); toast(active ? 'С возвращением!' : 'Отъезд отменён'); }} />)}>{active ? 'Я вернулась' : 'Отменить'}</button>
        </div>
      </div>

      {!active && <>
        <h2 className="sec-title">Проверка перед отъездом</h2>
        <div className="card list">
          {checks.map(c => (
            <div key={c.k} className={'check-item' + (c.warn ? ' warn' : '')}>
              <Icon n={c.warn ? 'pin' : 'check'} s={20} /><span>{c.text}</span>
              {c.act && <button className="chip on" onClick={c.act[1]}>{c.act[0]}</button>}
            </div>
          ))}
        </div>
      </>}

      {active && <>
        <h2 className="sec-title">Сегодня у питомцев</h2>
        {missed.length > 0 && <div className="card info small warn-info"><b>Возможно, пропущено:</b> {missed.map(x => `${x.title.toLowerCase()} в ${x.time}`).join(', ')}. Можно написать {personName(s, tr.helperId)}.</div>}
        <div className="card list">{todays.map(x => <TaskRow key={x.id} t={x} d={t} />)}</div>
        <h2 className="sec-title">Фотоотчёты</h2>
        {tr.reports.length === 0 ? <Empty icon="camera" title="Пока нет" text={`${personName(s, tr.helperId)} может прислать фото и пару слов — появятся здесь.`} /> : (
          <div className="feed">{tr.reports.slice().reverse().map(r => (
            <div key={r.id} className="card mem has-photo">{r.photo && <img src={r.photo} alt="" />}<span className="mem-body"><small className="mem-date">{fmtRel(r.date)} · {personName(s, r.by)}</small><span className="mem-text">{r.text}</span></span></div>
          ))}</div>
        )}
        <button className="btn soft wide" onClick={() => sheet(<ReportForm tr={tr} />)}><Icon n="camera" s={20} />Добавить фотоотчёт</button>
      </>}

      <h2 className="sec-title">Инструкция для помощника</h2>
      <div className="card instr">
        <pre className={'preview' + (showText ? ' open' : '')}>{text}</pre>
        <button className="link-btn" onClick={() => setShow(!showText)}>{showText ? 'Свернуть' : 'Показать полностью'}</button>
      </div>
      <button className="btn primary wide" onClick={async () => toast(await copyText(text) ? 'Скопировано — отправь помощнику' : 'Не удалось скопировать')}><Icon n="copy" s={20} />Скопировать инструкцию</button>
      <p className="note">Собрано из дел, питания, «О питомце», назначений и запасов. Поправить можно в этих разделах — инструкция обновится сама.</p>
      {!active && <button className="link-btn small center" onClick={() => mut(d => { const x = d.trips.find(y => y.id === tr.id)!; const len = daysBetween(x.start, x.end); x.start = t; x.end = addDays(t, len); const h = d.people.find(p => p.id === x.helperId); if (h) { h.pending = false; h.until = x.end; } })}>Демо: посмотреть, как это выглядит во время отъезда</button>}
    </>
  );
}

function TripForm({ trip }: { trip?: Trip }) {
  const { s, mut, close, toast } = useApp();
  const pets = s.pets.filter(p => !p.archived);
  const helpers = s.people.filter(p => p.id !== 'me' && p.role !== 'vet');
  const [tr, setTr] = useState<Trip>(trip ?? { id: uid(), start: addDays(today(), 7), end: addDays(today(), 14), helperId: helpers[0]?.id || 'new', petIds: pets.map(p => p.id), note: '', contacts: '', reports: [] });
  const [newName, setNewName] = useState('');
  const set = (x: Partial<Trip>) => setTr({ ...tr, ...x });
  const save = () => {
    if (tr.end < tr.start) return toast('Дата возвращения раньше отъезда');
    if (!tr.petIds.length) return toast('Выбери питомцев');
    if (tr.helperId === 'new' && !newName.trim()) return toast('Кто будет присматривать?');
    mut(d => {
      let hid = tr.helperId;
      if (hid === 'new') { hid = uid(); d.people.push({ id: hid, name: newName.trim(), role: 'sitter', petIds: tr.petIds, until: tr.end, pending: true, see: { health: false, docs: false, diary: false } }); }
      const h = d.people.find(p => p.id === hid);
      if (h && h.role === 'sitter') h.until = tr.end;
      const v = { ...tr, helperId: hid };
      const i = d.trips.findIndex(x => x.id === v.id); if (i >= 0) d.trips[i] = v; else d.trips.push(v);
    });
    toast(trip ? 'Сохранено' : 'Отъезд запланирован'); close();
  };
  return (
    <Sheet title={trip ? 'Отъезд' : 'Запланировать отъезд'}>
      <div className="two">
        <Field label="Уезжаю"><input type="date" value={tr.start} onChange={e => set({ start: e.target.value })} /></Field>
        <Field label="Возвращаюсь"><input type="date" value={tr.end} min={tr.start} onChange={e => set({ end: e.target.value })} /></Field>
      </div>
      <Field label="Кто присмотрит">
        <div className="chips wrap">
          {helpers.map(p => <button type="button" key={p.id} className={'chip' + (tr.helperId === p.id ? ' on' : '')} onClick={() => set({ helperId: p.id })}>{p.name}</button>)}
          <button type="button" className={'chip' + (tr.helperId === 'new' ? ' on' : '')} onClick={() => set({ helperId: 'new' })}>Новый ситтер</button>
        </div>
      </Field>
      {tr.helperId === 'new' && <Field label="Имя ситтера" hint="Получит доступ только на эти даты"><input value={newName} onChange={e => setNewName(e.target.value)} /></Field>}
      <Field label="Питомцы">
        <div className="chips wrap">{pets.map(p => { const on = tr.petIds.includes(p.id); return <button type="button" key={p.id} className={'chip' + (on ? ' on' : '')} onClick={() => set({ petIds: on ? tr.petIds.filter(i => i !== p.id) : [...tr.petIds, p.id] })}>{p.name}</button>; })}</div>
      </Field>
      <Field label="Что важно знать" hint="Ключи, прогулки, правила дома"><textarea rows={3} value={tr.note} onChange={e => set({ note: e.target.value })} /></Field>
      <Field label="Контакты на всякий случай" hint="Клиника, родственники — по строке"><textarea rows={3} value={tr.contacts} onChange={e => set({ contacts: e.target.value })} /></Field>
      <button className="btn primary wide" onClick={save}>Сохранить</button>
    </Sheet>
  );
}

function ReportForm({ tr }: { tr: Trip }) {
  const { s, mut, close, toast } = useApp();
  const [photo, setPhoto] = useState<string>();
  const [text, setText] = useState('');
  return (
    <Sheet title="Фотоотчёт">
      <p className="muted-text">Так будет у помощника. В демо отчёт добавится от имени: {personName(s, s.user.actor)}.</p>
      <PhotoInput value={photo} onChange={setPhoto} />
      <Field label="Пара слов"><textarea rows={2} value={text} onChange={e => setText(e.target.value)} placeholder="Поели, погуляли, всё хорошо" /></Field>
      <button className="btn primary wide" onClick={() => {
        if (!photo && !text.trim()) return toast('Добавь фото или текст');
        mut(d => { d.trips.find(x => x.id === tr.id)!.reports.push({ id: uid(), date: today(), text: text.trim(), photo, by: d.user.actor }); });
        toast('Отчёт отправлен'); close();
      }}>Отправить</button>
    </Sheet>
  );
}
