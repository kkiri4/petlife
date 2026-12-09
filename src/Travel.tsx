import { useState } from 'react';
import type { Pet, State, Travel, TravelItem, PetTravel } from './types';
import { Icon, PetArt, Sheet, Field, Seg, Confirm, Top, Empty, Toggle, useApp } from './ui';
import { today, uid, addDays, fmtDate, daysBetween, plural, petNames, num } from './util';
import { COUNTRIES, RULES, CARRIERS, CITIES, STEP_ICON, type RuleStep, type Carrier, type CountryRule, type City } from './travelData';
import { RecordForm } from './Health';
import { DocForm } from './Docs';

/* ---------- данные питомца для поездки ---------- */
const lastWeight = (s: State, petId: string) => {
  const w = s.records.filter(r => r.petId === petId && r.type === 'weight').sort((a, b) => b.date.localeCompare(a.date))[0];
  return w ? parseFloat(w.f.value) : undefined;
};
const rabiesRec = (s: State, petId: string) => s.records
  .filter(r => r.petId === petId && r.type === 'vaccine' && /бешен|rabies/i.test(`${r.f.name} ${r.f.drug}`))
  .sort((a, b) => b.date.localeCompare(a.date))[0];
const otherVacc = (s: State, petId: string) => s.records
  .filter(r => r.petId === petId && r.type === 'vaccine' && !/бешен|rabies/i.test(`${r.f.name} ${r.f.drug}`))
  .sort((a, b) => b.date.localeCompare(a.date))[0];
const chipDoc = (s: State, petId: string) => s.docs.find(d => d.petId === petId && d.category === 'chip');
export const countryName = (code: string) => COUNTRIES.find(c => c.code === code)?.name || code;
export const ruleFor = (code: string): CountryRule | undefined => { const k = COUNTRIES.find(c => c.code === code)?.rule; return k ? RULES[k] : undefined; };

type St = 'done' | 'now' | 'later' | 'overdue' | 'problem';
const ST_LABEL: Record<St, string> = { done: 'Готово', now: 'Пора', later: 'Позже', overdue: 'Срок прошёл', problem: 'Проблема' };

type PetCheck = { pet: Pet; ok: boolean; text: string; fix?: () => void };

function stepWindow(st: RuleStep, dep: string) {
  return { from: st.earliest != null ? addDays(dep, -st.earliest) : undefined, to: st.latest != null ? addDays(dep, -st.latest) : undefined };
}
const windowText = (st: RuleStep, dep: string) => {
  const w = stepWindow(st, dep);
  if (st.kind === 'rabies' && w.to) return `до ${fmtDate(w.to)}`;
  if (w.from && w.to) return `${fmtDate(w.from)} — ${fmtDate(w.to)}`;
  if (w.to) return `до ${fmtDate(w.to)}`;
  if (w.from) return `с ${fmtDate(w.from)}`;
  return '';
};

/** Проверка шага: автоматически по профилю (чип, прививки) или по отметке */
function evalStep(s: State, tr: Travel, st: RuleStep, sheet: (n: React.ReactNode) => void): { st: St; pets: PetCheck[] } {
  const dep = tr.date, t = today();
  const w = stepWindow(st, dep);
  const pets = s.pets.filter(p => tr.petIds.includes(p.id) && (!st.species || st.species.includes(p.species)));
  const timeSt = (done: boolean): St => done ? 'done' : (w.to && t > w.to) ? 'overdue' : (w.from && t < w.from) ? 'later' : 'now';
  if (st.kind === 'chip') {
    const checks = pets.map(p => {
      const d = chipDoc(s, p.id);
      return d ? { pet: p, ok: true, text: d.chip ? `чип ${d.chip}` : 'чип есть в документах' }
        : { pet: p, ok: false, text: 'нет данных о чипе', fix: () => sheet(<DocForm petId={p.id} preset={{ category: 'chip', title: 'Регистрация чипа' }} />) };
    });
    return { st: timeSt(checks.every(c => c.ok)), pets: checks };
  }
  if (st.kind === 'rabies' || st.kind === 'vaccines') {
    const checks = pets.map(p => {
      const r = st.kind === 'rabies' ? rabiesRec(s, p.id) : otherVacc(s, p.id);
      const add = () => sheet(<RecordForm type="vaccine" petId={p.id} preset={st.kind === 'rabies' ? { name: 'Бешенство' } : { name: 'Комплексная' }} />);
      if (!r) return { pet: p, ok: false, text: 'нет записи о прививке', fix: add };
      if (w.to && r.date > w.to) return { pet: p, ok: false, text: `сделана ${fmtDate(r.date)} — поздно, нужно до ${fmtDate(w.to)}` };
      if (w.from && r.date < w.from) return { pet: p, ok: false, text: `сделана ${fmtDate(r.date)} — к поездке истечёт`, fix: add };
      return { pet: p, ok: true, text: `сделана ${fmtDate(r.date)}` };
    });
    const ok = checks.every(c => c.ok);
    const late = checks.some(c => !c.ok && c.text.includes('поздно'));
    return { st: late ? 'problem' : timeSt(ok), pets: checks };
  }
  return { st: timeSt(!!tr.steps[st.id]), pets: [] };
}

function fit(s: State, p: Pet, c: Carrier): { mode: 'cabin' | 'hold' | 'no' | 'unknown'; text: string } {
  const w = lastWeight(s, p.id), tv = p.travel;
  if (w == null) return { mode: 'unknown', text: 'нет веса — добавь взвешивание' };
  const total = w + (tv?.carrierKg || 0);
  const brachyNo = tv?.brachy && c.brachy === 'none';
  if (brachyNo) return { mode: 'no', text: 'курносых не перевозит' };
  const dims = (tv?.dims || '').split(/[x×*\s]+/).map(Number).filter(n => n > 0).sort((a, b) => b - a);
  const lim = (c.cabin.dims || '').split(/[x×*\s]+/).map(Number).filter(n => n > 0).sort((a, b) => b - a);
  const dimsOk = !dims.length || !lim.length || dims.every((d, i) => d <= (lim[i] ?? Infinity));
  if (c.cabin.allowed && c.cabin.maxKg && total <= c.cabin.maxKg && dimsOk)
    return { mode: 'cabin', text: `в салон: ${num(w)}${tv?.carrierKg ? ` + ${num(tv.carrierKg)}` : ''} = ${num(total)} кг из ${c.cabin.maxKg}${!tv?.dims ? ', размер переноски не указан' : ''}` };
  if (tv?.brachy && c.brachy === 'cabin') return { mode: 'no', text: 'курносых — только в салон, а в салон не проходит' };
  if (c.hold.allowed && (!c.hold.maxKg || total <= c.hold.maxKg))
    return { mode: 'hold', text: `только в багаж: ${num(total)} кг${c.cabin.allowed && c.cabin.maxKg && total > c.cabin.maxKg ? ` — в салон до ${c.cabin.maxKg} кг` : !dimsOk ? ' — переноска больше допустимой для салона' : ''}` };
  return { mode: 'no', text: 'не возьмут' };
}

