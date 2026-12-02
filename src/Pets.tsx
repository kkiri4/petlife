import { useState } from 'react';
import type { About as AboutT, Pet, Sex, Species, State } from './types';
import { Icon, PetArt, Sheet, Field, Seg, Confirm, Row, PhotoInput, Top, Empty, useApp } from './ui';
import { neuterText, ageText, sexText, speciesText, fmtDate, today, recordTitle, recordSub, DOC_CAT, copyText, plural, isActiveRx, RT, obsSummary } from './util';
import { newPet } from './store';
import { RecordForm } from './Health';
import { DocForm } from './Docs';
import { hasFood } from './Care';

export function PetsList() {
  const { s, sheet, push, mut, toast } = useApp();
  const [arch, setArch] = useState(false);
  const pets = s.pets.filter(p => !p.archived);
  const archived = s.pets.filter(p => p.archived);
  return (
    <div className="screen">
      <header className="page-head"><h1>Питомцы</h1></header>
      {pets.length === 0 ? (
        <Empty icon="paw" title="Пока никого" text="Добавь первого питомца — хватит имени и вида." />
      ) : (
        <div className={'pet-grid' + (pets.length === 1 ? ' single' : '')}>
          {pets.map((p, i) => (
            <button key={p.id} className="pet-card" style={{ ['--tilt' as string]: `${i % 2 ? 1.2 : -1.2}deg` }} onClick={() => push({ n: 'pet', id: p.id })}>
              <PetArt pet={p} size={0} frame="square" />
              <span className="pet-card-text">
                <b>{p.name}</b>
                <small>{[speciesText(p), p.breed].filter(Boolean).join(' · ')}</small>
                {ageText(p) && <small>{ageText(p)}</small>}
              </span>
            </button>
          ))}
        </div>
      )}
      <button className="btn outline wide" onClick={() => sheet(<PetForm />)}><Icon n="plus" s={20} />Добавить питомца</button>

      {archived.length > 0 && (
        <div className="archive">
          <button className="done-toggle" onClick={() => setArch(!arch)} aria-expanded={arch}>Архив · {archived.length}<Icon n="chev" s={16} className={arch ? 'rot' : ''} /></button>
          {arch && <div className="card list">
            {archived.map(p => (
              <Row key={p.id} icon={<PetArt pet={p} size={36} />} title={p.name} sub="История сохранена"
                right={<button className="link-btn" onClick={() => { mut(d => { d.pets.find(x => x.id === p.id)!.archived = false; }); toast(`${p.name} снова в списке`); }}>Вернуть</button>} />
            ))}
          </div>}
        </div>
      )}
    </div>
  );
}

