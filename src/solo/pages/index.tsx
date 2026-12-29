import { Route, Switch } from 'wouter';
import { NotFound } from '@/pages/NotFound';
import { SoloProvider } from '../ui/useSolo';
import { Dashboard } from './Dashboard';
import { NewCyclePage, PlanPage } from './PlanPages';
import { Builder, ModePage, Programs } from './ProgramPages';
import { ProgressPage, SciencePage, SessionPage } from './ProgressPages';
import { RunPage } from './RunPages';
import { ScenarioPage } from './ScenarioPage';
import { SetupPage } from './SetupPage';
import { TestResultPage, TestsPage } from './TestPages';

/** The whole simulator. It loads on the first visit and shares the calendar with the other modules. */
export default function Solo() {
  return (
    <SoloProvider>
      <Switch>
        <Route path="/solo"><Dashboard /></Route>
        <Route path="/solo/calibration"><SetupPage /></Route>
        <Route path="/solo/scenario/:id">{(p) => <ScenarioPage id={p.id} />}</Route>
        <Route path="/solo/mode/:id">{(p) => <ModePage key={p.id} id={p.id} />}</Route>
        <Route path="/solo/programs"><Programs /></Route>
        <Route path="/solo/builder"><Builder /></Route>
        <Route path="/solo/builder/:id">{(p) => <Builder id={p.id} />}</Route>
        <Route path="/solo/plan"><PlanPage /></Route>
        <Route path="/solo/plan/new"><NewCyclePage /></Route>
        <Route path="/solo/test"><TestsPage /></Route>
        <Route path="/solo/test/:id">{(p) => <TestResultPage id={p.id} />}</Route>
        <Route path="/solo/progress"><ProgressPage /></Route>
        <Route path="/solo/session/:id">{(p) => <SessionPage id={p.id} />}</Route>
        <Route path="/solo/science"><SciencePage /></Route>
        <Route path="/solo-run/:kind/:id">{(p) => <RunPage key={`${p.kind}${p.id}`} kind={p.kind} id={p.id} />}</Route>
        <Route><NotFound /></Route>
      </Switch>
    </SoloProvider>
  );
}
