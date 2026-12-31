"use client";
import { PRESETS, kerbLimitText, kerbMeans, stepKerbCm, type MobilityPreset, type Profile } from "@causeway/profile";
import { Check, Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { designV3 } from "@/lib/design-flag";
import type { SetupChoice } from "@/lib/devices";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  /** "first": nothing saved yet, so skipping keeps today's default. "add": another device; skipping step 1 cancels. */
  mode: "first" | "add";
  onDone: (c: SetupChoice) => void;
  onSkip: () => void;
}

/** The common answers first, each with the line that tells similar ones apart; everything else one tap away. */
const MAIN: { preset: MobilityPreset; hint: string }[] = [
  { preset: "manual-wheelchair", hint: "Self-propelled" },
  { preset: "manual-wheelchair-companion", hint: "Someone pushes" },
  { preset: "powerchair-light", hint: "Small wheels. Struggles with kerbs, setts and hills" },
  { preset: "powerchair", hint: "Big wheels and batteries. Copes with rougher ground" },
  { preset: "mobility-scooter", hint: "Class 2: 4 mph, pavements only" },
  { preset: "mobility-scooter-road", hint: "Class 3: registered, can use the road at 8 mph" },
];
const MORE: MobilityPreset[] = ["walking-stick", "crutches", "rollator", "pram", "fatigue", "visual-impairment", "walking"];

/** The numbers that decide most routes, in the words the limits screen uses. */
function keyLimits(p: Profile): [string, string][] {
  const pct = (v: number) => (v >= 50 ? "Any" : `${v}%`);
  const steps = !Number.isFinite(p.maxSteps) || p.maxSteps >= 30 ? "Any" : p.maxSteps === 0 ? "None" : `Up to ${p.maxSteps}`;
  const setts = p.surfaces.sett === null ? "Avoid" : p.surfaces.sett >= 0.5 ? "Avoid where possible" : "Fine";
  return [
    ["Steepest uphill", pct(p.maxInclineUpPct)],
    ["Steepest downhill", pct(p.maxInclineDownPct)],
    ["Highest kerb", kerbLimitText(p.maxKerbCm)],
    ["Steps", steps],
    ["Setts and cobbles", setts],
  ];
}

/**
 * First visit and "Add a device" (D-036 step 5): what do you use, what do you
 * call it, check the limits. Every step can be skipped. Full screen on a phone.
 */
