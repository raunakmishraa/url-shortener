export const reserved = new Set(['api','app','auth','tools','assets','admin','r','report','plans','settings','sign-in','privacy','terms','help','favicon.ico']);
export function destination(input: string, managedHosts: string[] = []): {url:string;hostname:string;normalized:boolean} {
  const raw=input.trim();
  if(!raw || /[\u0000-\u0020\u007f\\]/.test(raw)) throw new Error('Enter a web address without spaces or backslashes.');
  const candidate=/^[a-z][a-z0-9+.-]*:/i.test(raw)?raw:'https://'+raw;
  if(!/^https?:\/\//i.test(candidate)) throw new Error('Only HTTP and HTTPS addresses are supported.');
  let parsed:URL;
  try { parsed=new URL(candidate); } catch { throw new Error('Enter a valid web address.'); }
  const host=parsed.hostname.toLowerCase().replace(/\.$/,'');
  if(parsed.username || parsed.password || /^[^/]+:\/\/[^/]*@/.test(candidate)) throw new Error('Addresses cannot include login credentials.');
  if(!host.includes('.') || host.includes(':') || /^\d+(\.\d+){3}$/.test(host) || host.split('.').some(p=>!p || p.length>63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(p)) || /\.(local|localhost|internal|invalid|test|onion|example|home|lan)$/.test(host)) throw new Error('Enter a public domain name.');
  if(managedHosts.some(h=>h.toLowerCase().replace(/\.$/,'')===host)) throw new Error('Miyo links cannot be shortened again.');
  if(new TextEncoder().encode(candidate).length>2048) throw new Error('The address must be at most 2,048 bytes.');
  // Keep input case, escapes, query order and fragment; normalize only the scheme when absent.
  return {url:candidate,hostname:host,normalized:candidate!==raw};
}
export function alias(value:string) {
  const code=value.trim();
  if(code && (!/^[A-Za-z0-9_-]{3,48}$/.test(code) || reserved.has(code.toLowerCase()))) throw new Error('Use 3–48 letters, numbers, hyphens or underscores, excluding reserved names.');
  return code;
}
export function title(value:string) {
  const result=value.trim();
  if([...result].length>100) throw new Error('Title must be 100 characters or fewer.');
  return result;
}
export const plans=[
  {name:'Free',limit:5,scope:'per public IP',term:'Ongoing'},
  {name:'Plus',limit:50,scope:'per account',term:'30 days'},
  {name:'Pro',limit:200,scope:'per account',term:'30 days'}
] as const;
