import { useState } from 'react';
import type { Pet, QrSettings } from './types';
import { Icon, PetArt, Sheet, Field, Toggle, Top, useApp } from './ui';
import { fmtDate, today, copyText } from './util';

declare global { interface Window { qrcode?: (t: number, e: string) => { addData: (s: string) => void; make: () => void; getModuleCount: () => number; isDark: (r: number, c: number) => boolean } } }

const g = (p: Pet, f: string, m: string) => p.sex === 'm' ? m : f;

export const petLink = (p: Pet) => `https://petlife.example/p/${p.id}`;

function QrSvg({ text }: { text: string }) {
  if (!window.qrcode) return <div className="qr-fallback"><Icon n="qr" s={56} /><small>QR-код появится при подключении к сети</small></div>;
  const q = window.qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c},${r}h1v1h-1z`;
  return <svg className="qr-svg" viewBox={`-2 -2 ${n + 4} ${n + 4}`} shapeRendering="crispEdges" role="img" aria-label="QR-код"><rect x={-2} y={-2} width={n + 4} height={n + 4} fill="#fff" /><path d={d} fill="#1d2a22" /></svg>;
}

export function QrScreen({ id }: { id: string }) {
  const { s, mut, sheet, push, toast } = useApp();
  const p = s.pets.find(x => x.id === id);
  if (!p) return null;
  const q = p.qr;
  const setQ = (x: Partial<QrSettings>) => mut(d => { Object.assign(d.pets.find(y => y.id === id)!.qr, x); });
  return (
    <div className="screen">
      <Top backLabel={p.name} />
      <header className="page-head with-art">
        <PetArt pet={p} size={52} />
        <div><h1>QR-адресник</h1>
          <button className={'status' + (q.active ? ' on' : '')} onClick={() => { setQ({ active: !q.active }); toast(q.active ? 'Адресник отключён' : 'Адресник активен'); }}>
            <Icon n={q.active ? 'check' : 'x'} s={14} />{q.active ? 'Адресник активен' : 'Отключён — нажми, чтобы включить'}
          </button>
        </div>
      </header>

      {q.lost && (
        <div className="card lost-banner">
          <b><Icon n="pin" s={18} /> {p.name} {g(p, 'потерялась', 'потерялся')}</b>
          <small>С {fmtDate(q.lost.date)}{q.lost.area && ` · ${q.lost.area}`}</small>
          <p>Нашедший увидит баннер на странице и сможет написать тебе и поделиться местом.</p>
          <button className="btn primary wide" onClick={() => { setQ({ lost: null }); toast(`Ура, рады, что ${p.name} дома`); }}>{p.name} {g(p, 'нашлась', 'нашёлся')} — выключить режим</button>
        </div>
      )}

      <div className={'qr-stamp' + (q.active ? '' : ' off')}>
        <QrSvg text={petLink(p)} />
        {!q.active && <span className="qr-off">Отключён</span>}
      </div>
      <p className="note center">Демо-ссылка: адресник ещё не работает в реальности</p>

      <button className="btn primary wide" onClick={() => push({ n: 'public', id })}><Icon n="eye" s={20} />Посмотреть страницу</button>
      <div className="row-btns">
        <button className="btn outline" onClick={async () => toast(await copyText(petLink(p)) ? 'Ссылка скопирована' : 'Не удалось скопировать')}><Icon n="link" s={18} />Ссылка</button>
        <button className="btn outline" onClick={() => sheet(
          <Sheet title="Скачать QR"><p className="muted-text">Скачивание PNG для гравировки или печати появится в версии для Telegram. В этом прототипе браузер не даёт скачивать файлы.</p></Sheet>
        )}><Icon n="share" s={18} />Скачать</button>
      </div>
      <div className="card list">
        <button className="row" onClick={() => sheet(<QrSettingsSheet pet={p} />)}>
          <span className="row-ic"><Icon n="eye" /></span>
          <span className="row-main"><b>Что видно нашедшему</b><small>Документы, адрес и здоровье скрыты</small></span>
          <Icon n="chev" s={18} className="row-chev" />
        </button>
      </div>
      {!q.lost && <button className="btn alert wide" onClick={() => sheet(<LostForm pet={p} />)}><Icon n="pin" s={20} />Питомец потерялся</button>}
    </div>
  );
}

function QrSettingsSheet({ pet }: { pet: Pet }) {
  const { mut, close, toast } = useApp();
  const [q, setQ] = useState<QrSettings>(pet.qr);
  return (
    <Sheet title="Что видно нашедшему">
      <Toggle on={q.showPhoto} onChange={v => setQ({ ...q, showPhoto: v })} label="Фото" />
      <Field label="Короткая инструкция"><textarea rows={3} value={q.instruction} onChange={e => setQ({ ...q, instruction: e.target.value })} placeholder="Я домашний, пожалуйста, напишите хозяину" /></Field>
      <Toggle on={q.showFeatures} onChange={v => setQ({ ...q, showFeatures: v })} label="Особенности" sub="Например, страхи или аллергия — только то, что поможет нашедшему" />
      {q.showFeatures && <Field label="Что показать"><input value={q.features} onChange={e => setQ({ ...q, features: e.target.value })} placeholder="Боится громких звуков" /></Field>}
      <div className="card info small">
        <b>Никогда не показывается:</b> номер телефона, домашний адрес, документы, история здоровья. Связь — через кнопку «Написать владельцу»; как именно она будет работать, ещё выбираем.
      </div>
      <button className="btn primary wide" onClick={() => { mut(d => { d.pets.find(x => x.id === pet.id)!.qr = q; }); toast('Сохранено'); close(); }}>Сохранить</button>
    </Sheet>
  );
}

function LostForm({ pet }: { pet: Pet }) {
  const { mut, close, toast } = useApp();
  const [l, setL] = useState({ date: today(), area: '', comment: '' });
  return (
    <Sheet title={`${pet.name} ${g(pet, 'потерялась', 'потерялся')}?`}>
      <p className="muted-text">На странице адресника появится заметный баннер. Точный адрес не публикуется — только примерный район.</p>
      <Field label="Когда"><input type="date" max={today()} value={l.date} onChange={e => setL({ ...l, date: e.target.value })} /></Field>
      <Field label="Примерный район"><input value={l.area} onChange={e => setL({ ...l, area: e.target.value })} placeholder="Рядом с парком у реки" /></Field>
      <Field label="Комментарий для нашедшего"><textarea rows={3} value={l.comment} onChange={e => setL({ ...l, comment: e.target.value })} placeholder="Не пытайтесь ловить, напишите мне" /></Field>
      <button className="btn alert wide" onClick={() => { mut(d => { const q = d.pets.find(x => x.id === pet.id)!.qr; q.lost = l; q.active = true; }); toast('Режим пропажи включён'); close(); }}>Включить режим пропажи</button>
    </Sheet>
  );
}

export function PublicPage({ id }: { id: string }) {
  const { s, sheet } = useApp();
  const p = s.pets.find(x => x.id === id);
  if (!p) return null;
  const q = p.qr;
  const demo = (t: string) => sheet(<Sheet title={t}><p className="muted-text">Это предпросмотр. В рабочей версии сообщение придёт владельцу в Telegram, а номер телефона останется скрытым.</p></Sheet>);
  return (
    <div className="screen public">
      <Top backLabel="Адресник" />
      <p className="note center">Так страницу видит человек, который отсканировал QR</p>
      {!q.active ? (
        <div className="card info"><b>Адресник отключён</b><p>Нашедший увидит только сообщение, что страница неактивна.</p></div>
      ) : (<>
        {q.lost && <div className="lost-strip"><Icon n="pin" s={18} />Меня ищут! {g(p, 'Потерялась', 'Потерялся')} {fmtDate(q.lost.date)}{q.lost.area && ` · ${q.lost.area}`}</div>}
        <div className="pub-card">
          <div className="gingham" />
          {q.showPhoto && <PetArt pet={p} size={150} frame="stamp" />}
          <h1>Меня зовут {p.name}</h1>
          {q.instruction && <p className="pub-instr">{q.instruction}</p>}
          {q.showFeatures && q.features && <div className="pub-feat"><small>Важно знать</small>{q.features}</div>}
          {q.lost?.comment && <div className="pub-feat alert"><small>От хозяина</small>{q.lost.comment}</div>}
          <button className="btn primary wide" onClick={() => demo('Написать владельцу')}><Icon n="chat" s={20} />Написать владельцу</button>
          {q.lost && <button className="btn outline wide" onClick={() => demo('Поделиться местом')}><Icon n="pin" s={20} />Поделиться, где я</button>}
          <p className="note center">Местоположение отправляется только если вы сами нажмёте кнопку</p>
        </div>
      </>)}
    </div>
  );
}