export function DeviceSetup({ open, mode, onDone, onSkip }: Props) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [preset, setPreset] = useState<MobilityPreset | null>(null);
  const [more, setMore] = useState(false);
  const [name, setName] = useState("");
  const [favourite, setFavourite] = useState(true);
  // Limits changed on step 3, over the type's own (design v3, FEAT-119).
  const [limits, setLimits] = useState<Partial<Profile>>({});
  // Design v3 (FEAT-77): read after mount, as the export never knows it (design-flag.ts).
  const [v3, setV3] = useState(false);
  useEffect(() => setV3(designV3()), []);

  // Each opening starts clean; a first device is a favourite by default, an added one isn't.
  useEffect(() => {
    if (!open) return;
    setStep(1);
    setPreset(null);
    setMore(false);
    setName("");
    setFavourite(mode === "first");
    setLimits({});
  }, [open, mode]);

  const chosen = preset ?? "manual-wheelchair";
  const done = () => onDone({ preset: chosen, name, favourite, limits });
  const label = name.trim() || PRESETS[chosen].label;
  const titles = { 1: v3 ? "How do you get around?" : "What do you use?", 2: "What do you call it?", 3: `${name.trim() ? `${name.trim()}'s` : "Your"} limits` } as const;

  const option = (k: MobilityPreset, hint?: string) => {
    const on = preset === k;
    // Design v3 (FEAT-77): the chosen one fills saffron and shows its real limits large. The tick and the words
    // carry the choice too, so it never rests on colour.
    if (v3) {
      const p = PRESETS[k];
      return (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={on}
          onClick={() => {
            setPreset(k);
            if (k !== preset) setLimits({});
          }}
          className={cn(
            "grid min-h-14 min-w-0 rounded-[var(--band-radius)] px-4 py-3 text-left leading-tight [overflow-wrap:anywhere]",
            on ? "bg-[var(--caution-fill)] text-[var(--fill-ink)]" : "border border-line hover:border-ink",
          )}
        >
          <span className="flex items-start gap-2">
            <span className="v3-display min-w-0 flex-1 text-lg font-bold">{p.label}</span>
            {on ? <Check aria-hidden className="size-6 shrink-0" /> : null}
          </span>
          {hint ? <span className={cn("mt-0.5 text-sm", on ? "" : "text-muted")}>{hint}</span> : null}
          {on ? (
            <span className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
              <span className="grid">
                <span className="v3-display text-4xl leading-none font-extrabold tabular">{kerbLimitText(p.maxKerbCm)}</span>
                <span className="text-sm font-bold">Highest kerb</span>
              </span>
              <span className="grid">
                <span className="v3-display text-4xl leading-none font-extrabold tabular">{p.maxInclineUpPct >= 50 ? "Any" : `${p.maxInclineUpPct}%`}</span>
                <span className="text-sm font-bold">Steepest uphill</span>
              </span>
            </span>
          ) : null}
          {on && kerbMeans(p.maxKerbCm) ? <span className="mt-2 text-sm">{kerbMeans(p.maxKerbCm)}.</span> : null}
        </button>
      );
    }
    return (
      <button
        key={k}
        type="button"
        role="radio"
        aria-checked={on}
        onClick={() => setPreset(k)}
        className={cn("grid min-h-14 min-w-0 rounded-2xl border px-4 py-2 text-left leading-tight [overflow-wrap:anywhere]", on ? "border-2 border-ink bg-surface-2 px-[15px] py-[7px]" : "border-line hover:border-ink")}
      >
        <span className="font-bold">{PRESETS[k].label}</span>
        {hint ? <span className="mt-0.5 text-sm text-muted">{hint}</span> : null}
      </button>
    );
  };

  // In design v3 the buttons stay in sight under the list: Next was below the fold on a phone.
  const nav = (
    <div className={cn("flex flex-wrap items-center gap-2", !v3 && "mt-6")}>
      {step > 1 ? (
        <Button variant="ghost" className="min-h-12 px-3" onClick={() => setStep((s) => (s - 1) as 1 | 2)}>
          Back
        </Button>
      ) : null}
      <span className="flex-1" />
      {step === 3 ? (
        <Button variant="primary" className="min-h-12 px-6" onClick={done}>
          Save {label}
        </Button>
      ) : (
        <>
          <Button variant="ghost" className="min-h-12 px-3" onClick={step === 1 ? onSkip : () => { setName(""); setStep(3); }}>
            {step === 1 ? (mode === "first" ? "Skip for now" : "Cancel") : "Skip"}
          </Button>
          <Button variant="primary" className="min-h-12 px-6" disabled={step === 1 && !preset} onClick={() => setStep((s) => (s + 1) as 2 | 3)}>
            Next
          </Button>
        </>
      )}
    </div>
  );

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onSkip()}>
      <SheetContent
        title={titles[step]}
        footer={v3 ? nav : undefined}
        description={`Step ${step} of 3. ${step === 1 ? "You can add more devices later." : step === 2 ? "Optional. Lots of people name their chair; it's how you'll switch between devices." : `Starting figures for ${PRESETS[chosen].label.toLowerCase()}. ${v3 ? "Change any that aren't right for you, now or later." : "Change any you know are different from Edit, any time."}`}`}
        className="max-md:inset-0 max-md:max-h-none max-md:max-w-none max-md:rounded-none max-md:pt-[env(safe-area-inset-top,0px)]"
      >
        <div className="mb-5 flex gap-1.5" aria-hidden>
          {[1, 2, 3].map((n) => (
            <span key={n} className={cn("h-1 flex-1 rounded-full", n <= step ? "bg-ink" : "bg-line")} />
          ))}
        </div>

        {step === 1 ? (
          <div className="grid gap-4">
            <div role="radiogroup" aria-label="What do you use?" className="grid gap-2">
              {MAIN.map((m) => option(m.preset, m.hint))}
              {more || v3 ? MORE.map((k) => option(k)) : null}
            </div>
            {!more && !v3 ? (
              <Button variant="ghost" className="min-h-12 justify-self-start px-3" onClick={() => setMore(true)}>
                Something else: walking aids, pram, other needs
              </Button>
            ) : null}
          </div>
        ) : step === 2 ? (
          <div className="grid gap-4">
            <label className="grid gap-1.5">
              <span className="font-bold">Name</span>
              <input
                id="setup-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 40))}
                placeholder={PRESETS[chosen].label}
                autoComplete="off"
                autoFocus
                className="min-h-12 w-full min-w-0 rounded-xl border-2 border-ink bg-surface px-3 text-lg text-ink focus:border-accent focus:outline-none"
              />
              <span className="text-sm text-muted">For example: Cherry, Dad&apos;s chair, the red one.</span>
            </label>
            <label htmlFor="setup-favourite" className="flex min-h-12 cursor-pointer items-center justify-between gap-4">
              <span className="grid">
                <span>Favourite</span>
                <span className="text-sm text-muted">Favourites stay at the top of the list.</span>
              </span>
              <Switch id="setup-favourite" checked={favourite} onCheckedChange={setFavourite} />
            </label>
          </div>
        ) : v3 ? (
          <LimitRows profile={{ ...PRESETS[chosen], ...limits }} onChange={(patch) => setLimits((l) => ({ ...l, ...patch }))} />
        ) : (
          <dl className="m-0 grid border-t border-line">
            {keyLimits(PRESETS[chosen]).map(([k, v]) => (
              <div key={k} className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 border-b border-line py-1">
                <dt>{k}</dt>
                <dd className={"m-0 font-mono font-semibold tabular"}>{v}</dd>
              </div>
            ))}
          </dl>
        )}

        {v3 ? null : nav}
      </SheetContent>
    </Sheet>
  );
}

