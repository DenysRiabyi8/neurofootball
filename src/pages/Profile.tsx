import { ChevronRight, Download, Palette, Smartphone, Trash2, Upload, Volume2 } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { ColorActions, CommandBuilder } from '@/components/SettingsForm';
import { type Backup, BackupError, exportBackup, importBackup, parseBackup, resetStatistics } from '@/database/backup';
import { db } from '@/database/db';
import { Button, Confirm, PageHead, Section, Segmented, Toggle } from '@/design-system/ui';
import { savePrefs, saveProfile, useData, useT } from '@/hooks/useData';
import { promptInstall, useInstall } from '@/services/install';
import { sound } from '@/services/sound';
import { speech } from '@/services/speech';
import type { Position, SkillLevel } from '@/types';
import { dayKey } from '@/utils/date';

const field = 'min-h-13 w-full rounded-control bg-surface px-4 text-[16px]';
const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="block"><span className="mb-1.5 block text-[15px] text-muted">{label}</span>{children}</label>;

function Row({ icon, label, note, onClick, danger }: { icon: ReactNode; label: string; note?: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-h-15 w-full items-center gap-4 border-b border-line py-2.5 text-left last:border-0 ${danger ? 'text-red-ink' : ''}`}>
      <span className="shrink-0" aria-hidden>{icon}</span>
      <span className="flex-1"><span className="block">{label}</span>{note && <span className="block text-[14px] leading-snug text-muted">{note}</span>}</span>
      <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
    </button>
  );
}

export function Profile() {
  const t = useT();
  const p = t.profile;
  const { profile, prefs } = useData();
  const [, go] = useLocation();
  const file = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const [name, setName] = useState(profile.name);
  const [age, setAge] = useState(profile.age?.toString() ?? '');
  const [, voices] = useState(0);
  useEffect(() => speech.onVoices(() => voices((n) => n + 1)), []);
  // An import replaces the profile while the form is open
  useEffect(() => {
    setName(profile.name);
    setAge(profile.age?.toString() ?? '');
  }, [profile.name, profile.age]);

  const saveAge = () => {
    const n = Math.round(Number(age));
    const ok = age.trim() !== '' && n >= 4 && n <= 99;
    setAge(ok ? String(n) : '');
    void saveProfile({ age: ok ? n : null });
  };
  const download = async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await exportBackup(db))], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `neurofootball-${dayKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setMessage({ text: p.exportDone });
  };
  const read = async (f: File | undefined) => {
    if (!f) return;
    try {
      setBackup(parseBackup(await f.text()));
      setMessage(null);
    } catch (e) {
      setMessage({ text: p.importErrors[e instanceof BackupError ? e.code : 'damaged'], bad: true });
    }
  };
  const restore = async () => {
    const b = backup!;
    setBackup(null);
    try {
      setMessage({ text: p.importDone(await importBackup(db, b)) });
    } catch {
      setMessage({ text: p.importErrors.damaged, bad: true });
    }
  };

  return (
    <main className="screen">
      <h1 className="mt-2 text-[36px] leading-tight">{p.title}</h1>
      <Section title={p.about} className="mt-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={p.name}><input className={field} value={name} maxLength={24} autoComplete="given-name" onChange={(e) => setName(e.target.value)} onBlur={() => void saveProfile({ name: name.trim() })} /></Field>
          <Field label={p.age}><input className={field} value={age} inputMode="numeric" maxLength={2} onChange={(e) => setAge(e.target.value.replace(/\D/g, ''))} onBlur={saveAge} /></Field>
          <Field label={p.position}><select className={`${field} pr-11`} value={profile.position} onChange={(e) => void saveProfile({ position: e.target.value as Position })}>{Object.entries(p.positions).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label={p.skill}><select className={`${field} pr-11`} value={profile.skill} onChange={(e) => void saveProfile({ skill: e.target.value as SkillLevel })}>{Object.entries(p.skills).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        </div>
      </Section>

      <Section title={p.app}>
        <div className="space-y-4">
          <div><p className="mb-1.5 text-[15px] text-muted">{p.language}</p><Segmented label={p.language} value={prefs.lang} options={[{ value: 'uk', label: 'Українська' }, { value: 'en', label: 'English' }]} onChange={(lang) => void savePrefs({ lang })} /></div>
          <div><p className="mb-1.5 text-[15px] text-muted">{p.theme}</p><Segmented label={p.theme} value={prefs.theme} options={(['light', 'dark', 'system'] as const).map((v) => ({ value: v, label: p.themes[v] }))} onChange={(theme) => void savePrefs({ theme })} /></div>
          <div><p className="mb-1.5 text-[15px] text-muted">{p.sessionLength}</p><Segmented label={p.sessionLength} value={prefs.sessionMinutes} options={([5, 10, 15, 20] as const).map((v) => ({ value: v, label: t.common.minutes(v) }))} onChange={(sessionMinutes) => void savePrefs({ sessionMinutes })} /></div>
        </div>
      </Section>

      <Section title={p.sound}>
        <Toggle label={p.sounds} checked={prefs.sounds} onChange={(sounds) => void savePrefs({ sounds })} />
        <Toggle label={p.speech} note={speech.hasVoice(prefs.lang) ? p.speechNote : p.noVoice} checked={prefs.speech} onChange={(on) => void savePrefs({ speech: on })} />
        {'audioSession' in navigator && <Toggle label={p.overMute} note={p.overMuteNote} checked={prefs.overMute} onChange={(overMute) => void savePrefs({ overMute })} />}
        <label className="mt-1 block"><span className="flex justify-between"><span>{p.volume}</span><span className="text-muted tabular-nums">{Math.round(prefs.volume * 100)}%</span></span>
          <input type="range" className="range" min={0} max={1} step={0.1} value={prefs.volume} onChange={(e) => void savePrefs({ volume: Number(e.target.value) })} />
        </label>
        <Button variant="outline" className="mt-1 w-full" onClick={() => { sound.unlock(); sound.play('go'); speech.say(t.stage.right); }}><Volume2 size={20} />{p.test}</Button>
      </Section>

      <Section title={p.data}>
        <Row icon={<Palette size={22} />} label={p.actions} onClick={() => go('/actions')} />
        <Row icon={<Smartphone size={22} />} label={p.install} onClick={() => go('/install')} />
        <Row icon={<Download size={22} />} label={p.export} note={p.exportNote} onClick={() => void download()} />
        <Row icon={<Upload size={22} />} label={p.import} note={p.importNote} onClick={() => file.current?.click()} />
        <Row icon={<Trash2 size={22} />} label={p.reset} danger onClick={() => setResetting(true)} />
        <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label={p.import} onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} />
        <p role="status" className={message ? `mt-3 rounded-control px-4 py-3 ${message.bad ? 'bg-red/12 text-red-ink' : 'bg-mint/15 text-mint-ink'}` : ''}>{message?.text}</p>
      </Section>
      <p className="mt-8 text-[14px] leading-relaxed text-muted">{p.disclaimer}</p>
      <p className="mt-2 text-[14px] text-muted">{p.version} {__APP_VERSION__}</p>

      <Confirm open={!!backup} title={p.importTitle} text={backup ? p.importText(backup.data.results.length, String(backup.exportedAt).slice(0, 10)) : ''} confirm={p.importConfirm} onClose={() => setBackup(null)} onConfirm={() => void restore()} />
      <Confirm open={resetting} danger title={p.resetTitle} text={p.resetText} confirm={p.resetConfirm} onClose={() => setResetting(false)}
        onConfirm={() => { setResetting(false); void resetStatistics(db).then(() => setMessage({ text: p.resetDone })); }} />
    </main>
  );
}

export function Actions() {
  const t = useT();
  const [, go] = useLocation();
  return (
    <main className="screen screen-plain">
      <PageHead title={t.profile.actions} onBack={() => go('/profile')} />
      <Section title={t.detail.colorActions} className="mt-5"><ColorActions /></Section>
      <Section title={t.detail.commands}><CommandBuilder /></Section>
    </main>
  );
}

export function Install() {
  const t = useT().install;
  const [, go] = useLocation();
  const { canPrompt, installed } = useInstall();
  const Steps = ({ title, steps }: { title: string; steps: string[] }) => (
    <Section title={title} className="mt-7"><ol className="list-decimal space-y-2 pl-6 leading-snug marker:font-bold marker:text-violet-ink">{steps.map((s) => <li key={s}>{s}</li>)}</ol></Section>
  );
  return (
    <main className="screen screen-plain">
      <PageHead title={t.title} onBack={() => go('/profile')} />
      <p className="mt-2 leading-relaxed text-muted">{installed ? t.installed : t.offline}</p>
      {canPrompt && <Button className="mt-5 w-full" onClick={() => void promptInstall()}><Download size={20} />{t.button}</Button>}
      <Steps title={t.ios} steps={t.iosSteps} />
      <Steps title={t.android} steps={t.androidSteps} />
      <p className="mt-7 rounded-control bg-amber/15 px-4 py-3 text-[15px] leading-relaxed text-amber-ink">{t.dataNote}</p>
    </main>
  );
}
