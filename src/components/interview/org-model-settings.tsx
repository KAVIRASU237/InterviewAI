"use client";
import {useState} from "react";
import {trpc} from "@/lib/trpc/client";
import {Card,CardHeader,CardContent,CardTitle,CardDescription} from "@/components/ui/card";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";

type Provider="default"|"openai"|"ollama";
export function OrgModelSettings({id}:{id:string}) {
  const query=trpc.organization.modelSettings.useQuery({id});
  const save=trpc.organization.saveModel.useMutation();
  const [selection,setSelection]=useState<Provider>();
  const [model,setModel]=useState<string>();
  const [baseUrl,setBaseUrl]=useState<string>();
  const endpoint=baseUrl ?? query.data?.base_url ?? "https://api.openai.com/v1";
  const [key,setKey]=useState("");
  const provider=selection ?? query.data?.provider ?? "default";
  const name=model ?? query.data?.model ?? "";
  return <Card><CardHeader><CardTitle>Interview question model</CardTitle>
    <CardDescription>Choose the model this organization uses to generate and refine questions.</CardDescription></CardHeader>
    <CardContent>{query.isLoading?"Loading settings…":query.error?"Could not load model settings.":
    <form className="space-y-4" onSubmit={e=>{
      e.preventDefault();
      save.mutate({id,provider,model:name,baseUrl:provider==="openai"?endpoint:undefined,apiKey:provider==="openai"?key:undefined},{onSuccess:()=>{setKey("");void query.refetch();}});
    }}>
      <label className="block">Provider<select className="mt-1 block w-full rounded border bg-background p-2" value={provider} onChange={e=>{
        const next=e.target.value as Provider;setSelection(next);setBaseUrl(undefined);setKey("");setModel(next===query.data?.provider?query.data.model:next==="ollama"?"qwen3.5:4b":"");save.reset();
      }}><option value="default">Server default</option><option value="ollama">Local Ollama</option><option value="openai">OpenAI-compatible API</option></select></label>
      {provider==="openai" && <label className="block">API base URL<Input required type="url" value={endpoint} placeholder="https://api.inferway.ai/v1" onChange={e=>{setBaseUrl(e.target.value);setKey("");save.reset();}} /></label>}
      {provider!=="default" && <label className="block">{provider==="ollama"?"Installed Ollama model on the website server":"Model ID"}<Input required value={name} onChange={e=>{setModel(e.target.value);save.reset();}} /></label>}
      {provider==="openai" && <label className="block">Provider API key<Input required type="password" autoComplete="off" value={key} onChange={e=>{setKey(e.target.value);save.reset();}} /></label>}
      <Button disabled={save.isPending}>Save model</Button>
      <p role="status">{save.error?.message ?? (save.isSuccess?"Model settings saved.":"")}</p>
    </form>}</CardContent></Card>;
}
