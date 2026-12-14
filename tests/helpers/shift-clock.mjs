// Test helper, loaded with `node --import`: moves the clock forward by CLOCK_SHIFT_DAYS so a test can
// prove that something does not depend on today's date. Dates built from explicit values are untouched.
const RealDate = Date;
const shift = Number(process.env.CLOCK_SHIFT_DAYS || 0) * 86_400_000;
globalThis.Date = class extends RealDate {
  constructor(...args) { if (args.length === 0) super(RealDate.now() + shift); else super(...args); }
  static now() { return RealDate.now() + shift; }
};
