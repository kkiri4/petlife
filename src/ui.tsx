import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Pet, State } from './types';
import { compressImage } from './util';

/* ---------- Контекст приложения ---------- */
export type Route =
  | { n: 'home' } | { n: 'pets' } | { n: 'care' } | { n: 'market' } | { n: 'world' }
  | { n: 'pet'; id: string } | { n: 'about'; id: string } | { n: 'health'; id: string }
  | { n: 'record'; id: string } | { n: 'docs'; id: string } | { n: 'doc'; id: string }
  | { n: 'diary'; id: string } | { n: 'memory'; id: string } | { n: 'qr'; id: string }
  | { n: 'public'; id: string }
  | { n: 'food' } | { n: 'supplies' } | { n: 'money' } | { n: 'people' } | { n: 'away' } | { n: 'travel' }
  | { n: 'travelPlan'; id: string } | { n: 'countries' } | { n: 'country'; id: string } | { n: 'carriers' } | { n: 'tickets' };

export interface Ctx {
  s: State;
  mut: (fn: (d: State) => void) => void;
  push: (r: Route) => void;
  back: () => void;
  reset: (r: Route) => void;
  sheet: (node: ReactNode) => void;
  close: () => void;
  toast: (t: string) => void;
  haptic: (k?: 'light' | 'success' | 'warning') => void;
}
export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

/* ---------- Иконки (линейные, в духе референса) ---------- */
const P: Record<string, ReactNode> = {
  home: <><path d="M4 11.5 12 5l8 6.5" /><path d="M6 10v9h12v-9" /><path d="M10 19v-5h4v5" /></>,
  paw: <><ellipse cx="12" cy="16" rx="4.2" ry="3.4" /><circle cx="6.3" cy="11" r="1.9" /><circle cx="17.7" cy="11" r="1.9" /><circle cx="9.4" cy="6.8" r="1.9" /><circle cx="14.6" cy="6.8" r="1.9" /></>,
  cal: <><rect x="4" y="5.5" width="16" height="14.5" rx="3" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>,
  bag: <><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></>,
  globe: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  back: <path d="M14.5 5.5 8 12l6.5 6.5" />,
  chev: <path d="m9.5 6 6 6-6 6" />,
  dots: <><circle cx="5.5" cy="12" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /><circle cx="18.5" cy="12" r="1.3" fill="currentColor" /></>,
  check: <path d="m5.5 12.5 4 4 9-9.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  qr: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" /></>,
  cat: <><path d="M5 9 6 3.8l4 3.2h4l4-3.2L19 9v5.5a7 7 0 0 1-14 0V9Z" /><path d="M9.5 12.5v.5M14.5 12.5v.5M11 15.5h2l-1 1-1-1Z" /></>,
  heart: <><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" /><path d="M6.5 12.5h3l1.5-2.5 2 5 1.5-2.5h3" /></>,
  doc: <><path d="M7 3.5h7l4 4v13H7z" /><path d="M14 3.5v4h4M9.5 12h6M9.5 15.5h6" /></>,
  photo: <><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><circle cx="9" cy="10" r="1.7" /><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5" /></>,
  steth: <><path d="M6 4v5a4 4 0 0 0 8 0V4" /><path d="M10 13v2a4.5 4.5 0 0 0 9 0v-2" /><circle cx="19" cy="11" r="2" /></>,
  syringe: <><path d="m14 4 6 6M16.5 6.5 7 16l-2.5.5L5 14l9.5-9.5M9 10l2 2M11.5 7.5l2 2M5 19l2-2" /></>,
  shield: <path d="M12 3.5 19 6v6c0 4.5-3 7.5-7 8.5-4-1-7-4-7-8.5V6l7-2.5Z" />,
  flask: <><path d="M9.5 3.5h5M10.5 3.5v6L5.5 18a1.8 1.8 0 0 0 1.6 2.5h9.8a1.8 1.8 0 0 0 1.6-2.5l-5-8.5v-6" /><path d="M8 15h8" /></>,
  rx: <><rect x="4" y="9" width="16" height="7" rx="3.5" transform="rotate(-35 12 12.5)" /><path d="m10 9.5 4 5.5" /></>,
  scale: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M8.5 9.5a5 5 0 0 1 7 0L13 12" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" /></>,
  band: <><rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)" /><path d="M10.5 10.5h.01M13.5 13.5h.01M13.5 10.5h.01M10.5 13.5h.01" /></>,
  tooth: <path d="M7 4c2 0 3 1 5 1s3-1 5-1c2.5 0 3 3 2.5 5.5-.4 2-1.5 3.5-2 6-.4 2-.7 4.5-2 4.5-1.5 0-1.5-5-3.5-5s-2 5-3.5 5c-1.3 0-1.6-2.5-2-4.5-.5-2.5-1.6-4-2-6C4 7 4.5 4 7 4Z" />,
  edit: <><path d="M4.5 19.5 5.5 15 15.5 5l3.5 3.5-10 10-4.5 1Z" /><path d="m13.5 7 3.5 3.5" /></>,
  users: <><circle cx="9" cy="8.5" r="3.3" /><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><circle cx="16.5" cy="9.5" r="2.6" /><path d="M16 14c2.4 0 4 1.5 4.5 4" /></>,
  share: <><path d="M12 15V4M8 7.5 12 3.5l4 4" /><path d="M6 11v8.5h12V11" /></>,
  archive: <><rect x="3.5" y="4.5" width="17" height="4.5" rx="1" /><path d="M5 9v10.5h14V9M10 13h4" /></>,
  trash: <><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" /></>,
  pin: <><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></>,
  link: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  star: <path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6L12 4Z" />,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>,
  bowl: <><path d="M3.5 12h17a8.5 6 0 0 1-17 0Z" /><path d="M8 12c0-2 1.5-3 4-3s4 1 4 3" /></>,
  camera: <><path d="M4 8.5h3l1.5-2.5h7L17 8.5h3V19H4z" /><circle cx="12" cy="13.5" r="3.3" /></>,
  sparkle: <path d="M12 4v4M12 16v4M4 12h4M16 12h4M7 7l2 2M15 15l2 2M17 7l-2 2M9 15l-2 2" />,
  chat: <path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 17.5h-8l-4.5 3v-3H5A1.5 1.5 0 0 1 3.5 16V7A1.5 1.5 0 0 1 5 5.5Z" />,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" /></>,
  file: <><path d="M7 3.5h7l4 4v13H7z" /><path d="M14 3.5v4h4" /></>,
  user: <><circle cx="12" cy="8.5" r="3.8" /><path d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6" /></>,
  plane: <path d="M10.5 3.5 12 2l1.5 1.5L13 8l6.5 4v2L13 12l-.7 5 2.2 1.6v1.7L12 19l-2.5 1.3v-1.7l2.2-1.6-.7-5L4.5 14v-2L11 8Z" />,
};
export function Icon({ n, s = 22, className }: { n: string; s?: number; className?: string }) {
  return (
    <svg className={'ic ' + (className || '')} width={s} height={s} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[n]}
    </svg>
  );
}

