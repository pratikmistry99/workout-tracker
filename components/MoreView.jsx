import React, { useRef } from 'react';
import { ChevronRight, Calculator, Download, Upload, LogOut, Pencil, Watch } from 'lucide-react';
import { WORKOUT_COLORS } from '../data/workouts';
import { PageHeader, Toggle } from './ui';

function Section({ title, children }) {
  return (
    <div className="mb-6">
      <div className="label px-1 mb-2">{title}</div>
      <div className="card px-4 divide-y divide-white/[0.06]">{children}</div>
    </div>
  );
}

function Row({ Icon, label, hint, onClick, danger, right }) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3.5 py-3.5 text-left ${danger ? 'text-red-400' : 'text-zinc-100'}`}>
      {Icon && <Icon className={`w-5 h-5 flex-shrink-0 ${danger ? '' : 'text-zinc-500'}`} />}
      <div className="flex-1 min-w-0">
        <div className="text-[15px] font-medium">{label}</div>
        {hint && <div className="text-xs text-zinc-500 mt-0.5">{hint}</div>}
      </div>
      {right ?? (!danger && <ChevronRight className="w-4 h-4 text-zinc-600" />)}
    </button>
  );
}

export function MoreView({ user, workouts, settings, onSettings, onEditProgram, onPlates, onExport, onImport, onLogout, google = {}, onConnectGoogle, onDisconnectGoogle }) {
  const fileRef = useRef(null);
  const initial = (user?.name || '?')[0].toUpperCase();

  return (
    <div className="max-w-lg mx-auto px-4 pb-36">
      <div className="px-1"><PageHeader title="More" /></div>

      <div className="card p-4 flex items-center gap-4 mb-6">
        <div className="w-14 h-14 rounded-2xl bg-lime-400 text-black flex items-center justify-center font-display text-3xl font-bold">{initial}</div>
        <div>
          <div className="text-lg font-semibold">{user?.name}</div>
          <div className="text-sm text-zinc-500 font-mono">@{user?.username}</div>
        </div>
      </div>

      <Section title="Programs">
        {Object.entries(workouts).map(([id, w]) => (
          <Row
            key={id}
            Icon={Pencil}
            label={w.name}
            hint={`${w.exercises.length} exercises · ${w.subtitle}`}
            onClick={() => onEditProgram(id)}
            right={<span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full" style={{ background: WORKOUT_COLORS[id]?.hex }} /><ChevronRight className="w-4 h-4 text-zinc-600" /></span>}
          />
        ))}
      </Section>

      <Section title="In the gym">
        <Toggle label="Keep screen on" hint="During a workout, so you never have to unlock" checked={settings.wakeLock} onChange={(v) => onSettings({ wakeLock: v })} />
        <Toggle label="Auto-start rest timer" hint="Starts when you log a set, using each exercise's rest time" checked={settings.autoRest} onChange={(v) => onSettings({ autoRest: v })} />
        <Toggle label="Rest timer sound" hint="Beeps for the last 3 seconds" checked={settings.sound} onChange={(v) => onSettings({ sound: v })} />
        <Toggle label="Vibration" hint="Android only. iPhones don't allow it from web apps" checked={settings.vibrate} onChange={(v) => onSettings({ vibrate: v })} />
        <div className="py-3.5">
          <div className="text-[15px] font-medium mb-2.5">Weight step</div>
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2.5, 5, 10].map((n) => (
              <button key={n} onClick={() => onSettings({ weightStep: n })} className={`chip h-10 ${settings.weightStep === n ? 'chip-on' : ''}`}>
                {n} lb
              </button>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Google Health">
        <div className="py-3.5 flex items-center gap-3.5">
          <Watch className="w-5 h-5 text-zinc-500 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-[15px] font-medium flex items-center gap-2">
              Watch data
              {google.connected && <span className="text-[10px] font-bold uppercase tracking-wider text-lime-400 bg-lime-400/10 px-1.5 py-0.5 rounded">Connected</span>}
            </div>
            <div className="text-xs text-zinc-500 mt-0.5">
              {!google.checked ? 'Checking…'
                : !google.configured ? 'Not set up on the server yet'
                : google.connected ? 'Heart rate and calories are added when you finish a workout'
                : google.reason === 'reconnect' ? 'Sign-in expired. Reconnect to keep syncing.'
                : 'Add heart rate and calories from your watch to each workout'}
            </div>
          </div>
          {google.configured && (google.connected ? (
            <button onClick={onDisconnectGoogle} className="chip h-9">Disconnect</button>
          ) : (
            <button onClick={onConnectGoogle} className="chip chip-on h-9">{google.reason === 'reconnect' ? 'Reconnect' : 'Connect'}</button>
          ))}
        </div>
      </Section>

      <Section title="Tools">
        <Row Icon={Calculator} label="Plate calculator" onClick={() => onPlates('')} />
      </Section>

      <Section title="Your data">
        <Row Icon={Download} label="Export backup" hint="Data only lives on this phone. Back up now and then." onClick={onExport} />
        <Row Icon={Upload} label="Restore backup" hint="Replaces everything with a backup file" onClick={() => fileRef.current?.click()} />
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) onImport(file);
          }}
        />
      </Section>

      <div className="card px-4 mb-6">
        <Row Icon={LogOut} label="Log out" onClick={onLogout} danger />
      </div>
    </div>
  );
}
