import { authorized } from "../src/auth.js";
import { listCampaigns, findCampaignsByUrl } from "../src/google.js";
import { reports, readReport, auditDestinations } from "../src/reports.js";
const tools = [
 {name:"audit_destinations",description:"Audit configured and reported destinations; returns per-source coverage and failures.",inputSchema:{type:"object",properties:{url:{type:"string",maxLength:2048}},required:["url"],additionalProperties:false},annotations:{readOnlyHint:true}},
 {name:"read_ads_report",description:"Read a fixed Google Ads report. Metrics in micros; date reports use last 30 days.",inputSchema:{type:"object",properties:{report:{type:"string",enum:Object.keys(reports)}},required:["report"],additionalProperties:false},annotations:{readOnlyHint:true}},
 {name:"list_campaigns",description:"List Google Ads campaigns (read only).",inputSchema:{type:"object",properties:{},additionalProperties:false},annotations:{readOnlyHint:true}},
 {name:"find_campaigns_by_url",description:"Find ads with matching configured final URLs. Does not cover all dynamic destinations or Performance Max asset groups.",inputSchema:{type:"object",properties:{url:{type:"string",maxLength:2048}},required:["url"],additionalProperties:false},annotations:{readOnlyHint:true}}
];
export default async function handler(req:any,res:any) {
  res.setHeader("Cache-Control","no-store");
  if (!authorized(req.headers.authorization)) return res.status(401).json({error:"Unauthorized"});
  if(req.method !== "POST") { res.setHeader("Allow","POST"); return res.status(405).end(); }
  let msg:any;
  try { msg=typeof req.body==="string"?JSON.parse(req.body):req.body; } catch { return res.status(400).json({error:"Invalid JSON"}); }
  if (!msg || msg.jsonrpc!=="2.0" || typeof msg.method!=="string") return res.status(400).json({jsonrpc:"2.0",id:null,error:{code:-32600,message:"Invalid request"}});
  if(msg.id===undefined) return res.status(202).end();
  const reply=(result:any)=>res.status(200).json({jsonrpc:"2.0",id:msg.id,result});
  const fail=(code:number,message:string)=>res.status(200).json({jsonrpc:"2.0",id:msg.id,error:{code,message}});
  if(msg.method==="initialize") return reply({protocolVersion:"2025-03-26",capabilities:{tools:{}},serverInfo:{name:"google-ads-readonly",version:"0.3.0"}});
  if(msg.method==="ping") return reply({});
  if(msg.method==="tools/list") return reply({tools});
  if(msg.method!=="tools/call") return fail(-32601,"Method not found");
  const args=msg.params?.arguments ?? {};
  try {
    let result;
    if(msg.params?.name==="list_campaigns" && Object.keys(args).length===0) result=await listCampaigns();
    else if(msg.params?.name==="find_campaigns_by_url" && Object.keys(args).length===1 && typeof args.url==="string" && args.url.length<=2048) result=await findCampaignsByUrl(args.url);
    else if(msg.params?.name==="audit_destinations" && Object.keys(args).length===1 && typeof args.url==="string" && args.url.length<=2048) result=await auditDestinations(args.url);
    else if(msg.params?.name==="read_ads_report" && Object.keys(args).length===1 && typeof args.report==="string" && Object.hasOwn(reports,args.report)) result=await readReport(args.report);
    else return fail(-32602,"Invalid tool or arguments");
    return reply({content:[{type:"text",text:JSON.stringify(result)}]});
  } catch { return reply({isError:true,content:[{type:"text",text:"Query failed. Verify server configuration and Google API access."}]}); }
}
