/*
  Черновик базы для путешествий.
  ВАЖНО: это демонстрационные данные, чтобы показать механику раздела.
  Они НЕ проверены и не должны показываться пользователям как реальные требования.
  Позже база будет собрана по официальным источникам: у каждого пункта — источник и дата проверки.
*/

export type StepKind = 'permit' | 'chip' | 'rabies' | 'vaccines' | 'titer' | 'cert' | 'treatment' | 'other';

export interface RuleStep {
  id: string;
  kind: StepKind;
  title: string;
  detail: string;
  /** самый ранний срок: не раньше чем за N дней до выезда */
  earliest?: number;
  /** крайний срок: не позже чем за N дней до выезда */
  latest?: number;
  species?: ('cat' | 'dog')[];
}

export interface CountryRule {
  key: string;
  name: string;
  status: 'draft' | 'verified';
  checked?: string;
  source?: string;
  summary: string;
  minAgeWeeks?: number;
  rabiesMinDays?: number; // прививка не позже чем за N дней
  rabiesMaxDays?: number; // и не раньше чем за N дней (срок действия)
  steps: RuleStep[];
  onArrival: string[];
  authority?: string;
}

/** Страна назначения → ключ набора правил */
export const COUNTRIES: { code: string; name: string; rule?: string }[] = [
  { code: 'TH', name: 'Таиланд', rule: 'TH' },
  { code: 'TR', name: 'Турция', rule: 'TR' },
  { code: 'AE', name: 'ОАЭ', rule: 'AE' },
  { code: 'ES', name: 'Испания', rule: 'EU' },
  { code: 'IT', name: 'Италия', rule: 'EU' },
  { code: 'FR', name: 'Франция', rule: 'EU' },
  { code: 'DE', name: 'Германия', rule: 'EU' },
  { code: 'CY', name: 'Кипр', rule: 'EU' },
  { code: 'GR', name: 'Греция', rule: 'EU' },
  { code: 'PT', name: 'Португалия', rule: 'EU' },
  { code: 'GE', name: 'Грузия' },
  { code: 'AM', name: 'Армения' },
  { code: 'KZ', name: 'Казахстан' },
  { code: 'RS', name: 'Сербия' },
  { code: 'ME', name: 'Черногория' },
  { code: 'ID', name: 'Индонезия (Бали)' },
  { code: 'VN', name: 'Вьетнам' },
  { code: 'LK', name: 'Шри-Ланка' },
  { code: 'EG', name: 'Египет' },
  { code: 'IL', name: 'Израиль' },
  { code: 'RU', name: 'Россия' },
  { code: 'BY', name: 'Беларусь' },
  { code: 'US', name: 'США' },
  { code: 'GB', name: 'Великобритания' },
  { code: 'JP', name: 'Япония' },
];