export function PetForm({ pet }: { pet?: Pet }) {
  const { mut, close, toast, push } = useApp();
  const [p, setP] = useState<Pet>(pet ?? newPet({}));
  const [ageMode, setAgeMode] = useState<'date' | 'approx'>(pet?.ageYears != null && !pet?.birthDate ? 'approx' : 'date');
  const set = (x: Partial<Pet>) => setP({ ...p, ...x });
  const full = !!pet;
  const save = () => {
    if (!p.name.trim()) return toast('Как зовут питомца?');
    const v: Pet = { ...p, name: p.name.trim() };
    if (ageMode === 'date') delete v.ageYears; else delete v.birthDate;
    mut(d => { const i = d.pets.findIndex(x => x.id === v.id); if (i >= 0) d.pets[i] = v; else d.pets.push(v); });
    close();
    if (!pet) { toast(`Профиль ${v.name} создан`); push({ n: 'pet', id: v.id }); } else toast('Сохранено');
  };
  return (
    <Sheet title={pet ? 'Редактировать профиль' : 'Новый питомец'}>
      <PhotoInput round value={p.photo} onChange={v => set({ photo: v })} />
      <Field label="Имя"><input value={p.name} onChange={e => set({ name: e.target.value })} placeholder="Например, Луна" /></Field>
      <Field label="Вид"><Seg<Species> value={p.species} onChange={v => set({ species: v })} options={[['cat', 'Кошка'], ['dog', 'Собака']]} /></Field>
      <Field label="Пол"><Seg<Sex> value={p.sex} onChange={v => set({ sex: v })} options={[['f', 'Девочка'], ['m', 'Мальчик'], ['u', 'Не знаю']]} /></Field>
      <Field label="Возраст">
        <Seg value={ageMode} onChange={setAgeMode} options={[['date', 'Дата рождения'], ['approx', 'Примерно']]} />
      </Field>
      {ageMode === 'date'
        ? <Field label="Дата рождения" hint="Можно пропустить"><input type="date" max={today()} value={p.birthDate || ''} onChange={e => set({ birthDate: e.target.value || undefined })} /></Field>
        : <Field label="Сколько лет примерно"><input type="number" inputMode="numeric" min={0} max={30} value={p.ageYears ?? ''} onChange={e => set({ ageYears: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)) })} placeholder="3" /></Field>}
      {full && <>
        <div className="two">
          <Field label="Порода"><input value={p.breed || ''} onChange={e => set({ breed: e.target.value })} placeholder="Метис" /></Field>
          <Field label="Окрас"><input value={p.color || ''} onChange={e => set({ color: e.target.value })} /></Field>
        </div>
        <Field label="В семье с"><input type="date" max={today()} value={p.familyDate || ''} onChange={e => set({ familyDate: e.target.value || undefined })} /></Field>
        <Field label={p.sex === 'm' ? 'Кастрирован' : p.sex === 'f' ? 'Стерилизована' : 'Стерилизация'}><Seg value={p.neutered || 'unknown'} onChange={v => set({ neutered: v })} options={[['yes', 'Да'], ['no', 'Нет'], ['unknown', 'Не указано']]} /></Field>
      </>}
      {!full && <p className="note center">Порода, характер и документы — потом, когда понадобится</p>}
      <button className="btn primary wide" onClick={save}>{pet ? 'Сохранить' : 'Создать профиль'}</button>
    </Sheet>
  );
}

export function Profile({ id }: { id: string }) {
  const { s, sheet, push } = useApp();
  const p = s.pets.find(x => x.id === id);
  if (!p) return <div className="screen"><Top backLabel="Питомцы" /><Empty icon="paw" title="Профиль не найден" /></div>;
  const recs = s.records.filter(r => r.petId === id).sort((a, b) => b.date.localeCompare(a.date));
  const past = recs.filter(r => r.date <= today());
  const rx = recs.filter(isActiveRx);
  const docs = s.docs.filter(d => d.petId === id);
  const mems = s.memories.filter(m => m.petIds.includes(id));
  const aboutCount = Object.values(p.about).filter(Boolean).length;
  const line = [sexText(p) !== 'Пол не указан' && sexText(p), p.breed, ageText(p)].filter(Boolean).join(' · ');

  return (
    <div className="screen profile">
      <Top backLabel="Питомцы" right={<button className="icon-btn" onClick={() => sheet(<ProfileMenu pet={p} />)} aria-label="Настройки профиля"><Icon n="dots" /></button>} />
      <div className="profile-hero">
        <div className="gingham" />
        <PetArt pet={p} size={148} frame="stamp" />
      </div>
      <h1 className="profile-name">{p.name}</h1>
      <p className="profile-line">{line || speciesText(p)}</p>
      <div className="center">
        <button className={'pill' + (p.qr.lost ? ' alert' : '')} onClick={() => push({ n: 'qr', id })}>
          <Icon n={p.qr.lost ? 'pin' : 'qr'} s={18} />{p.qr.lost ? 'Режим пропажи' : 'QR-адресник'}
        </button>
      </div>
      <Completeness pet={p} />
      <div className="blocks">
        <Row icon="cat" title="О питомце" sub={aboutCount ? 'Характер, привычки и особенности' : 'Характер, привычки, страхи — по желанию'} onClick={() => push({ n: 'about', id })} />
        <Row icon="heart" title="Здоровье" sub={rx.length ? `Действующее назначение · ${rx.length}` : past[0] ? `Последняя запись: ${recordTitle(past[0]).toLowerCase()}, ${fmtDate(past[0].date)}` : 'Пока нет записей'} onClick={() => push({ n: 'health', id })} />
        <Row icon="doc" title="Документы" sub={docs.length ? `${docs.length} ${plural(docs.length, ['документ', 'документа', 'документов'])}` : 'Паспорт, чип, страховка'} onClick={() => push({ n: 'docs', id })} />
        <Row icon="photo" title="Дневник жизни" sub={mems.length ? `${mems.length} ${plural(mems.length, ['воспоминание', 'воспоминания', 'воспоминаний'])}` : 'Фото, истории и важные даты'} onClick={() => push({ n: 'diary', id })} />
      </div>
    </div>
  );
}