const STEEPEST = 20;
const MOST_STEPS = 30;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Step 3 in design v3 (FEAT-119): each limit with its own minus and plus, so a wrong one is put right where it's read. */
function LimitRows({ profile: p, onChange }: { profile: Profile; onChange: (patch: Partial<Profile>) => void }) {
  const steps = Number.isFinite(p.maxSteps) ? Math.min(p.maxSteps, MOST_STEPS) : MOST_STEPS;
  const [up, down] = [Math.min(p.maxInclineUpPct, STEEPEST), Math.min(p.maxInclineDownPct, STEEPEST)];
  const shown = Object.fromEntries(keyLimits(p));
  const rows: { label: string; note?: string | null; onStep: (d: 1 | -1) => void; min: boolean; max: boolean }[] = [
    { label: "Steepest uphill", min: up <= 2, max: up >= STEEPEST, onStep: (d) => onChange({ maxInclineUpPct: clamp(up + d, 2, STEEPEST), comfortInclinePct: Math.min(p.comfortInclinePct, clamp(up + d, 2, STEEPEST)) }) },
    { label: "Steepest downhill", min: down <= 2, max: down >= STEEPEST, onStep: (d) => onChange({ maxInclineDownPct: clamp(down + d, 2, STEEPEST) }) },
    { label: "Highest kerb", note: kerbMeans(p.maxKerbCm), min: p.maxKerbCm <= 0, max: p.maxKerbCm >= 20, onStep: (d) => onChange({ maxKerbCm: stepKerbCm(p.maxKerbCm, d) }) },
    {
      label: "Steps",
      min: steps <= 0,
      max: steps >= MOST_STEPS,
      onStep: (d) => {
        const v = clamp(steps + d, 0, MOST_STEPS);
        onChange({ maxSteps: v >= MOST_STEPS ? Infinity : v });
      },
    },
  ];
  const avoid = p.surfaces.sett === null;
  const button = "grid size-[48px] shrink-0 place-items-center rounded-full border-2 border-ink aria-disabled:border-line aria-disabled:text-muted";
  return (
    <div className="grid">
      {rows.map((r) => (
        <div key={r.label} role="group" aria-label={r.label} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line py-2.5">
          <span className="grid min-w-0 flex-[1_1_min(100%,8rem)]">
            <span>{r.label}</span>
            {r.note ? <span className="text-sm text-muted">{r.note}</span> : null}
          </span>
          <span className="flex items-center gap-2">
            <button type="button" className={button} aria-disabled={r.min} aria-label={`${r.label}: less`} onClick={() => r.onStep(-1)}>
              <Minus aria-hidden className="size-5" strokeWidth={2.6} />
            </button>
            <span aria-live="polite" className="v3-display min-w-[72px] text-center text-xl leading-tight font-bold tabular">
              {shown[r.label]}
            </span>
            <button type="button" className={button} aria-disabled={r.max} aria-label={`${r.label}: more`} onClick={() => r.onStep(1)}>
              <Plus aria-hidden className="size-5" strokeWidth={2.6} />
            </button>
          </span>
        </div>
      ))}
      <label htmlFor="setup-setts" className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-2">
        <span>Avoid setts and cobbles</span>
        <Switch
          id="setup-setts"
          checked={avoid}
          onCheckedChange={(v) => {
            const own = PRESETS[p.preset].surfaces;
            onChange({ surfaces: { ...p.surfaces, sett: v ? null : (own.sett ?? 0.5), cobblestone: v ? null : (own.cobblestone ?? 0.8) } });
          }}
        />
      </label>
    </div>
  );
}
