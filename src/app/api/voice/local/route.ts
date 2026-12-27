import {spawn} from "node:child_process";
import path from "node:path";
import {supabaseAdmin} from "@/lib/supabase/admin";

let active = 0;
const maxBytes = 16000 * 2 * 90;
export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_LOCAL_VOICE !== "1" || process.platform !== "win32") return new Response(null,{status:404});
  const sessionId = request.headers.get("x-session-id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return new Response(null,{status:400});
  const {data} = await supabaseAdmin.from("sessions").select("status").eq("id",sessionId).maybeSingle();
  if (data?.status !== "IN_PROGRESS") return new Response(null,{status:403});
  if (active >= 3) return new Response(null,{status:429});
  active++;
  try {
    const reader = request.body?.getReader();
    if (!reader) return new Response(null,{status:400});
    const chunks: Buffer[] = [];
    let length = 0;
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.length;
      if (length > maxBytes) { await reader.cancel(); return new Response(null,{status:413}); }
      chunks.push(Buffer.from(value));
    }
    if (length < 3200 || length % 2) return new Response(null,{status:400});
    const text = await new Promise<string>((resolve,reject)=>{
      const child = spawn("powershell.exe",["-NoProfile","-NonInteractive","-File",path.join(process.cwd(),"scripts/transcribe-local.ps1")],{windowsHide:true,timeout:45000});
      let result = "";
      child.stdout.setEncoding("utf8").on("data",part=>{result+=part;});
      child.stderr.resume();
      child.once("error",reject);
      child.once("close",code=>code===0?resolve(result.trim()):reject(new Error("Transcription failed")));
      child.stdin.on("error",reject);
      child.stdin.end(Buffer.concat(chunks));
    });
    return Response.json({text});
  } catch { return Response.json({error:"Local speech recognition is unavailable."},{status:503}); }
  finally {active--;}
}
