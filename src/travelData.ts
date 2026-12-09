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
  { code: 'GE', name: 'Грузия', rule: 'GE' },
  { code: 'AM', name: 'Армения', rule: 'AM' },
  { code: 'KZ', name: 'Казахстан', rule: 'KZ' },
  { code: 'RS', name: 'Сербия', rule: 'RS' },
  { code: 'ME', name: 'Черногория', rule: 'ME' },
  { code: 'ID', name: 'Индонезия (Бали)', rule: 'ID' },
  { code: 'VN', name: 'Вьетнам', rule: 'VN' },
  { code: 'LK', name: 'Шри-Ланка', rule: 'LK' },
  { code: 'EG', name: 'Египет', rule: 'EG' },
  { code: 'IL', name: 'Израиль', rule: 'IL' },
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
  GE: {
    key: 'GE', name: 'Грузия', status: 'draft',
    summary: 'С 2023 года правила близки к ЕС: чип, прививка от бешенства не позже 21 дня, ветпаспорт и сертификат. Из России — сертификат формы №1.',
    rabiesMinDays: 21, rabiesMaxDays: 365,
    authority: 'Национальное агентство продовольствия Грузии (на границе)',
    steps: [
      { id: 'ge-chip', kind: 'chip', title: 'Чип', detail: 'Ставят до прививки от бешенства — иначе её могут не засчитать.' },
      { id: 'ge-rab', kind: 'rabies', title: 'Прививка от бешенства', detail: 'Не позже чем за 21 день до поездки.', latest: 21, earliest: 365 },
      { id: 'ge-cert', kind: 'cert', title: 'Ветеринарный сертификат (форма №1)', detail: 'Оформляется в гос. ветклинике не раньше чем за 5 дней до выезда из России.', earliest: 5, latest: 1 },
    ],
    onArrival: ['Документы и питомца проверяет Национальное агентство продовольствия на границе/в аэропорту'],
    checked: '2026-12-09', source: 'madloba.info — Как ввезти собаку или кошку в Грузию',
  },
  AM: {
    key: 'AM', name: 'Армения', status: 'draft',
    summary: 'Одна из простых стран для ввоза: для 1–2 питомцев разрешение не нужно. Из России (ЕАЭС) — по ветсертификату формы №1, карантина нет при полном комплекте документов.',
    steps: [
      { id: 'am-cert', kind: 'cert', title: 'Ветеринарный сертификат (форма №1)', detail: 'Для вывоза из России в страны ЕАЭС, включая Армению.' },
      { id: 'am-rab', kind: 'rabies', title: 'Прививка от бешенства', detail: 'Должна быть действующей и отмеченной в ветпаспорте.' },
    ],
    onArrival: ['Таможенный и ветеринарный контроль в аэропорту Звартноц', 'Карантин не требуется, если документы в порядке'],
    checked: '2026-12-09', source: 'catabroad.com/ru/armenia; ppt.ru — вывоз питомца за границу',
  },
  KZ: {
    key: 'KZ', name: 'Казахстан', status: 'draft',
    summary: 'В составе ЕАЭС: для личных питомцев без коммерческой цели ввоза действуют упрощённые правила — в т.ч. ввоз без чипа для домашнего содержания, по ветпаспорту с актуальными прививками.',
    steps: [
      { id: 'kz-vac', kind: 'vaccines', title: 'Ветеринарный паспорт с прививками', detail: 'Копия ветпаспорта с актуальной прививкой от бешенства — требование при перемещении собак/кошек.' },
    ],
    onArrival: ['Ветконтроль на границе/в аэропорту'],
    checked: '2026-12-09', source: 'gov.kz — услуга «Ветеринарный сертификат»; ppt.ru',
  },
  RS: {
    key: 'RS', name: 'Сербия', status: 'draft',
    summary: 'Не в ЕС, но правила похожи на европейские. Для стран с высоким риском бешенства (уточнять) может требоваться отдельное разрешение на ввоз — оформление занимает около 30 дней.',
    rabiesMinDays: 21, rabiesMaxDays: 365,
    steps: [
      { id: 'rs-chip', kind: 'chip', title: 'Чип', detail: 'Ставят до прививки от бешенства.' },
      { id: 'rs-rab', kind: 'rabies', title: 'Прививка от бешенства', detail: 'Не позже чем за 21 день до въезда.', latest: 21, earliest: 365 },
      { id: 'rs-perm', kind: 'permit', title: 'Разрешение на ввоз', detail: 'Может требоваться при ввозе из страны с высоким риском бешенства — уточнить заранее, оформление ~30 дней.' },
      { id: 'rs-cert', kind: 'cert', title: 'Ветеринарный сертификат', detail: 'Выдаётся незадолго до поездки.' },
    ],
    onArrival: ['Ветконтроль на границе (погранпереходы, в т.ч. со стороны Черногории и Сев. Македонии)'],
    checked: '2026-12-09', source: 'pettravel.com — Serbia Pet Import Requirements; welcometoserbia.gov.rs',
  },
  ME: {
    key: 'ME', name: 'Черногория', status: 'draft',
    summary: 'Чип, прививка от бешенства за 30 дней – 12 месяцев до въезда, ветсертификат. Разрешение на ввоз и тест на антитела не требуются ни из каких стран.',
    rabiesMinDays: 30, rabiesMaxDays: 365,
    steps: [
      { id: 'me-chip', kind: 'chip', title: 'Чип', detail: 'ISO-совместимый микрочип.' },
      { id: 'me-rab', kind: 'rabies', title: 'Прививка от бешенства', detail: 'Не раньше чем за 30 дней до въезда. Многолетние вакцины не принимаются.', latest: 365, earliest: 30 },
      { id: 'me-cert', kind: 'cert', title: 'Ветеринарный сертификат', detail: 'От лицензированного ветеринара, незадолго до поездки.' },
    ],
    onArrival: ['Разрешение на ввоз не требуется', 'Тест на антитела к бешенству не требуется ни для одной страны выезда'],
    checked: '2026-12-09', source: 'pettravel.com, entrybrief.com — Montenegro pet import',
  },
  ID: {
    key: 'ID', name: 'Индонезия (Бали)', status: 'draft',
    summary: 'Напрямую на Бали питомца ввезти нельзя — только через материковые порты (Джакарта/Сурабая/Медан), затем переезд на Бали. Карантин 7–14 дней, нужны разрешение на ввоз и тест на антитела к бешенству.',
    steps: [
      { id: 'id-chip', kind: 'chip', title: 'Чип', detail: 'ISO 11784/11785, ставится заранее.' },
      { id: 'id-rab', kind: 'rabies', title: 'Прививки', detail: 'От бешенства плюс стандартный комплекс (для собак — чумка/гепатит/лепто/парвовирус, для кошек — ринотрахеит/калицивироз/панлейкопения).' },
      { id: 'id-titer', kind: 'titer', title: 'Тест на антитела к бешенству + разрешение на ввоз', detail: 'Оформляются заранее в Минсельхозе Индонезии; без разрешения в страну не пустят.' },
      { id: 'id-cert', kind: 'cert', title: 'Ветеринарный сертификат', detail: 'От госветслужбы страны выезда.' },
      { id: 'id-pcr', kind: 'treatment', title: 'ПЦР-тест для кошек из России', detail: 'Обязателен за 14 дней до вылета для кошек из РФ, США и Нидерландов. У собак можно сделать по прилёте — тогда карантин короче (7 дней вместо 14).', species: ['cat'] },
    ],
    onArrival: ['Карантин 7–14 суток в одобренном порту (Джакарта/Сурабая/Медан) — Бали принимает только после него', 'Есть отдельные эмбарго (например, на собак из Таиланда) — проверять перед поездкой'],
    authority: 'Карантинная служба Индонезии (Badan Karantina Indonesia)',
    checked: '2026-12-09', source: 'pettravel.com, petrelocation.com, bali-home-immo.com — Indonesia/Bali pet import',
  },
  VN: {
    key: 'VN', name: 'Вьетнам', status: 'draft',
    summary: 'Один из более простых вариантов в регионе: прививка от бешенства за 30 дней – 12 месяцев, ветсертификат. До 2 питомцев на владельца — разрешение на ввоз не нужно, тест на антитела не требуется.',
    rabiesMinDays: 30, rabiesMaxDays: 365,
    steps: [
      { id: 'vn-rab', kind: 'rabies', title: 'Прививка от бешенства', detail: 'Не раньше чем за 30 дней и не позже чем за 12 месяцев до въезда.', latest: 365, earliest: 30 },
      { id: 'vn-cert', kind: 'cert', title: 'Ветеринарный сертификат', detail: 'Выдаётся не позже чем за 7 дней до вылета.', latest: 7 },
    ],
    onArrival: ['При полном комплекте документов карантин не нужен', 'Разрешение на ввоз не нужно для 2 и менее питомцев на владельца'],
    checked: '2026-12-09', source: 'pettravel.com, iamovers.org — Vietnam pet import',
  },
  LK: {
    key: 'LK', name: 'Шри-Ланка', status: 'draft',
    summary: 'Жёсткие правила: обязательное разрешение на ввоз (оформлять не позже чем за 2 недели, действует 90 дней). Без разрешения питомца реэкспортируют обратно в страну вылета.',
    rabiesMinDays: 30, rabiesMaxDays: 330,
    steps: [
      { id: 'lk-perm', kind: 'permit', title: 'Разрешение на ввоз', detail: 'От Департамента животноводства и здравоохранения (DAPH). Подать не позже чем за 2 недели до поездки, действует 90 дней.', latest: 14 },
      { id: 'lk-rab', kind: 'rabies', title: 'Прививка от бешенства', detail: 'Не раньше 30 дней и не позже 11 месяцев до въезда.', latest: 330, earliest: 30 },
      { id: 'lk-vac', kind: 'vaccines', title: 'Комплексные прививки', detail: 'Собакам — чумка/гепатит/лепто/парвовирус за 21 день – 10 месяцев; кошкам — ринотрахеит/калицивироз/панлейкопения.' },
      { id: 'lk-titer', kind: 'titer', title: 'Анализ крови (для собак)', detail: 'Входит в пакет документов для собак по правилам DAPH.', species: ['dog'] },
      { id: 'lk-cert', kind: 'cert', title: 'Ветеринарный сертификат', detail: 'От госветслужбы страны выезда.' },
    ],
    onArrival: ['Инспекция в карантинном офисе в аэропорту Катунаяке', 'Без разрешения — реэкспорт животного за счёт владельца'],
    checked: '2026-12-09', source: 'srilankaembassy.fr, iamovers.org, petrelocation.com — Sri Lanka pet import',
  },
  EG: {
    key: 'EG', name: 'Египет', status: 'draft',
    summary: 'Один из более простых вариантов: чип, прививка от бешенства за 30 дней – 11 месяцев, ветсертификат за 10–14 дней до вылета (может требоваться перевод на арабский). Разрешение на ввоз не нужно, карантина нет при полном комплекте документов.',
    rabiesMinDays: 30, rabiesMaxDays: 330,
    steps: [
      { id: 'eg-chip', kind: 'chip', title: 'Чип', detail: 'ISO 11784/11785.' },
      { id: 'eg-rab', kind: 'rabies', title: 'Прививка от бешенства', detail: 'Не раньше 30 дней и не позже 11 месяцев до въезда.', latest: 330, earliest: 30 },
      { id: 'eg-cert', kind: 'cert', title: 'Ветеринарный сертификат', detail: 'Оформляется в течение 14 дней до поездки, эндоссируется госорганом страны выезда; может понадобиться перевод на арабский.', latest: 14 },
    ],
    onArrival: ['Ветеринарный осмотр по прилёте', 'Разрешение на ввоз не требуется'],
    checked: '2026-12-09', source: 'expatfocus.com, pettravel.com — Egypt pet import',
  },
  IL: {
    key: 'IL', name: 'Израиль', status: 'draft',
    summary: 'Нужны чип, прививка от бешенства за 30 дней – 1 год, тест на антитела (не нужен из Великобритании, Японии, Кипра и стран Океании). Лицензия на ввоз не нужна для 1–2 питомцев в багаже владельца.',
    minAgeWeeks: 16, rabiesMinDays: 30, rabiesMaxDays: 365,
    steps: [
      { id: 'il-chip', kind: 'chip', title: 'Чип', detail: 'Ставится до первой прививки от бешенства.' },
      { id: 'il-rab', kind: 'rabies', title: 'Прививка от бешенства', detail: 'Не раньше 30 дней и не позже года до въезда.', latest: 365, earliest: 30 },
      { id: 'il-titer', kind: 'titer', title: 'Тест на антитела к бешенству', detail: 'Не раньше чем через 30 дней после прививки. Не требуется из Великобритании, Японии, Кипра и стран Океании.' },
      { id: 'il-perm', kind: 'permit', title: 'Лицензия на ввоз', detail: 'Не нужна, если везёте 1–2 питомцев в своём багаже тем же рейсом и вам есть 18 лет.' },
      { id: 'il-cert', kind: 'cert', title: 'Ветеринарный сертификат', detail: 'От госветслужбы страны выезда.' },
    ],
    onArrival: ['При полном комплекте документов карантин не требуется'],
    checked: '2026-12-09', source: 'gov.il, pettravel.com, petrelocation.com — Israel pet import',
  },
};

