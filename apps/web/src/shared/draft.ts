import type {ToolId} from '../tools/registry';
export type Draft={tool:ToolId;url:string;title:string;alias:string;mode:'static'|'dynamic';color:string;returnTo:string;expires:number;requestId:string};
const key='miyo.pending.v1';
export function saveDraft(d:Omit<Draft,'expires'|'requestId'>) {
  sessionStorage.setItem(key,JSON.stringify({...d,expires:Date.now()+600_000,requestId:crypto.randomUUID()}));
}
export function readDraft():Draft|null {
  try {
    const d=JSON.parse(sessionStorage.getItem(key)||'null') as Draft|null;
    if(d && d.expires>Date.now() && ['/', '/tools/url-shortener','/tools/qr-generator'].includes(d.returnTo)) return d;
  } catch { /* invalid storage */ }
  sessionStorage.removeItem(key);return null;
}
export function clearDraft(){sessionStorage.removeItem(key);}
