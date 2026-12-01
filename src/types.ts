export type Species = 'cat' | 'dog';
export type Sex = 'f' | 'm' | 'u';
export type Skin = 'boutique' | 'playful';

export interface QrSettings {
  active: boolean;
  showPhoto: boolean;
  instruction: string;
  showFeatures: boolean;
  features: string;
  lost?: { date: string; area: string; comment: string } | null;
}

export interface About {
  story?: string;
  character?: string;
  habits?: string;
  fears?: string;
  care?: string;
  important?: string;
}

export interface Pet {
  id: string;
  name: string;
  species: Species;
  sex: Sex;
  breed?: string;
  color?: string;
  birthDate?: string; // YYYY-MM-DD
  ageYears?: number; // если точная дата неизвестна
  familyDate?: string;
  photo?: string; // dataURL
  hue: number;
  archived?: boolean;
  about: About;
  qr: QrSettings;
  food?: Food;
  travel?: PetTravel;
  neutered?: 'yes' | 'no' | 'unknown';
  createdAt: string;
}

export type FoodKind = 'dry' | 'wet' | 'natural' | 'treat';
export interface FoodItem { id: string; kind: FoodKind; name: string; amount?: string }
export interface FoodSwitch { fromName: string; toName: string; toKind: FoodKind; start: string; days: number; grams?: number }
export interface Food {
  items?: FoodItem[];
  feedTimes?: string[];
  transition?: FoodSwitch | null;
  /* старые поля (до списка кормов) */
  kind?: 'dry' | 'wet' | 'natural' | 'mixed' | '';
  brand?: string;
  daily?: string; // суточная порция, как пишет владелец
  times?: string; // «08:00, 19:00»
  treats?: string;
  water?: string;
  limits?: string;
  change?: { date: string; note: string } | null;
}

export type Role = 'owner' | 'family' | 'sitter' | 'vet';
export interface Person {
  id: string;
  name: string;
  role: Role;
  petIds: string[]; // пусто — все питомцы
  until?: string; // временный доступ до даты
  pending?: boolean; // приглашение ещё не принято
  see: { health: boolean; docs: boolean; diary: boolean };
}

export interface Done { t: string; by: string; skip?: boolean; late?: boolean }

export type SupplyCat = 'food' | 'litter' | 'meds' | 'treats' | 'other';
export interface Supply {
  id: string;
  name: string;
  cat: SupplyCat;
  petIds: string[];
  unit: string; // кг, л, шт
  pack: number; // объём упаковки
  daily: number; // расход в день
  left: number; // остаток на дату leftAt
  leftAt: string;
  alertDays: number;
  price?: number;
  where?: string;
  fav?: boolean;
}
export interface ShopItem { id: string; text: string; done: boolean; supplyId?: string }

export type ExpCat = 'food' | 'litter' | 'vet' | 'meds' | 'grooming' | 'toys' | 'services' | 'other';
export interface Expense {
  id: string;
  date: string;
  amount: number;
  cat: ExpCat;
  petIds: string[]; // пусто — на всех
  note?: string;
  photo?: string;
  monthly?: boolean;
  supplyId?: string;
  payer?: string; // кто платил
}

export interface TripReport { id: string; date: string; text: string; photo?: string; by: string }
export interface Trip {
  id: string;
  start: string;
  end: string;
  helperId: string;
  petIds: string[];
  note: string;
  contacts: string;
  reports: TripReport[];
}

export interface TravelItem { id: string; text: string; done: boolean; due?: string; hint?: string }
export interface Travel {
  id: string;
  from: string;
  to: string; // город
  country: string; // код страны назначения
  stops: string[]; // города пересадок
  date: string;
  transport: 'plane' | 'train' | 'car' | 'other';
  petIds: string[];
  carrierId?: string;
  steps: Record<string, boolean>; // отмеченные шаги календаря и перелёта
  items: TravelItem[]; // сборы
  createdAt: string;
}
export interface PetTravel { carrierKg?: number; dims?: string; carrier?: 'soft' | 'hard'; brachy?: boolean }

export type Repeat = 'once' | 'daily' | 'weekly';

export interface Task {
  id: string;
  title: string;
  time?: string; // HH:MM
  petIds: string[];
  repeat: Repeat;
  date: string; // дата начала / дата разового дела
  endDate?: string;
  note?: string;
  recordId?: string; // связь с записью здоровья
  tag?: string; // служебная метка, например план перехода на новый корм
  assignee?: string; // id человека; пусто — кто угодно
}

export type RecordType =
  | 'visit' | 'vaccine' | 'treatment' | 'test' | 'rx' | 'weight' | 'obs'
  | 'illness' | 'dental' | 'neuter' | 'repro';

export interface HealthRecord {
  id: string;
  petId: string;
  type: RecordType;
  date: string;
  f: Record<string, string>;
  nextDate?: string;
  createdAt: string;
}

export type DocCategory = 'passport' | 'chip' | 'vaccination' | 'tests' | 'insurance' | 'travel' | 'other';

export interface DocFile { name: string; type: string; data?: string; key?: string; size?: number }

export interface PetDoc {
  id: string;
  petId: string;
  title: string;
  category: DocCategory;
  issueDate?: string;
  expiry?: string;
  chip?: string;
  file?: DocFile;
  recordId?: string;
  createdAt: string;
}

export interface Memory {
  id: string;
  petIds: string[];
  date: string;
  text: string;
  photo?: string;
  important: boolean;
  createdAt: string;
}

export interface State {
  v: 1;
  user: { name: string; skin: Skin; currency: string; budget?: number; actor: string };
  pets: Pet[];
  tasks: Task[];
  done: Record<string, Done | string>; // `${taskId}|${date}` -> кто и когда отметил
  records: HealthRecord[];
  docs: PetDoc[];
  memories: Memory[];
  people: Person[];
  supplies: Supply[];
  shop: ShopItem[];
  expenses: Expense[];
  trips: Trip[];
  travels: Travel[];
}
