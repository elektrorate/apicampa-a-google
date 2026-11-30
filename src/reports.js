import { search } from "./google.js";
import { matchesDestination } from "./queries.js";

const campaign = "campaign.id, campaign.name, campaign.status";
const metrics = "metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions";
export const reports = Object.freeze({
  ads: `SELECT ${campaign}, ad_group.id, ad_group_ad.ad.id, ad_group_ad.ad.final_urls, ad_group_ad.ad.final_mobile_urls FROM ad_group_ad WHERE campaign.status != 'REMOVED' LIMIT 10000`,
  keywords: `SELECT ${campaign}, ad_group.id, ad_group_criterion.keyword.text, ad_group_criterion.final_urls, ad_group_criterion.final_mobile_urls FROM keyword_view WHERE campaign.status != 'REMOVED' LIMIT 10000`,
  asset_groups: `SELECT ${campaign}, asset_group.id, asset_group.name, asset_group.final_urls, asset_group.final_mobile_urls FROM asset_group WHERE campaign.status != 'REMOVED' LIMIT 10000`,
  campaign_sitelinks: `SELECT ${campaign}, asset.id, asset.final_urls, asset.final_mobile_urls, campaign_asset.status FROM campaign_asset WHERE campaign_asset.field_type = 'SITELINK' LIMIT 10000`,
  ad_group_sitelinks: `SELECT ${campaign}, ad_group.id, asset.id, asset.final_urls, asset.final_mobile_urls, ad_group_asset.status FROM ad_group_asset WHERE ad_group_asset.field_type = 'SITELINK' LIMIT 10000`,
  account_sitelinks: "SELECT asset.id, asset.final_urls, asset.final_mobile_urls, customer_asset.status FROM customer_asset WHERE customer_asset.field_type = 'SITELINK' LIMIT 10000",
  landing_pages: `SELECT ${campaign}, landing_page_view.unexpanded_final_url, ${metrics} FROM landing_page_view WHERE segments.date DURING LAST_30_DAYS LIMIT 10000`,
  expanded_landing_pages: `SELECT ${campaign}, expanded_landing_page_view.expanded_final_url, ${metrics} FROM expanded_landing_page_view WHERE segments.date DURING LAST_30_DAYS LIMIT 10000`,
  performance: `SELECT ${campaign}, ${metrics} FROM campaign WHERE segments.date DURING LAST_30_DAYS LIMIT 10000`,
  ad_groups: `SELECT ${campaign}, ad_group.id, ad_group.name, ad_group.status FROM ad_group WHERE campaign.status != 'REMOVED' LIMIT 10000`,
  search_terms: `SELECT ${campaign}, ad_group.id, search_term_view.search_term, ${metrics} FROM search_term_view WHERE segments.date DURING LAST_30_DAYS LIMIT 10000`,
  changes: "SELECT change_event.change_date_time, change_event.change_resource_type, change_event.resource_change_operation, change_event.changed_fields, change_event.campaign, change_event.ad_group FROM change_event WHERE change_event.change_date_time DURING LAST_30_DAYS ORDER BY change_event.change_date_time DESC LIMIT 1000"
});
export async function readReport(name) {
  if (!Object.hasOwn(reports, name)) throw new Error("Unknown report");
  const rows = await search(reports[name]);
  return {report:name, rows, possiblyTruncated:rows.length >= (name==="changes"?1000:10000), period:["landing_pages","expanded_landing_pages","performance","search_terms","changes"].includes(name)?"LAST_30_DAYS":null};
}
export function destinations(row) {
  const sources=[row.adGroupAd?.ad,row.adGroupCriterion,row.assetGroup,row.asset];
  return [...sources.flatMap(s=>[...(s?.finalUrls??[]),...(s?.finalMobileUrls??[])]),row.landingPageView?.unexpandedFinalUrl,row.expandedLandingPageView?.expandedFinalUrl].filter(x=>typeof x==="string");
}
export async function auditDestinations(url) {
  const target=new URL(url);
  if (!["http:","https:"].includes(target.protocol)) throw new Error("Invalid URL");
  const names=["ads","keywords","asset_groups","campaign_sitelinks","ad_group_sitelinks","account_sitelinks","landing_pages","expanded_landing_pages"];
  const outcomes=await Promise.allSettled(names.map(async name=>{
    const report=await readReport(name);
    return {source:name, scanned:report.rows.length, possiblyTruncated:report.possiblyTruncated, matches:report.rows.filter(row=>destinations(row).some(value=>matchesDestination(value,url)))};
  }));
  return {target:url, coverage:outcomes.map((o,i)=>o.status==="fulfilled"?o.value:{source:names[i],error:"Report unavailable; coverage incomplete"}), limitations:["URL comparison ignores query strings and trailing slashes.","No network redirect following.","Account-level assets are not proof of attribution to an individual campaign.","Configured URLs do not prove impressions or clicks.","Reports may omit dynamic destinations, suppressed data or rows beyond limits."]};
}
