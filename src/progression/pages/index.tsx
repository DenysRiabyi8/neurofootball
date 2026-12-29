import { Route, Switch } from 'wouter';
import { NotFound } from '@/pages/NotFound';
import { ProgressionProvider } from '../ui/useProgression';
import { Calculator } from './Calculator';
import { Dashboard } from './Dashboard';
import { AerobicForm, ResultForm, StrengthForm } from './Forms';
import { LogPage } from './LogPage';
import { PlanPage } from './PlanPage';
import { RecoveryPage } from './RecoveryPage';
import { SciencePage } from './SciencePage';
import { SessionPage } from './SessionPage';
import { SettingsPage } from './SettingsPage';
import { EditTrack, TrackPage } from './TrackPage';

/** Load progression. It reads the calendar and the logs of running and strength and changes only the health pause. */
export default function Progression() {
  return (
    <ProgressionProvider>
      <Switch>
        <Route path="/progression"><Dashboard /></Route>
        <Route path="/progression/new"><Calculator /></Route>
        <Route path="/progression/new/strength"><StrengthForm /></Route>
        <Route path="/progression/new/aerobic"><AerobicForm /></Route>
        <Route path="/progression/session/:key">{(p) => <SessionPage key={p.key} id={p.key} />}</Route>
        <Route path="/progression/log/:key">{(p) => <LogPage key={p.key} id={p.key} />}</Route>
        <Route path="/progression/track/:id">{(p) => <TrackPage key={p.id} id={p.id} />}</Route>
        <Route path="/progression/track/:id/edit">{(p) => <EditTrack id={p.id} />}</Route>
        <Route path="/progression/track/:id/result">{(p) => <ResultForm id={p.id} />}</Route>
        <Route path="/progression/plan"><PlanPage /></Route>
        <Route path="/progression/recovery"><RecoveryPage /></Route>
        <Route path="/progression/settings"><SettingsPage /></Route>
        <Route path="/progression/science"><SciencePage /></Route>
        <Route><NotFound /></Route>
      </Switch>
    </ProgressionProvider>
  );
}
