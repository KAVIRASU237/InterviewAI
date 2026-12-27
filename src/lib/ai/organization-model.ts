import {providerBaseUrl, providerFetch} from "./provider-endpoint";
import OpenAI from "openai";
import {createCipheriv,createDecipheriv,randomBytes} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase/admin";
import {getProvider,GENERATOR_MODEL} from "./registry";
import {streamCompletion} from "./client";

function encryptionKey() {
  const key = Buffer.from(process.env.ORG_MODEL_ENCRYPTION_KEY ?? "", "base64");
  if (key.length !== 32) throw new Error("Configure ORG_MODEL_ENCRYPTION_KEY on the server.");
  return key;
}
export function sealCredential(secret:string, org:string) {
  const iv=randomBytes(12);
  const cipher=createCipheriv("aes-256-gcm",encryptionKey(),iv);
  cipher.setAAD(Buffer.from(org));
  const data=Buffer.concat([cipher.update(secret,"utf8"),cipher.final()]);
  return [iv,cipher.getAuthTag(),data].map(part=>part.toString("base64")).join(".");
}
function openCredential(value:string,org:string) {
  const [iv,tag,data]=value.split(".").map(part=>Buffer.from(part,"base64"));
  const cipher=createDecipheriv("aes-256-gcm",encryptionKey(),iv);
  cipher.setAAD(Buffer.from(org));
  cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(data),cipher.final()]).toString("utf8");
}
export async function questionModel(org:string|undefined,user:string) {
  if (org) {
    const membership=await supabaseAdmin.from("organization_members").select("role").eq("workspaceId",org).eq("userId",user).maybeSingle();
    if (!membership.data || membership.error) return null;
    const {data,error}=await supabaseAdmin.from("organization_ai").select("model,provider,credential,base_url").eq("organization_id",org).maybeSingle();
    if(error) throw new Error("Could not load model settings.");
    if(data) {
      const local=data.provider==="ollama";
      const client=new OpenAI({baseURL:local?"http://127.0.0.1:11434/v1":providerBaseUrl(data.base_url),fetch:local?undefined:providerFetch,apiKey:local?"ollama":openCredential(data.credential,org),maxRetries:0});
      return {model:data.model as string,streamResponse:(params:Parameters<typeof streamCompletion>[0])=>streamCompletion(params,client,local?"none":undefined)};
    }
  }
  const provider=getProvider(GENERATOR_MODEL);
  return {model:GENERATOR_MODEL,streamResponse:provider.streamResponse.bind(provider)};
}
