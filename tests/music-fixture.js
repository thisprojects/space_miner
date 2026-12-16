// A small tune for the music tests, in the form tools/music.js reads from an export: it has
// fixed volumes, note offs, a wait too long for one byte and an envelope that loops.
export function tune({ order = [0, 1], ticksPerRow = 3 } = {}) {
  const rest = () => ({ note: 0xff, instrument: 0xff, volume: 0xff });
  const cells = (rows, events) => {
    const out = Array.from({ length: rows }, rest);
    for (const [row, note, instrument = 0, volume = 0xff] of events) {
      out[row] = { note, instrument, volume };
    }
    return out;
  };
  const periods = Array.from({ length: 96 }, (_, i) => 3000 - i * 30);
  return {
    ticksPerRow,
    periods,
    instruments: [
      { steps: [15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], loop: 15 },
      { steps: [9, 9, 9, 9, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], loop: 4 },
    ],
    patterns: [
      {
        rows: 8,
        channels: [
          cells(8, [[0, 40], [2, 52, 1], [4, 0xfe], [5, 40, 1, 7]]),
          cells(8, [[0, 10, 1], [7, 10, 1]]),
          cells(8, []),
        ],
      },
      {
        rows: 100,
        channels: [
          cells(100, [[0, 0xfe], [99, 95, 0, 0]]),
          cells(100, [[1, 30, 0xff], [3, 30, 1, 15]]),
          cells(100, [[50, 60]]),
        ],
      },
    ],
    order,
  };
}
