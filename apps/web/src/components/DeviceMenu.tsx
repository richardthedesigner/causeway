"use client";
import { PRESETS, type SavedDevice } from "@causeway/profile";
import { Accessibility, Check, ChevronUp, Pencil, Plus } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { deviceLabel, limitsLine, orderDevices, routingFor } from "@/lib/devices";
import { useMenu } from "@/lib/use-menu";
import { useJoiner } from "@/lib/use-design-v3";
import { cn } from "@/lib/utils";

interface Props {
  devices: SavedDevice[];
  activeId: string;
  onPick: (id: string) => void;
  onEdit: () => void;
  onAdd: () => void;
  /** First visit: the button reads "Set up" and opens setup instead of the list. */
  onSetup?: () => void;
  /** A device borrowed for this journey only: the button says "Lulu, this trip". */
  tripLabel?: string;
  /** The id of that borrowed device, so the route screen's line can show its type and limits. */
  tripId?: string;
  /** Show the one-time tip that the button switches device. */
  tip?: boolean;
  onTipSeen?: () => void;
  /** "chip" sits in the search bar; "row" is the full-width line on the route screen (FEAT-21). */
  variant?: "chip" | "row";
}

const typeOf = (d: SavedDevice) => PRESETS[d.profile.preset].label;

/**
 * Who the routes are for, inside the search bar (D-036). A named device
 * shows its name; an unnamed one its icon and type. The list opens upwards,
 * so a thumb on the button never covers it, unless there is only room below.
 * On the route screen it is a full-width line near the top of the panel (FEAT-21).
 */
