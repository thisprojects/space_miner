// Counting in decimal digits, so that numbers can be shown without dividing. Up to 4 digits:
// 0x0199 means 199. The Z80 does this with ADD and DAA.
export function nextDigits(value) {
  let next = value + 1;
  if ((next & 0x000f) > 9) next += 0x0006;
  if ((next & 0x00f0) > 0x0090) next += 0x0060;
  if ((next & 0x0f00) > 0x0900) next += 0x0600;
  return next;
}