function Completeness({ pet: p }: { pet: Pet }) {
  const { s, sheet, push } = useApp();
  const has = (t: string, re?: RegExp) => s.records.some(r => r.petId === p.id && r.type === t && (!re || re.test(`${r.f.name} ${r.f.drug}`)));
  const items: [boolean, string, () => void][] = [
    [!!p.photo, 'Фото', () => sheet(<PetForm pet={p} />)],
    [has('weight'), 'Вес', () => sheet(<RecordForm type="weight" petId={p.id} />)],
    [s.docs.some(d => d.petId === p.id && d.category === 'chip'), 'Чип', () => sheet(<DocForm petId={p.id} preset={{ category: 'chip', title: 'Регистрация чипа' }} />)],
    [has('vaccine', /бешен|rabies/i), 'Прививка от бешенства', () => sheet(<RecordForm type="vaccine" petId={p.id} preset={{ name: 'Бешенство' }} />)],
    [hasFood(p.food), 'Питание', () => push({ n: 'food' })],
    [Object.values(p.about).some(Boolean), 'Характер и привычки', () => push({ n: 'about', id: p.id })],
  ];
  const done = items.filter(i => i[0]).length;
  if (done === items.length) return null;
  return (
    <div className="card complete">
      <div className="cmp-head"><b>Профиль заполнен на {done} из {items.length}</b><small>Это пригодится у ветеринара, в поездке и для помощника</small></div>
      <div className="bar"><i style={{ width: done / items.length * 100 + '%' }} /></div>
      <div className="chips wrap">{items.filter(i => !i[0]).map(([, l, fn]) => <button key={l} className="chip" onClick={fn}><Icon n="plus" s={14} />{l}</button>)}</div>
    </div>
  );
}

function ProfileMenu({ pet }: { pet: Pet }) {
  const { sheet, mut, back, toast, close } = useApp();
  return (
    <Sheet title="Настройки профиля">
      <div className="card list flat">
        <Row icon="edit" title="Редактировать профиль" onClick={() => sheet(<PetForm pet={pet} />)} />
        <Row icon="users" title="Доступ к питомцу" onClick={() => sheet(<Access pet={pet} />)} />
        <Row icon="share" title="Экспортировать данные" onClick={() => sheet(<Export pet={pet} />)} />
        <Row icon="archive" title="Архивировать профиль" onClick={() => sheet(
          <Confirm title={`Архивировать ${pet.name}?`} text="Профиль уйдёт из списка и с главной, дела перестанут показываться. Вся история сохранится, вернуть можно из архива." ok="Архивировать"
            onOk={() => { mut(d => { d.pets.find(x => x.id === pet.id)!.archived = true; }); back(); toast('Профиль в архиве'); }} />
        )} />
        <Row icon="trash" tone="danger" title="Удалить профиль" onClick={() => sheet(<DeletePet pet={pet} />)} />
      </div>
      <button className="btn ghost wide" onClick={close}>Отмена</button>
    </Sheet>
  );
}

