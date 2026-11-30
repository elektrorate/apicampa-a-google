// Fixed read-only GAQL templates. No arbitrary query or mutation endpoint.
export function campaignQuery() {
  return "SELECT campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type FROM campaign WHERE campaign.status != 'REMOVED' LIMIT 1000";
}
export function adDestinationsQuery() {
  return "SELECT campaign.id, campaign.name, campaign.status, ad_group.id, ad_group_ad.ad.id, ad_group_ad.status, ad_group_ad.ad.final_urls, ad_group_ad.ad.final_mobile_urls FROM ad_group_ad WHERE ad_group_ad.status != 'REMOVED' AND campaign.status != 'REMOVED' LIMIT 10000";
}
export function normalizeUrl(value: string): string {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Invalid URL protocol");
  return url.hostname.toLowerCase().replace(/^www\./, "") + (url.pathname.replace(/\/+$/, "") || "/");
}
export function matchesDestination(value: string, target: string): boolean {
  try { return normalizeUrl(value) === normalizeUrl(target); } catch { return false; }
}
