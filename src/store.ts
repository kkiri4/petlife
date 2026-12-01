import { useCallback, useEffect, useRef, useState } from 'react';
import type { State, Pet, QrSettings, Person } from './types';
import { addDays, today, uid } from './util';
import type { Travel, HealthRecord } from './types';

const KEY = 'petlife.v1';

export const emptyQr = (): QrSettings => ({
  active: false, showPhoto: true, instruction: '', showFeatures: false, features: '', lost: null,
});

export function newPet(p: Partial<Pet>): Pet {
  return {
    id: uid(), name: '', species: 'cat', sex: 'u', hue: [18, 30, 42, 350, 205, 265][Math.floor(Math.random() * 6)],
    about: {}, qr: emptyQr(), createdAt: new Date().toISOString(), ...p,
  };
}

export const me = (name: string): Person => ({ id: 'me', name: name || 'Я', role: 'owner', petIds: [], see: { health: true, docs: true, diary: true } });

export function emptyState(name = ''): State {
  return {
    v: 1, user: { name, skin: 'boutique', currency: '₽', actor: 'me' }, pets: [], tasks: [], done: {}, records: [], docs: [], memories: [],
    people: [me(name)], supplies: [], shop: [], expenses: [], trips: [], travels: [],
  };
}

/** Демо-данные раздела «Уход» */
function careDemo(t: string, name: string): Pick<State, 'people' | 'supplies' | 'shop' | 'expenses' | 'trips' | 'travels' | 'done'> & { food: Record<string, Pet['food']>; assign: Record<string, string> } {
  const d = (n: number) => addDays(t, n);
  const ym = t.slice(0, 8);
  const prev = addDays(ym + '01', -1).slice(0, 8);
  return {
    people: [
      me(name),
      { id: 'dima', name: 'Дима', role: 'family', petIds: [], see: { health: true, docs: true, diary: true } },
      { id: 'anya', name: 'Аня', role: 'sitter', petIds: [], until: d(17), pending: true, see: { health: false, docs: false, diary: false } },
      { id: 'vet', name: 'Анна Петрова', role: 'vet', petIds: ['luna'], see: { health: true, docs: true, diary: false } },
    ],
    food: {
      luna: { items: [{ id: 'fi1', kind: 'dry', name: 'Сухой корм для взрослых кошек', amount: '60 г в день' }, { id: 'fi2', kind: 'wet', name: 'Влажный пауч', amount: '1 пауч в день' }, { id: 'fi3', kind: 'treat', name: 'Подушечки для зубов', amount: 'не больше 3 в день' }], feedTimes: ['09:00', '18:30'], water: 'Фонтанчик, менять воду раз в 2 дня', limits: 'Без курицы', transition: null },
      bruno: { items: [{ id: 'fi4', kind: 'dry', name: 'Сухой корм для крупных пород', amount: '350 г в день, на два приёма' }, { id: 'fi5', kind: 'treat', name: 'Сушёное лёгкое', amount: 'после прогулки' }], feedTimes: ['09:00', '18:30'], water: 'Миска всегда полная, брать воду на прогулку', limits: '', transition: null },
    },
    assign: { walk: 'dima', 'rx-task': 'me', brush: 'dima' },
    supplies: [
      { id: 's-cat', name: 'Сухой корм для Луны', cat: 'food', petIds: ['luna'], unit: 'кг', pack: 1.5, daily: 0.06, left: 0.42, leftAt: d(-3), alertDays: 7, price: 1450, where: 'Зоомагазин у дома', fav: true },
      { id: 's-dog', name: 'Корм для Бруно', cat: 'food', petIds: ['bruno'], unit: 'кг', pack: 12, daily: 0.35, left: 7, leftAt: d(-2), alertDays: 7, price: 6900, where: 'Интернет-магазин', fav: true },
      { id: 's-litter', name: 'Наполнитель', cat: 'litter', petIds: ['luna'], unit: 'л', pack: 10, daily: 0.5, left: 6, leftAt: d(-1), alertDays: 5, price: 890 },
      { id: 's-pouch', name: 'Паучи для Луны', cat: 'food', petIds: ['luna'], unit: 'шт', pack: 24, daily: 1, left: 15, leftAt: d(-2), alertDays: 5, price: 1300 },
    ],
    shop: [{ id: 'sh1', text: 'Новая когтеточка', done: false }],
    expenses: [
      { id: 'e1', date: d(-1), amount: 6900, cat: 'food', petIds: ['bruno'], note: 'Корм 12 кг', supplyId: 's-dog', payer: 'dima' },
      { id: 'e2', date: d(-11), amount: 3200, cat: 'vet', petIds: ['luna'], note: 'Осмотр' },
      { id: 'e3', date: d(-11), amount: 1900, cat: 'vet', petIds: ['luna'], note: 'Анализ крови' },
      { id: 'e4', date: d(-10), amount: 1250, cat: 'meds', petIds: ['luna'], note: 'Препарат по назначению' },
      { id: 'e5', date: d(-26), amount: 980, cat: 'meds', petIds: ['bruno'], note: 'Капли от клещей' },
      { id: 'e6', date: d(-6), amount: 890, cat: 'litter', petIds: ['luna'] },
      { id: 'e7', date: d(-15), amount: 1500, cat: 'grooming', petIds: ['bruno'], note: 'Мытьё и вычёсывание', payer: 'dima' },
      { id: 'e8', date: prev + '05', amount: 1450, cat: 'food', petIds: ['luna'] },
      { id: 'e9', date: prev + '12', amount: 650, cat: 'toys', petIds: [], note: 'Мячики и удочка' },
      { id: 'e10', date: ym + '01', amount: 600, cat: 'services', petIds: [], note: 'Страховка', monthly: true },
    ],
    trips: [{
      id: 'trip1', start: d(10), end: d(17), helperId: 'anya', petIds: ['luna', 'bruno'],
      note: 'Ключи у соседки из 12-й квартиры. Бруно гуляет утром и вечером, не отпускать с поводка.',
      contacts: 'Клиника «Лапа» — звонить в рабочие часы\nДима — если что-то срочное', reports: [],
    }],
    travels: [],
    done: {},
  };
}