export const RULES: Record<string, CountryRule> = {
  TH: {
    key: 'TH', name: 'Таиланд', status: 'draft',
    summary: 'Нужно разрешение на ввоз от ветслужбы до вылета. Прививки — минимум за 21 день.',
    minAgeWeeks: 16, rabiesMinDays: 21, rabiesMaxDays: 365,
    authority: 'Карантинная станция ветслужбы в аэропорту прилёта',
    steps: [
      { id: 'th-chip', kind: 'chip', title: 'Чип', detail: 'Питомец должен быть чипирован, номер — в документах.', latest: 21 },
      { id: 'th-rab', kind: 'rabies', title: 'Прививка от бешенства', detail: 'Не позже чем за 21 день до вылета.', latest: 21, earliest: 365 },
      { id: 'th-vac', kind: 'vaccines', title: 'Другие прививки', detail: 'Комплексные прививки — тоже не позже чем за 21 день.', latest: 21 },
      { id: 'th-perm', kind: 'permit', title: 'Разрешение на ввоз', detail: 'Запросить у карантинной станции аэропорта прилёта: не раньше чем за 60 и не позже чем за 7 дней до вылета.', earliest: 60, latest: 7 },
      { id: 'th-cert', kind: 'cert', title: 'Ветеринарный сертификат', detail: 'Оформить в госветклинике незадолго до вылета.', earliest: 10, latest: 1 },
    ],
    onArrival: ['Пройти ветосмотр на карантинной станции в аэропорту', 'Показать оригиналы документов и распечатку разрешения'],
  },
  TR: {
    key: 'TR', name: 'Турция', status: 'draft',
    summary: 'Чип, прививка от бешенства и ветсертификат. Для части стран может понадобиться анализ на антитела.',
    rabiesMinDays: 30, rabiesMaxDays: 365,
    steps: [
      { id: 'tr-chip', kind: 'chip', title: 'Чип', detail: 'Чип ставят до прививки от бешенства.', latest: 30 },
      { id: 'tr-rab', kind: 'rabies', title: 'Прививка от бешенства', detail: 'Не позже чем за 30 дней до въезда.', latest: 30, earliest: 365 },
      { id: 'tr-titer', kind: 'titer', title: 'Анализ на антитела', detail: 'Может потребоваться — уточнить для своей страны выезда.', latest: 30 },
      { id: 'tr-cert', kind: 'cert', title: 'Ветеринарный сертификат', detail: 'Оформить незадолго до поездки.', earliest: 10, latest: 1 },
    ],
    onArrival: ['Ветконтроль в аэропорту по документам'],
  },
  AE: {
    key: 'AE', name: 'ОАЭ', status: 'draft',
    summary: 'Разрешение на ввоз, анализ на антитела и перевозка только как груз. Есть лимит на количество животных в год.',
    minAgeWeeks: 15, rabiesMinDays: 21, rabiesMaxDays: 365,
    steps: [
      { id: 'ae-chip', kind: 'chip', title: 'Чип', detail: 'Обязателен.', latest: 120 },
      { id: 'ae-rab', kind: 'rabies', title: 'Прививка от бешенства', detail: 'Действующая на дату въезда.', latest: 21, earliest: 365 },
      { id: 'ae-titer', kind: 'titer', title: 'Анализ на антитела к бешенству', detail: 'Сдать заранее — результат нужен до получения разрешения.', earliest: 365, latest: 90 },
      { id: 'ae-perm', kind: 'permit', title: 'Разрешение на ввоз', detail: 'Действует ограниченный срок — оформлять ближе к поездке.', earliest: 30, latest: 5 },
      { id: 'ae-cert', kind: 'cert', title: 'Ветеринарный сертификат', detail: 'Незадолго до вылета.', earliest: 10, latest: 1 },
    ],
    onArrival: ['Питомец прилетает как груз — забрать в карго-терминале'],
  },
  EU: {
    key: 'EU', name: 'Евросоюз', status: 'draft',
    summary: 'Единые правила для стран ЕС: чип, бешенство, ветсертификат. Для некоторых стран выезда — анализ на антитела.',
    minAgeWeeks: 15, rabiesMinDays: 21, rabiesMaxDays: 365,
    steps: [
      { id: 'eu-chip', kind: 'chip', title: 'Чип', detail: 'Ставят до прививки от бешенства.', latest: 21 },
      { id: 'eu-rab', kind: 'rabies', title: 'Прививка от бешенства', detail: 'Не позже чем за 21 день до въезда.', latest: 21, earliest: 365 },
      { id: 'eu-titer', kind: 'titer', title: 'Анализ на антитела', detail: 'Нужен не для всех стран выезда. Если нужен — сдают заранее, через месяц после прививки.', latest: 90 },
      { id: 'eu-cert', kind: 'cert', title: 'Ветеринарный сертификат ЕС', detail: 'Выдаётся незадолго до въезда.', earliest: 10, latest: 1 },
      { id: 'eu-worm', kind: 'treatment', title: 'Обработка от глистов', detail: 'Для собак — только в некоторые страны ЕС, за 1–5 дней до въезда.', earliest: 5, latest: 1, species: ['dog'] },
    ],
    onArrival: ['Въезд через пункт с ветконтролем', 'Не больше 5 животных на человека'],
  },
};

export interface Carrier {
  id: string;
  name: string;
  cabin: { allowed: boolean; maxKg?: number; dims?: string; price?: string };
  hold: { allowed: boolean; maxKg?: number };
  brachy: 'cabin' | 'none' | 'any';
  how: string;
  limits?: string;
}

/** Вымышленные перевозчики — только для демонстрации механики. */
export const CARRIERS: Carrier[] = [
  { id: 'a1', name: 'Пример: Небесные линии', cabin: { allowed: true, maxKg: 8, dims: '44×30×26', price: 'Фиксированный тариф за питомца' }, hold: { allowed: true, maxKg: 50 }, brachy: 'cabin', how: 'Запрос не позже чем за 36 часов до вылета, ответ — в течение 48 часов', limits: 'Мест для животных на рейсе мало' },
  { id: 'a2', name: 'Пример: Восток Эйр', cabin: { allowed: true, maxKg: 7, dims: '40×30×20', price: 'По весу' }, hold: { allowed: false }, brachy: 'cabin', how: 'Добавить питомца в бронь через поддержку после покупки билета' },
  { id: 'a3', name: 'Пример: Лагуна', cabin: { allowed: false }, hold: { allowed: true, maxKg: 32 }, brachy: 'none', how: 'Только в багажном отсеке, запрос за 72 часа' },
  { id: 'a4', name: 'Пример: Тропик', cabin: { allowed: true, maxKg: 10, dims: '45×35×25', price: 'Как дополнительный багаж' }, hold: { allowed: true, maxKg: 45 }, brachy: 'any', how: 'Отметить питомца при покупке билета' },
  { id: 'a5', name: 'Пример: Северный экспресс', cabin: { allowed: false }, hold: { allowed: false }, brachy: 'none', how: 'Животных не перевозит' },
];

export const STEP_ICON: Record<StepKind, string> = {
  permit: 'doc', chip: 'qr', rabies: 'syringe', vaccines: 'syringe', titer: 'flask', cert: 'file', treatment: 'shield', other: 'check',
};