const DraftNote = () => <div className="card draft"><Icon n="flask" s={18} /><span><b>Черновик базы.</b> Правила и перевозчики здесь — примеры, чтобы показать, как работает раздел. Не для реальной поездки: настоящую базу с источниками соберём отдельно.</span></div>;

/* ---------- Вкладка «Путешествия» ---------- */
export function TravelTab() {
  const { s, push, sheet } = useApp();
  const t = today();
  const plans = s.travels.slice().sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = plans.filter(x => x.date >= t);
  const past = plans.filter(x => x.date < t);
  return (
    <div className="screen travel">
      <header className="page-head"><h1>Путешествия</h1><p className="muted-text">Куда пустят, что оформить и когда, кто возьмёт на борт — с учётом твоего питомца.</p></header>
      <NewTripCard />
      <div className="tiles">
        <button className="tile" onClick={() => push({ n: 'tickets' })}><span className="tile-ic"><Icon n="plane" s={24} /></span><b>Билеты</b><small>Найти рейс и купить</small></button>
        <button className="tile" onClick={() => push({ n: 'countries' })}><span className="tile-ic"><Icon n="globe" s={24} /></span><b>Куда пустят</b><small>Правила въезда по странам</small></button>
        <button className="tile" onClick={() => push({ n: 'carriers' })}><span className="tile-ic"><Icon n="bag" s={24} /></span><b>Кто возьмёт</b><small>Перевозчики и их условия</small></button>
        <button className="tile" onClick={() => sheet(<PetsTravelSheet />)}><span className="tile-ic"><Icon n="paw" s={24} /></span><b>Переноска</b><small>Вес и размеры питомца</small></button>
      </div>
      {upcoming.length > 0 && <>
        <h2 className="sec-title">Мои поездки</h2>
        {upcoming.map(x => <TripCard key={x.id} tr={x} />)}
      </>}
      <div className="card guide">
        <h2>Как лететь с питомцем</h2>
        <small className="muted-text">Пять шагов до вылета</small>
        {[
          ['qr', 'Чип и прививка от бешенства', 'Сначала чип, потом прививка. Многим странам нужен запас дней между прививкой и поездкой.'],
          ['globe', 'Правила въезда страны', 'Где-то хватит ветсертификата, где-то нужен анализ или разрешение заранее.', () => push({ n: 'countries' })],
          ['bag', 'Переноска и вес', 'В салон обычно берут небольших питомцев вместе с переноской. Лимиты у каждого перевозчика свои.', () => push({ n: 'carriers' })],
          ['cal', 'Место в брони', 'Мест для животных на рейсе мало — добавь питомца сразу после покупки билета.'],
          ['file', 'Ветеринарный сертификат', 'Оформляют незадолго до вылета, срок зависит от страны.'],
        ].map(([i, h, p, fn], k) => (
          <div key={k} className="g-step"><span className="g-num">{k + 1}</span><span className="row-main"><b>{h as string}</b><small>{p as string}</small>{fn && <button className="link-btn small left" onClick={fn as () => void}>Подробнее</button>}</span></div>
        ))}
      </div>
      {past.length > 0 && <>
        <h2 className="sec-title">Прошлые поездки</h2>
        <div className="card list">{past.reverse().map(x => <button key={x.id} className="row" onClick={() => push({ n: 'travelPlan', id: x.id })}><span className="row-ic"><Icon n="globe" /></span><span className="row-main"><b>{x.from ? `${x.from} → ` : ''}{x.to}</b><small>{fmtDate(x.date)} · {petNames(s, x.petIds)}</small></span></button>)}</div>
      </>}
    </div>
  );
}

function progress(s: State, tr: Travel) {
  const rule = ruleFor(tr.country);
  const steps = rule ? rule.steps.filter(st => s.pets.some(p => tr.petIds.includes(p.id) && (!st.species || st.species.includes(p.species)))) : [];
  const ev = steps.map(st => ({ st, r: evalStep(s, tr, st, () => { }) }));
  const flight = tr.transport === 'plane' ? FLIGHT_STEPS : [];
  const total = ev.length + flight.length + tr.items.length;
  const done = ev.filter(e => e.r.st === 'done').length + flight.filter(f => tr.steps[f.id]).length + tr.items.filter(i => i.done).length;
  return { total, done, overdue: ev.filter(e => e.r.st === 'overdue' || e.r.st === 'problem'), now: ev.filter(e => e.r.st === 'now') };
}

function TripCard({ tr }: { tr: Travel }) {
  const { s, push } = useApp();
  const pr = progress(s, tr);
  const left = daysBetween(today(), tr.date);
  const pets = s.pets.filter(p => tr.petIds.includes(p.id));
  return (
    <button className="card trip-card" onClick={() => push({ n: 'travelPlan', id: tr.id })}>
      <div className="trip-route"><span>{tr.from || 'Откуда'}</span><Icon n="chev" s={16} /><b>{tr.to}</b></div>
      <div className="trip-meta"><span>{fmtDate(tr.date)} · {left === 0 ? 'сегодня' : `через ${left} ${plural(left, ['день', 'дня', 'дней'])}`}</span><span className="trip-pets">{pets.map(p => <PetArt key={p.id} pet={p} size={26} />)}</span></div>
      <div className="bar"><i style={{ width: (pr.total ? pr.done / pr.total * 100 : 0) + '%' }} /></div>
      <small className={pr.overdue.length ? 'alert-text' : 'muted-text'}>{pr.overdue.length ? `Требует внимания: ${pr.overdue.map(o => o.st.title.toLowerCase()).join(', ')}` : pr.now.length ? `Пора: ${pr.now[0].st.title.toLowerCase()}` : `Готово ${pr.done} из ${pr.total}`}</small>
    </button>
  );
}

