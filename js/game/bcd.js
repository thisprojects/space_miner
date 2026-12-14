// Counting in decimal digits, so that numbers can be shown without dividing. Up to 4 digits:
// 0x0199 means 199. The Z80 does this with ADD and DAA.
export function nextDigits(value) {
  let next = value + 1;
  if ((next & 0x000f) > 9) next += 0x0006;
  if ((next & 0x00f0) > 0x0090) next += 0x0060;
  if ((next & 0x0f00) > 0x0900) next += 0x0600;
  return next;
}

// The sum of two numbers of up to 6 digits, stopping at 999999.
export function addDigits(a, b) {
  let sum = 0;
  let carry = 0;
  for (let shift = 0; shift < 24; shift += 4) {
    let digit = ((a >> shift) & 15) + ((b >> shift) & 15) + carry;
    carry = digit > 9 ? 1 : 0;
    if (carry) digit -= 10;
    sum |= digit << shift;
  }
  return carry ? 0x999999 : sum;
}

// a less b, where a is not the smaller. Digits compare in the same order as numbers.
export function subtractDigits(a, b) {
  let difference = 0;
  let borrow = 0;
  for (let shift = 0; shift < 24; shift += 4) {
    let digit = ((a >> shift) & 15) - ((b >> shift) & 15) - borrow;
    borrow = digit < 0 ? 1 : 0;
    if (borrow) digit += 10;
    difference |= digit << shift;
  }
  return difference;
}
