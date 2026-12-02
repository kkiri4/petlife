import { useState } from 'react';
import type { Supply, SupplyCat } from './types';
import { Icon, Sheet, Field, Seg, Confirm, Top, Empty, Toggle, useApp } from './ui';
import { normFood } from './Care';
import { today, uid, supplyLeft, supplyDays, supplyLow, num, SUP_CAT, money, petNames, addDays, fmtDate, fmtRel } from './util';

const parseNum = (v: string) => parseFloat(v.replace(',', '.'));

export function SuppliesScreen() {
  const { s, mut, sheet } = useApp();
  const [text, setText] = useState('');
  const list = s.supplies.slice().sort((a, b) => supplyDays(a) - supplyDays(b));
  const auto = list.filter(supplyLow);
  const manual = s.shop;
  return (
    <div className="screen">
      <Top backLabel="Уход" />
      <header className="page-head"><h1>Запасы</h1><p className="muted-text">Сколько осталось — считается по расходу в день. Поправить можно в любой момент.</p></header>

      {list.length === 0 ? <Empty icon="bag" title="Пока ничего не учитываем" text="Добавь корм или наполнитель — напомним заранее, когда пора покупать." /> : (
        <div className="supplies">
          {list.map(x => {
            const n = supplyDays(x), left = supplyLeft(x), low = supplyLow(x);
            const pct = Math.min(100, (left / x.pack) * 100);
            return (
              <div key={x.id} className={'card sup' + (low ? ' low' : '')}>
                <button className="sup-main" onClick={() => sheet(<SupplyForm sup={x} />)}>
                  <span className="row-main">
                    <b>{x.name}{x.fav && <Icon n="star" s={14} className="fav" />}</b>
                    <small>{[SUP_CAT[x.cat], x.petIds.length ? petNames(s, x.petIds) : 'для всех'].join(' · ')}</small>
                  </span>
                  <span className={'days' + (low ? ' low' : '')}>{n === Infinity ? '—' : n === 0 ? 'закончился' : `≈ ${n} дн.`}</span>
                </button>
                <div className="bar"><i style={{ width: pct + '%' }} /></div>
                <div className="sup-foot">
                  <small>{num(left)} из {num(x.pack)} {x.unit} · {num(x.daily, 3)} {x.unit} в день{n !== Infinity && n > 0 ? ` · до ${fmtDate(addDays(today(), n))}` : ''}</small>
                  <div className="sup-btns">
                    <button className="chip" onClick={() => sheet(<LeftSheet sup={x} />)}>Остаток</button>
                    <button className="chip on" onClick={() => sheet(<PurchaseSheet sup={x} />)}>Купила</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <button className="btn soft wide" onClick={() => sheet(<SupplyForm />)}><Icon n="plus" s={20} />Добавить запас</button>

      <h2 className="sec-title">Список покупок</h2>
      <div className="card list">
        {auto.map(x => (
          <button key={x.id} className="shop-row" onClick={() => sheet(<PurchaseSheet sup={x} />)}>
            <span className="check" /><span className="row-main"><b>{x.name}</b><small>Заканчивается {supplyDays(x) === 0 ? 'сейчас' : fmtRel(addDays(today(), supplyDays(x)))}{x.where ? ` · ${x.where}` : ''}</small></span>
            <span className="tag">авто</span>
          </button>
        ))}
        {manual.map(i => (
          <div key={i.id} className={'shop-row' + (i.done ? ' done' : '')}>
            <button className="check" aria-pressed={i.done} onClick={() => mut(d => { const x = d.shop.find(y => y.id === i.id)!; x.done = !x.done; })}>{i.done && <Icon n="check" s={18} />}</button>
            <span className="row-main"><b>{i.text}</b></span>
            <button className="icon-btn" onClick={() => mut(d => { d.shop = d.shop.filter(y => y.id !== i.id); })} aria-label="Убрать"><Icon n="x" s={18} /></button>
          </div>
        ))}
        {!auto.length && !manual.length && <div className="all-done"><Icon n="sparkle" s={22} /><span><b>Покупать пока нечего</b></span></div>}
        <form className="shop-add" onSubmit={e => { e.preventDefault(); if (!text.trim()) return; mut(d => { d.shop.push({ id: uid(), text: text.trim(), done: false }); }); setText(''); }}>
          <input value={text} onChange={e => setText(e.target.value)} placeholder="Добавить в список" aria-label="Добавить в список покупок" />
          <button className="icon-btn" type="submit" aria-label="Добавить"><Icon n="plus" s={20} /></button>
        </form>
      </div>
      {manual.some(i => i.done) && <button className="link-btn" onClick={() => mut(d => { d.shop = d.shop.filter(i => !i.done); })}>Убрать купленное</button>}
      <p className="note">Покупка в пару нажатий через «Маркет» и сравнение цен — на следующем этапе.</p>
    </div>
  );
}

export function PurchaseSheet({ sup }: { sup: Supply }) {
  const { s, mut, close, toast } = useApp();
  const [packs, setPacks] = useState(1);
  const [price, setPrice] = useState(sup.price ? String(sup.price) : '');
  const [exp, setExp] = useState(true);
  const save = () => {
    const pr = parseNum(price);
    mut(d => {
      const x = d.supplies.find(y => y.id === sup.id)!;
      x.left = supplyLeft(x) + x.pack * packs; x.leftAt = today();
      if (pr > 0) x.price = pr;
      if (exp && pr > 0) d.expenses.push({ id: uid(), date: today(), amount: pr * packs, cat: sup.cat === 'litter' ? 'litter' : sup.cat === 'meds' ? 'meds' : 'food', petIds: sup.petIds, note: sup.name, supplyId: sup.id });
    });
    toast(exp && pr > 0 ? 'Запас обновлён, расход записан' : 'Запас обновлён');
    close();
  };
  return (
    <Sheet title={`Купила: ${sup.name}`}>
      <Field label={`Сколько упаковок по ${num(sup.pack)} ${sup.unit}`}>
        <div className="stepper">
          <button type="button" className="icon-btn" onClick={() => setPacks(Math.max(1, packs - 1))} aria-label="Меньше">−</button>
          <b>{packs}</b>
          <button type="button" className="icon-btn" onClick={() => setPacks(packs + 1)} aria-label="Больше"><Icon n="plus" s={18} /></button>
        </div>
      </Field>
      <Field label={`Цена за упаковку, ${s.user.currency}`}><input inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} placeholder="0" /></Field>
      <Toggle on={exp} onChange={setExp} label="Записать в расходы" sub={parseNum(price) > 0 ? money(parseNum(price) * packs, s.user.currency) : 'Укажи цену'} />
      <button className="btn primary wide" onClick={save}>Готово</button>
    </Sheet>
  );
}

function LeftSheet({ sup }: { sup: Supply }) {
  const { mut, close, toast } = useApp();
  const [v, setV] = useState(num(supplyLeft(sup)));
  return (
    <Sheet title="Сколько осталось сейчас">
      <p className="muted-text">Расчёт приблизительный. Если на глаз осталось другое количество — поправь, дальше будем считать от него.</p>
      <Field label={`Остаток, ${sup.unit}`}><input inputMode="decimal" value={v} onChange={e => setV(e.target.value)} /></Field>
      <div className="quick">
        {[0, 0.25, 0.5, 0.75].map(k => <button key={k} type="button" className="chip" onClick={() => setV(num(sup.pack * k))}>{k === 0 ? 'Закончился' : `${k * 100}% упаковки`}</button>)}
      </div>
      <button className="btn primary wide" onClick={() => {
        const n = parseNum(v); if (!(n >= 0)) return toast('Нужно число');
        mut(d => { const x = d.supplies.find(y => y.id === sup.id)!; x.left = n; x.leftAt = today(); }); toast('Остаток обновлён'); close();
      }}>Сохранить</button>
    </Sheet>
  );
}

export function SupplyForm({ sup }: { sup?: Supply }) {
  const { s, mut, close, toast, sheet } = useApp();
  const pets = s.pets.filter(p => !p.archived);
  const [x, setX] = useState<Supply>(sup ?? { id: uid(), name: '', cat: 'food', petIds: pets.length === 1 ? [pets[0].id] : [], unit: 'кг', pack: 0, daily: 0, left: 0, leftAt: today(), alertDays: 7 });
  const [f, setF] = useState({ pack: sup ? num(sup.pack) : '', daily: sup ? num(sup.daily, 3) : '', left: sup ? num(supplyLeft(sup)) : '', price: sup?.price ? String(sup.price) : '' });
  const set = (p: Partial<Supply>) => setX({ ...x, ...p });
  const save = () => {
    const pack = parseNum(f.pack), daily = parseNum(f.daily), left = f.left === '' ? pack : parseNum(f.left);
    if (!x.name.trim()) return toast('Как называется?');
    if (!(pack > 0)) return toast('Укажи объём упаковки');
    if (!(daily > 0)) return toast('Укажи расход в день — можно примерно');
    const v: Supply = { ...x, name: x.name.trim(), pack, daily, left: left >= 0 ? left : pack, leftAt: today(), price: parseNum(f.price) > 0 ? parseNum(f.price) : undefined };
    mut(d => { const i = d.supplies.findIndex(y => y.id === v.id); if (i >= 0) d.supplies[i] = v; else d.supplies.push(v); });
    toast('Сохранено'); close();
  };
  const units = ['кг', 'г', 'л', 'шт', 'уп'];
  return (
    <Sheet title={sup ? sup.name : 'Новый запас'}>
      <Field label="Что"><input value={x.name} onChange={e => set({ name: e.target.value })} placeholder="Сухой корм" /></Field>
      <Field label="Категория">
        <div className="chips wrap">{(Object.keys(SUP_CAT) as SupplyCat[]).map(c => <button type="button" key={c} className={'chip' + (x.cat === c ? ' on' : '')} onClick={() => set({ cat: c })}>{SUP_CAT[c]}</button>)}</div>
      </Field>
      <Field label="Для кого" hint="Общий запас — выбери всех или никого">
        <div className="chips wrap">{pets.map(p => { const on = x.petIds.includes(p.id); return <button type="button" key={p.id} className={'chip' + (on ? ' on' : '')} onClick={() => set({ petIds: on ? x.petIds.filter(i => i !== p.id) : [...x.petIds, p.id] })}>{p.name}</button>; })}</div>
      </Field>
      <Field label="Единица"><Seg value={x.unit} onChange={v => set({ unit: v })} options={units.map(u => [u, u] as [string, string])} /></Field>
      {x.cat === 'food' && (() => {
        const sugg = s.pets.filter(p => x.petIds.includes(p.id)).flatMap(p => normFood(p.food).items.filter(i => i.kind !== 'treat' && i.amount).map(i => ({ p, i })))
          .map(({ p, i }) => {
            const m = i.amount!.match(/(\d+[.,]?\d*)\s*(кг|г|шт|пауч)/i); if (!m) return null;
            const n = parseFloat(m[1].replace(',', '.')), u = m[2].toLowerCase();
            const v = x.unit === 'кг' ? (u === 'кг' ? n : u === 'г' ? n / 1000 : NaN) : x.unit === 'г' ? (u === 'г' ? n : u === 'кг' ? n * 1000 : NaN) : (x.unit === 'шт' && (u === 'шт' || u === 'пауч')) ? n : NaN;
            return isNaN(v) ? null : { label: `${p.name}: ${i.name} — ${i.amount}`, v };
          }).filter(Boolean) as { label: string; v: number }[];
        if (!sugg.length) return null;
        return <div className="from-food"><small className="muted-text">Взять расход из «Питания»:</small>{sugg.map(g => <button key={g.label} type="button" className="chip" onClick={() => setF({ ...f, daily: num(g.v, 3) })}>{g.label}</button>)}</div>;
      })()}
      <div className="two">
        <Field label={`Упаковка, ${x.unit}`}><input inputMode="decimal" value={f.pack} onChange={e => setF({ ...f, pack: e.target.value })} placeholder="1,5" /></Field>
        <Field label={`Расход в день, ${x.unit}`}><input inputMode="decimal" value={f.daily} onChange={e => setF({ ...f, daily: e.target.value })} placeholder="0,06" /></Field>
      </div>
      <div className="two">
        <Field label={`Осталось сейчас, ${x.unit}`} hint="Пусто — полная упаковка"><input inputMode="decimal" value={f.left} onChange={e => setF({ ...f, left: e.target.value })} /></Field>
        <Field label={`Цена, ${s.user.currency}`}><input inputMode="decimal" value={f.price} onChange={e => setF({ ...f, price: e.target.value })} /></Field>
      </div>
      <Field label="Напомнить, когда останется дней"><Seg value={String(x.alertDays)} onChange={v => set({ alertDays: Number(v) })} options={[['3', '3'], ['5', '5'], ['7', '7'], ['14', '14']]} /></Field>
      <Field label="Где покупаю"><input value={x.where || ''} onChange={e => set({ where: e.target.value })} placeholder="Магазин или ссылка" /></Field>
      <Toggle on={!!x.fav} onChange={v => set({ fav: v })} label="В избранном" sub="Подходит, покупаем постоянно" />
      <button className="btn primary wide" onClick={save}>Сохранить</button>
      {sup && <button className="btn ghost wide danger-text" onClick={() => sheet(
        <Confirm title="Удалить запас?" danger ok="Удалить" text="Перестанем считать остаток. Записанные расходы останутся." onOk={() => mut(d => { d.supplies = d.supplies.filter(y => y.id !== sup.id); })} />
      )}>Удалить</button>}
    </Sheet>
  );
}
