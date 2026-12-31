/// <reference lib="webworker" />
// Builds the search's first-letter lists off the page, so the first letter typed doesn't freeze it (SPEED-33).
import { bucketsFromSources, type BucketSource } from "./search-buckets";

self.onmessage = (e: MessageEvent<BucketSource[]>) => {
  const b = bucketsFromSources(e.data);
  (self as unknown as Worker).postMessage(b, [...b.words, ...b.joined].map(([, v]) => v.buffer));
};
