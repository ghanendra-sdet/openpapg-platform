// Native JSON.stringify throws on BigInt values. Every monetary amount in
// this codebase is BigInt paise (guide Part 1.6/21), so without this fix,
// the moment any route serializes a Payment/LedgerEntry/etc. object
// containing amountPaise, the response would crash with a 500.
//
// Serializing as a STRING (not Number) is deliberate, not an oversight:
// converting to Number risks silent precision loss above
// Number.MAX_SAFE_INTEGER, which is exactly the kind of "small bug, real
// money" failure this whole guide warns about. Clients should parse the
// amount field as an arbitrary-precision value, not assume it fits a
// float-safe JS number.
//
// Import this file once, before anything else that might serialize a
// response (see app.ts) - it has no exports, only the side effect below.
declare global {
  interface BigInt {
    toJSON(): string;
  }
}

(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function (this: bigint) {
  return this.toString();
};

export {};
