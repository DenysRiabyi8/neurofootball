import { Route, Switch } from 'wouter';
import { NotFound } from '@/pages/NotFound';
import { ReactiveProvider } from '../ui/useReactive';
import { Dashboard } from './Dashboard';
import { ExercisePage } from './ExercisePage';
import { NewCyclePage, PlanPage } from './PlanPages';
import { Builder, Programs } from './ProgramPages';
import { ProgressPage, SciencePage, SessionPage } from './ProgressPages';
import { RunPage } from './RunPages';
import { ActionPage, ActionsPage, CalibrationPage } from './SetupPages';
import { TestResultPage, TestsPage } from './TestPages';

/** The whole reactive module. It loads on the first visit and shares the calendar with running and strength. */
export default function Reactive() {
  return (
    <ReactiveProvider>
      <Switch>
        <Route path="/reactive"><Dashboard /></Route>
        <Route path="/reactive/calibration"><CalibrationPage /></Route>
        <Route path="/reactive/exercise/:id">{(p) => <ExercisePage id={p.id} />}</Route>
        <Route path="/reactive/programs"><Programs /></Route>
        <Route path="/reactive/builder"><Builder /></Route>
        <Route path="/reactive/builder/:id">{(p) => <Builder id={p.id} />}</Route>
        <Route path="/reactive/plan"><PlanPage /></Route>
        <Route path="/reactive/plan/new"><NewCyclePage /></Route>
        <Route path="/reactive/test"><TestsPage /></Route>
        <Route path="/reactive/test/:id">{(p) => <TestResultPage id={p.id} />}</Route>
        <Route path="/reactive/progress"><ProgressPage /></Route>
        <Route path="/reactive/session/:id">{(p) => <SessionPage id={p.id} />}</Route>
        <Route path="/reactive/actions"><ActionsPage /></Route>
        <Route path="/reactive/action/:id">{(p) => <ActionPage key={p.id} id={p.id} />}</Route>
        <Route path="/reactive/science"><SciencePage /></Route>
        <Route path="/reactive-run/:kind/:id">{(p) => <RunPage key={`${p.kind}${p.id}`} kind={p.kind} id={p.id} />}</Route>
        <Route><NotFound /></Route>
      </Switch>
    </ReactiveProvider>
  );
}
