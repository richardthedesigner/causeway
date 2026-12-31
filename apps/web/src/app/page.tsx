"use client";
import { useAfterPaint } from "@/lib/after-paint";
import { distanceUnit, learnPace, type Profile } from "@causeway/profile";
import { conditionsFromOpenMeteo, forecastConditions, getJson, openMeteoUrl, riverHigh, type OpenMeteoResponse } from "@causeway/live";
import { categoryInfo, evidence, haversine, LEVEL_LABEL, reportLevel } from "@causeway/graph";
import { ChevronLeft, MapPinPlus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapChrome, type Ground } from "@/components/MapChrome";
import { MapView } from "@/components/MapView";
import { DeviceMenu } from "@/components/DeviceMenu";
import { DeviceEditor } from "@/components/DeviceEditor";
import { DeviceSetup } from "@/components/DeviceSetup";
import { NavView, type Me } from "@/components/NavView";
import { UpdatePrompt } from "@/components/UpdatePrompt";
import { NoteSheet, type NoteAbout } from "@/components/NoteSheet";
import { goodNotes, goodTargets, noteWhere, problemChoices } from "@/lib/how-was-it";
import { deviceAuthor, saveNote } from "@/lib/notes-store";
import { PlaceIcon, PlaceSearch } from "@/components/PlaceSearch";
import { ReportSheet } from "@/components/ReportSheet";
import { RoutePanel } from "@/components/RoutePanel";
import { TripSettings, WhenPicker } from "@/components/TripSettings";
import { designV3 } from "@/lib/design-flag";
import { preloadStone } from "@/components/v3/stone-image";
import { Stone } from "@/components/v3/Stone";
import { PlaceRow } from "@/components/v3/PlaceRow";
import { MyDataSheet } from "@/components/MyDataSheet";
import { OfflineCard } from "@/components/OfflineCard";
import { useInstall } from "@/lib/install";
import { useCityPack } from "@/lib/use-city-pack";
import { CommunityAddSheet, CommunityDetailSheet, PlacingBar, type Draft } from "@/components/Community";
import { loadFilter, saveFilter, DEFAULT_FILTER, type CommunityFilter } from "@/lib/community-store";
import { useCommunity } from "@/lib/use-community";
import { NoSignal } from "@/components/NoSignal";
import { useOnline } from "@/lib/use-online";
import { walkedRoute } from "@/lib/walked-route";
import { loadMapContrast, mapContrastOn, saveMapContrast } from "@/lib/map-contrast";
import { VerdictPill } from "@/components/RouteStrip";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CommandGroup, CommandItem } from "@/components/ui/command";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { CITIES, cityById, type City } from "@/lib/cities";
import { cityPreview, openCities } from "@/lib/city-preview";
import { parseShare, shareUrl, withoutShare, type SharedJourney } from "@/lib/share-link";
import type { Place, PlannedRoute, RouteUnknown } from "@/lib/plan-types";
import { activeDevice, deviceLabel, FIRST_VISIT, loadDeviceState, saveDeviceState, setTip, tipPending, withActive, withActiveName, withActiveProfile, withDeviceProfile, withFavourite, withoutDevice, withSetup, type DeviceState } from "@/lib/devices";
import { addRecent, loadRecents } from "@/lib/recents";
import { loadSaved, savedMarkers, savePlace, unsavePlace, type SavedPlace } from "@/lib/saved-places";
import { SavePlace } from "@/components/SavePlace";
import { useNotes } from "@/lib/use-notes";
import { hoursText, setBankHolidays } from "@/lib/opening-hours";
import { toiletsAlong } from "@/lib/toilets";
import { coolSpacesNear } from "@/lib/cool-spaces";
import { usePlaces } from "@/lib/use-places";
import { departure, usePlanner, type Conditions } from "@/lib/use-planner";
import { canLocate, getPosition, pageBase } from "@/lib/native";

/** When you'd reach a point this far along the route, at the route's average pace. */
const passingAt = (r: PlannedRoute, leave: Date) => {
  const t0 = leave.getTime(),
    mps = r.summary.distanceM / Math.max(60, r.summary.minutes * 60);
  return (m: number) => new Date(t0 + (m / mps) * 1000);
};

const PRESET_CONDITIONS: Record<Ground, Conditions> = {
  dry: { wet: false, ice: false, summary: "Dry", source: "Set by you" },
  wet: { wet: true, ice: false, summary: "Wet: setts and slabs are slippery", source: "Set by you" },
  ice: { wet: true, ice: true, summary: "Icy: steep and sett sections ruled out", source: "Set by you" },
};

type View = "home" | "from" | "route";

/**
 * Where the journey starts (FEAT-20, D-073). Until someone picks a destination nobody has said: "ask". Then the phone is
 * asked where you are ("locating", then "here"), or you pick a place ("chosen"). The rest say why the phone couldn't help.
 */
type Start = "ask" | "locating" | "here" | "chosen" | "denied" | "nofix" | "outside" | "unsupported";

const CITY_KEY = "causewayside.city.v1";
// full: change the 6dvh padding on the drawer body with it.
const SNAP = { peek: 0.24, half: 0.52, full: 0.94 };


/**
 * One question first: can I get there? The map fills the screen; one sheet
 * at the bottom holds search (in thumb reach, with who the routes are for
 * inside it), then the routes, each with its verdict before its time.
 */