export function DeviceMenu({ devices, activeId, onPick, onEdit, onAdd, onSetup, tripLabel, tip, onTipSeen, variant = "chip", tripId }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const { open, setOpen, toggle, root } = useMenu(panel);
  /**
   * Where the list sits: just above the button, or under it when there isn't
   * room above (the sheet pulled up, the wide panel), measured on open. It's drawn
   * on the sheet's outer layer (not inside its scrolling body, which clips
   * anything above the sheet's top edge) so focus and keys stay in the sheet.
   */
  const [at, setAt] = useState<{ style: React.CSSProperties; host: HTMLElement } | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const active = devices.find((d) => d.id === activeId) ?? devices[0]!;
  const list = orderDevices(devices);
  const split = list.some((d) => !d.favourite) && list.length > 2;
  const isOpen = open === "device";

  useLayoutEffect(() => {
    if (!isOpen && !said && !tip) return;
    const place = () => {
      const host = root.current?.closest<HTMLElement>("[data-vaul-drawer]") ?? document.body;
      const r = root.current?.getBoundingClientRect();
      const h = host === document.body ? new DOMRect(0, 0, window.innerWidth, window.innerHeight) : host.getBoundingClientRect();
      if (!r) return;
      const need = panel.current?.scrollHeight ?? parseFloat(getComputedStyle(document.documentElement).fontSize) * (isOpen ? 3.5 * list.length + 10 : 5);
      const [above, below] = [r.top - 16, innerHeight - r.bottom - 16];
      const under = above < need && below > above;
      setAt({ style: { ...(under ? { top: r.bottom - h.top + 8 } : { bottom: h.bottom - r.top + 8 }), right: Math.max(8, h.right - r.right), maxHeight: under ? below : above }, host });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [isOpen, said, tip]); // eslint-disable-line react-hooks/exhaustive-deps
  // Opening puts focus on the device in use; arrow keys move through the list.
  useEffect(() => {
    if (isOpen && at) panel.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, [isOpen, at]);
  useEffect(() => {
    if (!said) return;
    const t = setTimeout(() => setSaid(null), 2500);
    return () => clearTimeout(t);
  }, [said]);

  // The search list around us (cmdk) also listens for arrows and Enter; keep those keys to this control.
  const keep = (e: React.KeyboardEvent) => {
    if (["Enter", " ", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) e.stopPropagation();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...(panel.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
  };

  const close = () => {
    setOpen(null);
    root.current?.querySelector<HTMLButtonElement>('[data-menu="device"]')?.focus();
  };
  const pick = (d: SavedDevice) => {
    close();
    if (d.id === activeId && !tripLabel) return;
    onPick(d.id);
    setSaid(`Now using ${deviceLabel(d)}`);
  };

  const row = (d: SavedDevice) => {
    const on = d.id === activeId;
    return (
      <button
        key={d.id}
        type="button"
        role="menuitemradio"
        aria-checked={on}
        onClick={() => pick(d)}
        className={cn("flex min-h-14 items-center gap-3 rounded-xl px-3 py-1.5 text-left", on ? "bg-surface-2" : "hover:bg-surface-2")}
      >
        <span className="grid min-w-0 flex-1 leading-tight">
          <span className="font-bold">
            {deviceLabel(d)}
            {d.favourite ? (
              <span className="text-caution">
                {" "}
                <span aria-hidden>★</span>
                <span className="sr-only">, favourite</span>
              </span>
            ) : null}
          </span>
          {d.name ? <span className="text-sm text-muted">{typeOf(d)}</span> : null}
        </span>
        {on ? <Check aria-hidden className="size-5 shrink-0 text-accent" /> : null}
      </button>
    );
  };

  return (
    <div ref={root} onKeyDown={keep} className="relative max-w-full min-w-0">
      {onSetup && variant !== "row" ? (
        <button type="button" data-menu="device" onClick={onSetup} aria-label="Set up how you get around" className="inline-flex min-h-12 items-center rounded-xl bg-accent px-4 text-sm font-bold text-accent-ink">
          Set up
        </button>
      ) : variant === "row" ? (
        <RowButton
          active={devices.find((d) => d.id === tripId) ?? active}
          trip={!!tripLabel}
          open={isOpen}
          // First visit: nothing saved yet, so Change starts setup rather than a list of one.
          onClick={() => {
            if (onSetup) return onSetup();
            if (tip) onTipSeen?.();
            toggle("device");
          }}
          setup={!!onSetup}
        />
      ) : (
      <button
        type="button"
        data-menu="device"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => {
          if (tip) onTipSeen?.();
          toggle("device");
        }}
        aria-label={tripLabel ? `Routes are for ${tripLabel}, this trip only. Change device` : `Routes are for ${deviceLabel(active)}${active.name ? `, ${typeOf(active)}` : ""}. Change device`}
        className="inline-flex min-h-12 max-w-full min-w-0 items-center gap-1.5 rounded-xl bg-accent px-3 text-sm font-bold text-accent-ink"
      >
        {active.name || tripLabel ? null : <Accessibility aria-hidden className="size-4 shrink-0" strokeWidth={2.6} />}
        <span className="truncate">{tripLabel ? `${tripLabel}, this trip` : deviceLabel(active)}</span>
        <ChevronUp aria-hidden className={cn("size-4 shrink-0 transition-transform", !isOpen && "rotate-180")} strokeWidth={2.6} />
      </button>
      )}

      {isOpen && at ? createPortal(
        <div
          ref={panel}
          role="menu"
          aria-label="Getting around as"
          onKeyDown={(e) => { keep(e); onKey(e); }}
          style={at.style}
          className="absolute z-[60] grid w-72 grid-cols-1 overflow-y-auto max-w-[calc(100vw-2rem)] gap-0.5 rounded-2xl border border-line bg-surface p-2 text-base text-ink shadow-[0_8px_30px_rgb(0_0_0/0.2)]"
        >
          {split ? <p className="m-0 px-3 pt-1 text-xs tracking-wide text-muted uppercase">Favourites</p> : null}
          {list.filter((d) => !split || d.favourite).map(row)}
          {split ? <p className="m-0 px-3 pt-2 text-xs tracking-wide text-muted uppercase">Others</p> : null}
          {split ? list.filter((d) => !d.favourite).map(row) : null}
          <hr className="mx-2 my-1 border-0 border-t border-line" />
          <button type="button" role="menuitem" onClick={() => { close(); onEdit(); }} className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-left hover:bg-surface-2">
            <Pencil aria-hidden className="size-4 text-muted" /> {active.name.trim() ? `Edit ${deviceLabel(active)}` : `Edit and name ${deviceLabel(active)}`}
          </button>
          <button type="button" role="menuitem" onClick={() => { close(); onAdd(); }} className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-left hover:bg-surface-2">
            <Plus aria-hidden className="size-4 text-muted" /> Add a device
          </button>
        </div>,
        at.host,
      ) : null}

      <p role="status" aria-live="polite" className="sr-only">
        {said ?? ""}
      </p>
      {tip && at && !isOpen && !said && !onSetup
        ? createPortal(
            <div role="note" style={at.style} className="absolute z-[60] flex w-64 max-w-[calc(100vw-2rem)] items-start gap-2 rounded-xl bg-accent p-3 text-sm text-accent-ink shadow-lg">
              <p className="m-0 flex-1">Tap {deviceLabel(active)} to switch device or add another.</p>
              <button type="button" onClick={onTipSeen} className="-m-1 min-h-11 shrink-0 rounded-lg px-2 font-bold underline">
                Got it
              </button>
            </div>,
            at.host,
          )
        : null}
      {said && at && !isOpen
        ? createPortal(
            <p aria-hidden style={at.style} className="absolute z-[60] m-0 w-max max-w-[calc(100vw-2rem)] rounded-xl bg-ink px-3 py-2 text-sm font-bold text-surface shadow-lg">
              {said}
            </p>,
            at.host,
          )
        : null}
    </div>
  );
}

/**
 * The route screen's line for who the routes are for (FEAT-21): the name, the
 * type and the limits that shape a route, with "Change" to switch or edit.
 * No aria-label: the visible words are the button's name, so voice control finds it and the two can't drift apart (UPD-08).
 */
function RowButton({ active, trip, open, onClick, setup }: { active: SavedDevice; trip: boolean; open: boolean; onClick: () => void; setup?: boolean }) {
  const who = routingFor(active);
  const joiner = useJoiner();
  return (
    <button
      type="button"
      data-menu="device"
      aria-haspopup={setup ? "dialog" : "menu"}
      aria-expanded={setup ? undefined : open}
      onClick={onClick}
      className="flex min-h-14 w-full min-w-0 items-center gap-3 rounded-2xl border-2 border-line bg-surface-2 px-3 py-2 text-left hover:border-ink v3:rounded-none v3:border-0 v3:border-y v3:bg-transparent v3:px-1"
    >
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-ink">
        <Accessibility className="size-5" strokeWidth={2.4} />
      </span>
      <span className="grid min-w-0 flex-1 leading-snug [overflow-wrap:anywhere]">
        <span>
          <span className="text-muted">Routes are for </span>
          <span className="font-bold">{who.name}</span>
          {who.type ? <span className="text-muted">{joiner}{who.type}</span> : null}
          {trip ? <span className="text-muted">{joiner}this trip only</span> : null}
          <span className="sr-only">. </span>
        </span>
        <span className="text-sm text-muted">
          {limitsLine(active.profile, joiner)}
          <span className="sr-only">. </span>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-accent">
        {setup ? "Set up" : "Change"}
        {setup ? <span className="sr-only"> how you get around</span> : null}
        {setup ? null : <ChevronUp aria-hidden className={cn("size-4 transition-transform", !open && "rotate-180")} strokeWidth={2.6} />}
      </span>
    </button>
  );
}
