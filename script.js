/* PHANTOM X website client. Secret keys must never be placed in this file. */
const pageNames={overview:'Overview',dashboard:'Dashboard',getkey:'Get Key',support:'Support'};
const sidebar=document.getElementById('sidebar'),scrim=document.getElementById('scrim'),modal=document.getElementById('modal');
function go(page){if(!pageNames[page])return;document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id===page));document.querySelectorAll('.nav').forEach(n=>n.classList.toggle('active',n.dataset.page===page));document.getElementById('crumbTitle').textContent=pageNames[page];closeMenu();window.scrollTo({top:0,behavior:'smooth'});if(page==='getkey')refreshKey();}
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.page)));
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));
function openMenu(){sidebar.classList.add('open');scrim.classList.add('show')}function closeMenu(){sidebar.classList.remove('open');scrim.classList.remove('show')}
document.getElementById('openMenu').addEventListener('click',openMenu);document.getElementById('closeMenu').addEventListener('click',closeMenu);scrim.addEventListener('click',closeMenu);
const SUPABASE_URL='https://zvlkuqpqcjobpaqbkmwi.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_ESKUd3-IoXlHz9KmDUyWOg_ua79sNwp';
const supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const redirectUrl=window.location.origin+window.location.pathname;
function hideModal(){modal.classList.remove('show')}
function showLogin(mode='signin'){
 document.getElementById('modalSymbol').textContent='G';document.getElementById('modalLabel').textContent='ACCOUNT ACCESS';document.getElementById('modalTitle').textContent=mode==='signup'?'Create your account':'Sign in to PHANTOM X';
 document.getElementById('modalText').innerHTML=`<button class="auth-google" id="googleLogin"><span class="google-g">G</span> Continue with Google</button><div class="auth-divider">OR CONTINUE WITH EMAIL</div><form class="auth-form" id="emailForm"><label for="authEmail">EMAIL ADDRESS</label><input id="authEmail" type="email" autocomplete="email" placeholder="you@example.com" required><label for="authPassword">PASSWORD</label><input id="authPassword" type="password" autocomplete="${mode==='signup'?'new-password':'current-password'}" minlength="8" placeholder="At least 8 characters" required><button class="primary full auth-submit" id="emailSubmit" type="submit">${mode==='signup'?'CREATE ACCOUNT':'SIGN IN'}</button></form><div class="auth-switch">${mode==='signup'?'Already have an account?':'New to PHANTOM X?'} <button id="authSwitch" type="button">${mode==='signup'?'Sign in':'Create account'}</button></div><div class="auth-message" id="authMessage" role="status"></div><p class="auth-terms">By continuing you agree to use PHANTOM X responsibly.</p>`;
 document.getElementById('modalOkay').style.display='none';modal.classList.add('show');document.getElementById('googleLogin').addEventListener('click',googleLogin);document.getElementById('authSwitch').addEventListener('click',()=>showLogin(mode==='signup'?'signin':'signup'));document.getElementById('emailForm').addEventListener('submit',e=>{e.preventDefault();emailAuth(mode)});
}
function setAuthMessage(message,error=false){const el=document.getElementById('authMessage');if(el){el.textContent=message;el.classList.toggle('error',error)}}
async function googleLogin(){const b=document.getElementById('googleLogin');b.disabled=true;setAuthMessage('Redirecting to Google…');const {error}=await supabaseClient.auth.signInWithOAuth({provider:'google',options:{redirectTo:redirectUrl}});if(error){setAuthMessage(error.message,true);b.disabled=false}}
async function emailAuth(mode){const email=document.getElementById('authEmail').value.trim(),password=document.getElementById('authPassword').value,b=document.getElementById('emailSubmit');b.disabled=true;setAuthMessage(mode==='signup'?'Creating your account…':'Signing in…');try{if(mode==='signup'){const {data,error}=await supabaseClient.auth.signUp({email,password,options:{emailRedirectTo:redirectUrl}});if(error)throw error;if(data.session){setAuthMessage('Account created. You are signed in.');hideModal()}else{setAuthMessage('Account created, but no session was returned. Check that Confirm email is OFF in Supabase.')}}else{const {error}=await supabaseClient.auth.signInWithPassword({email,password});if(error)throw error;setAuthMessage('Signed in successfully.');hideModal()}}catch(e){setAuthMessage(e.message||'Authentication failed.',true)}finally{b.disabled=false}}
function updateProfile(user){
 const signedIn=!!user;
 const name=signedIn?(user.user_metadata?.full_name||user.user_metadata?.name||user.email?.split('@')[0]||'User'):'Guest User';
 const email=user?.email||'Not connected';
 const avatar=user?.user_metadata?.avatar_url||user?.user_metadata?.picture||'';
 document.body.dataset.authState=signedIn?'signed-in':'signed-out';

 // Sidebar account identity
 const guest=document.querySelector('.guest');
 if(guest){
  const b=guest.querySelector('b'),small=guest.querySelector('small'),initial=guest.querySelector('span');
  if(b)b.textContent=name;
  if(small)small.textContent=signedIn?'Signed in':'Not signed in';
  if(initial)initial.textContent=signedIn?(name[0]||'U').toUpperCase():'G';
  guest.dataset.modal=signedIn?'logout':'login';
  guest.setAttribute('aria-label',signedIn?'Sign out':'Sign in');
 }

 // Header button: update both states, not only the original login state
 document.querySelectorAll('.top-actions .signin, .top-actions [data-modal="login"], .top-actions [data-modal="logout"]').forEach(el=>{
  el.textContent=signedIn?'SIGN OUT':'SIGN IN';
  el.dataset.modal=signedIn?'logout':'login';
  el.setAttribute('aria-label',signedIn?'Sign out':'Sign in');
 });

 // Overview account card (this was never updated in the previous script)
 const overviewAccount=document.querySelector('.stats .stat:first-child');
 if(overviewAccount){
  const title=overviewAccount.querySelector('strong'),description=overviewAccount.querySelector('p');
  if(title)title.textContent=signedIn?name:'Guest';
  if(description)description.textContent=signedIn?email:'Sign in to view profile';
 }

 // Dashboard welcome card
 const welcome=document.querySelector('#dashboard .welcome');
 if(welcome){
  const h=welcome.querySelector('h3'),p=welcome.querySelector('p'),btn=welcome.querySelector('button');
  if(h)h.textContent=name;
  if(p)p.textContent=signedIn?'Your PHANTOM X account is connected.':'Sign in to connect your PHANTOM X account.';
  if(btn){btn.textContent=signedIn?'↪  SIGN OUT':'↗  SIGN IN';btn.dataset.modal=signedIn?'logout':'login';}
 }

 // Profile panel. Never interpolate provider metadata into HTML.
 const profile=document.querySelector('#dashboard .profile');
 if(profile){
  const b=profile.querySelector('b'),small=profile.querySelector('small'),a=profile.querySelector('.big-avatar');
  if(b)b.textContent=name;
  if(small)small.textContent=signedIn?'Authenticated account':'Not authenticated';
  if(a){
   a.replaceChildren();
   if(signedIn && avatar){
    try{
     const imageUrl=new URL(avatar,window.location.href);
     if(imageUrl.protocol==='https:'){
      const img=document.createElement('img');img.src=imageUrl.href;img.alt='Profile';a.appendChild(img);a.classList.add('auth-avatar');
     }else{a.textContent=(name[0]||'U').toUpperCase();a.classList.remove('auth-avatar');}
    }catch{a.textContent=(name[0]||'U').toUpperCase();a.classList.remove('auth-avatar');}
   }else{a.textContent=signedIn?(name[0]||'U').toUpperCase():'G';a.classList.remove('auth-avatar');}
  }
 }
 const infos=document.querySelectorAll('#dashboard .info b');
 if(infos.length>=3){
  infos[0].textContent=user?.id||'Not available';
  infos[1].textContent=email;
  infos[2].textContent=user?.created_at?new Date(user.created_at).toLocaleDateString():'—';
 }
 const tag=document.querySelector('#dashboard .panel-head .tag');
 if(tag){tag.textContent=signedIn?'SIGNED IN':'GUEST MODE';tag.classList.toggle('amber',!signedIn);}
 document.querySelectorAll('[data-auth-required]').forEach(el=>{el.hidden=!signedIn;});
}
async function logout(){
 const buttons=[...document.querySelectorAll('[data-modal="logout"]')];
 buttons.forEach(b=>{b.disabled=true;});
 try{
  const {error}=await supabaseClient.auth.signOut({scope:'local'});
  if(error)throw error;
  hideModal();
  updateProfile(null);
  renderKey(null);
  keyMessage('You have been signed out.');
 }catch(e){
  alert(e.message||'Could not sign out. Please try again.');
 }finally{
  document.querySelectorAll('[data-modal="logout"]').forEach(b=>{b.disabled=false;});
 }
}
async function currentSession(){const {data,error}=await supabaseClient.auth.getSession();if(error)throw error;return data.session}
async function invokeAuthedFunction(name,options={}){let session=await currentSession();if(!session){const refreshed=await supabaseClient.auth.refreshSession();if(refreshed.error)throw refreshed.error;session=refreshed.data.session}if(!session?.access_token)throw new Error('No valid login session. Please sign out and sign in again.');if(session.expires_at && session.expires_at*1000<Date.now()+30000){const refreshed=await supabaseClient.auth.refreshSession();if(refreshed.error)throw refreshed.error;session=refreshed.data.session}if(!session?.access_token)throw new Error('Login session could not be refreshed. Please sign in again.');const headers={...(options.headers||{}),Authorization:`Bearer ${session.access_token}`};return await supabaseClient.functions.invoke(name,{...options,headers});}
async function functionErrorMessage(error){let message=error?.message||'Request failed';try{const response=error?.context;if(response instanceof Response){const body=await response.clone().text();if(body){try{const parsed=JSON.parse(body);message=parsed.message||parsed.error||parsed.msg||body}catch{message=body}}}}catch{}return message}
function keyMessage(text,error=false){const el=document.getElementById('keyStatus');if(el){el.textContent=text;el.classList.toggle('error',error)}}
function renderKey(key){const licenseCard=document.querySelector('.stats .stat:nth-child(2)');if(licenseCard){const title=licenseCard.querySelector('strong'),description=licenseCard.querySelector('p');if(title)title.textContent=key?'ACTIVE':'— — —';if(description)description.textContent=key?`Expires ${new Date(key.expires_at).toLocaleString()}`:'No license connected'}const panel=document.getElementById('keyResult');if(!panel)return;if(!key){panel.innerHTML='<div class="key-orbit">⌑</div><h2>Your key starts here<span>.</span></h2><p>Sign in and complete the GPLinks verification to receive your 24-hour key.</p><button class="primary" id="startKeyBtn">⌑ &nbsp; GET KEY <b>→</b></button><small>One key per account every 24 hours</small>';document.getElementById('startKeyBtn')?.addEventListener('click',startKeyFlow);return}panel.innerHTML=`<div class="key-live-label">● ACTIVE KEY</div><h2>Your access key<span>.</span></h2><div class="key-value" id="keyValue"></div><div class="key-meta"><span>EXPIRES</span><b>${new Date(key.expires_at).toLocaleString()}</b></div><button class="primary" id="copyKeyBtn">COPY KEY</button><small>Tap Get Key again to view this active key. A new key is available after expiry.</small>`;document.getElementById('keyValue').textContent=key.key_value;document.getElementById('copyKeyBtn').addEventListener('click',()=>navigator.clipboard.writeText(key.key_value).then(()=>keyMessage('Key copied to clipboard.')).catch(()=>keyMessage('Could not copy key. Select and copy it manually.',true)))}
async function refreshKey(){const session=await currentSession();if(!session){renderKey(null);return}keyMessage('Checking your active key…');try{const {data,error}=await invokeAuthedFunction('get-active-key');if(error)throw new Error(await functionErrorMessage(error));renderKey(data?.key||null);keyMessage(data?.key?'Your active key is ready.':'No active key found.');}catch(e){renderKey(null);keyMessage(e.message||'Key service request failed. Please check Supabase function logs.',true)}}
async function startKeyFlow(){const session=await currentSession();if(!session){showLogin('signin');return}const b=document.getElementById('startKeyBtn');if(b)b.disabled=true;keyMessage('Preparing your secure key request…');try{const {data,error}=await invokeAuthedFunction('start-key',{body:{}});if(error)throw new Error(await functionErrorMessage(error));if(data?.key){renderKey({key_value:data.key,expires_at:data.expiresAt});keyMessage('Your existing active key is ready.');return}if(data?.shortUrl&&/^https:\/\//i.test(data.shortUrl)){window.location.assign(data.shortUrl);return}throw new Error(data?.error||'GPLinks did not return a valid short link.')}catch(e){keyMessage(e.message||'Could not start key request.',true);if(b)b.disabled=false}}
async function completeGpReturn(){const params=new URLSearchParams(window.location.search);const token=params.get('gp_return');if(!token)return;go('getkey');keyMessage('Return received. Generating your key…');try{const {data,error}=await invokeAuthedFunction('return-key',{body:{token}});if(error)throw new Error(await functionErrorMessage(error));if(data?.success&&data?.key){renderKey({key_value:data.key,expires_at:data.expiresAt});keyMessage('Your PHANTOM X key is ready.');params.delete('gp_return');const clean=window.location.pathname+(params.toString()?'?'+params.toString():'')+window.location.hash;window.history.replaceState({},'',clean)}else throw new Error(data?.error||'Key could not be issued.')}catch(e){keyMessage(e.message||'Key generation failed.',true)}}
async function resetDevice(){const session=await currentSession();if(!session){showLogin('signin');return}const key=document.getElementById('resetKeyInput').value.trim();if(!key){keyMessage('Enter your active key first.',true);return}const b=document.getElementById('resetDeviceBtn');b.disabled=true;try{const {data,error}=await invokeAuthedFunction('reset-device',{body:{key_value:key}});if(error)throw new Error(await functionErrorMessage(error));keyMessage(data?.message||'Device binding reset. Your key can be bound to another device.');document.getElementById('resetKeyInput').value=''}catch(e){keyMessage(e.message||'Device reset failed.',true)}finally{b.disabled=false}}
document.querySelectorAll('[data-modal]').forEach(b=>b.addEventListener('click',()=>{const t=b.dataset.modal;if(t==='login')showLogin();else if(t==='logout')logout()}));
document.getElementById('modalX').addEventListener('click',hideModal);document.getElementById('modalOkay').addEventListener('click',hideModal);modal.addEventListener('click',e=>{if(e.target===modal)hideModal()});document.addEventListener('keydown',e=>{if(e.key==='Escape'){hideModal();closeMenu()}});
document.querySelectorAll('.faq-item button').forEach(b=>b.addEventListener('click',()=>{const item=b.closest('.faq-item'),was=item.classList.contains('open');document.querySelectorAll('.faq-item').forEach(x=>x.classList.remove('open'));if(!was)item.classList.add('open')}));
document.getElementById('resetDeviceBtn')?.addEventListener('click',resetDevice);
let authEventSequence=0;
let gpReturnInProgress=false;
supabaseClient.auth.onAuthStateChange((event,session)=>{
 const sequence=++authEventSequence;
 const user=session?.user||null;
 updateProfile(user);
 queueMicrotask(async()=>{
  if(sequence!==authEventSequence)return;
  if(!user){renderKey(null);keyMessage('Sign in to view your key.');return;}
  if(event==='INITIAL_SESSION'||event==='SIGNED_IN'){
   await refreshKey();
   if(!gpReturnInProgress){
    gpReturnInProgress=true;
    try{await completeGpReturn();}finally{gpReturnInProgress=false;}
   }
  }
 });
});