function DeletePet({ pet }: { pet: Pet }) {
  const { s, mut, back, toast } = useApp();
  const n = {
    r: s.records.filter(r => r.petId === pet.id).length,
    d: s.docs.filter(d => d.petId === pet.id).length,
    m: s.memories.filter(m => m.petIds.includes(pet.id)).length,
    shared: s.memories.filter(m => m.petIds.includes(pet.id) && m.petIds.length > 1).length,
  };
  return (
    <Confirm title={`Удалить ${pet.name}?`} danger ok="Удалить навсегда"
      text={<>
        <p>Удалятся профиль, {n.r} {plural(n.r, ['запись', 'записи', 'записей'])} о здоровье, {n.d} {plural(n.d, ['документ', 'документа', 'документов'])} и личные воспоминания. Отменить нельзя.</p>
        {n.shared > 0 && <p>Общие воспоминания с другими питомцами ({n.shared}) останутся у них.</p>}
        <p>Если хочешь сохранить историю — лучше архивировать.</p>
      </>}
      onOk={() => {
        mut(d => {
          d.pets = d.pets.filter(p => p.id !== pet.id);
          d.records = d.records.filter(r => r.petId !== pet.id);
          d.docs = d.docs.filter(x => x.petId !== pet.id);
          d.memories = d.memories.map(m => ({ ...m, petIds: m.petIds.filter(i => i !== pet.id) })).filter(m => m.petIds.length);
          d.tasks = d.tasks.map(t => ({ ...t, petIds: t.petIds.filter(i => i !== pet.id) })).filter(t => t.petIds.length);
        });
        back(); toast('Профиль удалён');
      }} />
  );
}

function Access({ pet }: { pet: Pet }) {
  const { s, close } = useApp();
  return (
    <Sheet title="Доступ к питомцу">
      <div className="card list flat">
        <Row icon={<span className="me small">{(s.user.name || '?')[0]}</span>} title={s.user.name || 'Вы'} sub="Организатор · полный доступ" right={<span />} />
      </div>
      <div className="card info">
        <b>Совместный уход — следующий шаг</b>
        <p>Здесь можно будет пригласить члена семьи или ситтера, выбрать, что ему видно, и задать срок доступа для временного помощника. Тот же механизм использует режим «Мы уезжаем».</p>
      </div>
      <button className="btn soft wide" disabled><Icon n="plus" s={20} />Пригласить — скоро</button>
      <p className="note">Сейчас данные {pet.name} видишь только ты.</p>
      <button className="btn ghost wide" onClick={close}>Понятно</button>
    </Sheet>
  );
}