export default function Home() {
  const [city, setCity] = useState<City>(CITIES[0]!);
  // Keep the city on this phone and install the app (WIN-07, D-118).
  const pack = useCityPack(city);
  const { way: installWay, install } = useInstall();
  const [dataOpen, setDataOpen] = useState(false);
  // Design v3 (FEAT-81): read after mount, as the export never knows it (design-flag.ts).
  const [v3, setV3] = useState(false);
  // Something is typed in "Where to?": the results have the sheet to themselves.
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    if (!designV3()) return;
    setV3(true);
    // The route screen and the stones come with the start screen, so a first route still opens after the signal goes (SMALL-06).
    void import("@/components/v3/RouteWay").catch(() => undefined);
    for (const state of ["fits", "unsure", "nope"] as const) preloadStone(state);
  }, []);
  const online = useOnline();
  // Opening hours everywhere follow this city's bank holidays; set before anything below reads them (idempotent).
  setBankHolidays(city.holidays);
  /** A journey someone shared (WIN-04): applied once the page is up, then cleared from the address bar. */
  const [sharedJourney, setSharedJourney] = useState<SharedJourney | null>(null);
  /** Cities in preview (WIN-09) join the picker only with `?preview`. */
  const [previewCities, setPreviewCities] = useState(false);
  useEffect(() => {
    const preview = cityPreview();
    setPreviewCities(preview);
    const s = parseShare(location.search);
    if (s && (preview || !s.city.preview)) {
      history.replaceState(history.state, "", withoutShare(location.href));
      setCity(s.city);
      setFrom(s.from ?? s.city.start);
      setSharedJourney(s);
      return;
    }
    try {
      const saved = localStorage.getItem(CITY_KEY);
      if (saved) {
        const c = cityById(saved);
        if (c.preview && !preview) return;
        setCity(c);
        // Start in the saved city too, not at the first city's default start.
        setFrom(c.start);
      }
    } catch {
      /* no storage: default city */
    }
  }, []);
  const planner = usePlanner(city);
  const index = usePlaces(city, planner.ready?.places ?? null);
  // The base map waits for the graph and search index, so "Where to?" doesn't share the line with tiles (SPEED-08, D-077).
  // It stays on once released for a city; a failed graph releases it too, so the map still draws.
  // Right after a city switch, index and error still belong to the old city, so that run is skipped.
  const [mapCity, setMapCity] = useState<string | null>(null);
  const mapNetwork = useAfterPaint(planner.ready?.network ?? null);
  const indexCity = useRef(city.id);
  useEffect(() => {
    const switched = indexCity.current !== city.id;
    indexCity.current = city.id;
    // On a repeat visit the tiles come from the cache, so the map starts at once (SPEED-26, D-130). The search index still waits: measured, reading it alongside the graph cost about 1 s.
    if (!switched && (index || planner.error || !!navigator.serviceWorker?.controller)) setMapCity(city.id);
  }, [index, planner.error, city.id]);
  // Venues with an accessible toilet go to the router, so "Past more toilets" can use them (public ones are in the graph).
  useEffect(() => {
    if (!index) return;
    // Venues with an accessible toilet, and Toilet Map and TfL station toilets OSM hasn't mapped (OSM's public toilets are in the graph already). Toilets inside the ticket gates need a ticket, so they stay out.
    const extra = (e: (typeof index.entries)[number]) => (e.cat !== "amenity=toilets" ? e.access?.["toilets:wheelchair"] === "yes" : /^(toiletmap|tfl-toilet):/.test(e.place.id) && e.access?.wheelchair === "yes" && e.access.access !== "customers");
    // Where OSM and the Toilet Map disagree on access, the toilet isn't counted on routes either way (D-065).
    planner.sendToilets(
      index.entries.filter((e) => !e.disputed && extra(e) && hoursText(e.access?.opening_hours, new Date())?.open !== false).map((e) => ({ lon: e.place.lon, lat: e.place.lat, name: e.place.name })),
      index.entries.filter((e) => e.disputed).map((e) => ({ lon: e.place.lon, lat: e.place.lat })),
    );
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps
  // Server render and first paint use the first-visit default; the saved devices load on mount.
  const [devices, setDevices] = useState<DeviceState>(FIRST_VISIT);
  const [setup, setSetup] = useState<"first" | "add" | null>(null);
  const [tip, setTipShown] = useState(false);
  const device = activeDevice(devices);
  const profile = device.profile;
  const [modeOpen, setModeOpen] = useState(false);
  const [from, setFrom] = useState<Place>(CITIES[0]!.start);
  const [to, setTo] = useState<Place | null>(null);
  const [view, setView] = useState<View>("home");
  const [start, setStart] = useState<Start>("ask");
  const startKnown = start === "here" || start === "chosen";
  /** Bumped to move keyboard focus to the From field once the route screen is up. */
  const [focusFrom, setFocusFrom] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [ground0, setConditions] = useState<Conditions>({ ...PRESET_CONDITIONS.dry, summary: "Checking the weather", source: "Open-Meteo" });
  // Leaving later: everything time-dependent follows it (D-040).
  const [leaveAt, setLeaveAt] = useState<Date | null>(null);
  // Or arriving by a time (WIN-05, D-114): the router finds when to leave. One or the other, never both.
  const [arriveBy, setArriveBy] = useState<Date | null>(null);
  const leaveAtTime = useCallback((d: Date | null) => {
    setArriveBy(null);
    setLeaveAt(d);
  }, []);
  const arriveAtTime = useCallback((d: Date | null) => {
    setLeaveAt(null);
    setArriveBy(d);
  }, []);
  // The weather for an arrive-by trip: half an hour before, steady while the leaving time is worked out.
  const weatherAt = useMemo(() => leaveAt ?? (arriveBy ? new Date(arriveBy.getTime() - 30 * 60_000) : null), [leaveAt, arriveBy]);
  // Gusts come with the weather but stay when you set the ground yourself (D-066).
  const [gust, setGust] = useState<Conditions["gust"]>(undefined);
  const conditions = useMemo(() => ({ ...ground0, leaveAt, arriveBy, ...(gust ? { gust } : {}) }), [ground0, leaveAt, arriveBy, gust]);
  const [showSlopes, setShowSlopes] = useState(false);
  // High-contrast map (SMALL-05): on for the low-vision device or when the phone asks, unless changed in the layers menu.
  const [contrastChoice, setContrastChoice] = useState<boolean | null>(null);
  const phoneAsksContrast = useMediaQuery("(prefers-contrast: more)");
  useEffect(() => setContrastChoice(loadMapContrast()), []);
  const highContrast = mapContrastOn(contrastChoice, profile.preset, phoneAsksContrast);
  const chooseContrast = (v: boolean) => {
    setContrastChoice(v);
    saveMapContrast(v);
  };
  const [snap, setSnap] = useState<number | string | null>(SNAP.half);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [focus, setFocus] = useState<{ lon: number; lat: number; n: number } | null>(null);
  const [pin, setPin] = useState<Place | null>(null);
  const [navigating, setNavigating] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [reportAt, setReportAt] = useState<{ lon: number; lat: number; accuracyM: number | null; label: string; about?: RouteUnknown } | null>(null);
  const [noteChoices, setNoteChoices] = useState<NoteAbout[] | null>(null);
  /** "How was it?" said mixed or bad: the note sheet opens with that answer (FEAT-93). */
  const [noteSentiment, setNoteSentiment] = useState<"mixed" | "bad" | null>(null);
  /** A limit stretched for this journey only. Never saved; cleared when the journey changes. */
  const [once, setOnce] = useState<{ patch: Partial<Profile>; what: string[] } | null>(null);
  const [recents, setRecents] = useState<Place[]>([]);
  const [saved, setSaved] = useState<SavedPlace[]>([]);
  const wide = useWide();

  useEffect(() => {
    setDevices(loadDeviceState(undefined, { demo: new URLSearchParams(location.search).get("demo") === "devices" }));
    setTipShown(tipPending());
  }, []);
  useEffect(() => {
    setRecents(loadRecents(city.id));
    setSaved(loadSaved(city.id));
  }, [city]);
  // Saved places come first in search; a recent that's also saved shows once, under its name.
  const recentOnly = recents.filter((p) => !saved.some((s) => s.place.id === p.id));
  const shared = useNotes(city.id);
  const cityNotes = shared.notes;
  // Community reports (FEAT-35): everyone's, and yours, for the map and for routes.
  const community = useCommunity(city.id);
  const [communityFilter, setCommunityFilter] = useState<CommunityFilter>(DEFAULT_FILTER);
  useEffect(() => setCommunityFilter(loadFilter()), []);
  const chooseCommunityFilter = (f: CommunityFilter) => {
    setCommunityFilter(f);
    saveFilter(f);
  };
  const [addOpen, setAddOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [placing, setPlacing] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const detail = community.reports.find((r) => r.id === detailId) ?? null;
  // Large text leaves little room at half height: open the sheet fully instead.
  // Read when the sheet opens, not once at load, so text enlarged after the page loaded counts too (STAB-18).
  const open = (s: number) => setSnap(parseFloat(getComputedStyle(document.documentElement).fontSize) >= 20 ? SNAP.full : s);

  const ground: Ground = conditions.ice ? "ice" : conditions.wet ? "wet" : "dry";
  /** A saved device used for this journey only ("Use Lulu for this trip"); never saved. */
  const [trip, setTrip] = useState<string | null>(null);
  /** The previous device's best time for this journey, kept when switching so the route can say what changed. */
  const [compare, setCompare] = useState<{ label: string; minutes: number | null } | null>(null);
  const routeDevice = devices.devices.find((d) => d.id === trip) ?? device;
  const routeProfile = useMemo(() => (once ? { ...routeDevice.profile, ...once.patch } : routeDevice.profile), [routeDevice, once]);
  // A new journey starts with your own device and nothing to compare.
  useEffect(() => {
    setTrip(null);
    setCompare(null);
  }, [from.id, to?.id, city.id]);

  const switchCity = (c: City) => {
    setCity(c);
    setFrom(c.start);
    setStart("ask");
    setGeoError(null);
    setTo(null);
    setPin(null);
    setOnce(null);
    setView("home");
    try {
      localStorage.setItem(CITY_KEY, c.id);
    } catch {
      /* not remembered; fine */
    }
  };

  // Live weather sets the ground; the user can override it from the chip.
  useEffect(() => {
    const ctl = new AbortController();
    // Ten seconds, then the dry fallback below, rather than waiting on a feed that never answers (STAB-05).
    getJson<OpenMeteoResponse>(openMeteoUrl(...city.weatherAt), "Open-Meteo", { signal: ctl.signal })
      .then((j) => {
        const later = weatherAt && weatherAt.getTime() > Date.now() + 45 * 60_000;
        const c = later ? forecastConditions(j, weatherAt) : conditionsFromOpenMeteo(j);
        setConditions({ wet: c.wet, ice: c.ice, summary: c.summary, source: later ? "From the Open-Meteo forecast" : `From Open-Meteo at ${c.observedAt.slice(11, 16)} UTC` });
        setGust(c.gust);
      })
      // A cancelled check (the city or leaving time changed) isn't a failure: the next one is already on its way.
      .catch(() => {
        if (ctl.signal.aborted) return;
        setConditions({ ...PRESET_CONDITIONS.dry, summary: "Couldn't check the weather, so we're assuming dry", source: "Change it if the ground is wet or icy" });
        setGust(undefined);
      });
    return () => ctl.abort();
  }, [city, weatherAt]);

  const changeDevices = useCallback((f: (s: DeviceState) => DeviceState) => {
    setDevices((s) => {
      // Any saved change ends the first visit.
      const next = { ...f(s), fresh: false };
      saveDeviceState(next);
      return next;
    });
  }, []);
  const updateProfile = useCallback((p: Profile) => changeDevices((s) => withActiveProfile(s, p)), [changeDevices]);

  // A refresh that changes nothing for the route doesn't re-plan: only a different alert, or the river crossing its line (D-066).
  const alertKey = JSON.stringify(planner.healthAlert.state === "ok" ? planner.healthAlert.alert : null);
  const riverKey = riverHigh(planner.area.river);
  // A note or report made on the way (or on arrival) must not re-plan the journey you're on: that would start the
  // navigation again. It counts once the journey ends.
  const planNotes = useHeld(cityNotes, navigating);
  const planReports = useHeld(community.reports, navigating);
  // Re-plan whenever the journey, the person or the ground changes.
  const planInputs = [planner.ready, startKnown, from, to, routeProfile, conditions, planner.lifts, alertKey, riverKey, planNotes, planReports] as const;
  /** The inputs of a plan already sent when the destination was picked, so the effect doesn't send it again. */
  const sentEarly = useRef<readonly unknown[] | null>(null);
  useEffect(() => {
    if (!planner.ready || !to || !startKnown) return;
    const early = sentEarly.current;
    sentEarly.current = null;
    if (!early || early.some((v, i) => !Object.is(v, planInputs[i]))) planner.plan(from, to, routeProfile, conditions, planNotes, planReports);
    setSelected(null);
  }, planInputs); // eslint-disable-line react-hooks/exhaustive-deps
  /**
   * Picking a destination re-renders much of the page, about 0.4 s on a slow phone, before the effect above
   * runs. Sending the plan from the tap itself lets the worker search while that happens (SPEED-35, D-140).
   */
  const planNow = (p: Place, here?: Place) => {
    if (!planner.ready || !(here || startKnown) || once) return;
    planner.plan(here ?? from, p, routeProfile, conditions, planNotes, planReports);
    sentEarly.current = planInputs.map((v, i) => (i === 1 && here ? true : i === 2 && here ? here : i === 3 ? p : v));
  };
  /**
   * Where you are, asked quietly when you start typing a destination, but only if you've already let Causeway use
   * your location: no prompt, and the position stays on this phone (D-009). Picking the destination then plans at
   * once, as a fresh ask would return the same position (it accepts one up to 30 s old).
   */
  const warmPos = useRef<{ lon: number; lat: number; at: number } | null>(null);
  const warmLocate = () => {
    if (start === "chosen" || !canLocate() || !navigator.permissions) return;
    navigator.permissions
      .query({ name: "geolocation" })
      .then((s) => {
        if (s.state !== "granted") return;
        getPosition(
          (pos) => void (warmPos.current = { lon: pos.coords.longitude, lat: pos.coords.latitude, at: Date.now() }),
          () => undefined,
          { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
        );
      })
      .catch(() => undefined);
  };

  // Nothing fits for this device: would another saved device get there?
  const others = devices.devices.filter((d) => d.id !== routeDevice.id);
  useEffect(() => {
    if (!planner.ready || !to || planner.result?.status !== "none" || once || !others.length) return planner.fits(from, from, [], conditions);
    planner.fits(from, to, others.map((d) => ({ key: d.id, profile: d.profile })), conditions);
  }, [planner.result]); // eslint-disable-line react-hooks/exhaustive-deps
  const alternatives = planner.result?.status === "none" && planner.fitsResult ? others.flatMap((d) => (planner.fitsResult![d.id] != null ? [{ id: d.id, label: deviceLabel(d), minutes: planner.fitsResult![d.id]! }] : [])) : [];

  // Recent places answer "can I get there?" before you search: a verdict for each, once we know where you start.
  useEffect(() => {
    if (!planner.ready || !startKnown || view !== "home" || !(recents.length || saved.length)) return;
    planner.check(from, [...saved.map((s) => s.place), ...recentOnly], profile, conditions);
  }, [planner.ready, startKnown, view, recents, saved, from, profile, conditions]); // eslint-disable-line react-hooks/exhaustive-deps

  // After a destination or a start is picked, keyboard and screen reader focus goes to From, the next thing to check.
  useEffect(() => {
    if (focusFrom) document.getElementById("journey-from")?.focus();
  }, [focusFrom]);

  // Destination first (FEAT-20): the start is where you are, unless you've picked one. The phone is asked only now.
  const goTo = (p: Place) => {
    const w = warmPos.current;
    const here = start !== "chosen" && w && Date.now() - w.at < 30_000 && inArea(w.lon, w.lat) ? ({ id: "me", name: "Your location", kind: "Current location", lon: w.lon, lat: w.lat } satisfies Place) : null;
    planNow(p, here ?? undefined);
    setTo(p);
    setOnce(null);
    setRecents(addRecent(city.id, p));
    setView("route");
    open(SNAP.half);
    if (here) {
      setFrom(here);
      setStart("here");
    } else if (start !== "chosen") locate(true);
    setFocusFrom((n) => n + 1);
  };

  // Open a shared journey: planned for your own device. With no start in the link, from where you are.
  useEffect(() => {
    const s = sharedJourney;
    if (!s) return;
    setSharedJourney(null);
    if (!s.from) return goTo(s.to);
    setStart("chosen");
    setTo(s.to);
    setView("route");
    open(SNAP.half);
    setFocusFrom((n) => n + 1);
    // goTo and open are recreated each render; this runs once per shared link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shared]);

  /**
   * The link to this journey (WIN-04). The start goes in only when it was picked from search or the map: never
   * "Your location", and never a saved place, which may be someone's home.
   */
  const shareLinkFor = () => {
    if (!to || typeof location === "undefined") return undefined;
    const fromShared = start === "chosen" && !saved.some((sp) => sp.place.id === from.id) ? from : null;
    return shareUrl(pageBase(), city.id, to, fromShared);
  };

  const startFrom = (p: Place) => {
    setFrom(p);
    setStart("chosen");
    setGeoError(null);
    setOnce(null);
    setView(to ? "route" : "home");
    open(SNAP.half);
    if (to) setFocusFrom((n) => n + 1);
  };

  const pick = (p: Place) => (view === "from" ? startFrom(p) : goTo(p));

  /** A saved place tapped on the map (SMALL-13): offer "Go here" and "Start from here". */
  const [savedPick, setSavedPick] = useState<SavedPlace | null>(null);
  useEffect(() => {
    if (savedPick) document.getElementById("saved-pick")?.focus();
  }, [savedPick]);
  const closeSavedPick = () => {
    const id = savedPick?.place.id;
    setSavedPick(null);
    if (id) requestAnimationFrame(() => document.getElementById(`saved-marker-${id}`)?.focus());
  };
  /** The marker is hidden where the route already marks the place. */
  const savedOnMap = useMemo(
    () => (navigating ? [] : savedMarkers(saved, [view === "route" ? to?.id : null, startKnown ? from.id : null])),
    [saved, navigating, view, to, startKnown, from.id],
  );

  const inArea = (lon: number, lat: number) => {
    if (!planner.ready) return false;
    const [x0, y0, x1, y1] = planner.ready.bbox;
    return lon >= x0 && lon <= x1 && lat >= y0 && lat <= y1;
  };

  /**
   * Ask the phone where you are. For a journey (a destination is picked), a failure asks where you're starting from;
   * from the map's button, it says why above the search. The position stays on this phone (D-009).
   */
  const locate = (forJourney = false) => {
    const failed = (why: Exclude<Start, "ask" | "locating" | "here" | "chosen">) => {
      setLocating(false);
      setStart(why);
      if (forJourney) setView((v) => (v === "home" ? v : "from"));
      else setGeoError(startProblem(why, city.name));
    };
    setGeoError(null);
    if (!canLocate()) return failed("unsupported");
    setLocating(true);
    setStart("locating");
    getPosition(
      (pos) => {
        setLocating(false);
        const { longitude: lon, latitude: lat } = pos.coords;
        if (!inArea(lon, lat)) return failed("outside");
        setFrom({ id: "me", name: "Your location", kind: "Current location", lon, lat });
        setStart("here");
        // For a journey the route frames both ends; centring on you as well would zoom the route out of view (SMALL-32).
        if (!forJourney) setFocus({ lon, lat, n: Date.now() });
        setView((v) => (v === "from" ? "route" : v));
      },
      (e) => failed(e.code === e.PERMISSION_DENIED ? "denied" : "nofix"),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
    );
  };
  /** Live search is biased towards a point. Never towards you: Photon gets the city's start instead (D-009). */
  const notMe = (p: { lon: number; lat: number; id?: string }) => (/^me(:|$)/.test(p.id ?? "") ? city.start : p);

  /**
   * Add a report (FEAT-35): the sheet opens at once on the map's middle (or a dropped pin), and moves to where you
   * are as soon as the phone says, unless you've moved the pin yourself. Three taps: this, what you found, Save.
   */
  const askHere = () => {
    if (!canLocate()) return;
    setLocating(true);
    getPosition(
      (pos) => {
        setLocating(false);
        const { longitude: lon, latitude: lat, accuracy } = pos.coords;
        if (inArea(lon, lat)) setDraft((d) => (d && d.how === "moved" && !placing ? d : { lon, lat, how: "here", accuracyM: accuracy }));
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
    );
  };
  const startAdd = (at?: { lon: number; lat: number }) => {
    const c = at ?? pin ?? (startKnown && from.id.startsWith("me") ? from : city.start);
    setDraft({ lon: c.lon, lat: c.lat, how: at || pin ? "moved" : "guess" });
    setPin(null);
    setAddOpen(true);
    if (!at && !pin) askHere();
  };
  const finishPlacing = () => {
    setPlacing(false);
    setAddOpen(true);
  };
  const communityOnMap = useMemo(() => {
    const f = communityFilter;
    if (!f.show || navigating) return [];
    return community.reports.flatMap((r) => {
      const info = categoryInfo(r.category);
      const level = reportLevel(evidence(r));
      if (level === "faded" || (info.polarity === "bad" ? !f.bad : !f.good) || f.hidden.includes(r.category)) return [];
      return [{ id: r.id, label: info.label, polarity: info.polarity, level: LEVEL_LABEL[level], lon: r.lon, lat: r.lat }];
    });
  }, [community.reports, communityFilter, navigating]);
  const closeDetail = () => {
    const id = detailId;
    setDetailId(null);
    if (id) requestAnimationFrame(() => document.getElementById(`community-marker-${id}`)?.focus());
  };

  // A stray tap must never wipe a route: a tap proposes a pin, and the user confirms it.
  const onMapClick = (lon: number, lat: number) => {
    if (!inArea(lon, lat)) return;
    if (placing) return setDraft({ lon, lat, how: "moved" });
    setSavedPick(null);
    setPin({ id: `pin:${lon.toFixed(5)},${lat.toFixed(5)}`, name: "Dropped pin", kind: `${lat.toFixed(4)}, ${lon.toFixed(4)}`, lon, lat });
    open(SNAP.half);
  };

  const result = view === "route" ? planner.result : null;
  const routes = useMemo(() => {
    if (result?.status !== "ok") return [];
    const extra = result.tradeoffs.flatMap((t) => (t.route && t.route.id === selected ? [t.route] : []));
    return [...result.routes, ...extra];
  }, [result, selected]);
  const blockers = useMemo(() => (result?.status === "none" ? result.blockers : []), [result]);
  const preview = useMemo(() => (result?.status === "none" ? (result.closest ?? null) : null), [result]);
  const basemap = useMemo(() => {
    const b64 = !!process.env.NEXT_PUBLIC_GRAPH_B64;
    const u = (f: string) => new URL(b64 ? f.replace(/\.pmtiles$/, ".b64.txt") : f, document.baseURI).toString();
    return typeof document === "undefined" || mapCity !== city.id ? null : { url: u(city.basemap), key: city.id, glyphs: u("fonts/glyphs.json"), center: [city.start.lon, city.start.lat] as [number, number] };
  }, [city, mapCity]); // eslint-disable-line react-hooks/exhaustive-deps
  const picked = routes.find((r) => r.id === selected) ?? routes[0] ?? null;
  // On the way, the route you set off on, even when the journey is worked out again (STAB-40).
  const [walking, setWalking] = useState<PlannedRoute | null>(null);
  const offered = useMemo(() => (result?.status === "ok" ? [...result.routes, ...result.tradeoffs.flatMap((t) => (t.route ? [t.route] : []))] : []), [result]);
  const selectedRoute = navigating && walking ? walkedRoute(walking, offered, planner.partial) : picked;
  const nowWalking = navigating ? selectedRoute : null;
  if (nowWalking !== walking) setWalking(nowWalking);
  // A heat health alert in force (DATA-45): name the Cool Spaces close to the route.
  const coolSpaces = useMemo(() => (index && selectedRoute && view === "route" && planner.healthAlert.state === "ok" && planner.healthAlert.alert?.kind === "heat" ? coolSpacesNear(index, selectedRoute.coords, 250, routeProfile.maxSteps === 0) : null), [index, selectedRoute, view, planner.healthAlert, routeProfile]);
  // One array for the whole journey: a new one each render made the map reframe the route at every position fix,
  // so it never followed you (FEAT-94).
  const mapRoutes = useMemo(() => (navigating && selectedRoute ? [selectedRoute] : routes), [navigating, selectedRoute, routes]);
  // Arriving by a time: once the router says when to leave, the route screen reads that as the leaving time
  // (opening hours, toilets open as you pass, bus departures and crowding), as if it had been chosen (D-114).
  const leaveFound = result?.timing?.leaveAt ?? null;
  const shownConditions = useMemo(() => (arriveBy && leaveFound ? { ...conditions, leaveAt: new Date(leaveFound) } : conditions), [conditions, arriveBy, leaveFound]);
  const toilets = useMemo(() => (index && selectedRoute && view === "route" ? toiletsAlong(index, selectedRoute.coords, 80, passingAt(selectedRoute, departure(shownConditions))) : null), [index, selectedRoute, view, shownConditions]);
  const entrances = useMemo(() => (result?.status === "ok" ? result.entrances.map((e) => ({ lon: e.lon, lat: e.lat, ok: e.verdict.passable })) : []), [result]);

  const deviceMenu = (variant: "chip" | "row") => (
    <DeviceMenu
      variant={variant}
      tripId={trip ?? undefined}
      devices={devices.devices}
      activeId={devices.activeId}
      onPick={(id) => {
        // With a route on screen, remember its time so the new route can say what changed.
        const r = planner.result;
        if (to && r) setCompare({ label: deviceLabel(routeDevice), minutes: r.status === "ok" && r.routes[0] ? Math.round(r.routes[0].summary.minutes) : null });
        setOnce(null);
        setTrip(null);
        changeDevices((s) => withActive(s, id));
      }}
      tripLabel={trip ? deviceLabel(routeDevice) : undefined}
      onEdit={() => setModeOpen(true)}
      onAdd={() => setSetup("add")}
      onSetup={devices.fresh ? () => setSetup("first") : undefined}
      // On the home sheet only: on a route it would cover the destination and the time.
      tip={tip && view === "home"}
      onTipSeen={() => {
        setTipShown(false);
        setTip("seen");
      }}
    />
  );

  const profileChip = deviceMenu("chip");
  const placeRow = (p: Place, title: string, sub: string, value: string) => {
    const c = planner.checks[p.id];
    return (
      <CommandItem key={value} value={value} onSelect={() => goTo(p)}>
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2">
          <PlaceIcon p={p} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{title}</span>
          <span className="block truncate text-sm text-muted">{sub}</span>
        </span>
        {c ? (
          <span className="grid shrink-0 justify-items-end gap-0.5">
            <VerdictPill v={c.verdict} />
            {c.minutes !== null ? <span className="tabular text-sm text-muted">{c.minutes} min</span> : null}
          </span>
        ) : null}
      </CommandItem>
    );
  };
  // Design v3: a place's verdict from here comes first, as a plate (D-093).
  const v3Row = (p: Place, title: string, sub: string, value: string) => (
    <CommandItem key={value} value={value} onSelect={() => goTo(p)} className="py-2.5">
      <PlaceRow title={title} sub={sub} check={planner.checks[p.id]} />
    </CommandItem>
  );
  const row = v3 ? v3Row : placeRow;
  const groupHeading = (t: string) => <span className="block px-3 pt-2 pb-1 font-mono text-xs tracking-[0.08em] text-muted uppercase">{t}</span>;
  const recentItems = (
    <>
      {saved.length ? <CommandGroup heading={groupHeading("Saved")}>{saved.map((s) => row(s.place, s.label, v3 && s.place.name === s.label ? "Saved place" : s.place.name, `saved:${s.place.id}`))}</CommandGroup> : null}
      {recentOnly.length ? (
        <CommandGroup heading={groupHeading("Recent")}>{recentOnly.map((p) => row(p, p.name, p.kind, `recent:${p.id}`))}</CommandGroup>
      ) : null}
      {planner.ready && !(v3 && (recents.length || saved.length)) ? (
        <CommandGroup heading={<span className="block px-3 pt-2 pb-1 font-mono text-xs tracking-[0.08em] text-muted uppercase">Places in {city.name}</span>}>
          {planner.ready.places
            .filter((p) => p.kind !== "Street" && !recents.some((r) => r.id === p.id) && !saved.some((x) => x.place.id === p.id))
            .slice(0, v3 ? 4 : recents.length || saved.length ? 4 : 8)
            .map((p) => (
              <CommandItem key={p.id} value={p.id} onSelect={() => goTo(p)}>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2">
                  <PlaceIcon p={p} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate">{p.name}</span>
                  <span className="block truncate text-sm text-muted">{p.kind}</span>
                </span>
              </CommandItem>
            ))}
        </CommandGroup>
      ) : null}
    </>
  );

  // Fully open, the drawer still sits (1 - SNAP.full) of the screen below the bottom edge. Pad by that much, or the last
  // things in the list (the trip settings, the end of a route) can never scroll into view (STAB-10). Scroll padding does the
  // same for anything scrolled to by keyboard focus.
  // Keyboard focus moving into the list opens the drawer fully, so what's focused is never under the screen's edge
  // (WCAG 2.4.11). A tap doesn't: it would jump the sheet under the finger.
  const body = (
    <div
      data-route-panel
      tabIndex={-1}
      onFocusCapture={(e) => {
        if (snap !== SNAP.full && (e.target as HTMLElement).matches?.(":focus-visible")) setSnap(SNAP.full);
      }}
      className="min-h-0 flex-1 overflow-y-auto px-4 pt-1 outline-none pb-[calc(1.5rem+6dvh+env(safe-area-inset-bottom,0px))] [scroll-padding-bottom:calc(1rem+6dvh)] md:pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] md:[scroll-padding-bottom:1rem]">
      {!online ? <NoSignal city={city.name} /> : null}
      {planner.restarted === "restarting" || planner.restarted === "restarted" ? (
        <p role="status" className="mb-3 rounded-2xl border-2 border-caution bg-caution-soft p-3">
          {planner.restarted === "restarting" ? "Routing hit a problem on this phone. Starting it again…" : "Routing hit a problem and was started again. Anything you'd asked for has been worked out again."}
        </p>
      ) : planner.restarted === "gave-up" ? (
        <div role="alert" className="mb-3 grid gap-2 rounded-2xl border-2 border-stop p-3">
          <p className="m-0">Routing stopped working on this phone, and starting it again didn&apos;t help.</p>
          <Button variant="secondary" onClick={() => location.reload()} className="justify-self-start">
            Reload
          </Button>
        </div>
      ) : null}
      {savedPick ? (
        <section
          aria-label={`Saved place: ${savedPick.label}`}
          onKeyDown={(e) => {
            if (e.key === "Escape") closeSavedPick();
          }}
          className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl border-2 border-accent p-3">
          <p id="saved-pick" tabIndex={-1} className="m-0 min-w-0 flex-1 outline-offset-4">
            <span className="font-bold">{savedPick.label}</span>
            <span className="block text-sm text-muted">{savedPick.place.name === savedPick.label ? "Saved place" : `Saved place. ${savedPick.place.name}`}</span>
          </p>
          {to?.id === savedPick.place.id && view === "route" ? null : (
            <Button
              variant="primary"
              onClick={() => {
                goTo(savedPick.place);
                setSavedPick(null);
              }}
            >
              Go here
            </Button>
          )}
          {startKnown && from.id === savedPick.place.id ? null : (
            <Button
              onClick={() => {
                startFrom(savedPick.place);
                setSavedPick(null);
              }}
            >
              Start from here
            </Button>
          )}
          <Button variant="ghost" onClick={closeSavedPick}>
            Cancel
          </Button>
        </section>
      ) : null}
      {pin ? (
        <section aria-live="polite" aria-label="Dropped pin" className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl border-2 border-accent p-3">
          <p className="m-0 min-w-0 flex-1">
            <span className="font-bold">Dropped pin</span>
            <span className="block text-sm text-muted">{pin.kind}</span>
          </p>
          <Button
            variant="primary"
            onClick={() => {
              goTo(pin);
              setPin(null);
            }}
          >
            Directions here
          </Button>
          <Button onClick={() => startAdd(pin)}>Report something here</Button>
          <Button onClick={() => setPin(null)}>Cancel</Button>
        </section>
      ) : null}
      {geoError ? (
        <p role="alert" className="m-0 mb-3 rounded-2xl bg-caution-soft p-3 text-sm">
          {geoError}
        </p>
      ) : null}
      {planner.error && !planner.ready ? (
        <p role="alert" className="m-0 py-4">
          The map data didn&apos;t load ({planner.error}). Check your connection and reload.
        </p>
      ) : !planner.ready ? (
        <p className="m-0 py-4 text-muted" aria-live="polite">
          Loading {city.name}…
        </p>
      ) : view === "home" ? (
        <div className="grid gap-3 [&>*]:min-w-0" data-v3-home={v3 || undefined}>
          {devices.fresh && !v3 ? <p className="m-0 rounded-2xl bg-surface-2 px-4 py-3 text-sm">Tell us how you get around and we&apos;ll plan routes you can actually do.</p> : null}
          {v3 && devices.fresh && !searching ? (
            <p className="v3-display m-0 flex items-center gap-3 text-lg leading-tight font-bold">
              <Stone state="fits" size={56} className="shrink-0" />
              <span className="min-w-0 flex-1">Finds a way that fits you, street by street, and says where nobody has checked.</span>
            </p>
          ) : null}
          <PlaceSearch
            key={`${city.id}-to`}
            label="Where to?"
            index={index}
            suggestions={[]}
            near={from}
            liveNear={notMe(from)}
            bbox={planner.ready.bbox}
            cityName={city.name}
            unit={distanceUnit(profile)}
            excludeId={from.id}
            onPick={pick}
            trailing={profileChip}
            emptyState={recentItems}
            onFocus={() => {
              open(SNAP.full);
              warmLocate();
            }}
            onTyping={v3 ? setSearching : undefined}
          />
          {v3 && searching ? null : v3 ? (
            <>
              <Button onClick={() => startAdd()} className="justify-self-start">
                <MapPinPlus aria-hidden className="size-5" /> Report good or bad access
              </Button>
              <OfflineCard city={city} pack={pack} way={installWay} install={install} engaged={recents.length > 0 || saved.length > 0} />
              <p className="m-0 flex flex-wrap items-center gap-x-3 text-sm text-muted">
                <span>Or tap the map to drop a pin.</span>
                <button type="button" onClick={() => setDataOpen(true)} className="min-h-11 font-bold text-ink underline underline-offset-4">
                  Your data
                </button>
              </p>
            </>
          ) : (
            <>
              <p className="m-0 text-sm text-muted">Or tap the map to drop a pin.</p>
              <Button size="lg" onClick={() => startAdd()} className="justify-self-stretch">
                <MapPinPlus aria-hidden className="size-5" /> Add a report: good or bad access
              </Button>
              <OfflineCard city={city} pack={pack} way={installWay} install={install} engaged={recents.length > 0 || saved.length > 0} />
              <TripSettings
                deviceLabel={deviceLabel(routeDevice)}
                onDevice={() => setModeOpen(true)}
                ground={ground}
                groundNote={`${conditions.summary}. ${conditions.source}.`}
                onGround={(g) => setConditions(PRESET_CONDITIONS[g])}
                buses={profile.buses !== false}
                onBuses={(v) => updateProfile({ ...profile, buses: v })}
                toiletEvery={profile.maxToiletIntervalM}
                unit={distanceUnit(profile)}
                onToilets={() => setModeOpen(true)}
                leaveAt={leaveAt}
                onLeave={leaveAtTime}
              />
              <button type="button" onClick={() => setDataOpen(true)} className="min-h-11 justify-self-start px-1 text-sm font-bold text-accent underline underline-offset-4">
                Your data
              </button>
            </>
          )}
        </div>
      ) : view === "from" ? (
        <div className="grid gap-3 [&>*]:min-w-0">
          <Button variant="ghost" onClick={() => setView(to && startKnown ? "route" : "home")} className="justify-self-start px-2">
            <ChevronLeft aria-hidden className="size-5" /> Back
          </Button>
          {start === "denied" || start === "nofix" || start === "outside" || start === "unsupported" ? (
            <p role="status" className="m-0 rounded-2xl bg-caution-soft p-3 text-sm">
              {startProblem(start, city.name)}
            </p>
          ) : null}
          <PlaceSearch
            key={`${city.id}-from`}
            label="Where are you starting from?"
            index={index}
            // The city's own start is only a suggestion (FEAT-20), then saved places, then places to start from.
            suggestions={[
              { ...city.start, kind: `Suggested start / ${city.start.kind}` },
              ...saved.filter((x) => x.place.id !== city.start.id).map((x) => ({ ...x.place, kind: `Saved as ${x.label}` })),
              ...planner.ready.places.filter((p) => p.kind !== "Street" && p.id !== city.start.id && !saved.some((x) => x.place.id === p.id)),
            ].slice(0, 9 + saved.length)}
            near={to ?? from}
            liveNear={notMe(to ?? from)}
            bbox={planner.ready.bbox}
            cityName={city.name}
            unit={distanceUnit(profile)}
            excludeId={to?.id}
            onPick={pick}
            onUseLocation={start === "unsupported" ? undefined : () => locate(true)}
            autoFocus
            onFocus={() => open(SNAP.full)}
          />
        </div>
      ) : to ? (
        <RoutePanel
          toilets={toilets}
          shareLink={shareLinkFor()}
          from={start === "locating" ? { ...from, id: "me", name: "Your location" } : from}
          to={to}
          locating={start === "locating"}
          profile={routeProfile}
          conditions={shownConditions}
          when={v3 ? <WhenPicker leaveAt={leaveAt} onLeave={leaveAtTime} arriveBy={arriveBy} onArrive={arriveAtTime} /> : undefined}
          result={startKnown ? planner.result : null}
          planning={startKnown && planner.planning}
          selectedId={selected}
          onSelect={setSelected}
          onChangeFrom={() => setView("from")}
          onChangeTo={() => {
            setView("home");
            open(SNAP.full);
          }}
          onSwap={() => {
            if (!startKnown) return;
            setFrom(to);
            setTo(from);
            setStart("chosen");
          }}
          onOpenMode={() => setModeOpen(true)}
          who={deviceMenu("row")}
          forLabel={devices.devices.length > 1 || routeDevice.name ? deviceLabel(routeDevice) : undefined}
          compare={compare}
          onGround={(g) => setConditions(PRESET_CONDITIONS[g])}
          alternatives={alternatives}
          onUseForTrip={(id) => {
            const r = planner.result;
            setCompare(r ? { label: deviceLabel(routeDevice), minutes: null } : null);
            setOnce(null);
            setTrip(id);
          }}
          lifts={planner.lifts}
          works={planner.works}
          floods={planner.floods}
          healthAlert={planner.healthAlert}
          area={planner.area}
          riverCovered={!!city.riverLevel}
          worksCovered={!!city.works}
          liveBuses={city.liveLifts}
          taxiRanks={city.taxiRanks}
          coolSpaces={coolSpaces}
          save={
            to.id.startsWith("closest:") ? undefined : (
              <SavePlace key={to.id} v3={v3} saved={saved.find((x) => x.place.id === to.id)} onSave={(label) => setSaved(savePlace(city.id, label, to))} onRemove={() => setSaved(unsavePlace(city.id, to.id))} />
            )
          }
          onStart={() => setNavigating(true)}
          onBack={() => {
            setView("home");
            open(SNAP.half);
            // The button that was pressed is gone, so focus goes to the sheet it came from.
            requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-route-panel]")?.focus({ preventScroll: true }));
          }}
          notes={cityNotes}
          author={shared.author}
          onFlagNote={shared.sharing === "off" ? undefined : shared.flag}
          builtAt={planner.ready.builtAt}
          onAddNote={setNoteChoices}
          onReportWhatsThere={(u) => setReportAt({ lon: u.lon, lat: u.lat, accuracyM: null, label: u.name, about: u })}
          onDeleteNote={(id) => void shared.remove(id)}
          once={once}
          onAllowOnce={(patch, what) => setOnce({ patch, what })}
          onUndoOnce={() => setOnce(null)}
          pinActions={!wide && !navigating}
          onSheetHalf={() => open(SNAP.half)}
          onGoClosest={(p) => {
            setTo(p);
            setOnce(null);
          }}
        />
      ) : null}
      <p className={`m-0 mt-6 text-xs text-muted ${view === "route" && !wide ? "pb-24" : ""}`}>© OpenStreetMap contributors. More in the map layers menu.</p>
    </div>
  );

  return (
    <main className="fixed inset-0">
      <MapView
        network={mapNetwork}
        routes={mapRoutes}
        selectedId={selected}
        from={startKnown ? from : null}
        to={view === "route" ? to : null}
        pin={pin}
        showSlopes={showSlopes}
        entrances={view === "route" ? entrances : []}
        toilets={toilets?.toilets ?? []}
        onMapClick={navigating ? () => {} : onMapClick}
        me={me}
        basemap={basemap}
        blockers={blockers}
        reached={result?.status === "ok" && !!result.door}
        preview={preview}
        unit={distanceUnit(profile)}
        focus={focus}
        highContrast={highContrast}
        community={communityOnMap}
        onCommunityPick={(id) => setDetailId(id)}
        draft={placing ? draft : null}
        onDraftMove={(lon, lat) => inArea(lon, lat) && setDraft({ lon, lat, how: "moved" })}
        saved={savedOnMap}
        onSavedPick={(id) => {
          setPin(null);
          setSavedPick(saved.find((x) => x.place.id === id) ?? null);
          open(SNAP.half);
        }}
      />
      <MapChrome
        city={city}
        cities={openCities(CITIES, previewCities)}
        onCity={switchCity}
        showSlopes={showSlopes}
        onSlopes={setShowSlopes}
        highContrast={highContrast}
        onHighContrast={chooseContrast}
        onLocate={() => locate(to !== null && view !== "home")}
        locating={locating}
        credit={`${city.credit} Pavement data built ${planner.ready?.builtAt.slice(0, 10) ?? ""}.`}
        minimal={navigating}
        community={communityFilter}
        onCommunity={chooseCommunityFilter}
        onAddReport={navigating ? undefined : () => startAdd()}
      />
      <UpdatePrompt navigating={navigating} />
      {navigating && selectedRoute ? (
        <NavView
          route={selectedRoute}
          v3={v3}
          to={to?.name}
          speedMps={routeProfile.speedMps}
          roadSpeedMps={routeProfile.roadLegal ? routeProfile.roadSpeedMps : undefined}
          device={
            devices.devices.length > 1
              ? {
                  label: deviceLabel(routeDevice),
                  others: others.map((d) => ({ id: d.id, label: deviceLabel(d) })),
                  onSwitch: (id) => {
                    // Re-plan the rest of the journey from where you are, for the device picked.
                    setOnce(null);
                    setTrip(null);
                    changeDevices((s) => withActive(s, id));
                    if (me) setFrom({ id: `me:${Date.now()}`, name: "Your location", kind: "Current location", lon: me.lon, lat: me.lat });
                  },
                }
              : undefined
          }
          onEnd={() => {
            setNavigating(false);
            // A device borrowed for this trip goes back when the journey ends.
            setTrip(null);
            setMe(null);
          }}
          onPosition={setMe}
          onPace={(mps) => changeDevices((s) => withDeviceProfile(s, routeDevice.id, learnPace(routeDevice.profile, mps)))}
          onOffRoute={(m) => setFrom({ id: `me:${Date.now()}`, name: "Your location", kind: "Current location", lon: m.lon, lat: m.lat })}
          onNote={(m) => {
            // The stretch of this route nearest to you (or to the destination, in a preview).
            const at: [number, number] = m ? [m.lon, m.lat] : to ? [to.lon, to.lat] : [from.lon, from.lat];
            const near = selectedRoute.stretches
              .flatMap((st) => st.points.map((pt) => ({ st, pt, d: haversine(pt, at) })))
              .sort((x, y) => x.d - y.d)[0];
            if (near)
              setNoteChoices([
                {
                  target: { kind: "way", name: near.st.name, osmWayIds: near.st.osmWayIds, edgeIds: near.st.edgeIds, graphBuiltAt: planner.ready!.builtAt },
                  lon: near.pt[0],
                  lat: near.pt[1],
                },
              ]);
          }}
          onReport={(m) => setReportAt(m ? { lon: m.lon, lat: m.lat, accuracyM: m.accuracyM, label: "your location" } : to ? { lon: to.lon, lat: to.lat, accuracyM: null, label: to.name } : null)}
          onHowWasIt={(answer) => {
            const built = planner.ready?.builtAt ?? "";
            const bands = selectedRoute.streetBands ?? [];
            if (answer !== "good") {
              setNoteSentiment(answer);
              setNoteChoices(problemChoices(selectedRoute.stretches, bands, built));
              return;
            }
            const notes = goodNotes(goodTargets(selectedRoute.stretches, bands, built), { author: deviceAuthor(), city: city.id, at: new Date().toISOString(), id: () => crypto.randomUUID() }).filter((n) => saveNote(n));
            shared.saved();
            return { where: noteWhere(notes.map((n) => n.target.name)), undo: () => notes.forEach((n) => void shared.remove(n.id)) };
          }}
        />
      ) : wide ? (
        // Design v3: the panel is as tall as what is in it, so a short list leaves the map showing.
        <aside aria-label={view === "route" ? "Directions" : "Search"} className={cn("absolute top-4 left-4 z-10 flex w-[420px] flex-col rounded-[var(--radius)] border border-line bg-surface pt-4 shadow-[0_8px_40px_rgb(0_0_0/0.16)]", v3 ? "max-h-[calc(100%-2rem)]" : "bottom-4")}>
          <h1 className="sr-only">Causewayside: can I get there?</h1>
          {body}
        </aside>
      ) : (
        <Drawer open modal={false} dismissible={false} snapPoints={[SNAP.peek, SNAP.half, SNAP.full]} activeSnapPoint={snap} setActiveSnapPoint={setSnap}>
          <DrawerContent aria-describedby={undefined}>
            <DrawerTitle className="sr-only">{view === "route" ? "Directions" : "Causewayside: can I get there?"}</DrawerTitle>
            {body}
          </DrawerContent>
        </Drawer>
      )}
      <DeviceSetup
        open={setup !== null}
        mode={setup ?? "first"}
        onDone={(choice) => {
          const first = !!devices.fresh;
          setSetup(null);
          setOnce(null);
          changeDevices((s) => withSetup(s, choice, `device-${Date.now().toString(36)}`));
          if (first) {
            setTip("pending");
            setTipShown(true);
          }
        }}
        onSkip={() => {
          // Skipping a first visit keeps today's default and stops asking.
          if (setup === "first") changeDevices((s) => s);
          setSetup(null);
        }}
      />
      <DeviceEditor
        open={modeOpen}
        onOpenChange={setModeOpen}
        device={device}
        onChange={updateProfile}
        onRename={(name) => changeDevices((s) => withActiveName(s, name))}
        onFavourite={(on) => changeDevices((s) => withFavourite(s, s.activeId, on))}
        onRemove={
          devices.devices.length > 1
            ? () => {
                setModeOpen(false);
                setOnce(null);
                changeDevices((s) => withoutDevice(s, s.activeId));
              }
            : undefined
        }
      />
      <NoteSheet
        choices={noteChoices}
        sentiment={noteSentiment}
        onOpenChange={(v) => {
          if (v) return;
          setNoteChoices(null);
          setNoteSentiment(null);
        }} city={city.id} preset={profile.preset} sharing={shared.sharing !== "off"} onSaved={shared.saved} />
      <MyDataSheet open={dataOpen} onOpenChange={setDataOpen} offline={{ city, pack, way: installWay, install }} />
      {placing ? <PlacingBar locating={locating} onHere={askHere} onDone={finishPlacing} /> : null}
      <CommunityAddSheet
        open={addOpen}
        onOpenChange={(v) => {
          setAddOpen(v);
          if (!v && !placing) setDraft(null);
        }}
        draft={draft}
        city={city.id}
        sharing={community.sharing !== "off"}
        reports={community.reports}
        v3={v3}
        onUndo={(id) => void community.remove(id)}
        onMovePin={() => {
          setPlacing(true);
          setAddOpen(false);
          requestAnimationFrame(() => document.getElementById("community-draft-pin")?.focus());
        }}
        onSave={community.add}
        onOpenReport={setDetailId}
      />
      <CommunityDetailSheet
        key={detailId ?? "none"}
        report={detail}
        onOpenChange={(v) => !v && closeDetail()}
        sharing={community.sharing !== "off"}
        onVote={community.vote}
        onFlag={community.flag}
        onDelete={(id) => void community.remove(id)}
      />
      <ReportSheet open={reportAt !== null} onOpenChange={(v) => !v && setReportAt(null)} where={reportAt} about={reportAt?.about ?? null} city={city.id} sharing={shared.sharing !== "off"} onSaved={shared.saved} />
    </main>
  );
}

/** Why we can't start from where you are, in plain words (FEAT-20). The search under it asks where you're starting from. */
function startProblem(why: Exclude<Start, "ask" | "locating" | "here" | "chosen">, city: string) {
  switch (why) {
    case "denied":
      return "Location is turned off for this site, so we can't tell where you are.";
    case "nofix":
      return "Your phone couldn't tell us where you are just now.";
    case "outside":
      return `You're outside the part of ${city} we have routes for.`;
    case "unsupported":
      return "This browser can't share where you are.";
  }
}

/** A value that holds still while `held`, and catches up after. */
function useHeld<T>(value: T, held: boolean): T {
  const [kept, setKept] = useState(value);
  if (!held && kept !== value) setKept(value);
  return held ? kept : value;
}

function useWide() {
  return useMediaQuery("(min-width: 768px)");
}

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mq = matchMedia(query);
    const on = () => setMatches(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return matches;
}
