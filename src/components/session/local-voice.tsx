"use client";
import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";

type Props = { sessionId?:string; onAnswer?:(text:string)=>void; onChecked?:()=>void; busy?:boolean; reply?:string; language?:string };
export function LocalVoice({sessionId,onAnswer,onChecked,busy,reply,language}:Props) {
  const [phase,setPhase]=useState<"idle"|"starting"|"recording"|"processing">("idle");
  const [status,setStatus]=useState("");
  const release=useRef<(()=>void)|null>(null);
  const finish=useRef<(()=>void)|null>(null);
  const mounted=useRef(false);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;release.current?.();window.speechSynthesis?.cancel();};},[]);
  useEffect(()=>{
    if (!reply || !window.speechSynthesis) return;
    const speech=new SpeechSynthesisUtterance(reply);
    speech.lang=language || "en-US";
    const voice=speechSynthesis.getVoices().find(v=>v.localService && v.lang.startsWith(speech.lang.slice(0,2)));
    if(voice) speech.voice=voice;
    speechSynthesis.cancel();speechSynthesis.speak(speech);
    return ()=>speechSynthesis.cancel();
  },[reply,language]);

  async function start() {
    setPhase("starting");setStatus("");
    try {
      window.speechSynthesis?.cancel();
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true}});
      const stopTracks=()=>stream.getTracks().forEach(t=>t.stop());
      if(!mounted.current){stopTracks();return;}
      release.current=stopTracks;
      const ctx=new AudioContext({sampleRate:16000});
      let timer=0;
      const cleanup=()=>{clearTimeout(timer);stopTracks();if(ctx.state!=="closed")void ctx.close();release.current=null;finish.current=null;};
      release.current=cleanup;
      await ctx.resume();
      if(!mounted.current)return;
      const source=ctx.createMediaStreamSource(stream);
      const processor=ctx.createScriptProcessor(2048,1,1);
      const blocks:Int16Array[]=[];
      let peak=0;
      processor.onaudioprocess=e=>{
        const samples=e.inputBuffer.getChannelData(0);
        const block=new Int16Array(samples.length);
        for(let i=0;i<samples.length;i++){peak=Math.max(peak,Math.abs(samples[i]));block[i]=Math.round(Math.max(-1,Math.min(1,samples[i]))*32767);}
        blocks.push(block);
      };
      source.connect(processor);processor.connect(ctx.destination);
      setPhase("recording");setStatus(onChecked?"Speak a few words. You will hear the recording play back.":"Speak, then select Send spoken answer.");
      finish.current=async()=>{
        processor.disconnect();source.disconnect();
        clearTimeout(timer);stopTracks();finish.current=null;
        setPhase("processing");
        try {
          if(peak<0.009 || !blocks.length)throw new Error("No microphone signal detected. Check your input device and try again.");
          const pcm=new Int16Array(blocks.reduce((n,b)=>n+b.length,0));let offset=0;
          for(const block of blocks){pcm.set(block,offset);offset+=block.length;}
          if(onChecked){
            const buffer=ctx.createBuffer(1,pcm.length,16000);
            const channel=buffer.getChannelData(0);
            for(let i=0;i<pcm.length;i++)channel[i]=pcm[i]/32768;
            const playback=ctx.createBufferSource();playback.buffer=buffer;playback.connect(ctx.destination);
            setStatus("Playing your microphone recording…");
            await new Promise<void>(resolve=>{playback.onended=()=>resolve();playback.start();});
            if(mounted.current){setStatus("Microphone signal captured and playback completed.");onChecked();}
          }else{
            setStatus("Transcribing locally…");
            const res=await fetch("/api/voice/local",{method:"POST",headers:{"x-session-id":sessionId!},body:pcm.buffer});
            if(!res.ok)throw new Error("Local transcription failed. Retry or type your answer.");
            const {text}=await res.json();
            if(!text)throw new Error("No words recognized. Speak clearly and try again.");
            if(mounted.current){setStatus("");onAnswer?.(text);}
          }
        }catch(e){if(mounted.current)setStatus(e instanceof Error?e.message:"Microphone test failed.");}
        finally{cleanup();if(mounted.current)setPhase("idle");}
      };
      timer=window.setTimeout(()=>finish.current?.(),onChecked?3000:85000);
    }catch{release.current?.();if(mounted.current){setStatus("Microphone unavailable. Allow microphone access and check the selected input.");setPhase("idle");}}
  }
  return <div className="space-y-2 rounded-lg border bg-card p-3"><Button type="button" disabled={busy || phase==="starting" || phase==="processing"} onClick={()=>phase==="recording"?finish.current?.():void start()}>
    {phase==="recording"?(onChecked?"Play recording":"Send spoken answer"):(onChecked?"Test Microphone":"Record spoken answer")}
  </Button><p role="status" className="text-sm text-muted-foreground">{status}</p></div>;
}
