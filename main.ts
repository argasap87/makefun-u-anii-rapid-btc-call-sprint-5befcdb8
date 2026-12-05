// Rapid BTC Call Sprint — u-anii-rapid-btc-call-sprint-5befcdb8
//
// The call's read: BTC flushed to $46k, wiping out leveraged longs.
// Funding has flipped negative, so shorts now pay to stay short —
// with thin weekend liquidity, any bid forces them to cover, and
// that cover-buying is what carries price back to $48.5k by Sunday.
//
// Falsifiable check: the call wins iff BTC trades at or above
// $48.5k at any point before end of Sunday 7 Dec 2026; otherwise
// it is wrong. No hedging, no re-interpretation after the fact.
//
// This program bakes the single committed price-call line in and
// writes it to $MAKEFUN_OUTPUT_DIR/entry.txt (default /output).
// The write is atomic (temp file in the same directory, then rename)
// and verified by reading the file back and comparing bytes, so a
// partial or truncated write can never leave a bad entry.txt.
// No network access, no runtime reads outside this file.

import {
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";

const LINE =
  "BTC reclaims $48.5k by Sunday: the $46k flush wiped out leveraged longs, and negative funding now forces shorts to cover into thin weekend liquidity.";

// Gate guard: the entry must be a single clean line, 1–160 chars,
// valid UTF-8, ending in terminal punctuation.
function validate(line: string): void {
  if (line.length < 1 || line.length > 160) {
    throw new Error(`line must be 1-160 chars, got ${line.length}`);
  }
  if (line.includes("\n") || line.includes("\r")) {
    throw new Error("line must not contain a newline");
  }
  if (line.trim() !== line || line.trim().length === 0) {
    throw new Error("line must not be only whitespace or have leading/trailing spaces");
  }
  if (line.includes("  ")) {
    throw new Error("line must not contain doubled spaces");
  }
  for (const ch of line) {
    if (ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f) {
      throw new Error("line must not contain control characters");
    }
  }
  if (!/[.!?]$/.test(line)) {
    throw new Error("line must end in terminal punctuation");
  }
}

validate(LINE);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const outPath = `${outDir}/entry.txt`;
const tmpPath = `${outDir}/.entry.txt.tmp-${process.pid}`;
mkdirSync(outDir, { recursive: true });
try {
  // Atomic write: the final path only ever appears complete.
  writeFileSync(tmpPath, LINE, "utf8");
  renameSync(tmpPath, outPath);
} catch (err) {
  try {
    unlinkSync(tmpPath);
  } catch {
    // Best-effort cleanup; the original error is what matters.
  }
  throw err;
}

// Verify what landed on disk, byte for byte, before reporting success.
const written = readFileSync(outPath);
if (!written.equals(Buffer.from(LINE, "utf8"))) {
  throw new Error("verification failed: entry.txt does not match the committed line");
}
console.log(`wrote ${LINE.length} chars to ${outPath}`);