export function petSummary(s: State, p: Pet, parts: Set<string>, from?: string) {
  const L: string[] = [];
  L.push(`${p.name} — ${[speciesText(p), sexText(p) !== 'Пол не указан' && sexText(p).toLowerCase(), p.breed, ageText(p)].filter(Boolean).join(', ')}`);
  if (p.birthDate) L.push(`Дата рождения: ${fmtDate(p.birthDate)}`);
  {
    const nr = s.records.filter(r => r.petId === p.id && r.type === 'neuter').sort((a, b) => b.date.localeCompare(a.date))[0];
    const nt = neuterText(p);
    L.push(`${p.sex === 'm' ? 'Кастрация' : 'Стерилизация'}: ${nt || (nr ? 'да' : 'не указано')}${nr ? `, ${fmtDate(nr.date)}` : ''}`);
    const w = s.records.filter(r => r.petId === p.id && r.type === 'weight').sort((a, b) => b.date.localeCompare(a.date))[0];
    if (w) L.push(`Вес: ${w.f.value} кг (${fmtDate(w.date)})`);
    if (p.about.important) L.push(`Важно: ${p.about.important}`);
  }
  if (parts.has('about')) {
    const a = p.about;
    const map: [keyof AboutT, string][] = [['character', 'Характер'], ['habits', 'Привычки'], ['fears', 'Страхи и реакции'], ['care', 'Особенности ухода'], ['important', 'Важное']];
    const rows = map.filter(([k]) => a[k]).map(([k, l]) => `${l}: ${a[k]}`);
    if (rows.length) { L.push('', 'О ПИТОМЦЕ', ...rows); }
  }
  const recs = s.records.filter(r => r.petId === p.id && (!from || r.date >= from || isActiveRx(r))).sort((a, b) => b.date.localeCompare(a.date));
  const types = ['rx', 'visit', 'vaccine', 'treatment', 'test', 'weight', 'obs', 'illness', 'dental', 'neuter', 'repro'] as const;
  for (const t of types) {
    if (!parts.has(t) && !(parts.has('health') )) continue;
    const list = recs.filter(r => r.type === t);
    if (!list.length) continue;
    L.push('', RT[t].short.toUpperCase());
    for (const r of list) {
      const f = r.f;
      const extra =
        t === 'weight' ? `${f.value} кг` :
        t === 'obs' ? obsSummary(r) + (f.note ? `. ${f.note}` : '') :
        t === 'rx' ? [f.dose && `дозировка: ${f.dose}`, f.times && `время: ${f.times}`, f.start && `с ${fmtDate(f.start)}`, f.end && `по ${fmtDate(f.end)}`, f.doctor && `врач: ${f.doctor}`].filter(Boolean).join(', ') :
        t === 'visit' ? [f.clinic, f.doctor, f.reason, f.result].filter(Boolean).join('. ') :
        t === 'test' ? [f.result, f.comment].filter(Boolean).join('. ') :
        [f.drug || f.product, f.against && `от: ${f.against}`, f.vet, f.comment].filter(Boolean).join(', ');
      L.push(`• ${fmtDate(r.date)} — ${t === 'weight' || t === 'obs' ? '' : recordTitle(r) + (extra ? ': ' : '')}${extra}`.replace(' — : ', ' — '));
    }
  }
  if (parts.has('docs')) {
    const docs = s.docs.filter(d => d.petId === p.id);
    if (docs.length) {
      L.push('', 'ДОКУМЕНТЫ');
      for (const d of docs) L.push(`• ${d.title} (${DOC_CAT[d.category]})${d.chip ? `, чип ${d.chip}` : ''}${d.expiry ? `, действует до ${fmtDate(d.expiry)}` : ''}`);
    }
  }
  if (parts.has('diary')) {
    const m = s.memories.filter(x => x.petIds.includes(p.id)).sort((a, b) => b.date.localeCompare(a.date));
    if (m.length) { L.push('', 'ДНЕВНИК'); for (const x of m) L.push(`• ${fmtDate(x.date)} — ${x.text}`); }
  }
  return L.join('\n');
}

function Export({ pet }: { pet: Pet }) {
  const { s, toast } = useApp();
  const [parts, setParts] = useState(new Set(['about', 'health', 'docs']));
  const opts: [string, string][] = [['about', 'Сведения о питомце'], ['health', 'История здоровья'], ['docs', 'Список документов'], ['diary', 'Дневник']];
  const text = petSummary(s, pet, parts);
  return (
    <Sheet title="Экспорт данных">
      <div className="checks">
        {opts.map(([k, l]) => (
          <label key={k} className="check-row"><input type="checkbox" checked={parts.has(k)} onChange={() => { const n = new Set(parts); n.has(k) ? n.delete(k) : n.add(k); setParts(n); }} />{l}</label>
        ))}
      </div>
      <pre className="preview">{text}</pre>
      <button className="btn primary wide" onClick={async () => toast(await copyText(text) ? 'Скопировано' : 'Не удалось скопировать')}><Icon n="copy" s={20} />Скопировать текст</button>
      <p className="note">Файлы документов в текст не попадают. Выгрузка в PDF и файлы — позже, формат ещё выбираем.</p>
    </Sheet>
  );
}