export interface City { code: string; name: string; country: string }

/** Города для подбора рейса: код IATA + название, без необходимости знать код вручную. */
export const CITIES: City[] = [
  { code: 'MOW', name: 'Москва', country: 'Россия' },
  { code: 'LED', name: 'Санкт-Петербург', country: 'Россия' },
  { code: 'AER', name: 'Сочи', country: 'Россия' },
  { code: 'KZN', name: 'Казань', country: 'Россия' },
  { code: 'SVX', name: 'Екатеринбург', country: 'Россия' },
  { code: 'OVB', name: 'Новосибирск', country: 'Россия' },
  { code: 'KJA', name: 'Красноярск', country: 'Россия' },
  { code: 'ROV', name: 'Ростов-на-Дону', country: 'Россия' },
  { code: 'KUF', name: 'Самара', country: 'Россия' },
  { code: 'UFA', name: 'Уфа', country: 'Россия' },
  { code: 'VVO', name: 'Владивосток', country: 'Россия' },
  { code: 'MSQ', name: 'Минск', country: 'Беларусь' },
  { code: 'HKT', name: 'Пхукет', country: 'Таиланд' },
  { code: 'BKK', name: 'Бангкок', country: 'Таиланд' },
  { code: 'USM', name: 'Самуи', country: 'Таиланд' },
  { code: 'AYT', name: 'Анталья', country: 'Турция' },
  { code: 'IST', name: 'Стамбул', country: 'Турция' },
  { code: 'DLM', name: 'Даламан', country: 'Турция' },
  { code: 'DXB', name: 'Дубай', country: 'ОАЭ' },
  { code: 'AUH', name: 'Абу-Даби', country: 'ОАЭ' },
  { code: 'BCN', name: 'Барселона', country: 'Испания' },
  { code: 'MAD', name: 'Мадрид', country: 'Испания' },
  { code: 'PMI', name: 'Пальма-де-Майорка', country: 'Испания' },
  { code: 'FCO', name: 'Рим', country: 'Италия' },
  { code: 'MXP', name: 'Милан', country: 'Италия' },
  { code: 'VCE', name: 'Венеция', country: 'Италия' },
  { code: 'CDG', name: 'Париж', country: 'Франция' },
  { code: 'NCE', name: 'Ницца', country: 'Франция' },
  { code: 'FRA', name: 'Франкфурт', country: 'Германия' },
  { code: 'MUC', name: 'Мюнхен', country: 'Германия' },
  { code: 'BER', name: 'Берлин', country: 'Германия' },
  { code: 'LCA', name: 'Ларнака', country: 'Кипр' },
  { code: 'PFO', name: 'Пафос', country: 'Кипр' },
  { code: 'ATH', name: 'Афины', country: 'Греция' },
  { code: 'HER', name: 'Ираклион (Крит)', country: 'Греция' },
  { code: 'LIS', name: 'Лиссабон', country: 'Португалия' },
  { code: 'TBS', name: 'Тбилиси', country: 'Грузия' },
  { code: 'BUS', name: 'Батуми', country: 'Грузия' },
  { code: 'KUT', name: 'Кутаиси', country: 'Грузия' },
  { code: 'EVN', name: 'Ереван', country: 'Армения' },
  { code: 'ALA', name: 'Алматы', country: 'Казахстан' },
  { code: 'NQZ', name: 'Астана', country: 'Казахстан' },
  { code: 'BEG', name: 'Белград', country: 'Сербия' },
  { code: 'TGD', name: 'Подгорица', country: 'Черногория' },
  { code: 'TIV', name: 'Тиват', country: 'Черногория' },
  { code: 'DPS', name: 'Бали (Денпасар)', country: 'Индонезия' },
  { code: 'SGN', name: 'Хошимин', country: 'Вьетнам' },
  { code: 'HAN', name: 'Ханой', country: 'Вьетнам' },
  { code: 'CMB', name: 'Коломбо', country: 'Шри-Ланка' },
  { code: 'HRG', name: 'Хургада', country: 'Египет' },
  { code: 'SSH', name: 'Шарм-эль-Шейх', country: 'Египет' },
  { code: 'CAI', name: 'Каир', country: 'Египет' },
  { code: 'TLV', name: 'Тель-Авив', country: 'Израиль' },
];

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
