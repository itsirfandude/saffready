import { describe, expect, it } from "vitest";
import { findSimilarMasjid, validateAdminRecord } from "@/src/lib/admin-validation";
import { readFileSync } from "node:fs";

const prayers=["fajr","dhuhr","asr","maghrib","isha","jumuah"];
function fixture(){
  const masjid:Record<string,string>={id:"new-masjid",name_en:"Masjid Test",name_ta:"",maps_name:"",affiliation:"",address:"",latitude:"10.98",longitude:"76.97",maps_url:"https://maps.google.com/?q=1",active:"TRUE",observed_on:"",source:"noticeboard_photo",notes:"",locality:""};
  const timing:Record<string,string>={masjid_id:"new-masjid",timing_pattern:"unknown",effective_from:"",updated_at:"",updated_by:"",notes:"",handwritten_prayers:"",unclear_prayers:""};
  for(const p of prayers){timing[p+"_adhan"]=p==="jumuah"?"12:45":"05:00";timing[p+"_iqamah"]=p==="jumuah"?"13:00":"05:20";timing[p+"_iqamah_type"]="fixed";timing[p+"_iqamah_offset_min"]="";timing[p+"_fixed"]="";timing[p+"_fixed_basis"]="";timing[p+"_fixed_checked_on"]="";}
  return {masjid,timing};
}
describe("admin sheet record validation",()=>{
  it("supports all Masjid headers and all 50 timing columns",()=>{
    const script=readFileSync(new URL("../google-sheets/Code.gs",import.meta.url),"utf8");
    const m=[...script.match(/Masjids:\s*\[([^\]]+)\]/)![1].matchAll(/'([^']+)'/g)].map(x=>x[1]);
    const t=readFileSync(new URL("../google-sheets/Prayer_Timings.csv",import.meta.url),"utf8").split(/\r?\n/)[0].split(",");
    expect(m).toHaveLength(14);expect(m[13]).toBe("locality");expect(t).toHaveLength(50);
    const {masjid,timing}=fixture();expect(validateAdminRecord(masjid,timing,[])).toEqual([]);
  });
  it("validates six prayer categories and fixed metadata",()=>{
    const {masjid,timing}=fixture();for(const p of prayers){timing[p+"_fixed"]="TRUE";timing[p+"_fixed_basis"]="Confirmed verbally by Masjid committee";timing[p+"_fixed_checked_on"]="2026-12-09";}
    expect(validateAdminRecord(masjid,timing,[])).toEqual([]);
    timing.isha_fixed_checked_on="2026-02-30";expect(validateAdminRecord(masjid,timing,[]).join(" ")).toContain("isha_fixed_basis / isha_fixed_checked_on");
  });
  it("allows blank Jumu'ah but requires both Jumu'ah times when either is present",()=>{
    const {masjid,timing}=fixture();timing.jumuah_adhan="";timing.jumuah_iqamah="";expect(validateAdminRecord(masjid,timing,[])).toEqual([]);
    timing.jumuah_adhan="12:45";expect(validateAdminRecord(masjid,timing,[]).join(" ")).toContain("jumuah_iqamah");
  });
  it("accepts legitimate overnight Iqamah up to 120 minutes and rejects invalid time/order",()=>{
    const {masjid,timing}=fixture();timing.fajr_adhan="23:30";timing.fajr_iqamah="01:30";expect(validateAdminRecord(masjid,timing,[])).toEqual([]);
    timing.fajr_iqamah="01:31";expect(validateAdminRecord(masjid,timing,[]).join(" ")).toContain("fajr_iqamah");
    timing.asr_adhan="25:00";expect(validateAdminRecord(masjid,timing,[]).join(" ")).toContain("asr_adhan");
  });
  it("validates coordinates, URLs, dates and duplicate IDs by exact field",()=>{
    const {masjid,timing}=fixture();masjid.latitude="91";masjid.maps_url="javascript:alert(1)";masjid.observed_on="2026-02-30";
    const issues=validateAdminRecord(masjid,timing,[masjid.id]).join(" ");expect(issues).toContain("id:");expect(issues).toContain("latitude:");expect(issues).toContain("maps_url:");expect(issues).toContain("observed_on:");
  });
  it("warns for duplicate names but accepts the same name when affiliation or location distinguishes it",()=>{
    const {masjid}=fixture(),existing=[{...masjid,id:"other",affiliation:"",address:""}];
    expect(findSimilarMasjid(masjid,existing,null)?.id).toBe("other");
    expect(findSimilarMasjid({...masjid,affiliation:"TNTJ"},existing,null)).toBeNull();
    expect(findSimilarMasjid({...masjid,address:"Different Street"},existing,null)).toBeNull();
  });
  it("supports Maghrib after-Adhan offset and rejects offsets above 120",()=>{
    const {masjid,timing}=fixture();timing.maghrib_iqamah_type="after_adhan";timing.maghrib_iqamah="";timing.maghrib_iqamah_offset_min="120";expect(validateAdminRecord(masjid,timing,[])).toEqual([]);
    timing.maghrib_iqamah_offset_min="121";expect(validateAdminRecord(masjid,timing,[]).join(" ")).toContain("maghrib_iqamah_type");
  });
});
