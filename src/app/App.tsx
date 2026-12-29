import { CalendarCheck, ChartNoAxesColumn, Dumbbell, House, UserRound } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { type ErrorInfo, Component, type ComponentType, type ReactNode, useEffect, useState } from 'react';
import { Link, Route, Router, Switch, useLocation } from 'wouter';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button, cx } from '@/design-system/ui';
import { DataProvider, useT } from '@/hooks/useData';
import { Builder } from '@/pages/Builder';
import { ExercisePage } from '@/pages/ExercisePage';
import { Home } from '@/pages/Home';
import { NotFound } from '@/pages/NotFound';
import { Actions, Install, Profile } from '@/pages/Profile';
import { ProgramPage, ProgramRun } from '@/pages/ProgramPages';
import { Progress } from '@/pages/Progress';
import { RunPage } from '@/pages/RunPage';
import { ModulePage, Programs, Training } from '@/pages/Training';
import { sound } from '@/services/sound';
import { speech } from '@/services/speech';

/** Loaded apart from the main code. Suspense would hold the finished page back for up to half a second. */
function lazySection(load: () => Promise<{ default: ComponentType }>) {
  let loaded: ComponentType | null = null;
  const preload = () => load().then((m) => (loaded = m.default));
  function LazySection() {
    const [Page, setPage] = useState<ComponentType | null>(() => loaded);
    const [error, setError] = useState<unknown>(null);
    useEffect(() => {
      if (!Page) preload().then((c) => setPage(() => c), setError);
    }, [Page]);
    if (error) throw error;
    return Page && <Page />;
  }
  return { LazySection, preload };
}
const { LazySection: Aerobic, preload: loadAerobic } = lazySection(() => import('@/aerobic/pages'));
const { LazySection: Strength, preload: loadStrength } = lazySection(() => import('@/strength/pages'));
const { LazySection: Intervals, preload: loadIntervals } = lazySection(() => import('@/intervals/pages'));
const { LazySection: Reactive, preload: loadReactive } = lazySection(() => import('@/reactive/pages'));
const { LazySection: Solo, preload: loadSolo } = lazySection(() => import('@/solo/pages'));
const { LazySection: Progression, preload: loadProgression } = lazySection(() => import('@/progression/pages'));

const TABS = [
  { path: '/', key: 'home', icon: House },
  { path: '/training', key: 'training', icon: Dumbbell },
  { path: '/progression', key: 'plan', icon: CalendarCheck },
  { path: '/progress', key: 'progress', icon: ChartNoAxesColumn },
  { path: '/profile', key: 'profile', icon: UserRound },
] as const;

export function App() {
  return (
    <Crash>
      <MotionConfig reducedMotion="user">
        <Router base={import.meta.env.BASE_URL.replace(/\/$/, '')}><DataProvider fallback={null}><Shell /></DataProvider></Router>
      </MotionConfig>
    </Crash>
  );
}

function Shell() {
  const t = useT();
  const [path] = useLocation();
  const running = path.startsWith('/run/') || path.startsWith('/program-run/') || path.startsWith('/aerobic-run/') || path.startsWith('/strength-run') || path.startsWith('/intervals-run/') || path.startsWith('/reactive-run/') || path.startsWith('/solo-run/');
  const tab = TABS.find((x) => x.path === path)?.key;

  // Ready before the first tap, without slowing the start
  useEffect(() => {
    const id = setTimeout(() => {
      sound.pack.preload();
      void Promise.all([loadAerobic(), loadStrength(), loadIntervals(), loadReactive(), loadSolo(), loadProgression(), speech.pack.load()]).catch(() => {});
    }, 1500);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    scrollTo(0, 0);
    document.title = tab && tab !== 'home' ? `${t.nav[tab]} | NeuroFootball` : 'NeuroFootball';
  }, [path, tab, t]);

  return (
    <div className={cx(!running && 'with-rail')}>
      <Switch>
        <Route path="/"><Home /></Route>
        <Route path="/training"><Training /></Route>
        <Route path="/programs"><Programs /></Route>
        <Route path="/progress"><Progress /></Route>
        <Route path="/profile"><Profile /></Route>
        <Route path="/actions"><Actions /></Route>
        <Route path="/install"><Install /></Route>
        <Route path="/module/:id">{(p) => <ModulePage id={p.id} />}</Route>
        <Route path="/exercise/:id">{(p) => <ExercisePage id={p.id} />}</Route>
        <Route path="/run/:id/:mode">{(p) => <RunPage id={p.id} mode={p.mode} />}</Route>
        <Route path="/program/:id">{(p) => <ProgramPage key={p.id} id={p.id} />}</Route>
        <Route path="/program-run/:id">{(p) => <ProgramRun key={p.id} id={p.id} />}</Route>
        <Route path="/builder/:id">{(p) => <Builder id={p.id} />}</Route>
        <Route path="/builder"><Builder /></Route>
        <Route path={/^\/aerobic(-run)?(\/|$)/}><Aerobic /></Route>
        <Route path={/^\/strength(-run)?(\/|$)/}><Strength /></Route>
        <Route path={/^\/intervals(-run)?(\/|$)/}><Intervals /></Route>
        <Route path={/^\/reactive(-run)?(\/|$)/}><Reactive /></Route>
        <Route path={/^\/solo(-run)?(\/|$)/}><Solo /></Route>
        <Route path={/^\/progression(\/|$)/}><Progression /></Route>
        <Route><NotFound /></Route>
      </Switch>
      {!running && <Nav path={path} mobile={!!tab} />}
      <Update show={!!tab} />
    </div>
  );
}