function NewTripCard({ preset }: { preset?: { country?: string } }) {
  const { s, mut, push, toast } = useApp();
  const pets = s.pets.filter(p => !p.archived);
  const [f, setF] = useState({ from: '', to: '', country: preset?.country || '', stops: [] as string[], date: addDays(today(), 45), transport: 'plane' as Travel['transport'], petIds: pets.slice(0, 1).map(p => p.id) });
  const [stop, setStop] = useState('');
  const [open, setOpen] = useState(false);
  const set = (x: Partial<typeof f>) => setF({ ...f, ...x });
  const create = () => {
    if (!f.to.trim() && !f.country) return toast('Куда едете?');
    if (!f.country) return toast('Выбери страну — по ней подберём правила');
    if (!f.petIds.length) return toast('Кто едет?');
    const tr: Travel = { id: uid(), from: f.from.trim(), to: f.to.trim() || countryName(f.country), country: f.country, stops: f.stops, date: f.date, transport: f.transport, petIds: f.petIds, steps: {}, items: packing(), createdAt: new Date().toISOString() };
    mut(d => { d.travels.push(tr); });
    push({ n: 'travelPlan', id: tr.id });
  };
  return (
    <div className="card new-trip">
      <div className="new-trip-head"><span className="tile-ic sm"><Icon n="cal" s={18} /></span><span><b>Новая поездка</b><small>Чек-лист: документы, прививки, правила. Билеты ищи в разделе «Билеты» ниже.</small></span></div>
      <div className="route-in">
        <span className="route-line"><i /><i /></span>
        <div className="route-fields">
          <input value={f.from} onChange={e => set({ from: e.target.value })} placeholder="Откуда" aria-label="Откуда" />
          {f.stops.map((x, i) => <div key={i} className="stop">{x}<button className="icon-btn" onClick={() => set({ stops: f.stops.filter((_, j) => j !== i) })} aria-label="Убрать"><Icon n="x" s={16} /></button></div>)}
          <input value={f.to} onFocus={() => setOpen(true)} onChange={e => set({ to: e.target.value })} placeholder="Куда — город" aria-label="Куда" />
        </div>
        <button className="icon-btn swap" onClick={() => set({ from: f.to, to: f.from })} aria-label="Поменять местами"><Icon n="share" s={18} /></button>
      </div>
      {!open && <button className="link-btn small left" onClick={() => setOpen(true)}><Icon n="plus" s={14} /> Заехать в другой город по пути</button>}
      {open && <>
        <div className="stop-add"><input value={stop} onChange={e => setStop(e.target.value)} placeholder="Пересадка или остановка" /><button className="chip" onClick={() => { if (stop.trim()) { set({ stops: [...f.stops, stop.trim()] }); setStop(''); } }}>Добавить</button></div>
        <Field label="Страна назначения">
          <select value={f.country} onChange={e => set({ country: e.target.value })}>
            <option value="">Выбери страну</option>
            {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}{c.rule ? '' : ' — пока нет в базе'}</option>)}
          </select>
        </Field>
        <div className="two">
          <Field label="Дата выезда"><input type="date" min={today()} value={f.date} onChange={e => set({ date: e.target.value })} /></Field>
          <Field label="Транспорт"><select value={f.transport} onChange={e => set({ transport: e.target.value as Travel['transport'] })}>{TRANSPORT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        </div>
        <Field label="Кто едет">
          <div className="chips wrap">{pets.map(p => { const on = f.petIds.includes(p.id); return <button type="button" key={p.id} className={'chip-pet' + (on ? ' on' : '')} onClick={() => set({ petIds: on ? f.petIds.filter(i => i !== p.id) : [...f.petIds, p.id] })}><PetArt pet={p} size={26} />{p.name}</button>; })}</div>
        </Field>
        <button className="btn primary wide" onClick={create}>Собрать поездку</button>
        <p className="note">Вес, чип и прививки возьмём из профиля питомца — вводить заново не нужно.</p>
      </>}
    </div>
  );
}

const TRANSPORT: [Travel['transport'], string][] = [['plane', 'Самолёт'], ['train', 'Поезд'], ['car', 'Машина'], ['other', 'Другое']];
const FLIGHT_STEPS = [
  { id: 'f-ask', title: 'Узнать у перевозчика, есть ли место для питомца на рейсе' },
  { id: 'f-book', title: 'Добавить питомца в бронь сразу после покупки билета' },
  { id: 'f-crate', title: 'Проверить переноску по размерам перевозчика' },
];
export function packing(): TravelItem[] {
  return ['Оригиналы документов и распечатки разрешений', 'Переноска с пелёнкой', 'Корм на дорогу и запас на первые дни', 'Миски и вода', 'Лекарства по назначению врача', 'Пакеты и влажные салфетки', 'Поводок или шлейка', 'Любимая игрушка или плед']
    .map(text => ({ id: uid(), text, done: false }));
}

/* ---------- Поездка ---------- */
type Tab = 'ready' | 'docs' | 'flight' | 'place' | 'pack';

export function TripScreen({ id }: { id: string }) {
  const { s, mut, sheet, back, toast } = useApp();
  const [tab, setTab] = useState<Tab>('ready');
  const tr = s.travels.find(x => x.id === id);
  if (!tr) return <div className="screen"><Top /><Empty icon="globe" title="Поездка удалена" /></div>;
  const rule = ruleFor(tr.country);
  const pets = s.pets.filter(p => tr.petIds.includes(p.id));
  const pr = progress(s, tr);
  const left = daysBetween(today(), tr.date);
  const upd = (fn: (x: Travel) => void) => mut(d => fn(d.travels.find(y => y.id === id)!));
  const tabs: [Tab, string][] = [['ready', 'Готовность'], ['docs', 'Документы'], ...(tr.transport === 'plane' ? [['flight', 'Перелёт'] as [Tab, string]] : []), ['place', 'На месте'], ['pack', 'Сборы']];

  return (
    <div className="screen">
      <Top backLabel="Путешествия" right={<button className="icon-btn" onClick={() => sheet(<TripEdit tr={tr} />)} aria-label="Изменить поездку"><Icon n="edit" s={20} /></button>} />
      <div className="card trip-hero">
        <div className="gingham" />
        <div className="trip-hero-in">
          <small className="eyebrow">{TRANSPORT.find(x => x[0] === tr.transport)?.[1]} · {countryName(tr.country)}</small>
          <h1>{tr.from ? `${tr.from} → ` : ''}{tr.to}</h1>
          {tr.stops.length > 0 && <small className="muted-text">через {tr.stops.join(', ')}</small>}
          <div className="trip-meta"><span>{fmtDate(tr.date)} · {left > 0 ? `через ${left} ${plural(left, ['день', 'дня', 'дней'])}` : left === 0 ? 'сегодня' : 'прошла'}</span><span className="trip-pets">{pets.map(p => <PetArt key={p.id} pet={p} size={30} />)}</span></div>
          <div className="bar"><i style={{ width: (pr.total ? pr.done / pr.total * 100 : 0) + '%' }} /></div>
          <small className="muted-text">Готово {pr.done} из {pr.total}</small>
        </div>
      </div>
      <div className="chips scroll" role="tablist">
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}{k === 'docs' && pr.overdue.length > 0 && <i className="badge-dot" />}</button>)}
      </div>

      {tab === 'ready' && <Ready tr={tr} rule={rule} go={setTab} />}
      {tab === 'docs' && <DocsPlan tr={tr} rule={rule} />}
      {tab === 'flight' && <Flight tr={tr} />}
      {tab === 'place' && <Place tr={tr} rule={rule} />}
      {tab === 'pack' && <Pack tr={tr} upd={upd} />}

      <button className="btn ghost wide danger-text" onClick={() => sheet(<Confirm title="Удалить поездку?" danger ok="Удалить" text="План, отметки и сборы удалятся. Документы питомца останутся." onOk={() => { mut(d => { d.travels = d.travels.filter(y => y.id !== id); }); back(); toast('Поездка удалена'); }} />)}><Icon n="trash" s={18} />Удалить поездку</button>
    </div>
  );
}

