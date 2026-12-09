const prayers = ["fajr", "dhuhr", "asr", "maghrib", "isha", "jumuah"] as const;
const time = /^([01]\d|2[0-3]):[0-5]\d$/;
const normalizeName=(value:string)=>value.toLowerCase().replace(/[^a-z0-9\u0B80-\u0BFF]/g,"");
export function findSimilarMasjid(candidate:Record<string,string>,records:Record<string,string>[],editingId:string|null){
  const name=normalizeName(candidate.name_en||"");if(!name)return null;
  return records.find(record=>{
    if(record.id===editingId)return false;
    const other=normalizeName(record.name_en||"");if(!other||!(other===name||(Math.min(other.length,name.length)>=8&&(other.startsWith(name)||name.startsWith(other)))))return false;
    const distinctAffiliation=Boolean(candidate.affiliation&&normalizeName(candidate.affiliation)!==normalizeName(record.affiliation||""));
    const distinctLocation=Boolean(candidate.address&&normalizeName(candidate.address)!==normalizeName(record.address||""));
    return !distinctAffiliation&&!distinctLocation;
  })||null;
}
function validDate(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === s;
}

export function validateAdminRecord(m: Record<string,string>, t: Record<string,string>, existingIds: string[]) {
  const errors: string[] = [];
  const add = (field: string, message: string) => errors.push(field + ": " + message);
  if (!m.id?.trim()) add("id", "Masjid ID is required.");
  else if (existingIds.includes(m.id)) add("id", "This Masjid ID already exists.");
  if (!m.name_en?.trim()) add("name_en", "English name is required.");
  if (!["TRUE","FALSE","True","False","true","false"].includes(m.active)) add("active", "Choose active or inactive.");
  if (Boolean(m.latitude) !== Boolean(m.longitude)) add("latitude/longitude", "Enter both coordinates or leave both blank.");
  if (m.latitude && (!Number.isFinite(+m.latitude) || +m.latitude < -90 || +m.latitude > 90)) add("latitude", "Must be between -90 and 90.");
  if (m.longitude && (!Number.isFinite(+m.longitude) || +m.longitude < -180 || +m.longitude > 180)) add("longitude", "Must be between -180 and 180.");
  if (m.maps_url) { try { const url=new URL(m.maps_url); if(!["http:","https:"].includes(url.protocol)||!url.hostname) throw new Error(); } catch { add("maps_url", "Must be a valid http(s) URL."); } }
  if (m.source && !["noticeboard_photo","digital_timetable_photo"].includes(m.source)) add("source", "Choose noticeboard_photo or digital_timetable_photo.");
  for (const key of ["observed_on","effective_from",...prayers.map(p=>p+"_fixed_checked_on")]) {
    const value = key in m ? m[key] : t[key];
    if (value && !validDate(value)) add(key, "Must be a real date in YYYY-MM-DD format.");
  }
  for (const key of ["ishraq","sunrise","solar_noon","sunset"]) if (m[key] && !time.test(m[key])) add(key, "Must use HH:mm.");
  if (t.timing_pattern && !["fixed","seasonal","variable","unknown"].includes(t.timing_pattern)) add("timing_pattern", "Choose fixed, seasonal, variable, or unknown.");
  for (const key of ["handwritten_prayers","unclear_prayers"]) if (t[key] && t[key].split(",").some(p=>!prayers.includes(p.trim() as typeof prayers[number]))) add(key, "Use comma-separated prayer keys: fajr, dhuhr, asr, maghrib, isha, jumuah.");

  for (const prayer of prayers) {
    const adhan=t[prayer+"_adhan"]||"", iqamah=t[prayer+"_iqamah"]||"";
    const type=t[prayer+"_iqamah_type"]||"fixed", offset=t[prayer+"_iqamah_offset_min"]||"";
    const blankJumuah=prayer==="jumuah"&&!adhan&&!iqamah&&!offset;
    if (!blankJumuah && !time.test(adhan)) add(prayer+"_adhan", "Enter a valid HH:mm time.");
    if (!blankJumuah && type==="fixed" && !time.test(iqamah)) add(prayer+"_iqamah", "Enter a valid HH:mm time.");
    if (type==="after_adhan" && (prayer!=="maghrib"||iqamah||!/^\d+$/.test(offset)||+offset>120)) add(prayer+"_iqamah_type", "Only Maghrib may use after_adhan, with blank time and an offset from 0 to 120.");
    else if (type!=="fixed" && type!=="after_adhan") add(prayer+"_iqamah_type", "Invalid Iqamah type.");
    if (type==="fixed" && offset) add(prayer+"_iqamah_offset_min", "Must be blank when Iqamah type is fixed.");
    if (adhan && iqamah && time.test(adhan) && time.test(iqamah)) {
      const a=Number(adhan.slice(0,2))*60+Number(adhan.slice(3)),q=Number(iqamah.slice(0,2))*60+Number(iqamah.slice(3));
      if (q<a && q+1440-a>120) add(prayer+"_iqamah", "Must follow Adhan or fall within the 120-minute overnight window.");
    }
    const fixed=(t[prayer+"_fixed"]||"").toUpperCase();
    if (fixed && !["TRUE","FALSE"].includes(fixed)) add(prayer+"_fixed", "Use TRUE, FALSE, or blank for unknown.");
    if (fixed==="TRUE" && (!t[prayer+"_fixed_basis"]?.trim() || !validDate(t[prayer+"_fixed_checked_on"]||""))) add(prayer+"_fixed_basis / "+prayer+"_fixed_checked_on", "TRUE requires a confirmation basis and valid checked date.");
    if (prayer==="jumuah" && fixed==="TRUE" && blankJumuah) add("jumuah_fixed", "Cannot be TRUE while Jumu'ah timings are blank.");
  }
  return errors;
}
