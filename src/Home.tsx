import { useState } from 'react';
import type { State, Task } from './types';
import { Icon, PetArt, Sheet, Field, Seg, PetPicker, Confirm, Row, useApp } from './ui';
import { addDays, fmtDate, fmtRel, occursOn, petNames, today, nowTime, daysBetween, recordTitle, RT, uid, doneOf, personName, supplyDays, supplyLow, money } from './util';
import { RecordTypePicker, RecordForm } from './Health';
import { DocForm } from './Docs';
import { MemoryForm } from './Diary';
import { PetForm } from './Pets';
import { demoState, emptyState } from './store';
import { ExpenseForm } from './Money';

const key = (t: Task, d: string) => `${t.id}|${d}`;

export function tasksOn(s: State, d: string, filter: string) {
  const live = new Set(s.pets.filter(p => !p.archived).map(p => p.id));
  return s.tasks
    .filter(t => occursOn(t, d) && t.petIds.some(id => live.has(id)))
    .filter(t => filter === 'all' || t.petIds.includes(filter))
    .sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
}

type Soon = { id: string; icon: string; title: string; sub: string; date: string; open: () => void };

function soonItems(s: State, filter: string, push: ReturnType<typeof useApp>['push']): Soon[] {
  const t = today(), horizon = addDays(t, 30);
  const live = s.pets.filter(p => !p.archived && (filter === 'all' || p.id === filter));
  const ids = new Set(live.map(p => p.id));
  const name = (id: string) => s.pets.find(p => p.id === id)?.name || '';
  const out: Soon[] = [];
  for (const r of s.records) {
    if (!ids.has(r.petId)) continue;
    if (r.type !== 'weight' && r.type !== 'obs' && r.type !== 'rx' && r.date > t && r.date <= horizon)
      out.push({ id: r.id, icon: RT[r.type].icon, title: recordTitle(r), sub: `${fmtRel(r.date)} · ${name(r.petId)}`, date: r.date, open: () => push({ n: 'record', id: r.id }) });
    else if (r.nextDate && r.nextDate >= t && r.nextDate <= horizon && !s.records.some(o => o.petId === r.petId && o.type === r.type && o.date === r.nextDate)) {
      const label = r.type === 'vaccine' ? 'Следующая прививка' : r.type === 'treatment' ? 'Пора повторить обработку' : r.type === 'visit' ? 'Повторный приём' : RT[r.type].name;
      out.push({ id: r.id + 'n', icon: RT[r.type].icon, title: label, sub: `${fmtRel(r.nextDate)} · ${name(r.petId)}`, date: r.nextDate, open: () => push({ n: 'record', id: r.id }) });
    }
  }
  for (const d of s.docs) {
    if (!ids.has(d.petId) || !d.expiry) continue;
    if (d.expiry >= t && d.expiry <= horizon)
      out.push({ id: d.id, icon: 'doc', title: `Истекает: ${d.title}`, sub: `${fmtRel(d.expiry)} · ${name(d.petId)}`, date: d.expiry, open: () => push({ n: 'doc', id: d.id }) });
  }
  for (const x of s.supplies) {
    if (!x.petIds.some(id => ids.has(id)) && x.petIds.length) continue;
    if (!supplyLow(x)) continue;
    const n = supplyDays(x);
    out.push({ id: x.id, icon: x.cat === 'food' ? 'bowl' : 'bag', title: `Заканчивается: ${x.name.toLowerCase()}`, sub: n === 0 ? 'Уже закончился' : `Осталось примерно на ${n} ${n === 1 ? 'день' : n < 5 ? 'дня' : 'дней'}`, date: addDays(t, Math.max(0, n)), open: () => push({ n: 'supplies' }) });
  }
  for (const tv of s.travels) {
    const n = daysBetween(t, tv.date);
    if (n < 0 || n > 60 || !tv.petIds.some(id => ids.has(id))) continue;
    out.push({ id: tv.id, icon: 'globe', title: `Поездка: ${tv.to}`, sub: `${fmtRel(tv.date)} · план документов и сборы`, date: n <= 14 ? tv.date : addDays(t, 40), open: () => push({ n: 'travelPlan', id: tv.id }) });
  }
  for (const tr of s.trips) {
    if (tr.start > t && daysBetween(t, tr.start) <= 14 && tr.petIds.some(id => ids.has(id)))
      out.push({ id: tr.id, icon: 'pin', title: 'Подготовиться к отъезду', sub: `Уезжаешь ${fmtRel(tr.start)} · инструкция для ${personName(s, tr.helperId)}`, date: tr.start, open: () => push({ n: 'away' }) });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export function TaskRow({ t, d }: { t: Task; d: string }) {
  const { s, mut, sheet, haptic } = useApp();
  const dn = doneOf(s, key(t, d));
  const actor = s.user.actor || 'me';
  const toggle = () => {
    if (dn && dn.by !== actor) {
      // защита от двойного кормления: уже отметил кто-то другой
      return sheet(<Confirm title="Уже сделано" ok="Снять отметку"
        text={`Отмечено: ${personName(s, dn.by)}, ${dn.t}. Повторно делать не нужно. Если отметка ошибочная — можно её снять.`}
        onOk={() => mut(x => { delete x.done[key(t, d)]; })} />);
    }
    haptic(dn ? 'light' : 'success');
    mut(x => { if (x.done[key(t, d)]) delete x.done[key(t, d)]; else x.done[key(t, d)] = { t: nowTime(), by: actor }; });
  };
  const doneAt = dn?.t;
  return (
    <div className={'task' + (doneAt ? ' done' : '') + (dn?.skip ? ' skipped' : '')}>
      <button className="check" onClick={dn?.skip ? () => mut(x => { delete x.done[key(t, d)]; }) : toggle} aria-pressed={!!doneAt} aria-label={doneAt ? 'Снять отметку' : 'Отметить выполненным'}>
        {doneAt && <Icon n={dn?.skip ? 'x' : 'check'} s={18} />}
      </button>
      <button className="task-main" onClick={() => sheet(<TaskForm task={t} on={d} />)}>
        <b>{t.title}</b>
        <small>{[t.time, petNames(s, t.petIds)].filter(Boolean).join(' · ')}
          {dn?.skip ? ' · пропущено' : dn ? ` · ${personName(s, dn.by)}, ${dn.late ? 'отмечено позже' : dn.t}` : t.assignee ? ` · ${t.assignee === actor ? 'ты' : personName(s, t.assignee)}` : ''}</small>
      </button>
    </div>
  );
}

export function Home() {
  const { s, sheet, push } = useApp();
  const [filter, setFilter] = useState('all');
  const [showDone, setShowDone] = useState(false);
  const pets = s.pets.filter(p => !p.archived);
  const f = pets.some(p => p.id === filter) ? filter : 'all';
  const d = today();
  const list = tasksOn(s, d, f);
  const open = list.filter(t => !s.done[key(t, d)]);
  const done = list.filter(t => s.done[key(t, d)]);
  const soon = soonItems(s, f, push).slice(0, 2);
  const yd = addDays(d, -1);
  const missed = tasksOn(s, yd, f).filter(t => !doneOf(s, key(t, yd)) && t.date <= yd);
  const hour = new Date().getHours();
  const trip = s.trips.find(x => x.start <= d && x.end >= d);
  const hello = hour < 5 ? 'Доброй ночи' : hour < 12 ? 'Доброе утро' : hour < 18 ? 'Привет' : 'Добрый вечер';

  return (
    <div className="screen home">
      <header className="hero">
        <div className="hero-text">
          <h1>{hello}{s.user.name ? `, ${s.user.name}` : ''}</h1>
          <p>{open.length ? `Сегодня ${open.length} ${open.length === 1 ? 'дело' : open.length < 5 ? 'дела' : 'дел'}` : 'Всё важное на сегодня'}</p>
        </div>
        <button className="me" onClick={() => sheet(<Account />)} aria-label="Личный кабинет">
          {(s.user.name || '?').slice(0, 1).toUpperCase()}
        </button>
      </header>

      {pets.length > 1 && (
        <div className="pet-filter" role="tablist" aria-label="Питомцы">
          <button role="tab" aria-selected={f === 'all'} className={'pf-all' + (f === 'all' ? ' on' : '')} onClick={() => setFilter('all')}>Все</button>
          {pets.map(p => (
            <button role="tab" aria-selected={f === p.id} key={p.id} className={'pf' + (f === p.id ? ' on' : '')} onClick={() => setFilter(f === p.id ? 'all' : p.id)}>
              <PetArt pet={p} size={40} /><span>{p.name}</span>
            </button>
          ))}
        </div>
      )}

      {trip && (
        <button className="card trip-banner" onClick={() => push({ n: 'away' })}>
          <span className="soon-ic"><Icon n="pin" s={22} /></span>
          <span className="row-main"><b>Ты в отъезде до {fmtDate(trip.end)}</b>
            <small>За питомцами смотрит {personName(s, trip.helperId)} · сегодня отмечено {done.length} из {list.length}{trip.reports.some(r => r.date === d) ? ' · есть фотоотчёт' : ''}</small></span>
          <Icon n="chev" s={18} className="row-chev" />
        </button>
      )}
      {pets.length === 0 ? (
        <div className="card welcome">
          <h2>Начнём с питомца</h2>
          <p>Имя и вид — этого достаточно. Остальное можно добавить потом, когда понадобится.</p>
          <button className="btn primary wide" onClick={() => sheet(<PetForm />)}><Icon n="plus" s={20} />Добавить питомца</button>
        </div>
      ) : (<>
        <section className="sec">
          <div className="sec-head"><h2>Сегодня</h2><button className="link-btn" onClick={() => sheet(<AllTasks filter={f} />)}>Все дела</button></div>
          <div className="card list">
            {open.length === 0 && (
              <div className="all-done"><Icon n="sparkle" s={22} /><span><b>На сегодня всё</b><small>{list.length ? 'Все дела отмечены' : 'Дел на сегодня нет'}</small></span></div>
            )}
            {open.slice(0, 4).map(t => <TaskRow key={t.id} t={t} d={d} />)}
            {open.length > 4 && <button className="more" onClick={() => sheet(<AllTasks filter={f} />)}>Ещё {open.length - 4}</button>}
            {done.length > 0 && (
              <>
                <button className="done-toggle" onClick={() => setShowDone(!showDone)} aria-expanded={showDone}>
                  Выполнено · {done.length}<Icon n="chev" s={16} className={showDone ? 'rot' : ''} />
                </button>
                {showDone && done.map(t => <TaskRow key={t.id} t={t} d={d} />)}
              </>
            )}
          </div>
        </section>

        {missed.length > 0 && <Missed list={missed} d={yd} />}

        {soon.length > 0 && (
          <section className="sec">
            <div className="sec-head"><h2>Скоро</h2></div>
            <div className="soon">
              {soon.map(x => (
                <button key={x.id} className="card soon-card" onClick={x.open}>
                  <span className="soon-ic"><Icon n={x.icon} s={24} /></span>
                  <span className="row-main"><b>{x.title}</b><small>{x.sub}</small></span>
                  <Icon n="chev" s={18} className="row-chev" />
                </button>
              ))}
            </div>
          </section>
        )}

        <div className="add-wrap">
          <button className="btn primary fab" onClick={() => sheet(<AddPicker />)}><Icon n="plus" s={22} />Добавить</button>
        </div>
      </>)}
    </div>
  );
}

function Missed({ list, d }: { list: Task[]; d: string }) {
  const { s, mut } = useApp();
  const [open, setOpen] = useState(false);
  const mark = (t: Task, skip: boolean) => mut(x => { x.done[key(t, d)] = { t: '', by: x.user.actor || 'me', ...(skip ? { skip: true } : { late: true }) }; });
  return (
    <div className="card missed">
      <button className="done-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>Вчера не отмечено · {list.length}</span><Icon n="chev" s={16} className={open ? 'rot' : ''} />
      </button>
      {open && <>
        {list.map(t => (
          <div key={t.id} className="miss-row">
            <span className="row-main"><b>{t.title}</b><small>{[t.time, petNames(s, t.petIds)].filter(Boolean).join(' · ')}</small></span>
            <button className="chip on small" onClick={() => mark(t, false)}>Было сделано</button>
            <button className="chip small" onClick={() => mark(t, true)}>Пропустили</button>
          </div>
        ))}
        <button className="link-btn small" onClick={() => mut(x => { for (const t of list) x.done[key(t, d)] = { t: '', by: x.user.actor || 'me', late: true }; })}>Всё было сделано</button>
      </>}
    </div>
  );
}

function AllTasks({ filter }: { filter: string }) {
  const { s, sheet } = useApp();
  const days = [0, 1, 2, 3, 4, 5, 6].map(n => addDays(today(), n));
  return (
    <Sheet title="Все дела">
      {days.map((d, i) => {
        const l = tasksOn(s, d, filter);
        if (!l.length) return null;
        return (
          <div key={d} className="day-group">
            <div className="day-label">{i === 0 ? 'Сегодня' : i === 1 ? 'Завтра' : fmtDate(d)}</div>
            <div className="card list flat">{l.map(t => <TaskRow key={t.id + d} t={t} d={d} />)}</div>
          </div>
        );
      })}
      <button className="btn soft wide" onClick={() => sheet(<TaskForm />)}><Icon n="plus" s={20} />Новое дело</button>
      <p className="note">Календарь на любую неделю — в разделе «Уход».</p>
    </Sheet>
  );
}

/** Перенести одно повторение дела (не трогая повтор) */
function moveOcc(d: State, task: Task, from: string, to: string, time?: string) {
  if (task.repeat === 'once') { const x = d.tasks.find(y => y.id === task.id)!; x.date = to; if (time) x.time = time; return; }
  d.done[key(task, from)] = { t: nowTime(), by: d.user.actor || 'me', skip: true };
  d.tasks.push({ ...task, id: uid(), repeat: 'once', date: to, endDate: undefined, time: time ?? task.time, tag: 'moved' });
}

export function TaskForm({ task, preset, on }: { task?: Task; preset?: Partial<Task>; on?: string }) {
  const { s, mut, close, sheet, toast } = useApp();
  const pets = s.pets.filter(p => !p.archived);
  const [t, setT] = useState<Task>(task ?? {
    id: uid(), title: '', time: '', petIds: pets.length === 1 ? [pets[0].id] : [], repeat: 'once', date: today(), ...preset,
  });
  const set = (p: Partial<Task>) => setT({ ...t, ...p });
  const save = () => {
    if (!t.title.trim()) return toast('Напиши, что нужно сделать');
    if (!t.petIds.length) return toast('Выбери питомца');
    mut(d => { const i = d.tasks.findIndex(x => x.id === t.id); const v = { ...t, title: t.title.trim() }; if (i >= 0) d.tasks[i] = v; else d.tasks.push(v); });
    toast(task ? 'Сохранено' : 'Дело добавлено'); close();
  };
  return (
    <Sheet title={task ? 'Дело' : 'Новое дело'}>
      {task && on && !doneOf(s, key(task, on)) && (
        <div className="occ">
          <small className="muted-text">{on === today() ? 'Сегодня' : fmtDate(on)}{task.time ? `, ${task.time}` : ''}</small>
          <div className="occ-btns">
            <button className="chip" onClick={() => { mut(d => moveOcc(d, task, on, addDays(on, 1))); toast('Перенесено на завтра'); close(); }}>На завтра</button>
            {task.time && on === today() && <button className="chip" onClick={() => { const h = new Date(); h.setHours(h.getHours() + 1); const tm = `${String(h.getHours()).padStart(2, '0')}:${String(h.getMinutes()).padStart(2, '0')}`; mut(d => moveOcc(d, task, on, on, tm)); toast(`Перенесено на ${tm}`); close(); }}>Через час</button>}
            <button className="chip" onClick={() => { mut(d => { d.done[key(task, on)] = { t: nowTime(), by: d.user.actor || 'me', skip: true }; }); toast('Пропущено'); close(); }}>Пропустить</button>
          </div>
          {task.repeat !== 'once' && <small className="muted-text">Повтор останется — изменится только этот раз</small>}
        </div>
      )}
      <Field label="Что сделать"><input value={t.title} onChange={e => set({ title: e.target.value })} placeholder="Например, покормить" /></Field>
      <div className="quick">
        {['Покормить', 'Прогулка', 'Поменять наполнитель', 'Дать лекарство', 'Почистить уши'].map(q => (
          <button key={q} type="button" className="chip" onClick={() => set({ title: q })}>{q}</button>
        ))}
      </div>
      <Field label="Для кого"><PetPicker value={t.petIds} onChange={v => set({ petIds: v })} multi /></Field>
      <div className="two">
        <Field label={t.repeat === 'once' ? 'Дата' : 'Начиная с'}><input type="date" value={t.date} onChange={e => set({ date: e.target.value || today() })} /></Field>
        <Field label="Время"><input type="time" value={t.time || ''} onChange={e => set({ time: e.target.value })} /></Field>
      </div>
      {s.people.length > 1 && (
        <Field label="Кто делает">
          <div className="chips wrap">
            <button type="button" className={'chip' + (!t.assignee ? ' on' : '')} onClick={() => set({ assignee: undefined })}>Кто угодно</button>
            {s.people.filter(p => p.role !== 'vet').map(p => (
              <button type="button" key={p.id} className={'chip' + (t.assignee === p.id ? ' on' : '')} onClick={() => set({ assignee: p.id })}>{p.id === 'me' ? 'Я' : p.name}</button>
            ))}
          </div>
        </Field>
      )}
      <Field label="Повтор"><Seg value={t.repeat} onChange={v => set({ repeat: v })} options={[['once', 'Один раз'], ['daily', 'Каждый день'], ['weekly', 'Раз в неделю']]} /></Field>
      {t.repeat !== 'once' && <Field label="До какого дня" hint="Можно оставить пустым"><input type="date" value={t.endDate || ''} onChange={e => set({ endDate: e.target.value || undefined })} /></Field>}
      {t.recordId && <p className="note">Связано с записью о здоровье. Сроки и дозировку меняй в самой записи по назначению врача.</p>}
      <button className="btn primary wide" onClick={save}>{task ? 'Сохранить' : 'Добавить дело'}</button>
      {task && <button className="btn ghost wide danger-text" onClick={() => sheet(
        <Confirm title="Удалить дело?" text="Дело и его отметки исчезнут из списка." ok="Удалить" danger
          onOk={() => mut(d => { d.tasks = d.tasks.filter(x => x.id !== t.id); for (const k of Object.keys(d.done)) if (k.startsWith(t.id + '|')) delete d.done[k]; })} />
      )}>Удалить дело</button>}
    </Sheet>
  );
}

function AddPicker() {
  const { s, sheet } = useApp();
  const pets = s.pets.filter(p => !p.archived);
  const pid = pets[0]?.id;
  const items: [string, string, string, () => void][] = [
    ['cal', 'Дело', 'Разовое или повторяющееся', () => sheet(<TaskForm />)],
    ['scale', 'Вес', 'Запишется в «Здоровье»', () => sheet(<RecordForm type="weight" petId={pid} pickPet />)],
    ['eye', 'Наблюдение', 'Аппетит, активность, симптомы', () => sheet(<RecordForm type="obs" petId={pid} pickPet />)],
    ['steth', 'Событие о здоровье', 'Приём, прививка, обработка, анализ', () => sheet(<RecordTypePicker petId={pid} pickPet />)],
    ['doc', 'Документ', 'Фото или файл', () => sheet(<DocForm petId={pid} pickPet />)],
    ['photo', 'Воспоминание', 'В дневник жизни', () => sheet(<MemoryForm petId={pid} pickPet />)],
    ['bag', 'Расход', 'Покупка, приём, услуга', () => sheet(<ExpenseForm />)],
  ];
  return (
    <Sheet title="Добавить">
      <div className="card list flat">
        {items.map(([i, t, sub, fn]) => <Row key={t} icon={i} title={t} sub={sub} onClick={fn} />)}
      </div>

    </Sheet>
  );
}

function Account() {
  const { s, mut, sheet, close, toast, reset } = useApp();
  const [name, setName] = useState(s.user.name);
  const stats = `${s.pets.length} ${s.pets.length === 1 ? 'питомец' : s.pets.length < 5 && s.pets.length > 0 ? 'питомца' : 'питомцев'} · ${s.records.length} записей · ${s.docs.length} документов`;
  return (
    <Sheet title="Личный кабинет">
      <Field label="Как к тебе обращаться"><input value={name} onChange={e => setName(e.target.value)} onBlur={() => mut(d => { d.user.name = name.trim(); })} placeholder="Имя" /></Field>
      <Field label="Оформление">
        <Seg value={s.user.skin} onChange={v => mut(d => { d.user.skin = v; })} options={[['boutique', 'Бутик'], ['playful', 'Игривое']]} />
      </Field>
      <p className="note">«Бутик» — по первому референсу, «Игривое» — по второму. Можно сравнить вживую.</p>
      <Field label="Валюта">
        <Seg value={s.user.currency} onChange={v => mut(d => { d.user.currency = v; })} options={[['₽', '₽'], ['฿', '฿'], ['$', '$'], ['€', '€']]} />
      </Field>
      <div className="card list flat">
        <Row icon="lock" title="Данные хранятся на этом устройстве" sub={stats} />
        <Row icon="sparkle" title="Вернуть демо-данные" sub="Луна, Бруно и примеры записей" onClick={() => sheet(
          <Confirm title="Вернуть демо-данные?" text="Всё, что ты добавила, заменится примерами." ok="Вернуть" onOk={() => { mut(d => { Object.assign(d, demoState(d.user.name, d.user.skin)); }); reset({ n: 'home' }); toast('Демо-данные на месте'); }} />
        )} />
        <Row icon="trash" tone="danger" title="Начать с чистого листа" sub="Удалить всех питомцев и записи" onClick={() => sheet(
          <Confirm title="Удалить все данные?" text="Питомцы, дела, записи, документы и дневник удалятся с этого устройства. Отменить нельзя." ok="Удалить всё" danger
            onOk={() => { mut(d => { Object.assign(d, emptyState(d.user.name), { user: d.user }); }); reset({ n: 'home' }); toast('Начинаем с чистого листа'); }} />
        )} />
      </div>
      <p className="note">Семья и помощники — в «Уходе». Уведомления, язык и подписка появятся здесь позже.</p>
      <button className="btn ghost wide" onClick={close}>Готово</button>
    </Sheet>
  );
}

export { daysBetween };