function Ready({ tr, rule, go }: { tr: Travel; rule?: CountryRule; go: (t: Tab) => void }) {
  const { s, sheet } = useApp();
  const pets = s.pets.filter(p => tr.petIds.includes(p.id));
  const dep = tr.date;
  const pr = progress(s, tr);
  const carrier = CARRIERS.find(c => c.id === tr.carrierId);
  return (
    <>
      {!rule && <div className="card info"><b>Правил для страны «{countryName(tr.country)}» пока нет в базе</b><p>Календарь документов появится, когда соберём базу. Пока доступны перелёт, места на месте и сборы.</p></div>}
      {rule && (pr.overdue.length > 0 ? (
        <div className="card info small warn-info"><b>Требует внимания:</b> {pr.overdue.map(o => o.st.title.toLowerCase()).join(', ')}. <button className="link-btn small" onClick={() => go('docs')}>Открыть документы</button></div>
      ) : pr.now.length > 0 ? (
        <div className="card info small"><b>Сейчас пора:</b> {pr.now.map(o => o.st.title.toLowerCase()).join(', ')}. <button className="link-btn small" onClick={() => go('docs')}>Открыть документы</button></div>
      ) : null)}
      {pets.map(p => {
        const age = p.birthDate ? Math.floor(daysBetween(p.birthDate, dep) / 7) : p.ageYears != null ? p.ageYears * 52 : undefined;
        const rows: PetCheck[] = [];
        if (rule) {
          for (const st of rule.steps.filter(x => x.kind === 'chip' || x.kind === 'rabies')) rows.push(...evalStep(s, tr, st, sheet).pets.filter(c => c.pet.id === p.id).map(c => ({ ...c, text: `${st.title}: ${c.text}` })));
          if (rule.minAgeWeeks) rows.push(age == null ? { pet: p, ok: false, text: `Возраст: не указан, нужно от ${rule.minAgeWeeks} недель` } : { pet: p, ok: age >= rule.minAgeWeeks, text: `Возраст на дату выезда: ${age >= 104 ? `${Math.floor(age / 52)} ${plural(Math.floor(age / 52), ['год', 'года', 'лет'])}` : `${age} нед.`}${age >= rule.minAgeWeeks ? '' : ` — нужно от ${rule.minAgeWeeks} недель`}` });
        }
        const w = lastWeight(s, p.id);
        rows.push(w != null ? { pet: p, ok: true, text: `Вес: ${num(w)} кг` } : { pet: p, ok: false, text: 'Вес не записан', fix: () => sheet(<RecordForm type="weight" petId={p.id} />) });
        rows.push(p.travel?.carrierKg || p.travel?.dims ? { pet: p, ok: true, text: `Переноска: ${[p.travel.dims && `${p.travel.dims} см`, p.travel.carrierKg && `${num(p.travel.carrierKg)} кг`, p.travel.carrier === 'hard' ? 'жёсткая' : p.travel.carrier === 'soft' ? 'мягкая' : ''].filter(Boolean).join(', ')}` }
          : { pet: p, ok: false, text: 'Переноска не указана', fix: () => sheet(<PetTravelForm pet={p} />) });
        if (carrier) { const ft = fit(s, p, carrier); rows.push({ pet: p, ok: ft.mode === 'cabin' || ft.mode === 'hold', text: `${carrier.name.replace('Пример: ', '')}: ${ft.text}` }); }
        return (
          <div key={p.id} className="card ready-pet">
            <div className="food-head"><PetArt pet={p} size={40} /><b>{p.name}</b><button className="icon-btn" onClick={() => sheet(<PetTravelForm pet={p} />)} aria-label="Переноска и порода"><Icon n="edit" s={18} /></button></div>
            {p.travel?.brachy && <span className="tag">курносая порода</span>}
            {rows.map((r, i) => (
              <div key={i} className={'chk' + (r.ok ? ' ok' : ' bad')}>
                <Icon n={r.ok ? 'check' : 'x'} s={16} /><span>{r.text}</span>
                {r.fix && <button className="chip on small" onClick={r.fix}>Добавить</button>}
              </div>
            ))}
          </div>
        );
      })}
      <p className="note">Данные берутся из профиля: «Здоровье», «Документы», вес. Поправишь там — обновится здесь.</p>
    </>
  );
}

