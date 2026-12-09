import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppCtx, Icon, type Ctx, type Route } from './ui';
import { useStore } from './store';
import { Home } from './Home';
import { PetsList, Profile, AboutScreen } from './Pets';
import { HealthScreen, RecordView } from './Health';
import { DocsScreen, DocView } from './Docs';
import { DiaryScreen, MemoryView } from './Diary';
import { QrScreen, PublicPage } from './QR';
import { CareScreen, FoodScreen, PeopleScreen } from './Care';
import { SuppliesScreen } from './Supplies';
import { MoneyScreen } from './Money';
import { AwayScreen } from './Away';
import { TravelTab, TripScreen, CountriesScreen, CountryScreen, CarriersScreen, TicketsScreen } from './Travel';

type TG = {
  ready: () => void; expand: () => void;
  initDataUnsafe?: { user?: { first_name?: string } };
  setHeaderColor?: (c: string) => void; setBackgroundColor?: (c: string) => void;
  BackButton?: { show: () => void; hide: () => void; onClick: (f: () => void) => void; offClick: (f: () => void) => void };
  HapticFeedback?: { impactOccurred: (s: string) => void; notificationOccurred: (s: string) => void };
  platform?: string;
};
const tg = (): TG | undefined => (window as unknown as { Telegram?: { WebApp?: TG } }).Telegram?.WebApp;
const inTelegram = () => !!tg() && tg()!.platform !== 'unknown';

const TABS: [Route['n'], string, string][] = [
  ['home', 'Главная', 'home'], ['pets', 'Питомцы', 'paw'], ['care', 'Уход', 'cal'], ['travel', 'Путешествия', 'globe'], ['market', 'Маркет', 'bag'],
];

export function App() {
  const { s, mut, saveError } = useStore(tg()?.initDataUnsafe?.user?.first_name || '');
  const [stack, setStack] = useState<Route[]>([{ n: 'home' }]);
  const [sheetNode, setSheet] = useState<ReactNode>(null);
  const [toastMsg, setToast] = useState<{ t: string; k: number } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const route = stack[stack.length - 1];
  const root = stack[0].n;

  const push = useCallback((r: Route) => { setSheet(null); setStack(st => [...st, r]); scroller.current?.scrollTo(0, 0); }, []);
  const back = useCallback(() => { setSheet(null); setStack(st => st.length > 1 ? st.slice(0, -1) : st); }, []);
  const reset = useCallback((r: Route) => { setSheet(null); setStack([r]); scroller.current?.scrollTo(0, 0); }, []);
  const toast = useCallback((t: string) => setToast({ t, k: Date.now() }), []);
  const haptic = useCallback((k: 'light' | 'success' | 'warning' = 'light') => {
    const h = tg()?.HapticFeedback; if (!h) return;
    try { k === 'light' ? h.impactOccurred('light') : h.notificationOccurred(k); } catch { /* вне Telegram */ }
  }, []);

  useEffect(() => { if (!toastMsg) return; const t = setTimeout(() => setToast(null), 2400); return () => clearTimeout(t); }, [toastMsg]);
  useEffect(() => { if (saveError) toast('Не хватает места на устройстве — фото и файлы не сохранились'); }, [saveError]);

  // Telegram: разворачиваем окно, кнопка «Назад» в шапке Telegram
  useEffect(() => { const w = tg(); if (!w) return; try { w.ready(); w.expand(); } catch { /* */ } }, []);
  useEffect(() => {
    const w = tg(); if (!w?.BackButton) return;
    const h = () => { if (sheetNode) setSheet(null); else back(); };
    if (stack.length > 1 || sheetNode) w.BackButton.show(); else w.BackButton.hide();
    w.BackButton.onClick(h);
    return () => w.BackButton!.offClick(h);
  }, [stack.length, sheetNode, back]);
  useEffect(() => {
    document.documentElement.dataset.skin = s.user.skin;
    const bg = s.user.skin === 'playful' ? '#f6efe6' : '#fbf3e2';
    try { tg()?.setHeaderColor?.(bg); tg()?.setBackgroundColor?.(bg); } catch { /* */ }
  }, [s.user.skin]);

  const ctx: Ctx = { s, mut, push, back, reset, sheet: setSheet, close: () => setSheet(null), toast, haptic };

  let screen: ReactNode;
  switch (route.n) {
    case 'home': screen = <Home />; break;
    case 'pets': screen = <PetsList />; break;
    case 'pet': screen = <Profile id={route.id} />; break;
    case 'about': screen = <AboutScreen id={route.id} />; break;
    case 'health': screen = <HealthScreen id={route.id} />; break;
    case 'record': screen = <RecordView id={route.id} />; break;
    case 'docs': screen = <DocsScreen id={route.id} />; break;
    case 'doc': screen = <DocView id={route.id} />; break;
    case 'diary': screen = <DiaryScreen id={route.id} />; break;
    case 'memory': screen = <MemoryView id={route.id} />; break;
    case 'qr': screen = <QrScreen id={route.id} />; break;
    case 'public': screen = <PublicPage id={route.id} />; break;
    case 'care': screen = <CareScreen />; break;
    case 'food': screen = <FoodScreen />; break;
    case 'supplies': screen = <SuppliesScreen />; break;
    case 'money': screen = <MoneyScreen />; break;
    case 'people': screen = <PeopleScreen />; break;
    case 'away': screen = <AwayScreen />; break;
    case 'travel': screen = <TravelTab />; break;
    case 'travelPlan': screen = <TripScreen id={route.id} />; break;
    case 'countries': screen = <CountriesScreen />; break;
    case 'country': screen = <CountryScreen code={route.id} />; break;
    case 'carriers': screen = <CarriersScreen />; break;
    case 'tickets': screen = <TicketsScreen />; break;
    default: screen = <Soon tab={route.n} />;
  }

  return (
    <AppCtx.Provider value={ctx}>
      <div className={'app' + (inTelegram() ? ' tg' : '')}>
        <div className="scroller" ref={scroller}>
          <div key={stack.length + route.n} className="screen-anim">{screen}</div>
        </div>
        <nav className="tabbar" aria-label="Разделы">
          {TABS.map(([n, l, i]) => (
            <button key={n} className={root === n ? 'on' : ''} aria-current={root === n ? 'page' : undefined}
              onClick={() => { haptic(); reset({ n } as Route); }}>
              <Icon n={i} s={24} /><span>{l}</span>
            </button>
          ))}
        </nav>
        {sheetNode}
        {toastMsg && <div key={toastMsg.k} className="toast" role="status">{toastMsg.t}</div>}
      </div>
    </AppCtx.Provider>
  );
}

const SOON: Record<string, { t: string; lead: string; items: [string, string][] }> = {
  market: {
    t: 'Маркет', lead: 'Товары и услуги для твоих питомцев.',
    items: [['bag', 'Корм и товары — с учётом запасов'], ['steth', 'Ветеринары, грумеры, ситтеры'], ['pin', 'Pet-friendly места рядом'], ['qr', 'Свои товары: QR-адресники, фотокниги']],
  },
};

function Soon({ tab }: { tab: string }) {
  const x = SOON[tab];
  return (
    <div className="screen">
      <header className="page-head"><h1>{x.t}</h1><p className="muted-text">{x.lead}</p></header>
      <div className="card soon-board">
        <span className="badge">Следующий этап</span>
        {x.items.map(([i, t]) => <div key={t} className="soon-item"><Icon n={i} s={22} /><span>{t}</span></div>)}
      </div>
      <p className="note center">В этом прототипе готовы «Главная», «Питомцы», «Уход» и «Путешествия»</p>
    </div>
  );
}