/* ---------- Аватар питомца: фото или плоская иллюстрация ---------- */
export function PetArt({ pet, size = 48, frame }: { pet: Pick<Pet, 'species' | 'photo' | 'hue' | 'name'>; size?: number; frame?: 'stamp' | 'round' | 'square' }) {
  const cls = 'pet-art ' + (frame || 'round');
  if (pet.photo) {
    return <span className={cls} style={{ width: size, height: size }}><img src={pet.photo} alt={pet.name} /></span>;
  }
  return (
    <span className={cls} style={{ width: size, height: size, ['--h' as string]: pet.hue }}>
      {pet.species === 'cat' ? <CatSvg /> : <DogSvg />}
    </span>
  );
}

function CatSvg() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" className="art-bg" />
      <circle cx="78" cy="22" r="18" className="art-blob" />
      <path d="M24 46 28 16l20 16h4l20-16 4 30v12c0 20-16 32-26 32S24 78 24 58Z" className="art-fur" />
      <path d="M30 24 33 38l10-6ZM70 24l-3 14-10-6Z" className="art-in" />
      <ellipse cx="39" cy="55" rx="4" ry="5" className="art-eye" />
      <ellipse cx="61" cy="55" rx="4" ry="5" className="art-eye" />
      <path d="M46 66h8l-4 4Z" className="art-nose" />
      <path d="M50 70v3M50 73c-2 3-6 3-8 1M50 73c2 3 6 3 8 1" className="art-line" />
      <path d="M22 64l14-1M22 70l14-3M78 64l-14-1M78 70l-14-3" className="art-line thin" />
    </svg>
  );
}
function DogSvg() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" className="art-bg" />
      <circle cx="20" cy="78" r="20" className="art-blob" />
      <path d="M28 40c0-14 10-22 22-22s22 8 22 22v20c0 16-10 26-22 26S28 76 28 60Z" className="art-fur" />
      <path d="M30 28c-10 2-16 14-14 30 6 2 12-2 14-8ZM70 28c10 2 16 14 14 30-6 2-12-2-14-8Z" className="art-ear" />
      <ellipse cx="50" cy="70" rx="13" ry="10" className="art-in" />
      <ellipse cx="40" cy="50" rx="4" ry="4.5" className="art-eye" />
      <ellipse cx="60" cy="50" rx="4" ry="4.5" className="art-eye" />
      <ellipse cx="50" cy="64" rx="6" ry="4.5" className="art-nose" />
      <path d="M50 68v4M50 72c-3 3-7 3-9 0M50 72c3 3 7 3 9 0" className="art-line" />
      <path d="M46 76c1 5 7 5 8 0Z" className="art-tongue" />
    </svg>
  );
}

