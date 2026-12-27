import { lookup } from "node:dns";
import { isIP } from "node:net";
import { Agent } from "undici";

export function providerBaseUrl(input?: string | null) {
  const url = new URL(input ?? "https://api.openai.com/v1");
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
      !url.hostname.includes(".") || isIP(url.hostname) || url.hostname.endsWith(".localhost")) {
    throw new Error("Invalid provider base URL");
  }
  return url.href.replace(/\/+$/, "");
}

// Resolve at connection time and connect only to public IPv4 addresses.
function publicAddress(address: string) {
  const [a,b,c] = address.split(".").map(Number);
  return isIP(address) === 4 && !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113));
}
const dispatcher = new Agent({connect:{lookup(hostname, options, callback) {
  lookup(hostname, {all:true, family:4}, (error, addresses) => {
    const allowed = addresses?.filter(record => publicAddress(record.address));
    if (error || !allowed?.length) {
      callback(error ?? new Error("Provider needs a public DNS address"), "", 4);
    } else if (options.all) {
      callback(null, allowed);
    } else {
      callback(null, allowed[0].address, 4);
    }
  });
}}});

export const providerFetch: typeof fetch = (input, init) => {
  const options = {...init, dispatcher, redirect:"error" as const};
  return fetch(input, options);
};
