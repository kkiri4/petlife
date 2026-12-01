import type { Pet, Task, State, HealthRecord, RecordType, DocCategory, Done, Supply, ExpCat, SupplyCat, Role } from './types';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
export const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

const fmtDM = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
const fmtDMY = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
export const fmtDate = (s?: string) => {
  if (!s) return '';
  const d = parse(s);
  return d.getFullYear() === new Date().getFullYear() ? fmtDM.format(d) : fmtDMY.format(d).replace(' г.', '');
};
export const fmtRel = (s: string) => {
  const n = daysBetween(today(), s);
  if (n === 0) return 'сегодня';
  if (n === 1) return 'завтра';
  if (n === -1) return 'вчера';
  if (n > 1 && n < 7) return `через ${n} ${plural(n, ['день', 'дня', 'дней'])}`;
  return fmtDate(s);
};

export function plural(n: number, f: [string, string, string]) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return f[2];
  if (b > 1 && b < 5) return f[1];
  if (b === 1) return f[0];
  return f[2];
}

export function ageText(p: Pet) {
  if (p.birthDate) {
    const b = parse(p.birthDate), t = new Date();
    let months = (t.getFullYear() - b.getFullYear()) * 12 + t.getMonth() - b.getMonth();
    if (t.getDate() < b.getDate()) months--;
    if (months < 0) return '';
    if (months < 12) return `${months} ${plural(months, ['месяц', 'месяца', 'месяцев'])}`;
    const y = Math.floor(months / 12);
    return `${y} ${plural(y, ['год', 'года', 'лет'])}`;
  }
  if (p.ageYears != null && p.ageYears > 0) return `около ${p.ageYears} ${plural(p.ageYears, ['года', 'лет', 'лет'])}`;
  return '';
}

export const speciesText = (p: Pet) =>
  p.species === 'cat' ? (p.sex === 'm' ? 'Кот' : 'Кошка') : 'Собака';
export const sexText = (p: Pet) =>
  p.sex === 'u' ? 'Пол не указан' : p.species === 'cat'
    ? (p.sex === 'f' ? 'Девочка' : 'Мальчик')
    : (p.sex === 'f' ? 'Девочка' : 'Мальчик');

export const occursOn = (t: Task, d: string) => {
  if (t.repeat === 'once') return t.date === d;
  if (d < t.date) return false;
  if (t.endDate && d > t.endDate) return false;
  if (t.repeat === 'weekly') return parse(t.date).getDay() === parse(d).getDay();
  return true;
};

export const petNames = (s: State, ids: string[]) => {
  const names = ids.map(id => s.pets.find(p => p.id === id)?.name).filter(Boolean) as string[];
  if (names.length <= 1) return names.join('');
  return names.slice(0, -1).join(', ') + ' и ' + names[names.length - 1];
};

export const RT: Record<RecordType, { name: string; short: string; icon: string }> = {
  visit: { name: 'Приём у ветеринара', short: 'Приёмы', icon: 'steth' },
  vaccine: { name: 'Прививка', short: 'Прививки', icon: 'syringe' },
  treatment: { name: 'Обработка', short: 'Обработки', icon: 'shield' },
  test: { name: 'Анализ или обследование', short: 'Анализы', icon: 'flask' },
  rx: { name: 'Назначение врача', short: 'Назначения', icon: 'rx' },
  weight: { name: 'Вес', short: 'Вес', icon: 'scale' },
  obs: { name: 'Наблюдение', short: 'Наблюдения', icon: 'eye' },
  illness: { name: 'Заболевание или операция', short: 'Заболевания', icon: 'band' },
  dental: { name: 'Стоматология', short: 'Стоматология', icon: 'tooth' },
  neuter: { name: 'Стерилизация или кастрация', short: 'Стерилизация', icon: 'band' },
  repro: { name: 'Репродуктивное здоровье', short: 'Репродуктивное', icon: 'heart' },
};

export const recordTitle = (r: HealthRecord) => {
  const f = r.f;
  switch (r.type) {
    case 'visit': return f.reason ? `Приём: ${f.reason}` : 'Приём у ветеринара';
    case 'vaccine': return f.name ? `Прививка: ${f.name}` : 'Прививка';
    case 'treatment': return f.against ? `Обработка от: ${f.against}` : (f.product ? `Обработка: ${f.product}` : 'Обработка');
    case 'test': return f.name || 'Анализ';
    case 'rx': return f.drug ? `Назначение: ${f.drug}` : 'Назначение врача';
    case 'weight': return 'Взвешивание';
    case 'obs': return 'Наблюдение';
    case 'illness': return f.title || 'Заболевание или операция';
    default: return f.title || RT[r.type].name;
  }
};

export const recordSub = (r: HealthRecord) => {
  const f = r.f;
  const d = fmtDate(r.date);
  switch (r.type) {
    case 'weight': return `${d} · ${f.value} кг`;
    case 'visit': return [d, f.clinic].filter(Boolean).join(' · ');
    case 'rx': return [f.start && `с ${fmtDate(f.start)}`, f.end && `по ${fmtDate(f.end)}`].filter(Boolean).join(' ') || d;
    case 'obs': return [d, obsSummary(r)].filter(Boolean).join(' · ');
    default: return d;
  }
};