/** Демонстрационные данные. Дать отсчитываются от сегодняшнего дня. */
export function demoState(name = 'Миля', skin: State['user']['skin'] = 'boutique'): State {
  const t = today();
  const d = (n: number) => addDays(t, n);
  const now = new Date().toISOString();
  const luna = newPet({
    id: 'luna', name: 'Луна', species: 'cat', sex: 'f', breed: 'Метис', color: 'Табби',
    birthDate: d(-3 * 365 - 40), familyDate: d(-570), hue: 32, neutered: 'yes',
    about: {
      story: 'Нашли у подъезда, первые дни пряталась под диваном.',
      character: 'Любопытная, осторожна с незнакомыми',
      habits: 'Любит спать у окна и смотреть на птиц',
      fears: 'Боится пылесоса и громких звуков',
      care: 'В переноску положить любимый плед. Когти стричь по одному, с перерывами.',
    },
    qr: {
      active: true, showPhoto: true,
      instruction: 'Я домашняя и могу бояться. Пожалуйста, не отпускайте меня и напишите хозяину.',
      showFeatures: true, features: 'Пугается громких звуков', lost: null,
    },
  });
  const bruno = newPet({
    id: 'bruno', name: 'Бруно', species: 'dog', sex: 'm', breed: 'Золотистый ретривер', color: 'Золотистый',
    birthDate: d(-5 * 365 - 100), familyDate: d(-5 * 365 + 20), hue: 40,
    about: {
      character: 'Дружелюбный, любит всех людей',
      habits: 'Приносит мяч к двери перед прогулкой',
      care: 'После прогулки мыть лапы, на поводке тянет к голубям',
    },
  });

  const care = careDemo(t, name);
  luna.food = care.food.luna; bruno.food = care.food.bruno;
  const st: State = {
    v: 1,
    user: { name, skin, currency: '₽', actor: 'me' },
    pets: [luna, bruno],
    tasks: [
      { id: 'feed-am', title: 'Покормить', time: '09:00', petIds: ['luna', 'bruno'], repeat: 'daily', date: d(-60) },
      { id: 'walk', title: 'Прогулка', time: '12:00', petIds: ['bruno'], repeat: 'daily', date: d(-60) },
      { id: 'feed-pm', title: 'Покормить', time: '18:30', petIds: ['luna', 'bruno'], repeat: 'daily', date: d(-60) },
      { id: 'rx-task', title: 'Дать лекарство · по назначению', time: '19:00', petIds: ['luna'], repeat: 'daily', date: d(-10), endDate: d(9), recordId: 'r-rx' },
      { id: 'brush', title: 'Вычесать шерсть', time: '20:00', petIds: ['bruno'], repeat: 'weekly', date: t },
      { id: 'vet-task', title: 'Приём у ветеринара', time: '11:30', petIds: ['luna'], repeat: 'once', date: d(11), recordId: 'r-visit-next' },
    ],
    done: {},
    records: [
      { id: 'r-w1', petId: 'luna', type: 'weight', date: d(-95), f: { value: '3.9' }, createdAt: now },
      { id: 'r-w2', petId: 'luna', type: 'weight', date: d(-60), f: { value: '4.0' }, createdAt: now },
      { id: 'r-w3', petId: 'luna', type: 'weight', date: d(-31), f: { value: '4.1' }, createdAt: now },
      { id: 'r-w4', petId: 'luna', type: 'weight', date: d(-3), f: { value: '4.2' }, createdAt: now },
      { id: 'r-visit', petId: 'luna', type: 'visit', date: d(-11), f: { clinic: 'Клиника «Лапа»', doctor: 'Анна Петрова', reason: 'осмотр', result: 'Назначены анализы и курс лечения, повторный приём через 3 недели.' }, nextDate: d(11), createdAt: now },
      { id: 'r-test', petId: 'luna', type: 'test', date: d(-11), f: { name: 'Анализ крови', result: 'Показатели в пределах нормы, кроме одного — подробности в файле', comment: 'Обсудить на повторном приёме' }, createdAt: now },
      { id: 'r-rx', petId: 'luna', type: 'rx', date: d(-10), f: { doctor: 'Анна Петрова', drug: 'Препарат по назначению', dose: 'Как указано в назначении', times: '19:00', start: d(-10), end: d(9) }, createdAt: now },
      { id: 'r-visit-next', petId: 'luna', type: 'visit', date: d(11), f: { clinic: 'Клиника «Лапа»', doctor: 'Анна Петрова', reason: 'повторный осмотр' }, createdAt: now },
      { id: 'r-obs', petId: 'luna', type: 'obs', date: d(-1), f: { appetite: 'Обычный', activity: 'Снижена', sleep: 'Больше', stool: 'Норма', urine: 'Норма', behavior: 'Обычное', note: 'Весь день спала, к вечеру играла' }, createdAt: now },
      { id: 'r-vac-b', petId: 'bruno', type: 'vaccine', date: d(-320), f: { name: 'Комплексная', drug: '' }, nextDate: d(45), createdAt: now },
      { id: 'r-tr-b', petId: 'bruno', type: 'treatment', date: d(-26), f: { product: 'Капли на холку', against: 'клещи и блохи' }, nextDate: d(4), createdAt: now },
      { id: 'r-w-b', petId: 'bruno', type: 'weight', date: d(-26), f: { value: '31.5' }, createdAt: now },
    ],
    docs: [
      { id: 'doc-pass', petId: 'luna', title: 'Ветпаспорт', category: 'passport', issueDate: d(-560), createdAt: now },
      { id: 'doc-chip', petId: 'luna', title: 'Регистрация чипа', category: 'chip', chip: '643 0000 0000 0000', issueDate: d(-540), createdAt: now },
      { id: 'doc-test', petId: 'luna', title: 'Анализ крови', category: 'tests', issueDate: d(-11), recordId: 'r-test', createdAt: now },
      { id: 'doc-ins', petId: 'luna', title: 'Страховка', category: 'insurance', issueDate: d(-200), expiry: d(165), createdAt: now },
      { id: 'doc-pass-b', petId: 'bruno', title: 'Ветпаспорт', category: 'passport', issueDate: d(-1800), createdAt: now },
    ],
    memories: [
      { id: 'm1', petIds: ['luna'], date: d(-3), text: 'Любимое место у окна. Сегодня весь день наблюдала за птицами.', important: false, createdAt: now },
      { id: 'm2', petIds: ['luna', 'bruno'], date: d(-40), text: 'Впервые уснули рядом на диване. Бруно даже не шевелился, чтобы не разбудить.', important: true, createdAt: now },
      { id: 'm3', petIds: ['luna'], date: d(-570), text: 'Первый день дома.', important: true, createdAt: now },
      { id: 'm5', petIds: ['luna'], date: d(-365), text: 'Первый раз увидела снег за окном и полчаса не отходила от стекла.', important: false, createdAt: now },
      { id: 'm4', petIds: ['bruno'], date: d(-120), text: 'Научился приносить мяч прямо в руки.', important: false, createdAt: now },
    ],
    people: care.people, supplies: care.supplies, shop: care.shop, expenses: care.expenses, trips: care.trips, travels: care.travels,
  };
  for (const tk of st.tasks) if (care.assign[tk.id]) tk.assignee = care.assign[tk.id];
  const tv = travelDemo(t);
  st.travels = [tv.travel]; st.records.push(tv.rabies); luna.travel = tv.lunaTravel;
  st.done[`feed-am|${t}`] = { t: '09:05', by: 'dima' };
  st.done[`feed-am|${d(-1)}`] = { t: '08:52', by: 'me' };
  st.done[`walk|${d(-1)}`] = { t: '12:20', by: 'dima' };
  st.done[`rx-task|${d(-1)}`] = { t: '19:03', by: 'me' };
  return st;
}