/* ---------- Шапка вложенного экрана ---------- */
export function Top({ title, backLabel, right }: { title?: string; backLabel?: string; right?: ReactNode }) {
  const { back } = useApp();
  return (
    <div className="top">
      <button className="top-back" onClick={back} aria-label="Назад">
        <Icon n="back" s={20} /><span>{backLabel || 'Назад'}</span>
      </button>
      <div className="top-title">{title}</div>
      <div className="top-right">{right}</div>
    </div>
  );
}

/* ---------- Нижний лист ---------- */
export function Sheet({ title, children, onClose }: { title?: string; children: ReactNode; onClose?: () => void }) {
  const { close } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') (onClose || close)(); };
    window.addEventListener('keydown', k);
    ref.current?.querySelector<HTMLElement>('input:not([type=file]),textarea,button.btn')?.focus({ preventScroll: true });
    return () => window.removeEventListener('keydown', k);
  }, []);
  return (
    <div className="sheet-wrap" onMouseDown={e => { if (e.target === e.currentTarget) (onClose || close)(); }}>
      <div className="sheet" ref={ref} role="dialog" aria-modal="true" aria-label={title}>
        <div className="grip" />
        {title && <div className="sheet-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose || close} aria-label="Закрыть"><Icon n="x" s={20} /></button></div>}
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

export function Confirm({ title, text, ok, danger, onOk }: { title: string; text: ReactNode; ok: string; danger?: boolean; onOk: () => void }) {
  const { close } = useApp();
  return (
    <Sheet title={title}>
      <div className="muted-text">{text}</div>
      <div className="row-btns">
        <button className="btn ghost" onClick={close}>Отмена</button>
        <button className={'btn ' + (danger ? 'danger' : 'primary')} onClick={() => { onOk(); close(); }}>{ok}</button>
      </div>
    </Sheet>
  );
}

/* ---------- Поля форм ---------- */
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="field"><span className="field-label">{label}</span>{children}{hint && <span className="field-hint">{hint}</span>}</label>;
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map(([v, l]) => (
        <button type="button" key={v} role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label, sub }: { on: boolean; onChange: (v: boolean) => void; label: string; sub?: string }) {
  return (
    <button type="button" className="toggle-row" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span><b>{label}</b>{sub && <small>{sub}</small>}</span>
      <span className={'switch' + (on ? ' on' : '')}><i /></span>
    </button>
  );
}

export function PetPicker({ value, onChange, multi, lock }: { value: string[]; onChange: (v: string[]) => void; multi?: boolean; lock?: string }) {
  const { s } = useApp();
  const pets = s.pets.filter(p => !p.archived);
  if (pets.length <= 1 && !multi) return null;
  return (
    <div className="pet-pick">
      {pets.map(p => {
        const on = value.includes(p.id);
        return (
          <button type="button" key={p.id} className={'chip-pet' + (on ? ' on' : '')} aria-pressed={on}
            onClick={() => {
              if (p.id === lock) return;
              if (!multi) return onChange([p.id]);
              onChange(on ? value.filter(x => x !== p.id) : [...value, p.id]);
            }}>
            <PetArt pet={p} size={28} /> {p.name}{on && multi && <Icon n="check" s={16} />}
          </button>
        );
      })}
    </div>
  );
}

export function PhotoInput({ value, onChange, label = 'Добавить фото', round, crop = true }: { value?: string; onChange: (v?: string) => void; label?: string; round?: boolean; crop?: boolean }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [src, setSrc] = useState<string>();
  const [file, setFile] = useState<File>();
  const done = (v?: string) => { if (src) URL.revokeObjectURL(src); setSrc(undefined); setFile(undefined); if (v) onChange(v); };
  return (
    <div className={'photo-in' + (round ? ' round' : '')}>
      <label className="photo-drop">
        {value ? <img src={value} alt="" /> : <span><Icon n="camera" s={26} /><small>{busy ? 'Загружаю…' : label}</small></span>}
        <input type="file" accept="image/*" onChange={async e => {
          const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
          if (crop) { setFile(f); setSrc(URL.createObjectURL(f)); return; }
          setBusy(true);
          try { onChange(await compressImage(f, round ? 600 : 1000)); } catch { toast('Не получилось открыть фото'); }
          setBusy(false);
        }} />
      </label>
      {value && <button type="button" className="link-btn" onClick={() => onChange(undefined)}>Убрать фото</button>}
      {src && file && <Cropper src={src} round={round} onCancel={() => done()} onDone={done}
        onWhole={async () => { try { done(await compressImage(file, 1000)); } catch { toast('Не получилось открыть фото'); done(); } }} />}
    </div>
  );
}

/** Кадрирование: двигай фото пальцем, масштаб — ползунком */
function Cropper({ src, round, onDone, onCancel, onWhole }: { src: string; round?: boolean; onDone: (v: string) => void; onCancel: () => void; onWhole: () => void }) {
  const [ratio, setRatio] = useState(round ? 1 : 4 / 3);
  const [img, setImg] = useState<HTMLImageElement>();
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  useEffect(() => { const i = new Image(); i.onload = () => setImg(i); i.src = src; }, [src]);
  const W = Math.min(320, window.innerWidth - 48), H = W / ratio;
  const base = img ? Math.max(W / img.width, H / img.height) : 1;
  const sc = base * zoom;
  const iw = img ? img.width * sc : W, ih = img ? img.height * sc : H;
  const clamp = (p: { x: number; y: number }) => ({ x: Math.max(-(iw - W) / 2, Math.min((iw - W) / 2, p.x)), y: Math.max(-(ih - H) / 2, Math.min((ih - H) / 2, p.y)) });
  const cp = clamp(pos);
  const left = W / 2 - iw / 2 + cp.x, top = H / 2 - ih / 2 + cp.y;
  const finish = () => {
    if (!img) return;
    const sw = W / sc, sh = H / sc, sx = -left / sc, sy = -top / sc;
    const out = Math.min(round ? 600 : 1200, sw);
    const c = document.createElement('canvas'); c.width = Math.round(out); c.height = Math.round(out / ratio);
    c.getContext('2d')!.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    onDone(c.toDataURL('image/jpeg', 0.85));
  };
  return (
    <div className="crop-wrap" role="dialog" aria-label="Кадрирование фото">
      <div className="crop-card">
        <b>Выбери кадр</b>
        {!round && <Seg value={String(ratio)} onChange={v => { setRatio(Number(v)); setPos({ x: 0, y: 0 }); }} options={[[String(4 / 3), '4:3'], ['1', '1:1'], [String(3 / 4), '3:4']]} />}
        <div className={'crop-frame' + (round ? ' round' : '')} style={{ width: W, height: H }}
          onPointerDown={e => { (e.target as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, px: cp.x, py: cp.y }; }}
          onPointerMove={e => { const d = drag.current; if (d) setPos({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y }); }}
          onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
          {img && <img src={src} alt="" draggable={false} style={{ width: iw, height: ih, left, top }} />}
        </div>
        <label className="crop-zoom"><span>Масштаб</span><input type="range" min={1} max={3} step={0.01} value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label>
        <small className="muted-text">Перетащи фото, чтобы выбрать кадр</small>
        <div className="row-btns">
          <button type="button" className="btn ghost" onClick={onCancel}>Отмена</button>
          <button type="button" className="btn primary" onClick={finish}>Готово</button>
        </div>
        {!round && <button type="button" className="link-btn small" onClick={onWhole}>Оставить фото целиком</button>}
      </div>
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty-ic"><Icon n={icon} s={28} /></span>
      <b>{title}</b>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Row({ icon, title, sub, onClick, right, tone }: { icon?: ReactNode; title: ReactNode; sub?: ReactNode; onClick?: () => void; right?: ReactNode; tone?: string }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={'row ' + (tone || '')} onClick={onClick} type={onClick ? 'button' : undefined}>
      {icon && <span className="row-ic">{typeof icon === 'string' ? <Icon n={icon} /> : icon}</span>}
      <span className="row-main"><b>{title}</b>{sub && <small>{sub}</small>}</span>
      {right ?? (onClick && <Icon n="chev" s={18} className="row-chev" />)}
    </Tag>
  );
}
