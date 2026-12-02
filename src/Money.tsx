import { useState } from 'react';
import type { ExpCat, Expense } from './types';
import { Icon, Sheet, Field, Confirm, Top, Empty, Toggle, PhotoInput, PetArt, useApp } from './ui';
import { today, uid, money, monthName, EXP_CAT, fmtDate, petNames, addDays, parse, personName } from './util';

const shiftMonth = (ym: string, n: number) => { const d = parse(ym + '-01'); d.setMonth(d.getMonth() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

export function MoneyScreen() {
  const { s, mut, sheet, toast } = useApp();
  const [ym, setYm] = useState(today().slice(0, 7));
  const cur = s.user.currency;
  const list = s.expenses.filter(e => e.date.startsWith(ym)).sort((a, b) => b.date.localeCompare(a.date));
  const total = list.reduce((a, e) => a + e.amount, 0);
  const prevTotal = s.expenses.filter(e => e.date.startsWith(shiftMonth(ym, -1))).reduce((a, e) => a + e.amount, 0);
  const byCat = (Object.keys(EXP_CAT) as ExpCat[]).map(c => ({ c, v: list.filter(e => e.cat === c).reduce((a, e) => a + e.amount, 0) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  const max = byCat[0]?.v || 1;
  const pets = s.pets.filter(p => !p.archived);
  const byPet = pets.map(p => ({ p, v: list.filter(e => e.petIds.length === 1 && e.petIds[0] === p.id).reduce((a, e) => a + e.amount, 0) }));
  const shared = list.filter(e => e.petIds.length !== 1).reduce((a, e) => a + e.amount, 0);
  const budget = s.user.budget;
  const isNow = ym === today().slice(0, 7);
  const monthly = Object.values(Object.fromEntries(s.expenses.filter(e => e.monthly).sort((a, b) => a.date.localeCompare(b.date)).map(e => [e.note || e.cat, e])));
  const missing = isNow ? monthly.filter(m => !list.some(e => e.monthly && (e.note || e.cat) === (m.note || m.cat))) : [];
  const groups = [...new Set(list.map(e => e.date))];

  return (
    <div className="screen">
      <Top backLabel="Уход" />
      <header className="page-head"><h1>Расходы</h1></header>
      <div className="month-sw">
        <button className="icon-btn" onClick={() => setYm(shiftMonth(ym, -1))} aria-label="Прошлый месяц"><Icon n="back" s={20} /></button>
        <b>{monthName(ym)}</b>
        <button className="icon-btn" onClick={() => setYm(shiftMonth(ym, 1))} disabled={isNow} aria-label="Следующий месяц"><Icon n="chev" s={20} /></button>
      </div>

      <div className="card total">
        <small>Потрачено</small>
        <b className="big-num">{money(total, cur)}</b>
        {prevTotal > 0 && <small>{total >= prevTotal ? '+' : '−'}{money(Math.abs(total - prevTotal), cur)} к прошлому месяцу</small>}
        {budget ? (
          <>
            <div className={'bar' + (total > budget ? ' over' : '')}><i style={{ width: Math.min(100, (total / budget) * 100) + '%' }} /></div>
            <button className="link-btn small" onClick={() => sheet(<BudgetSheet />)}>{total > budget ? `Больше бюджета на ${money(total - budget, cur)}` : `Осталось ${money(budget - total, cur)} из ${money(budget, cur)}`}</button>
          </>
        ) : <button className="link-btn small" onClick={() => sheet(<BudgetSheet />)}>Задать бюджет на месяц</button>}
      </div>

      {byCat.length > 0 && (
        <div className="card cats">
          {byCat.map(({ c, v }) => (
            <div key={c} className="cat-row">
              <span className="cat-name"><i style={{ background: EXP_CAT[c].color }} />{EXP_CAT[c].name}</span>
              <span className="cat-bar"><i style={{ width: (v / max) * 100 + '%', background: EXP_CAT[c].color }} /></span>
              <span className="cat-v">{money(v, cur)}</span>
            </div>
          ))}
        </div>
      )}

      {pets.length > 1 && total > 0 && (
        <div className="pet-split">
          {byPet.map(({ p, v }) => <div key={p.id} className="card split"><PetArt pet={p} size={32} /><span><small>{p.name}</small><b>{money(v, cur)}</b></span></div>)}
          <div className="card split"><span className="me small">∗</span><span><small>Общее</small><b>{money(shared, cur)}</b></span></div>
        </div>
      )}

      {total > 0 && new Set(list.map(e => e.payer || 'me')).size > 1 && (
        <div className="card payers">
          <small className="muted-text">Кто платил</small>
          {[...new Set(list.map(e => e.payer || 'me'))].map(id => { const v = list.filter(e => (e.payer || 'me') === id).reduce((a, e) => a + e.amount, 0); return (
            <div key={id} className="cat-row"><span className="cat-name">{personName(s, id)}</span><span className="cat-bar"><i style={{ width: v / total * 100 + '%', background: 'var(--pri)' }} /></span><span className="cat-v">{money(v, cur)}</span></div>
          ); })}
        </div>
      )}

      {missing.length > 0 && (
        <div className="card info small">
          <b>Регулярные платежи</b>
          {missing.map(m => (
            <div key={m.id} className="reg-row"><span>{m.note || EXP_CAT[m.cat].name} · {money(m.amount, cur)}</span>
              <button className="chip on" onClick={() => { mut(d => { d.expenses.push({ ...m, id: uid(), date: today() }); }); toast('Добавлено'); }}>Добавить</button></div>
          ))}
        </div>
      )}

      {list.length === 0 ? <Empty icon="bag" title="В этом месяце расходов нет" /> : groups.map(d => (
        <div key={d} className="day-group">
          <div className="day-label">{d === today() ? 'Сегодня' : d === addDays(today(), -1) ? 'Вчера' : fmtDate(d)}</div>
          <div className="card list">
            {list.filter(e => e.date === d).map(e => (
              <button key={e.id} className="row" onClick={() => sheet(<ExpenseForm exp={e} />)}>
                <span className="row-ic" style={{ background: EXP_CAT[e.cat].color + '33', color: 'var(--ink)' }}><Icon n={EXP_CAT[e.cat].icon} s={20} /></span>
                <span className="row-main"><b>{e.note || EXP_CAT[e.cat].name}</b><small>{[EXP_CAT[e.cat].name, e.petIds.length ? petNames(s, e.petIds) : 'все', e.monthly && 'каждый месяц', e.photo && 'чек'].filter(Boolean).join(' · ')}</small></span>
                <span className="amount">{money(e.amount, cur)}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      <button className="btn primary wide" onClick={() => sheet(<ExpenseForm />)}><Icon n="plus" s={20} />Добавить расход</button>
      <p className="note">Покупки из «Запасов» записываются сюда сами.</p>
    </div>
  );
}

function BudgetSheet() {
  const { s, mut, close } = useApp();
  const [v, setV] = useState(s.user.budget ? String(s.user.budget) : '');
  return (
    <Sheet title="Бюджет на месяц">
      <Field label={`Сумма, ${s.user.currency}`}><input inputMode="numeric" value={v} onChange={e => setV(e.target.value)} placeholder="15000" /></Field>
      <button className="btn primary wide" onClick={() => { const n = parseFloat(v.replace(',', '.')); mut(d => { d.user.budget = n > 0 ? n : undefined; }); close(); }}>Сохранить</button>
      {s.user.budget && <button className="btn ghost wide" onClick={() => { mut(d => { d.user.budget = undefined; }); close(); }}>Без бюджета</button>}
    </Sheet>
  );
}

export function ExpenseForm({ exp }: { exp?: Expense }) {
  const { s, mut, close, toast, sheet } = useApp();
  const pets = s.pets.filter(p => !p.archived);
  const [e, setE] = useState<Expense>(exp ?? { id: uid(), date: today(), amount: 0, cat: 'food', petIds: pets.length === 1 ? [pets[0].id] : [] });
  const [amt, setAmt] = useState(exp ? String(exp.amount) : '');
  const set = (x: Partial<Expense>) => setE({ ...e, ...x });
  const save = () => {
    const n = parseFloat(amt.replace(/\s/g, '').replace(',', '.'));
    if (!(n > 0)) return toast('Укажи сумму');
    mut(d => { const i = d.expenses.findIndex(y => y.id === e.id); const v = { ...e, amount: n, note: e.note?.trim() || undefined }; if (i >= 0) d.expenses[i] = v; else d.expenses.push(v); });
    toast('Сохранено'); close();
  };
  return (
    <Sheet title={exp ? 'Расход' : 'Новый расход'}>
      <Field label={`Сумма, ${s.user.currency}`}><input className="big-input" inputMode="decimal" value={amt} onChange={x => setAmt(x.target.value)} placeholder="0" /></Field>
      <Field label="Категория">
        <div className="chips wrap">{(Object.keys(EXP_CAT) as ExpCat[]).map(c => <button type="button" key={c} className={'chip' + (e.cat === c ? ' on' : '')} onClick={() => set({ cat: c })}>{EXP_CAT[c].name}</button>)}</div>
      </Field>
      <Field label="На кого">
        <div className="chips wrap">
          <button type="button" className={'chip' + (!e.petIds.length ? ' on' : '')} onClick={() => set({ petIds: [] })}>На всех</button>
          {pets.map(p => { const on = e.petIds.includes(p.id); return <button type="button" key={p.id} className={'chip' + (on ? ' on' : '')} onClick={() => set({ petIds: on ? e.petIds.filter(i => i !== p.id) : [...e.petIds, p.id] })}>{p.name}</button>; })}
        </div>
      </Field>
      {s.people.filter(p => p.role !== 'vet' && p.role !== 'sitter').length > 1 && (
        <Field label="Кто платил">
          <div className="chips wrap">{s.people.filter(p => p.role !== 'vet' && p.role !== 'sitter').map(p => <button type="button" key={p.id} className={'chip' + ((e.payer || 'me') === p.id ? ' on' : '')} onClick={() => set({ payer: p.id })}>{p.id === 'me' ? 'Я' : p.name}</button>)}</div>
        </Field>
      )}
      <div className="two">
        <Field label="Дата"><input type="date" max={today()} value={e.date} onChange={x => set({ date: x.target.value || today() })} /></Field>
        <Field label="Что купили"><input value={e.note || ''} onChange={x => set({ note: x.target.value })} placeholder="Необязательно" /></Field>
      </div>
      <Toggle on={!!e.monthly} onChange={v => set({ monthly: v })} label="Платёж каждый месяц" sub="Напомним добавить в следующем месяце" />
      <PhotoInput value={e.photo} onChange={v => set({ photo: v })} label="Фото чека — по желанию" crop={false} />
      <button className="btn primary wide" onClick={save}>Сохранить</button>
      {exp && <button className="btn ghost wide danger-text" onClick={() => sheet(
        <Confirm title="Удалить расход?" danger ok="Удалить" text="Запись исчезнет из статистики." onOk={() => mut(d => { d.expenses = d.expenses.filter(y => y.id !== e.id); })} />
      )}>Удалить</button>}
    </Sheet>
  );
}
