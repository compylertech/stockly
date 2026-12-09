// A stand-in for TanStack Start's createServerFn, so Ticketly's server functions run unchanged inside this BFF.
// Each function is a marker the BFF finds by its export name; calling it here (from another server function) runs it directly.
import type { z } from "zod";

type Schema = { _input: unknown; parse: (data: unknown) => unknown };
type Validator = Schema | ((data: any) => unknown);

/** What a server function is called with: its input as `data`, or nothing when it takes none. */
export type Call<I> = [I] extends [undefined] ? [options?: { data?: undefined }] : [options: { data: I }];

/** `In` is what a caller sends (before the validator fills in defaults); the handler is given what the validator made of it. */
export interface ServerFn<In, O> {
  (...args: Call<In>): Promise<O>;
  readonly serverFn: { method: "GET" | "POST"; validate: (data: unknown) => unknown; run: (data: unknown) => Promise<unknown> };
}

const runner = <In, Out, O>(method: "GET" | "POST", validate: (d: unknown) => Out, fn: (context: { data: Out }) => O | Promise<O>): ServerFn<In, Awaited<O>> => {
  const run = async (data: unknown) => (await fn({ data: validate(data) })) as Awaited<O>;
  const call = ((options?: { data?: unknown }) => run(options?.data)) as unknown as ServerFn<In, Awaited<O>>;
  Object.defineProperty(call, "serverFn", { value: { method, validate, run } });
  return call;
};

export function createServerFn(options: { method: "GET" | "POST" } = { method: "POST" }) {
  return {
    inputValidator<V extends Validator>(validator: V) {
      type In = V extends { _input: infer T } ? T : V extends (data: infer D) => unknown ? D : never;
      type Out = V extends { parse: (data: unknown) => infer T } ? T : V extends (data: any) => infer T ? T : never;
      const validate = (data: unknown): Out => ("parse" in (validator as object) ? (validator as Schema).parse(data) : (validator as (d: unknown) => unknown)(data)) as Out;
      return { handler: <O>(fn: (context: { data: Out }) => O | Promise<O>) => runner<In, Out, O>(options.method, validate, fn) };
    },
    handler: <O>(fn: (context: { data: undefined }) => O | Promise<O>) => runner<undefined, undefined, O>(options.method, () => undefined, fn),
  };
}

export type { z };
