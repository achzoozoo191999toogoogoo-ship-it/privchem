import {AuthClient} from './vendor/supabase/auth.js';
import {supabaseUrl,publishableKey} from './supabase-config.js';
export {supabaseUrl,publishableKey};

const authUrl=supabaseUrl.replace(/\/$/,'')+'/auth/v1';
const headers={apikey:publishableKey};
const redirectTo=new URL('./',import.meta.url).href;
const client=new AuthClient({
  url:authUrl,headers,storageKey:'privchem.auth.'+new URL(authUrl).host,
  autoRefreshToken:true,persistSession:true,flowType:'pkce',detectSessionInUrl:false,
  fetch:(url,options)=>fetch(url,{...options,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
});

let identity,active,button,callbackMessage;
function reflect(s){
  identity=s?.user?.id||null;
  if(button)button.textContent=identity?'Account':'Sign in';
}
async function readSession(){
  const {data,error}=await client.getSession();
  return error?null:data.session;
}

// A single PKCE callback URL serves both the catalog and compound pages.
// Consume only auth query parameters. The app uses the fragment for navigation.
async function initialize(){
  const url=new URL(location.href);
  const code=url.searchParams.get('code'),failed=url.searchParams.has('error');
  if(code||failed){
    for(const k of ['code','error','error_description','error_code'])url.searchParams.delete(k);
    history.replaceState(history.state,'',url.href);
  }
  reflect(await readSession());
  client.onAuthStateChange((event,s)=>{
    if(event!=='SIGNED_IN'&&event!=='SIGNED_OUT')return;
    const prev=identity;
    reflect(s);
    if(prev===identity)return;
    // Supabase holds its session lock inside the callback. Notify the app later.
    const pendingDialog=active;
    setTimeout(()=>{
      if(active&&active===pendingDialog)active.finish(s);
      window.dispatchEvent(new CustomEvent('privchem-auth',{detail:{event,userId:s?.user?.id||null}}));
    },0);
  });
  if(code||failed){
    try{
      if(failed)throw Error();
      const {data,error}=await client.exchangeCodeForSession(code);
      if(error||!data.session)throw Error();
      callbackMessage='You’re signed in. You can return to the tab where you started.';
    }catch{
      callbackMessage='This link could not sign you in. If you just confirmed your email, sign in with your password.';
    }
  }
}
const ready=initialize().catch(()=>{callbackMessage='Could not start sign-in. Allow site storage and reload the page.';});
export async function session(){
  await ready;
  try{return await readSession();}catch{return null;}
}

async function settings(){
  const r=await fetch(authUrl+'/settings',{headers,credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error();
  return r.json();
}
function openDialog(s,notice=''){
  if(active)return active.promise;
  const dialog=document.createElement('dialog');
  dialog.id='privchem-account';
  dialog.setAttribute('aria-labelledby','pc-account-title');
  dialog.innerHTML=
    '<button class="pc-dismiss" type="button" aria-label="Close">×</button>'+
    '<h2 id="pc-account-title"></h2><p class="pc-intro"></p>'+
    '<form method="dialog" aria-describedby="pc-security"><p id="pc-security"></p><label>Email<input type="email" autocomplete="username" required></label>'+
    '<label>Password<input type="password" autocomplete="current-password" required></label>'+
    '<button type="submit" class="pc-action">Sign in</button></form>'+
    '<button type="button" class="pc-action pc-oauth" hidden>Continue with GitHub</button>'+
    '<button type="button" class="pc-action pc-logout" hidden>Sign out</button>'+
    '<p role="status" class="pc-status"></p>'+
    '<button type="button" class="pc-switch">Create an account</button>';
  const get=sel=>dialog.querySelector(sel);
  const form=get('form'),email=get('input[type=email]'),password=get('input[type=password]');
  const status=get('.pc-status'),toggle=get('.pc-switch'),github=get('.pc-oauth'),logout=get('.pc-logout');
  let creating=false,busy=false,config,resolve;
  const promise=new Promise(done=>{resolve=done;});
  function finish(result){
    if(active?.promise!==promise)return;
    active=null;
    form.reset();
    dialog.close();
    dialog.remove();
    resolve(result||null);
  }
  active={promise,finish};
  function view(){
    const emailEnabled=config?.external?.email!==false;
    const allowSignup=emailEnabled&&!config?.disable_signup;
    if(!allowSignup)creating=false;
    const label=creating?'Create account':'Sign in';
    get('h2').textContent=s?'Account':label;
    get('.pc-intro').textContent=s?'Signed in as '+(s.user.email||'a PrivChem user'):
      (creating?'Create a PrivChem account to publish and edit your compounds.':'Sign in to publish compounds and edit your own public records.');
    get('#pc-security').textContent=creating?
      'For privacy, use a new email address or alias you control and haven’t shared elsewhere. Choose a strong password you’ve never used before.':
      'Use your existing PrivChem credentials to sign in. For a new account, use a fresh email address or alias you control and a password you’ve never used before.';
    logout.hidden=!s;
    form.hidden=!!s||!emailEnabled;
    toggle.hidden=!!s||!allowSignup;
    github.hidden=!!s||!config?.external?.github;
    toggle.textContent=creating?'Already registered? Sign in':'Create an account';
    get('[type=submit]').textContent=label;
    password.autocomplete=creating?'new-password':'current-password';
    if(!s&&form.hidden&&github.hidden)status.textContent='Sign-in is currently unavailable.';
  }
  function progress(on){
    busy=on;
    for(const el of dialog.querySelectorAll('input,button:not(.pc-dismiss)'))el.disabled=busy;
  }
  async function run(request,redirect=false){
    if(busy)return;
    progress(true);
    status.textContent='Please wait…';
    try{
      const {data,error}=await request();
      if(error){
        status.textContent=error.status?error.message:'Could not connect to the sign-in service. Try again.';
        return;
      }
      if(redirect){status.textContent='Opening GitHub…';return;}
      if(s||data?.session){finish(data?.session);return;}
      if(creating){
        creating=false;
        password.value='';
        view();
        status.textContent='Check your email for the confirmation link. Open it in this browser, then return here.';
      }
    }catch{status.textContent='Could not reach the sign-in service. Please try again.';}
    finally{progress(false);}
  }
  form.onsubmit=e=>{
    e.preventDefault();
    const credentials={email:email.value.trim(),password:password.value};
    run(()=>creating?client.signUp({...credentials,options:{emailRedirectTo:redirectTo}}):
      client.signInWithPassword(credentials));
  };
  logout.onclick=()=>run(()=>client.signOut({scope:'local'}));
  github.onclick=()=>run(()=>client.signInWithOAuth({provider:'github',options:{redirectTo}}),true);
  toggle.onclick=()=>{
    creating=!creating;
    status.textContent='';
    password.value='';
    view();
    (email.value?password:email).focus();
  };
  get('.pc-dismiss').onclick=()=>finish(null);
  dialog.oncancel=e=>{e.preventDefault();finish(null);};
  dialog.onclose=()=>finish(null);
  document.body.append(dialog);
  status.textContent=notice;
  view();
  dialog.showModal();
  if(!s){
    email.focus();
    settings().then(value=>{config=value;view();}).catch(()=>{ /* Email sign-in still works if discovery fails. */ });
  }
  return promise;
}
export async function requireLogin(){
  const s=await session();
  return s||openDialog(null);
}
export function mountAccount(){
  const slot=document.getElementById('account-slot');
  if(!slot)return;
  button=document.createElement('button');
  button.type='button';
  button.setAttribute('aria-haspopup','dialog');
  button.textContent=identity?'Account':'Sign in';
  button.onclick=async()=>openDialog(await session());
  slot.replaceChildren(button);
  ready.then(async()=>{
    if(!callbackMessage)return;
    const notice=callbackMessage;
    callbackMessage='';
    openDialog(await session(),notice);
  });
}
