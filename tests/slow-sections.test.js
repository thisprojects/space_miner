// Code in the slow block is assembled somewhere else from the code around it in the source
// (z80/memory.asm). So nothing may run on across the start or the end of a section: the
// instruction before each IN_SLOW_RAM, IN_HIGH_RAM and IN_FAST_RAM must go somewhere itself. The Fuse test
// programs keep everything together, so they cannot show this.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('../z80/', import.meta.url);
const files = ['', 'game/', 'platform/'].flatMap((folder) => (
  readdirSync(new URL(folder, root)).filter((name) => name.endsWith('.asm'))
    .map((name) => folder + name)));

// A line without its comment, label or surrounding space.
const instruction = (line) => line.replace(/;.*$/, '').replace(/^\w+:?(?=\s|$)/, '').trim();

// Leaves for good: a return, an unconditional jump, data (which nothing runs into), or a bank's stub
// (BANK_ENTRY, which ends in a return).
const goes = (code) => /^(ret|reti|retn)$/i.test(code) || /^(jp|jr)\s+[^,]+$/i.test(code)
  || /^DEF[BWSM]\b/i.test(code) || /^BANK_ENTRY\b/.test(code);

test('nothing runs on into or out of a slow section', () => {
  const wrong = [];
  let sections = 0;
  for (const file of files) {
    if (file === 'memory.asm') continue;
    // Macro definitions are left in, as blank lines: they are not run where they are written.
    const lines = readFileSync(new URL(file, root), 'utf8')
      .replace(/^\w+\s+MACRO\b[\s\S]*?\bENDM\b/gm, (macro) => macro.replace(/[^\n]+/g, ''))
      .split('\n');
    lines.forEach((line, at) => {
      if (!/^\s+IN_(SLOW|HIGH|FAST)_RAM\b/.test(line)) return;
      sections++;
      const before = lines.slice(0, at).map(instruction).reverse()
        .find((code) => code && !/^(ENDP|PROC|LOCAL\b.*|INCLUDE\b.*|ORG\b.*|IFNDEF\b.*|ENDIF|IN_(SLOW|HIGH|FAST)_RAM)$/.test(code)
          && !/\bEQU\b/.test(code));
      // Nothing before it in this file: the section holds the whole of it.
      if (before !== undefined && !goes(before)) wrong.push(`${file}:${at + 1} after "${before}"`);
    });
  }
  assert.ok(sections > 20, `${sections} section marks found`);
  assert.deepEqual(wrong, []);
});