function DocsPlan({ tr, rule }: { tr: Travel; rule?: CountryRule }) {
  const { s, mut, sheet, push } = useApp();
  const docs = s.docs.filter(d => d.category === 'travel' && tr.petIds.includes(d.petId));
  return (
    <>
      {rule && <>
        <DraftNote />
        <div className="card cal">
          <div className="cal-head"><b>Календарь документов</b><small>от даты выезда {fmtDate(tr.date)}</small></div>
          {rule.steps.filter(st => s.pets.some(p => tr.petIds.includes(p.id) && (!st.species || st.species.includes(p.species)))).map(st => {
            const ev = evalStep(s, tr, st, sheet);
            const auto = st.kind === 'chip' || st.kind === 'rabies' || st.kind === 'vaccines';
            return (
              <div key={st.id} className={'cal-row st-' + ev.st}>
                <span className="cal-date">{windowText(st, tr.date) || '—'}</span>
                <div className="cal-body">
                  <div className="cal-title">
                    {!auto ? <button className="check" aria-pressed={ev.st === 'done'} onClick={() => mut(d => { const x = d.travels.find(y => y.id === tr.id)!; x.steps[st.id] = !x.steps[st.id]; })} aria-label="Отметить">{ev.st === 'done' && <Icon n="check" s={16} />}</button>
                      : <span className="cal-ic"><Icon n={STEP_ICON[st.kind]} s={16} /></span>}
                    <b>{st.title}</b><span className={'st-tag ' + ev.st}>{ST_LABEL[ev.st]}</span>
                  </div>
                  <small>{st.detail}</small>
                  {ev.pets.map(c => (
                    <div key={c.pet.id} className={'chk' + (c.ok ? ' ok' : ' bad')}><Icon n={c.ok ? 'check' : 'x'} s={14} /><span>{c.pet.name}: {c.text}</span>{c.fix && <button className="chip on small" onClick={c.fix}>Добавить</button>}</div>
                  ))}
                  {auto && <small className="auto-note">Проверяется по профилю автоматически</small>}
                </div>
              </div>
            );
          })}
          <div className="cal-row dep"><span className="cal-date">{fmtDate(tr.date)}</span><div className="cal-body"><div className="cal-title"><span className="cal-ic"><Icon n="globe" s={16} /></span><b>Выезд</b></div></div></div>
        </div>
        <p className="note">Источник: {rule.source || 'будет указан при сборе базы'} · {rule.checked ? `проверено ${fmtDate(rule.checked)}` : 'не проверено'}</p>
      </>}
      {!rule && <Empty icon="doc" title="Правил пока нет" text="Для этой страны календарь документов появится после сбора базы." />}
      <h2 className="sec-title">Документы поездки</h2>
      {docs.length ? <div className="card list">{docs.map(d => <button key={d.id} className="row" onClick={() => push({ n: 'doc', id: d.id })}><span className="row-ic"><Icon n="file" /></span><span className="row-main"><b>{d.title}</b><small>{s.pets.find(p => p.id === d.petId)?.name}{d.expiry ? ` · до ${fmtDate(d.expiry)}` : ''}</small></span></button>)}</div>
        : <p className="note">Разрешения, сертификаты и билеты сохраняй сюда — будут под рукой в аэропорту.</p>}
      <button className="btn soft wide" onClick={() => sheet(<DocForm petId={tr.petIds[0]} pickPet preset={{ category: 'travel' }} />)}><Icon n="plus" s={20} />Добавить документ поездки</button>
    </>
  );
}

function Flight({ tr }: { tr: Travel }) {
  const { s, mut, push } = useApp();
  const pets = s.pets.filter(p => tr.petIds.includes(p.id));
  const c = CARRIERS.find(x => x.id === tr.carrierId);
  const upd = (fn: (x: Travel) => void) => mut(d => fn(d.travels.find(y => y.id === tr.id)!));
  return (
    <>
      <DraftNote />
      <Field label="Перевозчик">
        <div className="chips wrap">{CARRIERS.map(x => <button key={x.id} className={'chip' + (tr.carrierId === x.id ? ' on' : '')} onClick={() => upd(t => { t.carrierId = x.id; })}>{x.name.replace('Пример: ', '')}</button>)}</div>
      </Field>
      {c ? <>
        <CarrierCard c={c} pets={pets} open />
        <div className="card list">
          {FLIGHT_STEPS.map(f => (
            <div key={f.id} className={'shop-row' + (tr.steps[f.id] ? ' done' : '')}>
              <button className="check" aria-pressed={!!tr.steps[f.id]} onClick={() => upd(t => { t.steps[f.id] = !t.steps[f.id]; })}>{tr.steps[f.id] && <Icon n="check" s={18} />}</button>
              <span className="row-main"><b>{f.title}</b></span>
            </div>
          ))}
        </div>
      </> : <p className="note">Выбери перевозчика — проверим, возьмут ли {petNames(s, tr.petIds)} в салон или в багаж.</p>}
      {tr.stops.length > 0 && <div className="card info small"><b>Пересадки: {tr.stops.join(', ')}.</b> Для транзита бывают свои правила — проверим их, когда соберём базу.</div>}
      <button className="link-btn" onClick={() => push({ n: 'carriers' })}>Все перевозчики</button>
    </>
  );
}

function CarrierCard({ c, pets, open: initial }: { c: Carrier; pets: Pet[]; open?: boolean }) {
  const { s } = useApp();
  const [open, setOpen] = useState(!!initial);
  const badge = c.cabin.allowed ? ['ok', 'В салон можно'] : c.hold.allowed ? ['mid', 'Только в багаж'] : ['no', 'Не возьмут'];
  return (
    <div className="card carrier">
      <button className="carrier-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="c-logo">{c.name.replace('Пример: ', '')[0]}</span>
        <b>{c.name}</b>
        <span className={'c-badge ' + badge[0]}>{badge[1]}</span>
      </button>
      {pets.length > 0 && <div className="c-fit">{pets.map(p => { const f = fit(s, p, c); return <div key={p.id} className={'chk' + (f.mode === 'cabin' || f.mode === 'hold' ? ' ok' : f.mode === 'unknown' ? '' : ' bad')}><PetArt pet={p} size={20} /><span>{p.name}: {f.text}</span></div>; })}</div>}
      {open && <div className="c-body">
        <div className="c-block"><small>В салоне</small><span>{c.cabin.allowed ? `До ${c.cabin.maxKg} кг с переноской${c.cabin.dims ? `, переноска до ${c.cabin.dims} см` : ''}` : 'Нельзя'}</span>{c.cabin.price && <em>{c.cabin.price}</em>}</div>
        <div className="c-block"><small>В багаже</small><span>{c.hold.allowed ? `Можно${c.hold.maxKg ? `, до ${c.hold.maxKg} кг с клеткой` : ''}` : 'Нельзя'}</span></div>
        <div className="c-block"><small>Курносые породы</small><span>{c.brachy === 'any' ? 'Без ограничений' : c.brachy === 'cabin' ? 'Только в салоне' : 'Не перевозит'}</span></div>
        <div className="c-block"><small>Как оформить</small><span>{c.how}</span></div>
        {c.limits && <div className="c-block"><small>Ограничения</small><span>{c.limits}</span></div>}
      </div>}
    </div>
  );
}

