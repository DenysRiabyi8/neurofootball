import { Route, Switch } from 'wouter';
import { NotFound } from '@/pages/NotFound';
import { StrengthProvider } from '../ui/useStrength';
import { Dashboard } from './Dashboard';
import { ExercisePage, Library } from './LibraryPages';
import { NewStrengthPlan, StrengthPlanPage } from './PlanPages';
import { StrengthProgress, StrengthScience } from './ProgressPages';
import { FreeSession, PlannedSessionPage } from './SessionPage';
import { StrengthSetup } from './Setup';
import { StrengthTestPage, StrengthTests } from './TestPages';
import { Workout } from './Workout';

/** The whole strength module. It loads on the first visit and shares only the calendar with running. */
export default function Strength() {
  return (
    <StrengthProvider>
      <Switch>
        <Route path="/strength"><Dashboard /></Route>
        <Route path="/strength/setup"><StrengthSetup /></Route>
        <Route path="/strength/tests"><StrengthTests /></Route>
        <Route path="/strength/test/:id">{(p) => <StrengthTestPage id={p.id} />}</Route>
        <Route path="/strength/exercises"><Library /></Route>
        <Route path="/strength/exercise/:id">{(p) => <ExercisePage id={p.id} />}</Route>
        <Route path="/strength/session/free"><FreeSession /></Route>
        <Route path="/strength/session/:id">{(p) => <PlannedSessionPage key={p.id} id={p.id} />}</Route>
        <Route path="/strength/plan"><StrengthPlanPage /></Route>
        <Route path="/strength/plan/new"><NewStrengthPlan /></Route>
        <Route path="/strength/progress"><StrengthProgress /></Route>
        <Route path="/strength/science"><StrengthScience /></Route>
        <Route path="/strength-run"><Workout /></Route>
        <Route><NotFound /></Route>
      </Switch>
    </StrengthProvider>
  );
}
