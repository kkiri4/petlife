import { useState } from 'react';
import type { Food, FoodItem, FoodKind, FoodSwitch, Person, Role } from './types';
import { Icon, PetArt, Sheet, Field, Seg, Confirm, Row, Top, Empty, Toggle, useApp } from './ui';
import { addDays, fmtDate, today, weekStart, weekday, parse, doneOf, personName, ROLE, supplyDays, supplyLow, money, uid, copyText, occursOn, petNames, daysBetween } from './util';
import { tasksOn, TaskRow, TaskForm } from './Home';

/* ---------- Хаб «Уход» ---------- */
export function CareScreen() {
  const { s, sheet, push } = useApp();
  const [sel, setSel] = useState(today());
  const [filter, setFilter] = useState('all');
  const pets = s.pets.filter(p => !p.archived);
  const f = pets.some(p => p.id === filter) ? filter : 'all';
  const ws = weekStart(sel);
  const days = [0, 1, 2, 3, 4, 5, 6].map(n => addDays(ws, n));
  const list = tasksOn(s, sel, f);
  const open = (d: string) => tasksOn(s, d, f).filter(t => !doneOf(s, `${t.id}|${d}`)).length;
  const t = today();

  // подписи плиток
  const fed = pets.filter(p => hasFood(p.food)).length;
  const low = s.supplies.filter(supplyLow).sort((a, b) => supplyDays(a) - supplyDays(b))[0];
  const ym = t.slice(0, 7);
  const spent = s.expenses.filter(e => e.date.startsWith(ym)).reduce((a, e) => a + e.amount, 0);
  const others = s.people.filter(p => p.id !== 'me');
  const trip = s.trips.filter(x => x.end >= t).sort((a, b) => a.start.localeCompare(b.start))[0];
  const tiles: [string, string, string, string, boolean?][] = [
    ['food', 'bowl', 'Питание', fed ? `Настроено для ${fed} из ${pets.length}` : 'Корм, порции, режим'],
    ['supplies', 'bag', 'Запасы', low ? `${low.name} — ${supplyDays(low) === 0 ? 'закончился' : `на ${supplyDays(low)} дн.`}` : s.supplies.length ? 'Всего хватает' : 'Корм, наполнитель, лекарства', !!low],
    ['money', 'cal', 'Расходы', spent ? `${money(spent, s.user.currency)} в этом месяце` : 'Сколько стоит забота'],
    ['people', 'users', 'Семья и помощники', others.length ? others.map(p => p.name).slice(0, 2).join(', ') + (others.length > 2 ? ` и ещё ${others.length - 2}` : '') : 'Пригласить близких'],
    ['away', 'pin', 'Мы уезжаем', trip ? (trip.start <= t ? `Сейчас · ${personName(s, trip.helperId)}` : `С ${fmtDate(trip.start)} · ${personName(s, trip.helperId)}`) : 'Передать уход помощнику'],
  ];

  return (
    <div className="screen">
      <header className="page-head"><h1>Уход</h1></header>

      <div className="week">
        <div className="week-head">
          <button className="icon-btn" onClick={() => setSel(addDays(sel, -7))} aria-label="Прошлая неделя"><Icon n="back" s={20} /></button>
          <b>{sel === t ? 'Сегодня' : daysBetween(t, sel) === 1 ? 'Завтра' : fmtDate(sel)}</b>
          <button className="icon-btn" onClick={() => setSel(addDays(sel, 7))} aria-label="Следующая неделя"><Icon n="chev" s={20} /></button>
        </div>
        <div className="week-days" role="tablist">
          {days.map(d => {
            const n = open(d);
            return (
              <button key={d} role="tab" aria-selected={d === sel} className={'wd' + (d === sel ? ' on' : '') + (d === t ? ' today' : '') + (d < t ? ' past' : '')} onClick={() => setSel(d)}>
                <small>{weekday(d)}</small><b>{parse(d).getDate()}</b><i className={n && d >= t ? 'dot' : ''} />
              </button>
            );
          })}
        </div>
        {sel !== t && <button className="link-btn small" onClick={() => setSel(t)}>Вернуться к сегодня</button>}
      </div>

      {pets.length > 1 && (
        <div className="chips scroll">
          <button className={'chip' + (f === 'all' ? ' on' : '')} onClick={() => setFilter('all')}>Все</button>
          {pets.map(p => <button key={p.id} className={'chip' + (f === p.id ? ' on' : '')} onClick={() => setFilter(p.id)}>{p.name}</button>)}
        </div>
      )}

      <div className="card list">
        {list.length === 0 && <div className="all-done"><Icon n="sparkle" s={22} /><span><b>Свободный день</b><small>Дел на этот день нет</small></span></div>}
        {list.map(x => <TaskRow key={x.id} t={x} d={sel} />)}
      </div>
      <div className="row-btns">
        <button className="btn soft" onClick={() => sheet(<TaskForm preset={{ date: sel }} />)}><Icon n="plus" s={20} />Новое дело</button>
        <button className="btn outline" onClick={() => sheet(<StarterTasks />)}><Icon n="sparkle" s={18} />Типовые дела</button>
      </div>

      <h2 className="sec-title">Организация</h2>
      <div className="tiles">
        {tiles.map(([n, i, title, sub, warn]) => (
          <button key={n} className={'tile' + (warn ? ' warn' : '')} onClick={() => push({ n } as never)}>
            <span className="tile-ic"><Icon n={i} s={24} /></span>
            <b>{title}</b><small>{sub}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- Типовые дела ---------- */
type Starter = { title: string; time?: string; repeat: 'daily' | 'weekly' };
const STARTERS: Record<'cat' | 'dog', Starter[]> = {
  cat: [
    { title: 'Убрать лоток', time: '21:00', repeat: 'daily' },
    { title: 'Поменять наполнитель полностью', repeat: 'weekly' },
    { title: 'Поиграть 15 минут', time: '20:00', repeat: 'daily' },
    { title: 'Помыть миски', time: '22:00', repeat: 'daily' },
    { title: 'Вычесать шерсть', repeat: 'weekly' },
    { title: 'Проверить когти', repeat: 'weekly' },
  ],
  dog: [
    { title: 'Утренняя прогулка', time: '08:00', repeat: 'daily' },
    { title: 'Вечерняя прогулка', time: '20:00', repeat: 'daily' },
    { title: 'Помыть миски', time: '22:00', repeat: 'daily' },
    { title: 'Вычесать шерсть', repeat: 'weekly' },
    { title: 'Проверить уши и когти', repeat: 'weekly' },
    { title: 'Постирать лежанку', repeat: 'weekly' },
  ],
};

function StarterTasks() {
  const { s, mut, close, toast } = useApp();
  const pets = s.pets.filter(p => !p.archived);
  const [pick, setPick] = useState<Record<string, boolean>>({});
  const k = (pid: string, i: number) => pid + '|' + i;
  const exists = (pid: string, t: string) => s.tasks.some(x => x.title === t && x.petIds.includes(pid) && x.repeat !== 'once');
  const count = Object.values(pick).filter(Boolean).length;
  return (
    <Sheet title="Типовые дела">
      <p className="muted-text">Отметь, что подходит — добавим в дела с повтором. Время и частоту потом можно поменять.</p>
      {pets.map(p => (
        <div key={p.id} className="starter">
          <div className="food-head"><PetArt pet={p} size={32} /><b>{p.name}</b></div>
          {STARTERS[p.species].map((st, i) => {
            const ex = exists(p.id, st.title), on = !!pick[k(p.id, i)];
            return (
              <label key={i} className={'check-row' + (ex ? ' muted' : '')}>
                <input type="checkbox" disabled={ex} checked={ex || on} onChange={() => setPick({ ...pick, [k(p.id, i)]: !on })} />
                <span>{st.title}<small>{ex ? ' · уже есть' : ` · ${st.repeat === 'daily' ? 'каждый день' : 'раз в неделю'}${st.time ? `, ${st.time}` : ''}`}</small></span>
              </label>
            );
          })}
        </div>
      ))}
      <button className="btn primary wide" disabled={!count} onClick={() => {
        mut(d => { for (const p of pets) STARTERS[p.species].forEach((st, i) => { if (pick[k(p.id, i)]) d.tasks.push({ id: uid(), title: st.title, time: st.time, petIds: [p.id], repeat: st.repeat, date: today() }); }); });
        toast(`Добавлено дел: ${count}`); close();
      }}>{count ? `Добавить ${count}` : 'Выбери дела'}</button>
    </Sheet>
  );
}

/* ---------- Питание ---------- */
const KIND: [FoodKind, string][] = [['dry', 'Сухой'], ['wet', 'Влажный'], ['natural', 'Натуральный'], ['treat', 'Лакомство']];
const kindName = (k: FoodKind) => KIND.find(x => x[0] === k)?.[1] || '';

/** Приводит старый формат питания (одна строка корма) к списку */
export function normFood(f?: Food): Food & { items: FoodItem[]; feedTimes: string[] } {
  const items: FoodItem[] = f?.items ? [...f.items] : [];
  if (!f?.items && f) {
    if (f.brand || f.daily) items.push({ id: uid(), kind: f.kind === 'wet' ? 'wet' : f.kind === 'natural' ? 'natural' : 'dry', name: f.brand || 'Корм', amount: f.daily });
    if (f.treats) items.push({ id: uid(), kind: 'treat', name: f.treats });
  }
  const feedTimes = f?.feedTimes ?? (f?.times || '').split(/[,\s;]+/).filter(x => /^\d{1,2}:\d{2}$/.test(x)).map(x => x.padStart(5, '0'));
  return { ...f, items, feedTimes };
}
export const hasFood = (f?: Food) => normFood(f).items.length > 0;

/** Схема постепенного перехода: доля нового корма по дням */
export function switchPhases(days: number): { from: number; to: number; pct: number }[] {
  const q = days <= 7 ? [2, 2, 2] : days <= 10 ? [3, 3, 3] : [4, 4, 4];
  const out: { from: number; to: number; pct: number }[] = [];
  let d = 1;
  [25, 50, 75].forEach((pct, i) => { out.push({ from: d, to: d + q[i] - 1, pct }); d += q[i]; });
  out.push({ from: d, to: days, pct: 100 });
  return out;
}
const phaseTitle = (pct: number, sw: FoodSwitch) => pct === 100 ? `Корм: только новый — ${sw.toName}` : `Корм: ${100 - pct}% старого + ${pct}% нового`;
const grams = (sw: FoodSwitch, pct: number) => sw.grams ? ` · ${Math.round(sw.grams * (100 - pct) / 100)} г + ${Math.round(sw.grams * pct / 100)} г` : '';

export function FoodScreen() {
  const { s, sheet, mut, toast, push } = useApp();
  const pets = s.pets.filter(p => !p.archived);
  const t = today();
  return (
    <div className="screen">
      <Top backLabel="Уход" />
      <header className="page-head"><h1>Питание</h1><p className="muted-text">Что едят, сколько и когда. Отсюда же — кормления в делах и инструкция для помощника.</p></header>
      {pets.length === 0 && <Empty icon="bowl" title="Сначала добавь питомца" />}
      {pets.map(p => {
        const f = normFood(p.food);
        const food = f.items.filter(i => i.kind !== 'treat'), treats = f.items.filter(i => i.kind === 'treat');
        const sw = f.transition;
        const day = sw ? daysBetween(sw.start, t) + 1 : 0;
        const ph = sw ? switchPhases(sw.days).find(x => day >= x.from && day <= x.to) : undefined;
        return (
          <div key={p.id} className="card food-card">
            <div className="food-head">
              <PetArt pet={p} size={44} /><b>{p.name}</b>
              <button className="icon-btn" onClick={() => sheet(<FoodForm petId={p.id} />)} aria-label={`Изменить питание ${p.name}`}><Icon n="edit" s={18} /></button>
            </div>
            {!f.items.length ? (
              <button className="btn soft wide" onClick={() => sheet(<FoodForm petId={p.id} />)}><Icon n="plus" s={20} />Указать питание</button>
            ) : (<>
              {food.map(i => <div key={i.id} className="food-row"><span className="fk">{kindName(i.kind)}</span><b>{i.name}</b>{i.amount && <small>{i.amount}</small>}</div>)}
              {treats.map(i => <div key={i.id} className="food-row treat"><span className="fk">Лакомство</span><b>{i.name}</b>{i.amount && <small>{i.amount}</small>}</div>)}
              {s.supplies.filter(x => x.cat === 'food' && x.petIds.includes(p.id)).map(x => { const n = supplyDays(x); return (
                <button key={x.id} className={'sup-link' + (supplyLow(x) ? ' low' : '')} onClick={() => push({ n: 'supplies' })}><Icon n="bag" s={15} />Запас: {x.name.toLowerCase()} — {n === 0 ? 'закончился' : `на ${n} дн.`}</button>
              ); })}
              {f.feedTimes.length > 0 && <div className="times-view"><Icon n="cal" s={16} />{f.feedTimes.map(x => <span key={x} className="time-chip">{x}</span>)}</div>}
              <div className="kv tight">
                {f.water && <div><small>Вода</small><span>{f.water}</span></div>}
                {f.limits && <div className="warn-kv"><small>Нельзя</small><span>{f.limits}</span></div>}
              </div>
            </>)}
            {sw && (
              <div className="switch-box">
                <div className="sw-head"><b>Переход на «{sw.toName}»</b><small>{day < 1 ? `начнётся ${fmtDate(sw.start)}` : day > sw.days ? 'завершён' : `день ${day} из ${sw.days}`}</small></div>
                <div className="sw-bar">{switchPhases(sw.days).map(x => <i key={x.from} className={(ph === x ? 'on' : '') + (day > x.to ? ' past' : '')} style={{ flex: x.to - x.from + 1 }}>{x.pct}%</i>)}</div>
                {ph && <p>Сегодня: <b>{ph.pct === 100 ? 'только новый корм' : `${100 - ph.pct}% старого + ${ph.pct}% нового`}</b>{grams(sw, ph.pct)}</p>}
                {day > sw.days ? (
                  <button className="btn primary wide" onClick={() => { mut(d => { const pf = d.pets.find(x => x.id === p.id)!; const nf = normFood(pf.food); const old = nf.items.find(i => i.name === sw.fromName); if (old) { old.name = sw.toName; old.kind = sw.toKind; } else nf.items.unshift({ id: uid(), kind: sw.toKind, name: sw.toName }); nf.transition = null; pf.food = nf; d.tasks = d.tasks.filter(x => x.tag !== 'switch:' + p.id); }); toast('Новый корм теперь основной'); }}>Сделать новый корм основным</button>
                ) : (
                  <button className="link-btn small left danger-text" onClick={() => sheet(<Confirm title="Отменить переход?" ok="Отменить переход" danger text="Дела с пропорциями по дням удалятся." onOk={() => mut(d => { const pf = d.pets.find(x => x.id === p.id)!; pf.food = { ...normFood(pf.food), transition: null }; d.tasks = d.tasks.filter(x => x.tag !== 'switch:' + p.id); })} />)}>Отменить переход</button>
                )}
              </div>
            )}
            {f.items.length > 0 && !sw && <button className="btn outline wide" onClick={() => sheet(<SwitchForm petId={p.id} />)}><Icon n="sparkle" s={18} />Перевести на новый корм</button>}
          </div>
        );
      })}
      <p className="note">Порции и смену корма лучше согласовать с ветеринаром — приложение их не подбирает.</p>
    </div>
  );
}

function TimesEditor({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [t, setT] = useState('09:00');
  const add = (x: string) => { if (x && !value.includes(x)) onChange([...value, x].sort()); };
  return (
    <div className="times-ed">
      <div className="chips wrap">
        {value.map(x => <span key={x} className="time-chip big">{x}<button type="button" onClick={() => onChange(value.filter(y => y !== x))} aria-label={`Убрать ${x}`}><Icon n="x" s={14} /></button></span>)}
        {!value.length && <small className="muted-text">Пока без времени</small>}
      </div>
      <div className="time-add">
        <input type="time" value={t} onChange={e => setT(e.target.value)} aria-label="Время кормления" />
        <button type="button" className="btn soft" onClick={() => add(t)}><Icon n="plus" s={18} />Добавить</button>
      </div>
      <div className="quick">{['08:00', '09:00', '13:00', '19:00', '21:00'].filter(x => !value.includes(x)).map(x => <button key={x} type="button" className="chip" onClick={() => add(x)}>{x}</button>)}</div>
    </div>
  );
}

function FoodForm({ petId }: { petId: string }) {
  const { s, mut, close, toast } = useApp();
  const p = s.pets.find(x => x.id === petId)!;
  const [f, setF] = useState(() => { const n = normFood(p.food); return n.items.length ? n : { ...n, items: [{ id: uid(), kind: 'dry' as FoodKind, name: '', amount: '' }] }; });
  const [mkTasks, setMk] = useState(true);
  const set = (x: Partial<typeof f>) => setF({ ...f, ...x });
  const setItem = (id: string, x: Partial<FoodItem>) => set({ items: f.items.map(i => i.id === id ? { ...i, ...x } : i) });
  const save = () => {
    const items = f.items.map(i => ({ ...i, name: i.name.trim(), amount: i.amount?.trim() || undefined })).filter(i => i.name);
    if (!items.length) return toast('Напиши хотя бы один корм');
    let added = 0;
    mut(d => {
      const pf = d.pets.find(x => x.id === petId)!;
      pf.food = { items, feedTimes: f.feedTimes, water: f.water, limits: f.limits, transition: f.transition ?? null };
      if (!mkTasks) return;
      for (const tm of f.feedTimes) {
        const same = d.tasks.find(t => t.repeat === 'daily' && t.title === 'Покормить' && t.time === tm && (!t.endDate || t.endDate >= today()));
        if (same) { if (!same.petIds.includes(petId)) { same.petIds.push(petId); added++; } }
        else { d.tasks.push({ id: uid(), title: 'Покормить', time: tm, petIds: [petId], repeat: 'daily', date: today() }); added++; }
      }
    });
    toast(added ? `Сохранено · кормлений в делах: ${added}` : 'Сохранено');
    close();
  };
  return (
    <Sheet title={`Питание · ${p.name}`}>
      <div className="field"><span className="field-label">Чем кормим</span>
        {f.items.map(i => (
          <div key={i.id} className="food-ed">
            <select value={i.kind} onChange={e => setItem(i.id, { kind: e.target.value as FoodKind })} aria-label="Вид">{KIND.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <input value={i.name} onChange={e => setItem(i.id, { name: e.target.value })} placeholder={i.kind === 'treat' ? 'Название лакомства' : 'Название корма'} aria-label="Название" />
            <input value={i.amount || ''} onChange={e => setItem(i.id, { amount: e.target.value })} placeholder={i.kind === 'treat' ? 'Сколько можно: 3 шт в день' : 'Порция: 60 г в день'} aria-label="Порция" />
            <button type="button" className="icon-btn" onClick={() => set({ items: f.items.filter(x => x.id !== i.id) })} aria-label="Убрать"><Icon n="x" s={16} /></button>
          </div>
        ))}
        <div className="row-btns">
          <button type="button" className="btn soft" onClick={() => set({ items: [...f.items, { id: uid(), kind: 'dry', name: '' }] })}><Icon n="plus" s={18} />Корм</button>
          <button type="button" className="btn soft" onClick={() => set({ items: [...f.items, { id: uid(), kind: 'treat', name: '' }] })}><Icon n="plus" s={18} />Лакомство</button>
        </div>
      </div>
      <Field label="Время кормлений"><TimesEditor value={f.feedTimes} onChange={v => set({ feedTimes: v })} /></Field>
      <Field label="Вода"><input value={f.water || ''} onChange={e => set({ water: e.target.value })} placeholder="Фонтанчик, менять раз в день" /></Field>
      <Field label="Что нельзя" hint="Попадёт в инструкцию ситтеру"><input value={f.limits || ''} onChange={e => set({ limits: e.target.value })} placeholder="Без курицы" /></Field>
      <Toggle on={mkTasks} onChange={setMk} label="Добавить кормления в дела" sub="Общие кормления объединятся: «Покормить · Луна и Бруно»" />
      <button className="btn primary wide" onClick={save}>Сохранить</button>
    </Sheet>
  );
}

function SwitchForm({ petId }: { petId: string }) {
  const { s, mut, close, toast } = useApp();
  const p = s.pets.find(x => x.id === petId)!;
  const f = normFood(p.food);
  const mains = f.items.filter(i => i.kind !== 'treat');
  const [from, setFrom] = useState(mains[0]?.name || '');
  const [to, setTo] = useState('');
  const [toKind, setToKind] = useState<FoodKind>(mains[0]?.kind || 'dry');
  const [start, setStart] = useState(addDays(today(), 1));
  const [days, setDays] = useState('7');
  const [g, setG] = useState(() => { const m = (mains[0]?.amount || '').match(/(\d+[.,]?\d*)\s*г/); return m ? m[1] : ''; });
  const [mk, setMk] = useState(true);
  const n = Number(days), gr = parseFloat(g.replace(',', '.')) || undefined;
  const sw: FoodSwitch = { fromName: from, toName: to.trim() || 'новый корм', toKind, start, days: n, grams: gr };
  return (
    <Sheet title="Переход на новый корм">
      <p className="muted-text">Корм меняют постепенно: каждый день чуть больше нового. Покажем пропорции на каждый день и добавим их в дела.</p>
      <Field label="Сейчас ест">
        {mains.length > 1 ? <select value={from} onChange={e => setFrom(e.target.value)}>{mains.map(i => <option key={i.id} value={i.name}>{i.name}</option>)}</select>
          : <input value={from} onChange={e => setFrom(e.target.value)} />}
      </Field>
      <Field label="Новый корм"><input value={to} onChange={e => setTo(e.target.value)} placeholder="Название" /></Field>
      <Field label="Вид нового корма"><Seg value={toKind} onChange={setToKind} options={KIND.filter(k => k[0] !== 'treat')} /></Field>
      <div className="two">
        <Field label="Начинаем"><input type="date" min={today()} value={start} onChange={e => setStart(e.target.value)} /></Field>
        <Field label="Порция в день, г" hint="Чтобы посчитать граммы"><input inputMode="decimal" value={g} onChange={e => setG(e.target.value)} placeholder="60" /></Field>
      </div>
      <Field label="Сколько дней на переход"><Seg value={days} onChange={setDays} options={[['7', '7 дней'], ['10', '10 дней'], ['14', '14 дней']]} /></Field>
      <div className="card plan">
        {switchPhases(n).map(x => (
          <div key={x.from} className="plan-row"><span>{x.from === x.to ? `День ${x.from}` : `Дни ${x.from}–${x.to}`}</span><b>{x.pct === 100 ? 'только новый' : `${100 - x.pct}% старого + ${x.pct}% нового`}</b><small>{grams(sw, x.pct).replace(' · ', '')}</small><small>{fmtDate(addDays(start, x.from - 1))}</small></div>
        ))}
      </div>
      <Toggle on={mk} onChange={setMk} label="Добавить в дела" sub="Каждый день в дела попадёт нужная пропорция" />
      <p className="note">Это общая схема. Если у питомца чувствительное пищеварение или особая диета — согласуй переход с ветеринаром.</p>
      <button className="btn primary wide" onClick={() => {
        if (!from.trim()) return toast('Что ест сейчас?');
        if (!to.trim()) return toast('На какой корм переходим?');
        mut(d => {
          const pf = d.pets.find(x => x.id === petId)!;
          pf.food = { ...normFood(pf.food), transition: sw };
          d.tasks = d.tasks.filter(x => x.tag !== 'switch:' + petId);
          if (mk) for (const x of switchPhases(n)) d.tasks.push({ id: uid(), title: phaseTitle(x.pct, sw) + grams(sw, x.pct), time: f.feedTimes[0], petIds: [petId], repeat: 'daily', date: addDays(start, x.from - 1), endDate: addDays(start, x.to - 1), tag: 'switch:' + petId });
        });
        toast('План перехода готов'); close();
      }}>Начать переход</button>
    </Sheet>
  );
}

/* ---------- Семья и помощники ---------- */
export function PeopleScreen() {
  const { s, mut, sheet } = useApp();
  const t = today();
  const log: { k: string; who: string; what: string; pets: string; d: string; tm: string }[] = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(t, -i);
    for (const tk of s.tasks) {
      if (!occursOn(tk, d)) continue;
      const dn = doneOf(s, `${tk.id}|${d}`);
      if (dn) log.push({ k: tk.id + d, who: personName(s, dn.by), what: tk.title, pets: petNames(s, tk.petIds), d, tm: dn.t });
    }
  }
  log.sort((a, b) => (b.d + b.tm).localeCompare(a.d + a.tm));
  const actors = s.people.filter(p => p.role !== 'vet' && !p.pending);
  return (
    <div className="screen">
      <Top backLabel="Уход" />
      <header className="page-head"><h1>Семья и помощники</h1><p className="muted-text">Кто ещё заботится о питомцах и что им видно.</p></header>
      <div className="card list">
        {s.people.map(p => (
          <Row key={p.id} icon={<span className={'me small' + (p.role === 'sitter' ? ' alt' : p.role === 'vet' ? ' alt2' : '')}>{p.name[0]}</span>}
            title={<>{p.id === 'me' ? `${p.name} (ты)` : p.name}{p.pending && <span className="tag">ждём ответа</span>}</>}
            sub={[ROLE[p.role], p.petIds.length ? petNames(s, p.petIds) : 'все питомцы', p.until && `до ${fmtDate(p.until)}`].filter(Boolean).join(' · ')}
            onClick={p.id === 'me' ? undefined : () => sheet(<PersonForm person={p} />)} />
        ))}
      </div>
      <button className="btn primary wide" onClick={() => sheet(<PersonForm />)}><Icon n="plus" s={20} />Пригласить</button>

      <div className="card demo-box">
        <b>Демо: чьими глазами</b>
        <p>В прототипе всё на одном телефоне. Выбери, кто сейчас отмечает дела, — и увидишь, как отметка появится с его именем.</p>
        <div className="chips wrap">
          {actors.map(p => <button key={p.id} className={'chip' + (s.user.actor === p.id ? ' on' : '')} onClick={() => mut(d => { d.user.actor = p.id; })}>{p.id === 'me' ? 'Я' : p.name}</button>)}
        </div>
      </div>

      <h2 className="sec-title">Что сделано за неделю</h2>
      {log.length === 0 ? <Empty icon="check" title="Пока нет отметок" /> : (
        <div className="card list">
          {log.slice(0, 20).map(x => (
            <div key={x.k} className="log-row"><span className="me small">{x.who[0]}</span>
              <span className="row-main"><b>{x.who} · {x.what.toLowerCase()}</b><small>{x.pets} · {x.d === t ? 'сегодня' : x.d === addDays(t, -1) ? 'вчера' : fmtDate(x.d)}, {x.tm}</small></span>
            </div>
          ))}
        </div>
      )}
      <p className="note">Если двое попытаются отметить одно и то же — второй увидит, что уже сделано. Так не будет двойного кормления.</p>
    </div>
  );
}

function PersonForm({ person }: { person?: Person }) {
  const { s, mut, close, toast, sheet } = useApp();
  const [p, setP] = useState<Person>(person ?? { id: uid(), name: '', role: 'family', petIds: [], pending: true, see: { health: true, docs: true, diary: false } });
  const [link, setLink] = useState('');
  const set = (x: Partial<Person>) => setP({ ...p, ...x });
  const pets = s.pets.filter(x => !x.archived);
  const setRole = (r: Role) => set({
    role: r,
    see: r === 'family' ? { health: true, docs: true, diary: true } : r === 'sitter' ? { health: false, docs: false, diary: false } : { health: true, docs: true, diary: false },
    until: r === 'sitter' ? (p.until || addDays(today(), 7)) : undefined,
  });
  const save = () => {
    if (!p.name.trim()) return toast('Как зовут?');
    mut(d => { const i = d.people.findIndex(x => x.id === p.id); const v = { ...p, name: p.name.trim() }; if (i >= 0) d.people[i] = v; else d.people.push(v); });
    if (person) { toast('Сохранено'); close(); }
    else setLink(`https://t.me/petlife_demo_bot?start=invite_${p.id}`);
  };
  if (link) return (
    <Sheet title="Приглашение готово">
      <p className="muted-text">Отправь ссылку {p.name} в Telegram. Когда откроет — получит доступ{p.until ? ` до ${fmtDate(p.until)}` : ''}.</p>
      <div className="preview">{link}</div>
      <button className="btn primary wide" onClick={async () => toast(await copyText(link) ? 'Ссылка скопирована' : 'Не удалось скопировать')}><Icon n="copy" s={20} />Скопировать ссылку</button>
      <p className="note">Демо-ссылка: в прототипе приглашения не отправляются.</p>
      <button className="btn ghost wide" onClick={close}>Готово</button>
    </Sheet>
  );
  return (
    <Sheet title={person ? p.name : 'Пригласить'}>
      <Field label="Имя"><input value={p.name} onChange={e => set({ name: e.target.value })} placeholder="Дима" /></Field>
      <Field label="Кто это"><Seg<Role> value={p.role === 'owner' ? 'family' : p.role} onChange={setRole} options={[['family', 'Семья'], ['sitter', 'Ситтер'], ['vet', 'Ветеринар']]} /></Field>
      <Field label="Питомцы">
        <div className="chips wrap">
          <button type="button" className={'chip' + (!p.petIds.length ? ' on' : '')} onClick={() => set({ petIds: [] })}>Все</button>
          {pets.map(x => { const on = p.petIds.includes(x.id); return <button type="button" key={x.id} className={'chip' + (on ? ' on' : '')} onClick={() => set({ petIds: on ? p.petIds.filter(i => i !== x.id) : [...p.petIds, x.id] })}>{x.name}</button>; })}
        </div>
      </Field>
      <Field label="Доступ до" hint={p.role === 'sitter' ? 'Закончится автоматически' : 'Пусто — без срока'}><input type="date" value={p.until || ''} min={today()} onChange={e => set({ until: e.target.value || undefined })} /></Field>
      <div className="field"><span className="field-label">Что видно, кроме дел и инструкций</span>
        <Toggle on={p.see.health} onChange={v => set({ see: { ...p.see, health: v } })} label="Здоровье" sub="Записи, назначения, вес" />
        <Toggle on={p.see.docs} onChange={v => set({ see: { ...p.see, docs: v } })} label="Документы" />
        <Toggle on={p.see.diary} onChange={v => set({ see: { ...p.see, diary: v } })} label="Дневник жизни" />
      </div>
      <button className="btn primary wide" onClick={save}>{person ? 'Сохранить' : 'Создать приглашение'}</button>
      {person && <button className="btn ghost wide danger-text" onClick={() => sheet(
        <Confirm title={`Закрыть доступ для ${p.name}?`} danger ok="Закрыть доступ" text="Человек перестанет видеть питомцев. Его прошлые отметки останутся в истории, назначенные ему дела станут обимчим."
          onOk={() => { mut(d => { d.people = d.people.filter(x => x.id !== p.id); d.tasks.forEach(t => { if (t.assignee === p.id) delete t.assignee; }); if (d.user.actor === p.id) d.user.actor = 'me'; }); toast('Доступ закрыт'); }} />
      )}>Закрыть доступ</button>}
    </Sheet>
  );
}