/* ---------- О питомце ---------- */
const ABOUT: { k: keyof AboutT; t: string; hint: string; ph: string }[] = [
  { k: 'story', t: 'В семье', hint: 'Как появился', ph: 'Как вы познакомились' },
  { k: 'character', t: 'Характер', hint: 'Общительность, осторожность, активность', ph: 'Любопытная, осторожна с незнакомыми' },
  { k: 'habits', t: 'Привычки', hint: 'Игры, места отдыха, что нравится', ph: 'Любит спать у окна' },
  { k: 'fears', t: 'Страхи и реакции', hint: 'Люди, животные, звуки, ситуации', ph: 'Боится пылесоса' },
  { k: 'care', t: 'Особенности ухода', hint: 'Переноска, когти, как успокоить', ph: 'В переноску положить любимый плед' },
  { k: 'important', t: 'Важное', hint: 'Аллергии и всё, что нужно знать помощнику', ph: 'Нельзя курицу' },
];

export function AboutScreen({ id }: { id: string }) {
  const { s, sheet } = useApp();
  const p = s.pets.find(x => x.id === id);
  if (!p) return null;
  const filled = ABOUT.filter(a => p.about[a.k]);
  const empty = ABOUT.filter(a => !p.about[a.k]);
  return (
    <div className="screen">
      <Top backLabel={p.name} />
      <header className="page-head with-art"><PetArt pet={p} size={52} /><h1>О питомце</h1></header>
      <div className="card info-block">
        <div className="ib-head"><b>Основное</b><button className="icon-btn" onClick={() => sheet(<PetForm pet={p} />)} aria-label="Изменить основное"><Icon n="edit" s={18} /></button></div>
        <p>{[speciesText(p), sexText(p) !== 'Пол не указан' && sexText(p), p.breed, p.color].filter(Boolean).join(' · ')}</p>
        {ageText(p) && <p>Возраст: {ageText(p)}{p.birthDate && `, родилась ${fmtDate(p.birthDate)}`.replace('родилась', p.sex === 'm' ? 'родился' : 'родилась')}</p>}
        {p.familyDate && <p>В семье с {fmtDate(p.familyDate)}</p>}
        {neuterText(p) && <p>{neuterText(p)[0].toUpperCase() + neuterText(p).slice(1)}</p>}
      </div>
      {filled.map(a => (
        <div key={a.k} className="card info-block">
          <div className="ib-head"><b>{a.t}</b><button className="icon-btn" onClick={() => sheet(<AboutEdit pet={p} k={a.k} />)} aria-label={`Изменить: ${a.t}`}><Icon n="edit" s={18} /></button></div>
          <p>{p.about[a.k]}</p>
        </div>
      ))}
      {empty.length > 0 && (
        <button className="btn soft wide" onClick={() => sheet(
          <Sheet title="Добавить сведения">
            <div className="card list flat">{empty.map(a => <Row key={a.k} title={a.t} sub={a.hint} onClick={() => sheet(<AboutEdit pet={p} k={a.k} />)} />)}</div>
          </Sheet>
        )}><Icon n="plus" s={20} />Добавить сведения</button>
      )}
      <p className="note">Эти сведения потом станут основой инструкции для ситтера — перед отправкой ты её проверишь.</p>
    </div>
  );
}

function AboutEdit({ pet, k }: { pet: Pet; k: keyof AboutT }) {
  const { mut, close, toast } = useApp();
  const a = ABOUT.find(x => x.k === k)!;
  const [v, setV] = useState(pet.about[k] || '');
  return (
    <Sheet title={a.t}>
      <Field label={a.hint}><textarea rows={4} value={v} onChange={e => setV(e.target.value)} placeholder={a.ph} /></Field>
      <button className="btn primary wide" onClick={() => { mut(d => { d.pets.find(x => x.id === pet.id)!.about[k] = v.trim() || undefined; }); toast('Сохранено'); close(); }}>Сохранить</button>
      {pet.about[k] && <button className="btn ghost wide danger-text" onClick={() => { mut(d => { delete d.pets.find(x => x.id === pet.id)!.about[k]; }); close(); }}>Очистить</button>}
    </Sheet>
  );
}

export { recordSub };
