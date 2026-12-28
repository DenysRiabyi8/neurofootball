import { Route, Switch } from 'wouter';
import { NotFound } from '@/pages/NotFound';
import { EditPage } from './EditPage';
import { ListPage } from './ListPage';
import { TimerPage } from './TimerPage';

/** Own intervals: build any sequence and run it with sound. */
export default function Intervals() {
  return (
    <Switch>
      <Route path="/intervals"><ListPage /></Route>
      <Route path="/intervals/new"><EditPage /></Route>
      <Route path="/intervals/edit/:id">{(p) => <EditPage key={p.id} id={p.id} />}</Route>
      <Route path="/intervals-run/:id">{(p) => <TimerPage key={p.id} id={p.id} />}</Route>
      <Route><NotFound /></Route>
    </Switch>
  );
}
