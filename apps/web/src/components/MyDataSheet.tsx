"use client";
import { useEffect, useState } from "react";
import { Check, CloudDownload, Download, Trash2 } from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useNative } from "@/lib/native";
import { IosSteps } from "@/components/OfflineCard";
import type { City } from "@/lib/cities";
import { formatBytes } from "@/lib/city-pack";
import type { InstallWay } from "@/lib/install";
import { deleteMyData, myDataExport, myDataSummary, type MyDataSummary } from "@/lib/my-data";
import type { CityPack } from "@/lib/use-city-pack";

/** Everything we keep about you, a copy to download, and one way to delete it all (SEC-06). */
export function MyDataSheet({ open, onOpenChange, offline }: { open: boolean; onOpenChange: (v: boolean) => void; offline?: Offline }) {
  const [summary, setSummary] = useState<MyDataSummary | null>(null);
  const [step, setStep] = useState<"look" | "confirm" | "deleting" | "deleted" | "failed">("look");

  // Counted fresh each time it opens.
  useEffect(() => {
    if (open) setSummary(myDataSummary());
  }, [open]);

  const change = (v: boolean) => {
    if (!v && step === "deleted") location.reload();
    setStep("look");
    onOpenChange(v);
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([myDataExport()], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `causewayside-my-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const remove = async () => {
    setStep("deleting");
    setStep((await deleteMyData()) === "done" ? "deleted" : "failed");
  };

  const s = summary;
  const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  return (
    <Sheet open={open} onOpenChange={change}>
      <SheetContent title="Your data" description="What Causewayside keeps about you. Your devices and their limits never leave this phone.">
        {step === "deleted" ? (
          <div className="grid gap-4" role="status">
            <p className="m-0 flex items-center gap-2 text-lg font-bold">
              <Check aria-hidden className="size-6 text-ok" /> Deleted.
            </p>
            <p className="m-0 text-muted">Everything is gone{s?.shared ? ", here and on our server" : ""}. The app starts afresh when you close this.</p>
            <Button variant="primary" size="lg" onClick={() => change(false)}>
              Close and start afresh
            </Button>
          </div>
        ) : (
          <div className="grid gap-6">
            <section aria-labelledby="mine-h" className="grid gap-2">
              <h3 id="mine-h" className="m-0 text-base font-bold">
                On this phone
              </h3>
              {s ? (
                <ul className="m-0 grid list-none gap-1 p-0">
                  {/* Only what's there: a list of noughts says nothing. */}
                  {[
                    s.devices ? `${plural(s.devices, "device")} and ${s.devices === 1 ? "its" : "their"} limits` : null,
                    s.notes ? plural(s.notes, "note") : null,
                    s.reports ? plural(s.reports, "problem report") : null,
                    s.whatsThere ? `${plural(s.whatsThere, "report")} of what's there` : null,
                    s.community ? `${plural(s.community, "community report")} on the map` : null,
                    s.votes ? `${plural(s.votes, "answer")} to other people's reports` : null,
                    s.saved ? plural(s.saved, "saved place") : null,
                    s.recents ? plural(s.recents, "recent place") : null,
                  ].map((t) => (t ? <li key={t}>{t}</li> : null))}
                  <li>Your city and settings</li>
                </ul>
              ) : null}
              <p className="m-0 text-sm text-muted">
                {s?.shared
                  ? "Notes and reports you shared are also on our server, under a random id, not your name. Shared notes carry only the words you chose to show, never your settings."
                  : "Nothing you've written has been shared."}
              </p>
            </section>

            {offline ? <OfflineSection {...offline} /> : null}

            <section aria-labelledby="copy-h" className="grid gap-2">
              <h3 id="copy-h" className="m-0 text-base font-bold">
                A copy
              </h3>
              <p className="m-0 text-sm text-muted">One file with everything on this phone, to keep or to read.</p>
              <Button variant="secondary" size="lg" onClick={download} className="justify-self-start">
                <Download aria-hidden className="size-5" /> Download a copy
              </Button>
            </section>

            <section aria-labelledby="delete-h" className="grid gap-2">
              <h3 id="delete-h" className="m-0 text-base font-bold">
                Delete everything
              </h3>
              {step === "look" ? (
                <Button variant="secondary" size="lg" onClick={() => setStep("confirm")} className="justify-self-start">
                  <Trash2 aria-hidden className="size-5" /> Delete everything
                </Button>
              ) : (
                <div className="grid gap-3 rounded-2xl border-2 border-stop p-[16px]" role={step === "failed" ? "alert" : undefined}>
                  {step === "failed" ? (
                    <p className="m-0">We couldn&apos;t reach our server to delete what you shared, so nothing has been deleted yet. Try again when you have signal.</p>
                  ) : (
                    <p className="m-0">
                      This can&apos;t be undone. Your devices, notes, reports, saved and recent places and settings go from this phone{s?.shared ? ", and what you shared goes from our server" : ""}.
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={step === "deleting"} onClick={remove} className="bg-stop text-stop-ink hover:brightness-110">
                      {step === "deleting" ? "Deleting…" : step === "failed" ? "Try again" : "Yes, delete everything"}
                    </Button>
                    <Button variant="ghost" disabled={step === "deleting"} onClick={() => setStep("look")}>
                      Keep it
                    </Button>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

interface Offline {
  city: City;
  pack: CityPack;
  way: InstallWay;
  install: () => Promise<boolean>;
}

/** The city kept on this phone, and installing the app (WIN-07). The lasting home for what the home sheet's card offers once. */
function OfflineSection({ city, pack, way, install }: Offline) {
  const native = useNative();
  // The iOS app (WIN-12) carries every city inside it, so there is nothing to keep or install.
  if (native)
    return (
      <section aria-labelledby="offline-data-h" className="grid gap-2">
        <h3 id="offline-data-h" className="m-0 text-base font-bold">
          With no signal
        </h3>
        <p className="m-0">Every city comes with the app, so routes, search and the map work with no signal. Live updates, such as lifts and weather, need a signal.</p>
      </section>
    );
  if (!pack.supported && way !== "prompt" && way !== "ios") return null;
  const size = pack.bytes != null ? formatBytes(pack.bytes) : null;
  return (
    <section aria-labelledby="offline-data-h" className="grid gap-2">
      <h3 id="offline-data-h" className="m-0 text-base font-bold">
        With no signal
      </h3>
      {pack.supported ? (
        pack.progress ? (
          <p className="m-0" role="status">
            Keeping {city.name}: {formatBytes(pack.progress.done)} of {formatBytes(pack.progress.total)}.
          </p>
        ) : pack.kept ? (
          <>
            <p className="m-0">
              {city.name} is kept on this phone{size ? `, ${size}` : ""}. Routes, search and the map work with no signal.
            </p>
            <Button variant="secondary" onClick={pack.remove} className="justify-self-start">
              <Trash2 aria-hidden className="size-5" /> Remove {city.name}
            </Button>
          </>
        ) : pack.kept === false ? (
          <>
            <p className="m-0 text-sm text-muted">
              {pack.failed ? "Some files didn't download last time. " : ""}Keep {city.name} on this phone so routes, search and the map work with no signal{size ? `. Up to ${size}` : ""}.
            </p>
            <Button variant="secondary" size="lg" onClick={pack.keep} className="justify-self-start">
              <CloudDownload aria-hidden className="size-5" /> Keep {city.name} offline
            </Button>
          </>
        ) : null
      ) : null}
      {way === "prompt" ? (
        <Button variant="secondary" size="lg" onClick={install} className="justify-self-start">
          Install the app
        </Button>
      ) : way === "ios" ? (
        <>
          <p className="m-0 text-sm text-muted">To open it like an app, add it to your home screen:</p>
          <IosSteps />
        </>
      ) : null}
    </section>
  );
}
