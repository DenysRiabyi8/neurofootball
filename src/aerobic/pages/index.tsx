import { Route, Switch } from 'wouter';
import { NotFound } from '@/pages/NotFound';
import { AeroProvider } from '../ui/useAero';
import { Dashboard } from './Dashboard';
import { NewPlan, PlanPage } from './PlanPages';
import { AeroProgress, Science } from './ProgressPages';
import { PlannedPage, ProtocolPage, Protocols } from './Protocols';
import { AerobicRun } from './RunPage';
import { Setup } from './Setup';
import { TestPage, Tests } from './Tests';

/** The whole running module. It loads on the first visit and keeps its data apart from the cognitive exercises. */
export default function Aerobic() {
  return (
    <AeroProvider>
      <Switch>
        <Route path="/aerobic"><Dashboard /></Route>
        <Route path="/aerobic/setup"><Setup /></Route>
        <Route path="/aerobic/tests"><Tests /></Route>
        <Route path="/aerobic/test/:id">{(p) => <TestPage id={p.id} />}</Route>
        <Route path="/aerobic/protocols"><Protocols /></Route>
        <Route path="/aerobic/protocol/:id">{(p) => <ProtocolPage id={p.id} />}</Route>
        <Route path="/aerobic/session/:id">{(p) => <PlannedPage id={p.id} />}</Route>
        <Route path="/aerobic/plan"><PlanPage /></Route>
        <Route path="/aerobic/plan/new"><NewPlan /></Route>
        <Route path="/aerobic/progress"><AeroProgress /></Route>
        <Route path="/aerobic/science"><Science /></Route>
        <Route path="/aerobic-run/:protocol/:level/:light/:planned">{(p) => <AerobicRun {...p} />}</Route>
        <Route><NotFound /></Route>
      </Switch>
    </AeroProvider>
  );
}
