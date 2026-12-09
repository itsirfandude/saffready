import { NextResponse } from "next/server";
import { adminCookie, createSession, verifyPassword } from "@/src/lib/admin-auth";
export async function POST(request: Request) {
  try { const { password } = await request.json(); if(typeof password!=="string"||!verifyPassword(password))return NextResponse.json({error:"Incorrect password"},{status:401});const response=NextResponse.json({ok:true});response.cookies.set(adminCookie.name,createSession(),adminCookie.options);return response; }
  catch { return NextResponse.json({error:"Admin authentication is not configured"},{status:503}); }
}