function Place({ tr, rule }: { tr: Travel; rule?: CountryRule }) {
  const city = tr.to;
  const q = (x: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${x} ${city}`)}`;
  const items: [string, string, string][] = [
    ['home', 'Жильё с питомцем', 'pet friendly hotel'], ['steth', 'Ветклиники', 'veterinary clinic'], ['bag', 'Зоомагазины', 'pet shop'],
    ['paw', 'Парки и площадки', 'dog park'], ['sparkle', 'Пляжи для собак', 'dog friendly beach'], ['star', 'Груминг', 'pet grooming'],
  ];
  return (
    <>
      <h2 className="sec-title">{city}</h2>
      <div className="place-grid">{items.map(([i, l, k]) => <a key={l} className="place" href={q(k)} target="_blank" rel="noopener"><Icon n={i} s={22} /><span>{l}</span></a>)}</div>
      <p className="note">Откроется поиск в Google Картах. Условия для животных уточняй у заведения.</p>
      {rule && <>
        <h2 className="sec-title">По прилёте</h2>
        <div className="card list">{rule.onArrival.map(x => <div key={x} className="check-item"><Icon n="pin" s={18} /><span>{x}</span></div>)}</div>
        {rule.authority && <p className="note">Ветслужба: {rule.authority}. Контакты будут в базе.</p>}
      </>}
    </>
  );
}

function Pack({ tr, upd }: { tr: Travel; upd: (fn: (x: Travel) => void) => void }) {
  const [text, setText] = useState('');
  const done = tr.items.filter(i => i.done).length;
  return (
    <>
      <div className="card total"><small>Собрано {done} из {tr.items.length}</small><div className="bar"><i style={{ width: (tr.items.length ? done / tr.items.length * 100 : 0) + '%' }} /></div></div>
      <div className="card list">
        {tr.items.map(i => (
          <div key={i.id} className={'shop-row' + (i.done ? ' done' : '')}>
            <button className="check" aria-pressed={i.done} onClick={() => upd(t => { const y = t.items.find(z => z.id === i.id)!; y.done = !y.done; })}>{i.done && <Icon n="check" s={18} />}</button>
            <span className="row-main"><b>{i.text}</b></span>
            <button className="icon-btn" onClick={() => upd(t => { t.items = t.items.filter(z => z.id !== i.id); })} aria-label="Убрать"><Icon n="x" s={16} /></button>
          </div>
        ))}
        <form className="shop-add" onSubmit={e => { e.preventDefault(); if (!text.trim()) return; upd(t => { t.items.push({ id: uid(), text: text.trim(), done: false }); }); setText(''); }}>
          <input value={text} onChange={e => setText(e.target.value)} placeholder="Добавить вещь" aria-label="Добавить вещь" />
          <button className="icon-btn" type="submit" aria-label="Добавить"><Icon n="plus" s={20} /></button>
        </form>
      </div>
    </>
  );
}

function TripEdit({ tr }: { tr: Travel }) {
  const { s, mut, close, toast } = useApp();
  const pets = s.pets.filter(p => !p.archived);
  const [f, setF] = useState({ ...tr });
  const set = (x: Partial<Travel>) => setF({ ...f, ...x });
  return (
    <Sheet title="Поездка">
      <div className="two">
        <Field label="Откуда"><input value={f.from} onChange={e => set({ from: e.target.value })} /></Field>
        <Field label="Куда"><input value={f.to} onChange={e => set({ to: e.target.value })} /></Field>
      </div>
      <Field label="Страна назначения"><select value={f.country} onChange={e => set({ country: e.target.value })}>{COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}{c.rule ? '' : ' — пока нет в базе'}</option>)}</select></Field>
      <div className="two">
        <Field label="Дата выезда"><input type="date" value={f.date} onChange={e => set({ date: e.target.value })} /></Field>
        <Field label="Транспорт"><select value={f.transport} onChange={e => set({ transport: e.target.value as Travel['transport'] })}>{TRANSPORT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      </div>
      <Field label="Кто едет"><div className="chips wrap">{pets.map(p => { const on = f.petIds.includes(p.id); return <button type="button" key={p.id} className={'chip' + (on ? ' on' : '')} onClick={() => set({ petIds: on ? f.petIds.filter(i => i !== p.id) : [...f.petIds, p.id] })}>{p.name}</button>; })}</div></Field>
      <button className="btn primary wide" onClick={() => { if (!f.petIds.length) return toast('Кто едет?'); mut(d => { const i = d.travels.findIndex(x => x.id === tr.id); d.travels[i] = f; }); toast('Сохранено'); close(); }}>Сохранить</button>
    </Sheet>
  );
}

export function PetTravelForm({ pet }: { pet: Pet }) {
  const { mut, close, toast } = useApp();
  const [t, setT] = useState<PetTravel>(pet.travel ?? { carrier: 'soft' });
  const [kg, setKg] = useState(pet.travel?.carrierKg != null ? num(pet.travel.carrierKg) : '');
  return (
    <Sheet title={`${pet.name} в дорогу`}>
      <Field label="Вес переноски, кг"><input inputMode="decimal" value={kg} onChange={e => setKg(e.target.value)} placeholder="1,5" /></Field>
      <Field label="Размеры переноски, см" hint="Длина × ширина × высота"><input value={t.dims || ''} onChange={e => setT({ ...t, dims: e.target.value })} placeholder="45×30×25" /></Field>
      <Field label="Переноска"><Seg value={t.carrier || 'soft'} onChange={v => setT({ ...t, carrier: v })} options={[['soft', 'Мягкая'], ['hard', 'Жёсткая']]} /></Field>
      <Toggle on={!!t.brachy} onChange={v => setT({ ...t, brachy: v })} label="Курносая порода" sub="Мопс, французский бульдог, перс и другие — у многих перевозчиков свои правила" />
      <p className="note">Вес питомца берём из последнего взвешивания в «Здоровье».</p>
      <button className="btn primary wide" onClick={() => {
        const n = parseFloat(kg.replace(',', '.'));
        mut(d => { d.pets.find(p => p.id === pet.id)!.travel = { ...t, carrierKg: n > 0 ? n : undefined, dims: t.dims?.trim() || undefined }; });
        toast('Сохранено'); close();
      }}>Сохранить</button>
    </Sheet>
  );
}

function PetsTravelSheet() {
  const { s, sheet } = useApp();
  const pets = s.pets.filter(p => !p.archived);
  return (
    <Sheet title="Переноска и вес">
      <p className="muted-text">По этим данным проверяем, возьмёт ли перевозчик питомца в салон.</p>
      <div className="card list flat">
        {pets.map(p => {
          const w = lastWeight(s, p.id);
          return <button key={p.id} className="row" onClick={() => sheet(<PetTravelForm pet={p} />)}><span className="row-ic"><PetArt pet={p} size={36} /></span>
            <span className="row-main"><b>{p.name}</b><small>{[w != null ? `${num(w)} кг` : 'вес не записан', p.travel?.dims ? `переноска ${p.travel.dims}` : 'переноска не указана', p.travel?.brachy && 'курносый'].filter(Boolean).join(' · ')}</small></span><Icon n="chev" s={18} className="row-chev" /></button>;
        })}
      </div>
    </Sheet>
  );
}

