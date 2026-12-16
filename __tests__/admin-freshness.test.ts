import { describe, expect, it } from "vitest";
import { freshnessCounts, freshnessStatus, latestFullRecordReviews, reviewAgeDays } from "@/src/lib/admin-freshness";

const now = new Date("2026-12-15T08:00:00.000Z"); // 13:30 in Asia/Kolkata
const historyHeaders = ["masjid_id","prayer","field_changed","previous_value","new_value","changed_at","changed_by","reason"];

describe("Admin full-record freshness", () => {
  it("classifies the seven and fourteen local-date boundaries", () => {
    expect(reviewAgeDays("2026-12-08T10:00:00.000Z", now)).toBe(7);
    expect(freshnessStatus("2026-12-08T10:00:00.000Z", now)).toBe("current");
    expect(freshnessStatus("2026-12-07T18:29:00.000Z", now)).toBe("due");
    expect(reviewAgeDays("2026-12-01T18:29:00.000Z", now)).toBe(14);
    expect(freshnessStatus("2026-12-01T18:29:00.000Z", now)).toBe("due");
    expect(freshnessStatus("2026-11-30T18:29:00.000Z", now)).toBe("overdue");
  });

  it("uses Asia/Kolkata day boundaries consistently and rejects future reviews", () => {
    expect(reviewAgeDays("2026-12-07T18:29:00.000Z", now)).toBe(8);
    expect(reviewAgeDays("2026-12-15T08:00:01.000Z", now)).toBeNull();
    expect(reviewAgeDays("not-a-date", now)).toBeNull();
    expect(reviewAgeDays(null, now)).toBeNull();
    expect(freshnessStatus("not-a-date", now)).toBe("unknown");
  });

  it("counts each record in one mutually exclusive freshness bucket", () => {
    const counts = freshnessCounts(["current","due","overdue","unknown","unknown"]);
    expect(counts).toEqual({current:1,due:1,overdue:1,unknown:2});
    expect(Object.values(counts).reduce((sum,count)=>sum+count,0)).toBe(5);
  });

  it("selects only explicit full-record review events and returns each Masjid's latest", () => {
    const rows = [
      ["m1","","verification","","unchanged","2026-12-14","Owner","Physical noticeboard check"],
      ["m1","fajr","fajr_adhan","05:00","05:01","2026-12-15T01:00:00.000Z","Sheet editor","Mobile sheet edit"],
      ["m1","","full_record_review","","confirmed","2026-12-10T08:00:00.000Z","Saff Admin (shared account)","Full record review v1"],
      ["m1","","full_record_review","","confirmed","2026-12-15T07:00:00.000Z","Saff Admin (shared account)","Full record review v1"],
      ["m2","","full_record_review","","confirmed","bad-date","Admin","Full record review v1"],
    ];
    const reviews = latestFullRecordReviews(historyHeaders, rows);
    expect(reviews.get("m1")).toEqual({id:"m1",timestamp:"2026-12-15T07:00:00.000Z",reviewer:"Saff Admin (shared account)"});
    expect(reviews.has("m2")).toBe(false);
  });
});