export const OBS_KEYS: { k: string; label: string; opts: string[] }[] = [
  { k: 'appetite', label: 'Аппетит', opts: ['Обычный', 'Снижен', 'Повышен'] },
  { k: 'activity', label: 'Активность', opts: ['Обычная', 'Снижена', 'Повышена'] },
  { k: 'sleep', label: 'Сон', opts: ['Обычный', 'Больше', 'Меньше'] },
  { k: 'stool', label: 'Стул', opts: ['Норма', 'Изменения'] },
  { k: 'urine', label: 'Мочеиспускание', opts: ['Норма', 'Изменения'] },
  { k: 'behavior', label: 'Поведение', opts: ['Обычное', 'Изменилось'] },
];
const NORMAL = new Set(['Обычный', 'Обычная', 'Норма', 'Обычное']);
export const obsSummary = (r: HealthRecord) => {
  const changed = OBS_KEYS.filter(o => r.f[o.k] && !NORMAL.has(r.f[o.k])).map(o => `${o.label.toLowerCase()}: ${r.f[o.k].toLowerCase()}`);
  if (r.f.symptoms) changed.push(r.f.symptoms);
  return changed.length ? changed.join(', ') : 'без изменений';
};

export const neuterText = (p: Pet) => p.neutered === 'yes' ? (p.sex === 'm' ? 'кастрирован' : p.sex === 'f' ? 'стерилизована' : 'да') : p.neutered === 'no' ? (p.sex === 'm' ? 'не кастрирован' : p.sex === 'f' ? 'не стерилизована' : 'нет') : '';

export const isActiveRx = (r: HealthRecord) => r.type === 'rx' && (!r.f.end || r.f.end >= today());

export const DOC_CAT: Record<DocCategory, string> = {
  passport: 'Ветпаспорт',
  chip: 'Чип и регистрация',
  vaccination: 'Вакцинация',
  tests: 'Анализы и заключения',
  insurance: 'Страховка',
  travel: 'Для поездок',
  other: 'Другое',
};

export const readFile = (f: File) => new Promise<string>((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result));
  r.onerror = () => rej(r.error);
  r.readAsDataURL(f);
});

/** Сжимает фото, чтобы оно поместилось в хранилище браузера */
export const compressImage = (f: File, max = 900, q = 0.8) => new Promise<string>((res, rej) => {
  const url = URL.createObjectURL(f);
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    res(c.toDataURL('image/jpeg', q));
  };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Не удалось открыть изображение')); };
  img.src = url;
});

export const dataUrlToBlobUrl = (data: string) => {
  const [head, body] = data.split(',');
  const mime = head.match(/data:(.*?);/)?.[1] || 'application/octet-stream';
  const bin = atob(body);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([arr], { type: mime }));
};

export async function copyText(t: string) {
  try { await navigator.clipboard.writeText(t); return true; }
  catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = t; document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch { return false; }
  }
}

/* ---------- Уход ---------- */

export const doneOf = (s: State, k: string): Done | null => {
  const v = s.done[k];
  if (!v) return null;
  return typeof v === 'string' ? { t: v, by: 'me' } : v;
};
export const personName = (s: State, id?: string) => {
  if (!id) return '';
  if (id === 'me') return s.user.name || 'Вы';
  return s.people.find(p => p.id === id)?.name || 'Помощник';
};
export const ROLE: Record<Role, string> = { owner: 'Организатор', family: 'Член семьи', sitter: 'Ситтер', vet: 'Ветеринар' };

export const supplyLeft = (x: Supply) => Math.max(0, x.left - x.daily * Math.max(0, daysBetween(x.leftAt, today())));
export const supplyDays = (x: Supply) => x.daily > 0 ? Math.floor(supplyLeft(x) / x.daily) : Infinity;
export const supplyLow = (x: Supply) => supplyDays(x) <= x.alertDays;
export const num = (n: number, d = 2) => String(+n.toFixed(d)).replace('.', ',');
export const SUP_CAT: Record<SupplyCat, string> = { food: 'Корм', litter: 'Наполнитель', meds: 'Лекарства', treats: 'Лакомства', other: 'Другое' };

export const EXP_CAT: Record<ExpCat, { name: string; icon: string; color: string }> = {
  food: { name: 'Корм', icon: 'bowl', color: '#5f7d55' },
  litter: { name: 'Наполнитель и гигиена', icon: 'sparkle', color: '#a7b98a' },
  vet: { name: 'Ветеринария', icon: 'steth', color: '#c98b8e' },
  meds: { name: 'Лекарства', icon: 'rx', color: '#e3b3b5' },
  grooming: { name: 'Груминг', icon: 'star', color: '#d9a55b' },
  toys: { name: 'Игрушки и амуниция', icon: 'paw', color: '#8fa9c9' },
  services: { name: 'Услуги и страховка', icon: 'users', color: '#9a8fbf' },
  other: { name: 'Другое', icon: 'dots', color: '#b9ae97' },
};
export const money = (n: number, cur: string) => `${Math.round(n).toLocaleString('ru-RU')} ${cur}`;
const fmtMonth = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' });
export const monthName = (ym: string) => { const s = fmtMonth.format(parse(ym + '-01')).replace(' г.', ''); return s[0].toUpperCase() + s.slice(1); };
const WD = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
export const weekday = (d: string) => WD[parse(d).getDay()];
export const weekStart = (d: string) => { const g = parse(d).getDay(); return addDays(d, -((g + 6) % 7)); };
