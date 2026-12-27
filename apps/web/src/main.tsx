import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowRight, ArrowLeft, Check, Clipboard, QrCode, ShieldCheck, Sun, Moon, Monitor, ChevronDown, Menu, X, Info} from 'lucide-react';
import {tools,type ToolId} from './tools/registry';
import {destination,alias,title,plans} from '../../../packages/contracts/validation';
import {saveDraft,readDraft,clearDraft} from './shared/draft';
import '../../../packages/ui/theme.css';

type Theme='light'|'dark'|'system';
const getPath=()=>location.pathname.replace(/\/$/,'')||'/';
function navigate(path:string){history.pushState(null,'',path);window.dispatchEvent(new PopStateEvent('popstate'));window.scrollTo({top:0,behavior:'instant'});}
function NavLink({to,children,className}:{to:string;children:React.ReactNode;className?:string}){return <a href={to} aria-current={getPath()===to?'page':undefined} className={className} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();navigate(to);}}}>{children}</a>;}
function Logo(){return <NavLink to="/" className="brand"><img src="/miyo.svg" width="34" height="34" alt=""/><span>Miyo <b>Tools</b></span></NavLink>;}
function Header({theme,setTheme}:{theme:Theme;setTheme:(t:Theme)=>void}){
const [menu,setMenu]=useState(false);
return <header><div className="header-inner"><Logo/><button className="icon mobile-menu" onClick={()=>setMenu(!menu)} aria-label={menu?'Close menu':'Open menu'} aria-expanded={menu}>{menu?<X/>:<Menu/>}</button><nav className={menu?'navigation open':'navigation'} aria-label="Main" onClick={()=>setMenu(false)}><details className="tool-menu"><summary>Tools <ChevronDown size={15}/></summary><div>{tools.map(t=><NavLink key={t.id} to={t.route}><t.icon size={18}/>{t.title}</NavLink>)}</div></details><NavLink to="/plans">Plans</NavLink><NavLink to="/help">Help</NavLink></nav><div className="header-actions"><label className="theme" aria-label="Color theme">{theme==='dark'?<Moon size={18}/>:theme==='light'?<Sun size={18}/>:<Monitor size={18}/>}<select value={theme} onChange={e=>setTheme(e.target.value as Theme)} aria-label="Color theme"><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label><NavLink to="/sign-in" className="button small">Sign in <ArrowRight size={16}/></NavLink></div></div></header>;
}
function Sample({color}:{color:string}){
 const [src,setSrc]=useState('');
 useEffect(()=>{let active=true; import('qrcode').then(q=>q.toDataURL('https://www.iana.org/domains/reserved',{width:240,margin:4,errorCorrectionLevel:'M',color:{dark:color,light:'#ffffff'}})).then(s=>{if(active)setSrc(s)}).catch(()=>{if(active)setSrc('')});return ()=>{active=false}},[color]);
 return <div className="sample"><span className="eyebrow">SAMPLE PREVIEW</span><div className="qr-box">{src?<img src={src} alt="Demonstration QR code, not your destination"/>:<QrCode size={120}/>}</div><p>Appearance only. Your destination is encoded after creation.</p></div>;
}
function Composer({tool}:{tool:ToolId}){
 const pending=readDraft();
 const [url,setUrl]=useState(pending?.tool===tool?pending.url:'');
 const [name,setName]=useState(pending?.tool===tool?pending.title:'');
 const [code,setCode]=useState(pending?.tool===tool?pending.alias:'');
 const [mode,setMode]=useState<'static'|'dynamic'>(pending?.tool===tool?pending.mode:'static');
 const [color,setColor]=useState(pending?.tool===tool?pending.color:'#101820');
 const [error,setError]=useState('');const [hint,setHint]=useState('');
 const qr=tool==='qr-generator';
 function submit(e:React.FormEvent){e.preventDefault();setError('');setHint('');try{
 const dest=destination(url,[location.hostname]); title(name); alias(code);
 if(dest.normalized){setUrl(dest.url);setHint('HTTPS added. Review the normalized address, then continue.');return}
 saveDraft({tool,url:dest.url,title:name,alias:code,mode,color,returnTo:getPath()});navigate('/sign-in');
 }catch(e){setError(e instanceof Error?e.message:'Check your inputs and try again.');}}
 async function paste(){try{setUrl(await navigator.clipboard.readText());setError('');}catch{setHint('Clipboard access was denied. Paste into the address field manually.');}}
 return <section className="composer" aria-label="Create a link or QR code">
 <div className="tabs" aria-label="Choose tool">{tools.map(t=><NavLink to={t.route} key={t.id} className={t.id===tool?'tab active':'tab'}><t.icon size={19}/>{t.title}</NavLink>)}</div>
 <div className={'form-layout '+(qr?'with-preview':'')}>
 <form onSubmit={submit} noValidate>
 <div className="form-heading"><h2>{qr?'Create a QR code':'Shorten a link'}</h2><span className="badge"><ShieldCheck size={14}/> Sign-in required</span></div>
 {qr&&<fieldset><legend>QR type</legend><div className="mode-grid">{(['static','dynamic'] as const).map(m=><label key={m} className={mode===m?'mode selected':'mode'}><input type="radio" name="mode" checked={mode===m} onChange={()=>setMode(m)}/><span><strong>{m==='static'?'Static':'Dynamic'}</strong><small>{m==='static'?'Fixed destination':'Edit the destination later'}</small></span></label>)}</div></fieldset>}
 <label htmlFor="url">Destination URL</label><div className="input-group"><input id="url" type="url" placeholder="https://example.com/your-long-link" value={url} onChange={e=>{setUrl(e.target.value);setError('');setHint('')}} aria-describedby="form-message" required/><button type="button" className="secondary paste" onClick={paste}><Clipboard size={16}/> Paste</button></div>
 <div className="fields"><div><label htmlFor="title">Title <span>Optional</span></label><input id="title" value={name} maxLength={100} placeholder="e.g. Admission form" onChange={e=>setName(e.target.value)}/></div>{!qr&&<div><label htmlFor="alias">Custom alias <span>Optional</span></label><input id="alias" value={code} maxLength={48} placeholder="e.g. admissions" onChange={e=>setCode(e.target.value)}/></div>}</div>
 {qr&&<fieldset><legend>Foreground color</legend><div className="swatches">{['#101820','#064E3B','#1E3A8A','#713F12'].map(c=><button type="button" key={c} aria-label={'Choose color '+c} aria-pressed={c===color} onClick={()=>setColor(c)} style={{background:c}}>{color===c&&<Check size={18}/>}</button>)}</div></fieldset>}
 <div id="form-message" aria-live="polite">{error&&<p className="error" role="alert">{error}</p>}{hint&&<p className="note">{hint}</p>}</div>
 <button className="button primary" type="submit">{qr?'Generate QR code':'Shorten link'} <ArrowRight size={19}/></button>
 <p className="form-note"><Info size={16}/> Sign in to create. {qr&&mode==='dynamic'?'New dynamic QR uses 2 creations.':'This action uses 1 creation.'}</p>
 </form>{qr&&<Sample color={color}/>}</div></section>;
}
const faq=[
 ['Why do I need to sign in?','Signing in keeps your saved links and QR codes private and lets you find and manage them again.'],
 ['What is the difference between static and dynamic QR codes?','A static QR contains the destination directly. A dynamic QR points to a short link whose destination can change without reprinting the code.'],
 ['Why is the Free allowance shared?','Free allows five successful creations per public IP each UTC day. People on the same office or school network may share this allowance.'],
 ['What happens when my paid plan expires?','Your account returns to Free. Previously saved results stay available; new creations follow the Free allowance.'],
 ['What happens if I delete a link?','A deleted short link stops redirecting, including printed dynamic QR codes using it. Downloaded static QR images cannot be recalled.']
];
function Plans(){return <section className="section" id="plans"><div className="section-heading"><span className="eyebrow">SHARED ALLOWANCE</span><h2>Simple plans for everyday work.</h2><p>Both tools use the same daily creation allowance. Resets at 00:00 UTC.</p></div><div className="plan-grid">{plans.map(p=><article className="plan" key={p.name}><div className="plan-top"><h3>{p.name}</h3>{p.name==='Free'&&<span className="badge">Default</span>}</div><div className="limit">{p.limit}<small> / day</small></div><p>{p.scope} · {p.term}</p><hr/><ul><li><Check size={16}/> URL shortener</li><li><Check size={16}/> QR generator</li><li><Check size={16}/> Saved workspace</li></ul><NavLink to="/sign-in" className="secondary plan-button">{p.name==='Free'?'Get started':'Sign in to activate'} <ArrowRight size={16}/></NavLink></article>)}</div><p className="muted center">Plus and Pro are activated by an administrator-issued code. No automatic renewal.</p></section>}
function FAQ(){return <section className="section faq" id="faq"><div className="section-heading"><span className="eyebrow">GOOD TO KNOW</span><h2>Frequently asked questions</h2></div>{faq.map(([q,a])=><details key={q}><summary>{q}<ChevronDown size={18}/></summary><p>{a}</p></details>)}</section>}
function Home({tool}:{tool:ToolId}){return <><section className="hero"><span className="eyebrow"><span className="dot"/> EVERYDAY BUSINESS TOOLS</span><h1>Shorten a URL or<br className="desktop"/> create a QR code.</h1><p>Turn long web addresses into shareable links and scannable codes, all in one workspace.</p><Composer key={tool} tool={tool}/></section><section className="usecase"><div className="use-icon"><QrCode size={30}/></div><div><span className="eyebrow">MADE FOR REAL WORK</span><h2>Print once. Keep the link up to date.</h2><p>Use a dynamic QR code on an admission poster or event flyer. Update the destination without replacing the printed code.</p></div></section><Plans/><FAQ/></>}
function SignIn(){const d=readDraft();return <section className="narrow"><NavLink to={d?.returnTo||'/'} className="back"><ArrowLeft size={16}/> Back to tools</NavLink><div className="panel"><img src="/miyo.svg" alt="" width="48" height="48"/><h1>Sign in to Miyo Tools</h1><p>Use one account for both tools and your saved workspace.</p>{d&&<div className="draft-summary"><b>Draft saved in this tab</b><p>{d.tool==='qr-generator'?'QR Generator':'URL Shortener'} · {new URL(d.url).hostname}</p><small>Expires in ten minutes. Nothing has been created.</small></div>}<div className="notice" role="status"><Info size={20}/><div><strong>Sign-in is not configured yet.</strong><p>Google OAuth and the secure workspace backend are the next development milestone. Creation stays unavailable until those checks are ready.</p></div></div><button className="secondary plan-button" onClick={()=>{clearDraft();navigate(d?.returnTo||'/')}}>Cancel and clear draft</button></div></section>}
function Footer(){return <footer><div><Logo/><p>A Miyo Holding product. Building Possibilities.</p></div><nav aria-label="Footer"><NavLink to="/help">Help</NavLink><NavLink to="/privacy">Privacy</NavLink><NavLink to="/terms">Terms</NavLink><NavLink to="/report">Report abuse</NavLink></nav></footer>}
function InfoPage({path}:{path:string}){const pages:Record<string,[string,string]>={'/privacy':['Privacy','This development preview stores draft information in your current tab for up to ten minutes and your selected theme on your device. No accounts or server records are created. The production privacy policy will be published before sign-in or creation is enabled.'],'/terms':['Terms','This is a development preview, not a public short-link service. Creation and redirects will remain disabled until the service is configured, tested and ready for a limited pilot.'],'/report':['Report abuse','Reporting is not yet connected because public short links have not been enabled. A staffed reporting channel is required before launch.']};const page=pages[path];return page?<section className="narrow"><h1>{page[0]}</h1><p>{page[1]}</p><NavLink to="/" className="back"><ArrowLeft size={16}/> Back to tools</NavLink></section>:<section className="narrow"><h1>Page not found</h1><p>That address doesn’t match a Miyo Tools page.</p><NavLink to="/" className="button">Back to tools</NavLink></section>}
function App(){const [path,setPath]=useState(getPath());const [theme,setTheme]=useState<Theme>(()=>{const t=localStorage.getItem('miyo.theme');return t==='dark'||t==='light'?t:'system'});
useEffect(()=>{const sync=()=>setPath(getPath());addEventListener('popstate',sync);return()=>removeEventListener('popstate',sync)},[]);
useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('miyo.theme',theme)},[theme]);
useEffect(()=>{document.title=(path==='/plans'?'Plans':path==='/sign-in'?'Sign in':path==='/tools/qr-generator'?'QR Generator':path==='/tools/url-shortener'?'URL Shortener':'Everyday business tools')+' | Miyo Tools'},[path]);
return <><a className="skip" href="#main">Skip to content</a><Header theme={theme} setTheme={setTheme}/><main id="main">{path==='/'||path.startsWith('/tools/')&&tools.some(t=>t.route===path)?<Home tool={path==='/tools/qr-generator'?'qr-generator':'url-shortener'}/>:path==='/plans'?<><Plans/><FAQ/></>:path==='/help'?<FAQ/>:path==='/sign-in'?<SignIn/>:<InfoPage path={path}/>}</main><Footer/></>}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
