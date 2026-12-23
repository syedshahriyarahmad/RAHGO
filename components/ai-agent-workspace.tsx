"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import { useCallback, useEffect, useState } from "react";
import { Activity, AlertCircle, Bot, CheckCircle2, CirclePlay, Clock3, LoaderCircle, Pause, RefreshCw, RotateCcw, ShieldCheck, Square } from "lucide-react";

type Agent = {
  id:string;name:string;description:string;capability:string;implemented:boolean;
  status:string;task_count:number;failed_count:number;last_run_at?:string|null;last_run_status?:string|null;
};
type AgentTask = {
  id:string;agent_id:string;task_type:string;status:string;attempt_count:number;
  created_at:string;updated_at:string;error_summary?:string|null;output_summary?:number|null;
};

export function AIAgentWorkspace() {
  const apiBase=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");
  const [agents,setAgents]=useState<Agent[]>([]);
  const [tasks,setTasks]=useState<AgentTask[]>([]);
  const [loading,setLoading]=useState(true);
  const [busyId,setBusyId]=useState("");
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  const request=useCallback(async(path:string,options:RequestInit={})=>{
    if(!apiBase)throw new Error("The RAHGO API URL is not configured.");
    const response=await fetchWithNetworkDiagnostics(apiBase+path,{...options,credentials:"include",headers:{"Accept":"application/json",...(options.body?{"Content-Type":"application/json"}:{}),...(options.headers||{})}});
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(result.detail||"Request failed with HTTP "+response.status+".");
    return result;
  },[apiBase]);

  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const [agentData,taskData]=await Promise.all([
        request("/api/v1/admin/agents"),
        request("/api/v1/admin/agents/tasks?limit=80")
      ]);
      setAgents(agentData.items||[]);
      setTasks(taskData.items||[]);
    }catch(reason){setError(reason instanceof Error?reason.message:"Unable to load agent status.");}
    finally{setLoading(false);}
  },[request]);
  useEffect(()=>{void load();},[load]);

  const control=async(agent:Agent,action:"start"|"pause"|"stop")=>{
    setBusyId(agent.id);setError("");setNotice("");
    try{
      const result=await request("/api/v1/admin/agents/"+encodeURIComponent(agent.id)+"/control",{method:"POST",body:JSON.stringify({action})});
      setNotice(result.message||"Agent state updated.");
      await load();
    }catch(reason){setError(reason instanceof Error?reason.message:"Agent control request failed.");}
    finally{setBusyId("");}
  };

  const retry=async(task:AgentTask)=>{
    setBusyId(task.id);setError("");setNotice("");
    try{
      const result=await request("/api/v1/admin/agents/tasks/"+task.id+"/retry",{method:"POST"});
      setNotice("Task queued again (attempt "+result.attempt_count+" of 3).");
      await load();
    }catch(reason){setError(reason instanceof Error?reason.message:"Could not retry the task.");}
    finally{setBusyId("");}
  };

  if(!apiBase)return <div className="rahgo-agent-message"><AlertCircle size={18}/><div><strong>Admin API is not connected.</strong><p>Set NEXT_PUBLIC_RAHGO_API_URL and deploy FastAPI to load live agent controls.</p></div></div>;

  return <section className="rahgo-agent-workspace">
    <div className="rahgo-agent-topline"><div><span className="rahgo-agent-kicker">SECURE OPERATIONS</span><h2>AI Agent Control Center</h2><p>Only executable integrations can be started. An AI task cannot publish an opportunity; public release still requires evidence and human review.</p></div><button onClick={()=>void load()} disabled={loading}><RefreshCw size={14}/> Refresh</button></div>
    {error&&<div className="rahgo-agent-message error"><AlertCircle size={16}/>{error}</div>}
    {notice&&<div className="rahgo-agent-message success"><CheckCircle2 size={16}/>{notice}</div>}
    {loading?<div className="rahgo-agent-loading"><LoaderCircle className="rahgo-feed-spin" size={18}/> Loading agents…</div>:<>
      <div className="rahgo-agent-summary">
        <article><span>Registered agent roles</span><strong>{agents.length}</strong></article>
        <article><span>Executable integrations</span><strong>{agents.filter(a=>a.implemented).length}</strong></article>
        <article><span>Failed tasks</span><strong>{tasks.filter(t=>t.status==="failed").length}</strong></article>
        <article><span>Queued tasks</span><strong>{tasks.filter(t=>t.status==="queued").length}</strong></article>
      </div>
      <div className="rahgo-agent-grid">
        {agents.map(agent=><article key={agent.id} className="rahgo-agent-card">
          <div className="rahgo-agent-card-head"><span className="rahgo-agent-icon"><Bot size={18}/></span><span className={"rahgo-agent-status "+(agent.status==="running"?"running":agent.status==="paused"||agent.status==="stopped"?"paused":"unavailable")}>{agent.status.replace("_"," ")}</span></div>
          <small>{agent.capability.replaceAll("_"," ")}</small><h3>{agent.name}</h3><p>{agent.description}</p>
          <div className="rahgo-agent-stats"><span>{agent.task_count} tasks</span><span>{agent.failed_count} failed</span>{agent.last_run_status&&<span>Last: {agent.last_run_status}</span>}</div>
          {agent.implemented?<div className="rahgo-agent-controls">
            {agent.status!=="running"?<button onClick={()=>void control(agent,"start")} disabled={busyId===agent.id}><CirclePlay size={14}/> Start</button>:<button onClick={()=>void control(agent,"pause")} disabled={busyId===agent.id}><Pause size={14}/> Pause</button>}
            <button className="secondary" onClick={()=>void control(agent,"stop")} disabled={busyId===agent.id||agent.status==="stopped"}><Square size={13}/> Stop</button>
          </div>:<div className="rahgo-agent-not-connected"><ShieldCheck size={13}/> Defined, integration not connected</div>}
        </article>)}
      </div>
      <div className="rahgo-agent-task-panel">
        <div className="rahgo-agent-task-head"><div><h3>Recent background tasks</h3><p>Failures can be retried up to three attempts. Repeated failure requires review.</p></div><span>{tasks.length} loaded</span></div>
        {!tasks.length?<div className="rahgo-agent-empty"><Clock3 size={18}/> No agent task records yet.</div>:tasks.map(task=><article className="rahgo-agent-task" key={task.id}>
          <div className="rahgo-agent-task-main"><strong>{task.task_type.replaceAll("_"," ")}</strong><small>{task.agent_id} · {new Date(task.created_at).toLocaleString()}</small>{task.error_summary&&<p>{task.error_summary}</p>}</div>
          <span className={"rahgo-agent-task-status "+task.status}>{task.status}</span>
          <small className="rahgo-agent-attempts">{task.attempt_count}/3 attempts</small>
          {task.status==="failed"&&task.attempt_count<3&&<button onClick={()=>void retry(task)} disabled={busyId===task.id}><RotateCcw size={13}/> Retry</button>}
        </article>)}
      </div>
    </>}
  </section>;
}
