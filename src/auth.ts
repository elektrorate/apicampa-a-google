import { timingSafeEqual } from "node:crypto";
// Private bearer authentication for integration testing. No default or anonymous access.
export function authorized(header: string | undefined, secret = process.env.MCP_ACCESS_TOKEN): boolean {
  if (!secret || secret.length < 32 || !header?.startsWith("Bearer ")) return false;
  const a = Buffer.from(header.slice(7)), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a,b);
}