function Nav({ path, mobile }: { path: string; mobile: boolean }) {
  const t = useT();
  const inTraining = /^\/(training|programs?|module|exercise|builder|aerobic|strength|intervals|reactive|solo)/.test(path);
  const inProfile = /^\/(profile|actions|install)/.test(path);
  const current = path === '/' ? 'home' : /^\/progression(\/|$)/.test(path) ? 'plan' : inTraining ? 'training' : inProfile ? 'profile' : path === '/progress' ? 'progress' : null;
  return (
    <nav
      aria-label="NeuroFootball"
      className={cx('fixed z-30 border-line bg-bg lg:inset-y-0 lg:left-0 lg:flex lg:w-[232px] lg:flex-col lg:border-r lg:px-4 lg:pt-10',
        mobile ? 'inset-x-0 bottom-0 border-t pb-[env(safe-area-inset-bottom)] lg:right-auto lg:border-t-0' : 'max-lg:hidden')}
    >
      <p className="mb-6 px-3 text-[20px] font-bold tracking-tight max-lg:hidden">NeuroFootball</p>
      <ul className="mx-auto flex max-w-[640px] justify-around lg:mx-0 lg:flex-col lg:gap-1">
        {TABS.map(({ path: to, key, icon: Icon }) => (
          <li key={key} className="flex-1">
            <Link href={to} aria-current={current === key ? 'page' : undefined}
              className={cx('flex min-h-16 flex-col items-center justify-center gap-1 text-[12px] font-medium lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-control lg:px-3 lg:text-[16px]', current === key ? 'text-violet-ink lg:bg-surface' : 'text-muted')}>
              <Icon size={24} strokeWidth={current === key ? 2.3 : 1.8} aria-hidden />{t.nav[key]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** A new version takes over by itself, but the page reloads on the main tabs only, so a training is never cut off. */
function Update({ show }: { show: boolean }) {
  const t = useT();
  const [updated, setUpdated] = useState(false);
  const { offlineReady: [offline, setOffline] } = useRegisterSW({
    // Without this the library reloads the page at once, even during a training
    onNeedReload: () => setUpdated(true),
    onRegisteredSW: (_, reg) => {
      if (reg) document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && navigator.onLine && void reg.update().catch(() => {}));
    },
  });
  useEffect(() => {
    const sw = navigator.serviceWorker;
    // Without a controller this is the first visit, not an update
    if (!sw?.controller) return;
    const changed = () => setUpdated(true);
    sw.addEventListener('controllerchange', changed);
    return () => sw.removeEventListener('controllerchange', changed);
  }, []);
  useEffect(() => {
    if (updated && show) location.reload();
  }, [updated, show]);
  // Only a note, so it leaves by itself
  useEffect(() => {
    if (!offline || !show) return;
    const id = setTimeout(() => setOffline(false), 6000);
    return () => clearTimeout(id);
  }, [offline, show, setOffline]);
  if (!offline || !show) return null;
  return (
    <div role="status" className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+80px)] z-50 mx-auto flex max-w-md items-center gap-2 rounded-card bg-ink py-3 pr-3 pl-5 text-bg shadow-[0_12px_28px_-6px_rgba(0,0,0,.3)] lg:bottom-6">
      <p className="flex-1 leading-snug">{t.update.offline}</p>
      <button type="button" className="min-h-12 px-2 opacity-80" onClick={() => setOffline(false)}>{t.common.close}</button>
    </div>
  );
}

/** Works without the database and the dictionary, because either of them may be what failed. */
class Crash extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="screen grid min-h-dvh place-items-center text-center" role="alert">
        <div>
          <h1 className="mb-2 text-[26px]">Щось пішло не так</h1>
          <p className="mb-6 text-muted">Історія тренувань зберігається на пристрої. Перезапусти застосунок.</p>
          <Button onClick={() => location.assign(import.meta.env.BASE_URL)}>Перезапустити</Button>
        </div>
      </main>
    );
  }
}