/** Демо-поездки и данные питомцев для неё */
function travelDemo(t: string): { travel: Travel; rabies: HealthRecord; lunaTravel: Pet['travel'] } {
  const d = (n: number) => addDays(t, n);
  const items = ['Оригиналы документов и распечатки разрешений', 'Переноска с пелёнкой', 'Корм на дорогу и запас на первые дни', 'Миски и вода', 'Лекарства по назначению врача', 'Пакеты и влажные салфетки', 'Любимый плед']
    .map((text, i) => ({ id: 'pk' + i, text, done: i === 1 }));
  return {
    travel: { id: 'trip-th', from: 'Москва', to: 'Пхукет', country: 'TH', stops: [], date: d(45), transport: 'plane', petIds: ['luna'], carrierId: 'a1', steps: { 'f-ask': true }, items, createdAt: new Date().toISOString() },
    rabies: { id: 'r-rab-l', petId: 'luna', type: 'vaccine', date: d(-200), f: { name: 'Бешенство', drug: '' }, nextDate: d(165), createdAt: new Date().toISOString() },
    lunaTravel: { carrierKg: 1.5, dims: '42×28×24', carrier: 'soft', brachy: false },
  };
}

/** Старые сохранения: добавить новые разделы, для демо — ещё и демо-данные ухода */
function migrate(s: State): State {
  const u = s.user as Partial<State['user']>;
  s.user = { name: u.name || '', skin: u.skin || 'boutique', currency: u.currency || '₽', budget: u.budget, actor: u.actor || 'me' };
  if (!s.people) {
    const isDemo = s.pets.some(p => p.id === 'luna');
    const care = careDemo(today(), s.user.name);
    s.people = isDemo ? care.people : [me(s.user.name)];
    s.supplies = isDemo ? care.supplies : [];
    s.shop = isDemo ? care.shop : [];
    s.expenses = isDemo ? care.expenses : [];
    s.trips = isDemo ? care.trips : [];
    s.travels = [];
    if (isDemo) {
      for (const p of s.pets) if (care.food[p.id] && !p.food) p.food = care.food[p.id];
      for (const tk of s.tasks) if (care.assign[tk.id] && !tk.assignee) tk.assignee = care.assign[tk.id];
    }
  }
  s.shop ||= []; s.expenses ||= []; s.trips ||= []; s.travels ||= []; s.supplies ||= [];
  // поездки старого формата (до отдельной вкладки) — привести к новому
  s.travels = s.travels.map(x => ({ from: '', country: '', stops: [], steps: {}, createdAt: new Date().toISOString(), ...x }));
  const seeded = (s as State & { seeded?: string[] }).seeded ||= [];
  if (!seeded.includes('travel') && s.pets.some(p => p.id === 'luna')) {
    const tv = travelDemo(today());
    if (!s.travels.some(x => x.id === tv.travel.id)) s.travels.push(tv.travel);
    if (!s.records.some(r => r.id === tv.rabies.id)) s.records.push(tv.rabies);
    const l = s.pets.find(p => p.id === 'luna')!; l.travel ||= tv.lunaTravel;
  }
  if (!seeded.includes('travel')) seeded.push('travel');
  return s;
}

function load(): State | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s && s.v === 1 ? migrate(s as State) : null;
  } catch { return null; }
}

export function useStore(initialName: string) {
  const [state, setState] = useState<State>(() => load() ?? demoState(initialName || 'Миля'));
  const [saveError, setSaveError] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; }
    try { localStorage.setItem(KEY, JSON.stringify(state)); setSaveError(false); }
    catch { setSaveError(true); }
  }, [state]);

  /** Меняет копию состояния: mut(d => { d.pets.push(...) }) */
  const mut = useCallback((fn: (d: State) => void) => {
    setState(prev => { const d = structuredClone(prev); fn(d); return d; });
  }, []);

  return { s: state, mut, setState, saveError };
}