/* ---------- Куда пустят ---------- */
export function CountriesScreen() {
  const { push } = useApp();
  const [q, setQ] = useState('');
  const list = COUNTRIES.filter(c => c.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="screen">
      <Top backLabel="Путешествия" />
      <header className="page-head"><h1>Куда пустят</h1><p className="muted-text">Правила въезда с питомцем по странам.</p></header>
      <DraftNote />
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Найти страну" aria-label="Найти страну" />
      <div className="card list">
        {list.map(c => {
          const r = c.rule ? RULES[c.rule] : undefined;
          return (
            <button key={c.code} className="row" onClick={() => push({ n: 'country', id: c.code })}>
              <span className="row-ic flag">{c.code}</span>
              <span className="row-main"><b>{c.name}</b><small>{r ? r.summary : 'Пока нет в базе'}</small></span>
              <span className={'c-badge ' + (r ? 'mid' : 'none')}>{r ? (r.status === 'verified' ? 'проверено' : 'черновик') : 'нет данных'}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CountryScreen({ code }: { code: string }) {
  const { sheet } = useApp();
  const r = ruleFor(code);
  return (
    <div className="screen">
      <Top backLabel="Куда пустят" />
      <header className="page-head"><small className="eyebrow">Въезд с питомцем</small><h1>{countryName(code)}</h1>{r && <p className="muted-text">{r.summary}</p>}</header>
      {r ? <>
        <DraftNote />
        <div className="card list">
          {r.steps.map(st => (
            <div key={st.id} className="rule-row">
              <span className="row-ic"><Icon n={STEP_ICON[st.kind]} s={20} /></span>
              <span className="row-main"><b>{st.title}{st.species ? ` (${st.species.map(x => x === 'dog' ? 'собаки' : 'кошки').join(', ')})` : ''}</b><small>{st.detail}</small>
                <small className="when">{[st.earliest != null && `не раньше чем за ${st.earliest} ${plural(st.earliest, ['день', 'дня', 'дней'])}`, st.latest != null && `не позже чем за ${st.latest} ${plural(st.latest, ['день', 'дня', 'дней'])} до выезда`].filter(Boolean).join(', ')}</small></span>
            </div>
          ))}
          {r.minAgeWeeks && <div className="rule-row"><span className="row-ic"><Icon n="cal" s={20} /></span><span className="row-main"><b>Возраст</b><small>Не младше {r.minAgeWeeks} недель</small></span></div>}
        </div>
        <h2 className="sec-title">По прилёте</h2>
        <div className="card list">{r.onArrival.map(x => <div key={x} className="check-item"><Icon n="pin" s={18} /><span>{x}</span></div>)}</div>
        <p className="note">Источник: {r.source || 'будет указан при сборе базы'} · {r.checked ? `проверено ${fmtDate(r.checked)}` : 'не проверено'}</p>
      </> : <Empty icon="globe" title="Пока нет в базе" text="Правила для этой страны добавим, когда будем собирать базу по официальным источникам." />}
      <button className="btn primary wide" onClick={() => sheet(<Sheet title="Новая поездка"><NewTripCard preset={{ country: code }} /></Sheet>)}><Icon n="plus" s={20} />Собрать поездку сюда</button>
    </div>
  );
}

/* ---------- Кто возьмёт ---------- */
export function CarriersScreen() {
  const { s } = useApp();
  const [flt, setFlt] = useState<'all' | 'cabin' | 'hold' | 'no'>('all');
  const [q, setQ] = useState('');
  const pets = s.pets.filter(p => !p.archived);
  const cnt = { all: CARRIERS.length, cabin: CARRIERS.filter(c => c.cabin.allowed).length, hold: CARRIERS.filter(c => !c.cabin.allowed && c.hold.allowed).length, no: CARRIERS.filter(c => !c.cabin.allowed && !c.hold.allowed).length };
  const list = CARRIERS.filter(c => c.name.toLowerCase().includes(q.toLowerCase())).filter(c => flt === 'all' || (flt === 'cabin' ? c.cabin.allowed : flt === 'hold' ? !c.cabin.allowed && c.hold.allowed : !c.cabin.allowed && !c.hold.allowed));
  return (
    <div className="screen">
      <Top backLabel="Путешествия" />
      <header className="page-head"><h1>Кто возьмёт</h1><p className="muted-text">Правила перевозчиков и проверка для твоих питомцев.</p></header>
      <DraftNote />
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Найти перевозчика" aria-label="Найти перевозчика" />
      <div className="chips scroll">
        {([['all', 'Все'], ['cabin', 'В салон'], ['hold', 'Только в багаж'], ['no', 'Не возьмут']] as const).map(([k, l]) => <button key={k} className={'chip' + (flt === k ? ' on' : '')} onClick={() => setFlt(k)}>{l} {cnt[k]}</button>)}
      </div>
      {list.map(c => <CarrierCard key={c.id} c={c} pets={pets} />)}
    </div>
  );
}

/* ---------- Билеты ----------
   Партнёрский поиск через Travelpayouts/Aviasales: без своего бэкенда и ключа
   это можно подключить только как переход по партнёрской ссылке (маркер = её
   affiliate ID в Travelpayouts, бесплатная регистрация на travelpayouts.com).
   ВАЖНО: AVIASALES_MARKER ниже — заглушка. Подставить реальный marker после
   регистрации в Travelpayouts, иначе переходы не будут засчитываться в её комиссию. */
const AVIASALES_MARKER = '000000'; // TODO: заменить на реальный marker из travelpayouts.com

function aviasalesUrl(from: string, to: string, date: string) {
  const dd = date ? date.slice(8, 10) + date.slice(5, 7) : '';
  return `https://www.aviasales.ru/search/${from}${dd}${to}1?marker=${AVIASALES_MARKER}`;
}

/** Поле выбора города: вводишь название, выбираешь из подсказок — код IATA подставляется сам. */
function CityField({ label, value, onChange, exclude }: { label: string; value: City | null; onChange: (c: City) => void; exclude?: string }) {
  const [q, setQ] = useState(value?.name || '');
  const [open, setOpen] = useState(false);
  const list = q.trim()
    ? CITIES.filter(c => c.code !== exclude && (c.name.toLowerCase().includes(q.trim().toLowerCase()) || c.country.toLowerCase().includes(q.trim().toLowerCase()))).slice(0, 6)
    : [];
  return (
    <Field label={label}>
      <div className="city-field">
        <input value={q} onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)} placeholder="Начни вводить город" />
        {open && list.length > 0 && (
          <div className="city-drop">
            {list.map(c => (
              <button type="button" key={c.code} onMouseDown={() => { onChange(c); setQ(c.name); setOpen(false); }}>
                <b>{c.name}</b><small>{c.country}</small>
              </button>
            ))}
          </div>
        )}
      </div>
    </Field>
  );
}

type FlightOption = { id: string; carrier: Carrier; time: string; durationH: number; stops: number; price: number };

/** Примерные варианты рейсов для демо-подбора — настоящие цены и рейсы появятся вместе с API Aviasales. */
function demoFlights(from: City, to: City): FlightOption[] {
  const seed = (from.code + to.code).split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const pool = CARRIERS.filter(c => c.cabin.allowed || c.hold.allowed);
  const times = ['06:15', '11:40', '15:20', '18:05', '21:30'];
  return pool.map((carrier, i) => ({
    id: carrier.id,
    carrier,
    time: times[(seed + i * 5) % times.length],
    durationH: 2 + ((seed + i * 7) % 6),
    stops: (seed + i * 3) % 3 === 0 ? 0 : 1,
    price: 7000 + ((seed * (i + 3) * 137) % 24000),
  })).sort((a, b) => a.price - b.price);
}

function TicketRoute({ from, to, date, onBack }: { from: City; to: City; date: string; onBack: () => void }) {
  const flights = useState(() => demoFlights(from, to))[0];
  const [selected, setSelected] = useState<FlightOption | null>(null);
  const [confirming, setConfirming] = useState(false);
  const country = COUNTRIES.find(c => c.name === to.country);
  const rule = country ? ruleFor(country.code) : undefined;
  const minPrice = Math.min(...flights.map(f => f.price));
  if (!selected) return (
    <div className="screen">
      <div className="top"><button className="top-back" onClick={onBack} aria-label="Назад"><Icon n="back" s={20} /><span>Билеты</span></button><div className="top-title" /><div className="top-right" /></div>
      <header className="page-head"><small className="eyebrow">Маршрут составлен</small><h1>{from.name} → {to.name}</h1><p className="muted-text">{fmtDate(date)} · с учётом питомца ~+7 000 ₽</p></header>
      <h2 className="sec-title">Варианты рейсов</h2>
      <div className="card list">
        {flights.map(f => (
          <button key={f.id} type="button" className="flight-row" onClick={() => setSelected(f)}>
            <span>
              <b>{f.carrier.name.replace(/^Пример: /, '')}</b>
              <small>{f.time} · {f.durationH} ч {f.stops === 0 ? '· прямой' : `· ${f.stops} пересадка`}{f.price === minPrice ? ' · дешевле всего' : ''}</small>
            </span>
            <span className="flight-price">{num(f.price + 7000)} ₽</span>
          </button>
        ))}
      </div>
      <p className="note">Цены и рейсы — демо-подбор для прототипа, не настоящие данные. Реальные варианты появятся, когда подключим API Aviasales.</p>
    </div>
  );
  const go = () => window.open(aviasalesUrl(from.code, to.code, date), '_blank', 'noopener');
  return (
    <div className="screen">
      <div className="top"><button className="top-back" onClick={() => setSelected(null)} aria-label="Назад"><Icon n="back" s={20} /><span>Билеты</span></button><div className="top-title" /><div className="top-right" /></div>
      <header className="page-head"><small className="eyebrow">{from.name} → {to.name}</small><h1>{selected.carrier.name.replace(/^Пример: /, '')}</h1><p className="muted-text">{fmtDate(date)} · вылет {selected.time}</p></header>
      <div className="card total"><small>Примерно, с учётом питомца</small><b className="big-num">≈ {num(selected.price + 7000)} ₽</b><small className="muted-text">билет ~{num(selected.price)} ₽ + питомец ~7 000 ₽</small></div>
      <h2 className="sec-title">Как добраться</h2>
      <div className="card list">
        {rule ? <>
          {rule.steps.filter(st => st.kind === 'cert' || st.kind === 'permit').slice(0, 1).map(st => (
            <div key={st.id} className="rule-row"><span className="row-ic"><Icon n={STEP_ICON[st.kind]} s={20} /></span><span className="row-main"><b>{st.title}</b><small>{st.detail}</small></span></div>
          ))}
          <div className="rule-row"><span className="row-ic"><Icon n="globe" s={20} /></span><span className="row-main"><b>Правила въезда: {country?.name}</b><small>{rule.summary}</small></span></div>
        </> : <div className="rule-row"><span className="row-ic"><Icon n="globe" s={20} /></span><span className="row-main"><b>Правила въезда: {to.country}</b><small>Пока нет в базе — проверь требования заранее.</small></span></div>}
        <div className="rule-row"><span className="row-ic"><Icon n="bag" s={20} /></span><span className="row-main"><b>{selected.carrier.name.replace(/^Пример: /, '')} и питомец</b><small>{selected.carrier.how}</small></span></div>
      </div>
      <p className="note">Цена и расчёт — демо-оценка для прототипа, не настоящие данные. Реальные цены и рейсы появятся, когда подключим API Aviasales.</p>
      {!confirming
        ? <button className="btn primary wide" onClick={() => setConfirming(true)}><Icon n="plane" s={20} />Купить билет</button>
        : <div className="card info small warn-info">
            <b>Перед покупкой уточни у авиакомпании</b>
            <p>Есть ли место для питомца на этом рейсе — мест для животных обычно мало, и их могут уже занять.</p>
            <div className="row-btns" style={{ marginTop: 10 }}>
              <button className="btn soft" onClick={() => setConfirming(false)}>Назад</button>
              <button className="btn primary" onClick={go}>Перейти к билету</button>
            </div>
          </div>}
    </div>
  );
}

export function TicketsScreen() {
  const [from, setFrom] = useState<City | null>(CITIES[0]);
  const [to, setTo] = useState<City | null>(null);
  const [date, setDate] = useState(addDays(today(), 14));
  const [route, setRoute] = useState(false);
  const ready = !!from && !!to;
  if (route && from && to) return <TicketRoute from={from} to={to} date={date} onBack={() => setRoute(false)} />;
  return (
    <div className="screen">
      <Top backLabel="Путешествия" />
      <header className="page-head"><h1>Билеты</h1><p className="muted-text">Подберём маршрут и покажем, что нужно для питомца — переход к покупке будет в самом конце.</p></header>
      <CityField label="Откуда" value={from} onChange={setFrom} exclude={to?.code} />
      <CityField label="Куда" value={to} onChange={setTo} exclude={from?.code} />
      <Field label="Дата вылета"><input type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      <button className="btn primary wide" disabled={!ready} onClick={() => setRoute(true)}><Icon n="plane" s={20} />Смотреть билеты</button>
    </div>
  );
}
