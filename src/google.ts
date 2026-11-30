import { campaignQuery, adDestinationsQuery, matchesDestination } from "./queries.ts";
function required(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error("Missing configuration: " + key);
  return value;
}
async function accessToken(): Promise<string> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", body: new URLSearchParams({
      client_id: required("GOOGLE_CLIENT_ID"), client_secret: required("GOOGLE_CLIENT_SECRET"),
      refresh_token: required("GOOGLE_REFRESH_TOKEN"), grant_type: "refresh_token"
    }), signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error("Google OAuth failed: " + response.status);
  const data = await response.json();
  if (typeof data.access_token !== "string") throw new Error("Missing access token");
  return data.access_token;
}
async function search(query: string): Promise<any[]> {
  const id = required("GOOGLE_ADS_CUSTOMER_ID");
  const manager = required("GOOGLE_ADS_LOGIN_CUSTOMER_ID");
  const version = required("GOOGLE_ADS_API_VERSION");
  if (!/^\d{10}$/.test(id) || !/^\d{10}$/.test(manager) || !/^v\d+$/.test(version)) throw new Error("Invalid Google configuration");
  const headers: Record<string,string> = {Authorization:"Bearer " + await accessToken(), "login-customer-id":manager, "Content-Type":"application/json"};
  if (process.env.GOOGLE_ADS_DEVELOPER_TOKEN) headers["developer-token"] = process.env.GOOGLE_ADS_DEVELOPER_TOKEN;
  const rows:any[] = [];
  let pageToken: string | undefined;
  do {
    const response = await fetch(`https://googleads.googleapis.com/${version}/customers/${id}/googleAds:search`, {
      method:"POST", headers, body:JSON.stringify({query,...(pageToken ? {pageToken}: {})}), signal:AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error("Google Ads request failed: " + response.status);
    const data = await response.json();
    rows.push(...(data.results ?? []));
    pageToken = data.nextPageToken;
    if (rows.length > 10000) throw new Error("Result limit exceeded");
  } while (pageToken);
  return rows;
}
export async function listCampaigns() { return search(campaignQuery()); }
export async function findCampaignsByUrl(target: string) {
  const parsed = new URL(target);
  if (!["https:","http:"].includes(parsed.protocol)) throw new Error("Invalid URL");
  const rows = await search(adDestinationsQuery());
  return rows.filter(row => [...(row.adGroupAd?.ad?.finalUrls ?? []), ...(row.adGroupAd?.ad?.finalMobileUrls ?? [])].some(url => matchesDestination(url,target)));
}
