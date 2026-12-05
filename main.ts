// Rapid BTC Call Sprint — u-anii-rapid-btc-call-sprint-5befcdb8
//
// The call's read (live price checked 10:22 WIB Sat 5 Dec 2026):
// BTC ~$44.2k (CoinGecko $44,101 / Kraken $44,276 / Coinbase $44,225),
// down 15.4% in 24h, 24h range $42.5k–$52.6k. The $42.5k sweep
// liquidated the late longs, the 4H RSI is hooking up from oversold,
// and shorts covering into the daily close is what carries price
// back to $46k before the bounty closes at 20:50 WIB today.
//
// Falsifiable check: the call wins iff BTC trades at or above
// $46,000 at any point before 20:50 WIB on 5 Dec 2026; otherwise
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
  "BTC reclaims $46,000 by 20:50 WIB as the 4H RSI hooks from oversold and the $42.5k sweep liquidated late longs, forcing a short-cover rally into the close.";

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

// Second-session guard: re-check terminal punctuation immediately
// before the write, so a future edit that bypasses validate() above
// still cannot ship a line the gate rejects.
if (!/[.!?]$/.test(LINE)) {
  throw new Error("entry must end in terminal punctuation");
}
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
