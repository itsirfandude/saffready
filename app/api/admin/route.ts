import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { hasAdminSession } from "@/src/lib/admin-auth";
import { validateAdminRecord } from "@/src/lib/admin-validation";
import { isSameOriginMutation } from "@/src/lib/request-origin";
import { SecurityStoreUnavailableError } from "@/src/lib/admin-security-store";

export const dynamic = "force-dynamic";
async function readPublisherJson(response: Response, method: "GET" | "POST") {
  const contentType = response.headers.get("content-type") || "";
  const body = await response.text();
  if (!response.ok) throw new Error(`Google Apps Script ${method} request failed (${response.status}).`);
  if (!contentType.toLowerCase().includes("application/json")) {
    if (method === "POST" && /script function not found\s*:\s*doPost/i.test(body)) {
      throw new Error("The deployed Apps Script version does not include doPost. Deploy the latest script as a new web app version.");
    }
    if (/accounts\.google\.com|servicelogin/i.test(body)) {
      throw new Error("Google Apps Script returned a sign-in page. Check the web app deployment access and URL.");
    }
    throw new Error(`Google Apps Script ${method} request returned a non-JSON response (${response.status}, ${contentType || "unknown content type"}).`);
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new Error(`Google Apps Script ${method} request returned invalid JSON.`);
  }
}
async function callPublisher(body: Record<string, unknown>) {
  const endpoint=process.env.SHEETS_JSON_URL,token=process.env.SHEETS_ADMIN_TOKEN;
  if(!endpoint||!token)throw new Error("Set SHEETS_JSON_URL and SHEETS_ADMIN_TOKEN to enable the admin connection.");
  const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,token}),cache:"no-store",redirect:"follow"});
  const result=await readPublisherJson(response,"POST");if(!result.ok)throw new Error(result.error||"Publisher rejected the request.");return result;
}
export async function GET() {
  try { if(!await hasAdminSession())return NextResponse.json({error:"Unauthorized"},{status:401,headers:{"Cache-Control":"no-store"}}); }
  catch { return NextResponse.json({error:"Admin authentication is temporarily unavailable"},{status:503,headers:{"Cache-Control":"no-store"}}); }
  try{return NextResponse.json(await callPublisher({action:"read"}),{headers:{"Cache-Control":"no-store"}});}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to load Google Sheets"},{status:502,headers:{"Cache-Control":"no-store"}});}
}
export async function POST(request: Request) {
  if(!isSameOriginMutation(request))return NextResponse.json({error:"Invalid request origin"},{status:403,headers:{"Cache-Control":"no-store"}});
  try { if(!await hasAdminSession())return NextResponse.json({error:"Unauthorized"},{status:401,headers:{"Cache-Control":"no-store"}}); }
  catch { return NextResponse.json({error:"Admin authentication is temporarily unavailable"},{status:503,headers:{"Cache-Control":"no-store"}}); }
  try {
    const body=await request.json();
    if(body.action==="review"){
      if(typeof body.id!=="string"||!body.id.trim()||body.id.length>128||!Array.isArray(body.expectedMasjid)||!Array.isArray(body.expectedTiming))return NextResponse.json({error:"A valid Masjid ID and loaded record snapshot are required."},{status:400});
      return NextResponse.json(await callPublisher({action:"review",id:body.id.trim(),expectedMasjid:body.expectedMasjid,expectedTiming:body.expectedTiming}),{headers:{"Cache-Control":"no-store"}});
    }
    if(body.action==="publish"){
      const result=await callPublisher({action:"publish"});
      revalidateTag("saff-timetable-feed",{expire:0});
      const get=process.env.SHEETS_JSON_URL!;const response=await fetch(get,{cache:"no-store",redirect:"follow"});const feed=await readPublisherJson(response,"GET");
      if(!response.ok||String(feed.version)!==String(result.version))return NextResponse.json({saved:true,published:false,error:"Saved in Sheets, but public feed verification did not confirm this version. Retry publishing."},{status:502});
      return NextResponse.json({saved:true,published:true,version:feed.version,publishedAt:feed.publishedAt});
    }
    if(body.action!=="save")return NextResponse.json({error:"Unknown admin action"},{status:400});
    if(!body.masjid||!body.timing||typeof body.masjid!=="object"||typeof body.timing!=="object")return NextResponse.json({error:"Masjid and timing records are required."},{status:400});
    const current=await callPublisher({action:"read"});
    const rows=current.masjids?.rows as string[][]|undefined,headers=current.masjids?.headers as string[]|undefined;
    if(!rows||!headers)throw new Error("Google Sheets returned an invalid admin table.");
    const idIndex=headers.indexOf("id"),ids=rows.map(row=>row[idIndex]).filter((id:string)=>id&&!(id===body.masjid.id&&body.expectedUpdatedAt!==null&&body.expectedUpdatedAt!==undefined));
    const issues=validateAdminRecord(body.masjid,body.timing,ids);
    if(String(body.masjid.active).toLowerCase()==="false"){
      const activeIndex=headers.indexOf("active"),otherActive=rows.filter(row=>row[idIndex]!==body.masjid.id&&String(row[activeIndex]).toLowerCase()!=="false").length;
      if(otherActive===0)issues.push("active: At least one Masjid must remain active for the public timetable.");
    }
    if(issues.length)return NextResponse.json({error:issues.join("\n"),fields:issues},{status:422});
    const result=await callPublisher({...body,action:"save",editor:"Saff Admin (shared account)"});
    try {
      const publication=await callPublisher({action:"publish"});
      revalidateTag("saff-timetable-feed",{expire:0});
      const response=await fetch(process.env.SHEETS_JSON_URL!,{cache:"no-store",redirect:"follow"});const feed=await readPublisherJson(response,"GET");
      if(!response.ok||String(feed.version)!==String(publication.version))throw new Error("Public feed version did not match the saved version.");
      return NextResponse.json({saved:true,published:true,version:feed.version,publishedAt:feed.publishedAt});
    } catch {
      return NextResponse.json({saved:true,published:false,version:result.version,error:"Saved in Sheets, but publishing or public feed verification failed. Use Retry publish."},{status:502});
    }
  } catch(e) { const message=e instanceof Error?e.message:"Unable to save changes";if(e instanceof SecurityStoreUnavailableError)return NextResponse.json({saved:false,published:false,error:"Admin authentication is temporarily unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});return NextResponse.json({saved:false,published:false,error:message},{status:message.startsWith("STALE_EDIT")?409:422,headers:{"Cache-Control":"no-store"}}); }
}
