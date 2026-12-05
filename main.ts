#!/usr/bin/env node
/**
 * Rapid BTC Call Sprint — make.fun entry writer.
 *
 * Writes a single-line BTC price call to <output dir>/entry.txt.
 * Pure Node.js stdlib: no dependencies, no network access.
 *
 * The entry text is authored in this file, in this session.
 */

const fs = require("node:fs");
const path = require("node:path");

// The entry call, exactly as authored (155 characters, one line).
const ENTRY =
  "BTC reclaims $46,000 by 20:50 WIB as the 4H RSI hooks from oversold and the $42.5k sweep liquidated late longs, forcing a short-cover rally into the close.";

const MAX_CHARS = 160;

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

function main() {
  // --- Validation guards (fail loudly on any violation) ---

  if (ENTRY.length === 0) {
    fail("entry text is empty");
  }

  if (ENTRY.length > MAX_CHARS) {
    fail(
      `entry text is ${ENTRY.length} characters, exceeding the ${MAX_CHARS}-character limit`,
    );
  }

  if (/[\r\n]/.test(ENTRY)) {
    fail("entry text must be a single line (contains a line break)");
  }

  if (!/[.!?]$/.test(ENTRY)) {
    fail("entry text must end with terminal punctuation (. ! or ?)");
  }

  if (/  /.test(ENTRY)) {
    fail("entry text contains a doubled space");
  }

  if (/[\u0000-\u001f\u007f]/.test(ENTRY)) {
    fail("entry text contains a control character");
  }

  // --- Resolve the output directory ---

  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const outputPath = path.join(outputDir, "entry.txt");
  const tempPath = `${outputPath}.tmp-${process.pid}`;

  // --- Write atomically, then read back and verify byte-for-byte ---

  fs.mkdirSync(outputDir, { recursive: true });

  // Write without a BOM: explicit UTF-8 encoding, no byte-order mark.
  fs.writeFileSync(tempPath, ENTRY, { encoding: "utf8" });

  const readBack = fs.readFileSync(tempPath);
  const expected = Buffer.from(ENTRY, "utf8");

  if (!readBack.equals(expected)) {
    fs.unlinkSync(tempPath);
    fail("read-back verification failed: written bytes differ from entry text");
  }

  // Guard the read-back bytes too: no BOM, no embedded line breaks.
  if (readBack[0] === 0xef && readBack[1] === 0xbb && readBack[2] === 0xbf) {
    fs.unlinkSync(tempPath);
    fail("read-back verification failed: output starts with a BOM");
  }

  if (readBack.includes(0x0a) || readBack.includes(0x0d)) {
    fs.unlinkSync(tempPath);
    fail("read-back verification failed: output contains a line break");
  }

  fs.renameSync(tempPath, outputPath);

  console.log(`wrote ${outputPath} (${ENTRY.length} chars)`);
}

main();
