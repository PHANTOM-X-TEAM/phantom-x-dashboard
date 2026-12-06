/* PHANTOM X website client. Secret keys must never be placed in this file. */
const pageNames={overview:'Overview',dashboard:'Dashboard',getkey:'Get Key',support:'Support',admin:'Admin Panel'};
const sidebar=document.getElementById('sidebar'),scrim=document.getElementById('scrim'),modal=document.getElementById('modal');
function go(page){if(!pageNames[page]||(page==='admin'&&document.getElementById('adminNav')?.hidden))return;document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id===page));document.querySelectorAll('.nav').forEach(n=>n.classList.toggle('active',n.dataset.page===page));document.getElementById('crumbTitle').textContent=pageNames[page];closeMenu();window.scrollTo({top:0,behavior:'smooth'});if(page==='getkey')refreshKey();}
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.page)));
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));
function openMenu(){sidebar.classList.add('open');scrim.classList.add('show')}function closeMenu(){sidebar.classList.remove('open');scrim.classList.remove('show')}
document.getElementById('openMenu').addEventListener('click',openMenu);scrim.addEventListener('click',closeMenu);
const SUPABASE_URL='https://zvlkuqpqcjobpaqbkmwi.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_ESKUd3-IoXlHz9KmDUyWOg_ua79sNwp';
const supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const redirectUrl=window.location.origin+window.location.pathname;
function hideModal(){modal.classList.remove('show')}
function setBusy(button,busy,label){if(!button)return;if(busy){if(!button.dataset.idleText)button.dataset.idleText=button.textContent.trim();button.disabled=true;button.classList.add('is-loading');if(label)button.textContent=label;}else{button.disabled=false;button.classList.remove('is-loading');if(button.dataset.idleText){button.textContent=button.dataset.idleText;delete button.dataset.idleText;}}}
function showLogin(mode='signin'){
 document.getElementById('modalSymbol').textContent='G';document.getElementById('modalLabel').textContent='ACCOUNT ACCESS';document.getElementById('modalTitle').textContent=mode==='signup'?'Create your account':'Sign in to PHANTOM X';
 document.getElementById('modalText').innerHTML=`<button class="auth-google" id="googleLogin"><span class="google-g">G</span> Continue with Google</button><div class="auth-divider">OR CONTINUE WITH EMAIL</div><form class="auth-form" id="emailForm"><label for="authEmail">EMAIL ADDRESS</label><input id="authEmail" type="email" autocomplete="email" placeholder="you@example.com" required><label for="authPassword">PASSWORD</label><input id="authPassword" type="password" autocomplete="${mode==='signup'?'new-password':'current-password'}" minlength="8" placeholder="At least 8 characters" required><button class="primary full auth-submit" id="emailSubmit" type="submit">${mode==='signup'?'CREATE ACCOUNT':'SIGN IN'}</button></form><div class="auth-switch">${mode==='signup'?'Already have an account?':'New to PHANTOM X?'} <button id="authSwitch" type="button">${mode==='signup'?'Sign in':'Create account'}</button></div><div class="auth-message" id="authMessage" role="status"></div><p class="auth-terms">By continuing you agree to use PHANTOM X responsibly.</p>`;
 document.getElementById('modalOkay').style.display='none';modal.classList.add('show');document.getElementById('googleLogin').addEventListener('click',googleLogin);document.getElementById('authSwitch').addEventListener('click',()=>showLogin(mode==='signup'?'signin':'signup'));document.getElementById('emailForm').addEventListener('submit',e=>{e.preventDefault();emailAuth(mode)});
}
function setAuthMessage(message,error=false){const el=document.getElementById('authMessage');if(el){el.textContent=message;el.classList.toggle('error',error)}}
async function googleLogin(){const b=document.getElementById('googleLogin');setBusy(b,true,'Connecting to Google…');setAuthMessage('Connecting to Google securely…');try{const {error}=await supabaseClient.auth.signInWithOAuth({provider:'google',options:{redirectTo:redirectUrl}});if(error)throw error;setAuthMessage('Redirecting to Google…')}catch(error){setAuthMessage(error.message||'Google sign-in failed.',true);setBusy(b,false)}}
async function emailAuth(mode){const email=document.getElementById('authEmail').value.trim(),password=document.getElementById('authPassword').value,b=document.getElementById('emailSubmit');setBusy(b,true,mode==='signup'?'Creating account…':'Signing in…');setAuthMessage(mode==='signup'?'Creating your account…':'Signing in securely…');try{if(mode==='signup'){const {data,error}=await supabaseClient.auth.signUp({email,password,options:{emailRedirectTo:redirectUrl}});if(error)throw error;if(data.session){setAuthMessage('Account created. You are signed in.');hideModal()}else{setAuthMessage('Account created, but no session was returned. Check that Confirm email is OFF in Supabase.')}}else{const {error}=await supabaseClient.auth.signInWithPassword({email,password});if(error)throw error;setAuthMessage('Signed in successfully.');hideModal()}}catch(e){setAuthMessage(e.message||'Authentication failed.',true)}finally{setBusy(b,false)}}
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
  el.textContent=signedIn?'SIGN OUT':(logoutInProgress?'SIGNING OUT…':'SIGN IN');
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
 renderLicenseOverview(null);
}
let logoutInProgress=false;
async function logout(){
 const buttons=[...document.querySelectorAll('[data-modal="logout"]')];
 logoutInProgress=true;
 buttons.forEach(b=>{b.disabled=true;b.classList.add('is-loading');b.textContent='SIGNING OUT…';});
 let signedOut=false;
 try{
  const {error}=await supabaseClient.auth.signOut({scope:'local'});
  if(error)throw error;
  signedOut=true;
  hideModal();
  updateProfile(null);
  renderKey(null);
  keyMessage('You have been signed out.');
 }catch(e){
  keyMessage(e.message||'Could not sign out. Please try again.',true);
  const session=await currentSession().catch(()=>null);
  updateProfile(session?.user||null);
 }finally{
  logoutInProgress=false;
  buttons.forEach(b=>{b.disabled=false;b.classList.remove('is-loading');});
  if(signedOut){updateProfile(null);renderKey(null);}
 }
}
async function currentSession(){const {data,error}=await supabaseClient.auth.getSession();if(error)throw error;return data.session}
async function invokeAuthedFunction(name,options={}){let session=await currentSession();if(!session){const refreshed=await supabaseClient.auth.refreshSession();if(refreshed.error)throw refreshed.error;session=refreshed.data.session}if(!session?.access_token)throw new Error('No valid login session. Please sign out and sign in again.');if(session.expires_at && session.expires_at*1000<Date.now()+30000){const refreshed=await supabaseClient.auth.refreshSession();if(refreshed.error)throw refreshed.error;session=refreshed.data.session}if(!session?.access_token)throw new Error('Login session could not be refreshed. Please sign in again.');const headers={...(options.headers||{}),Authorization:`Bearer ${session.access_token}`};return await supabaseClient.functions.invoke(name,{...options,headers});}
async function functionErrorMessage(error){let message=error?.message||'Request failed';try{const response=error?.context;if(response instanceof Response){const body=await response.clone().text();if(body){try{const parsed=JSON.parse(body);message=parsed.message||parsed.error||parsed.msg||body}catch{message=body}}}}catch{}return message}
async function checkDatabaseHealth(){
 const status=document.getElementById('databaseHealth');
 const summary=document.getElementById('healthSummary');
 if(!status)return;
 status.textContent='Checking…';status.className='wait';
 try{
  const {data,error}=await supabaseClient.rpc('phantomx_health_check');
  if(error)throw error;
  if(data!==true)throw new Error('Health check did not return true');
  status.textContent='Connected';status.className='green-text';
  if(summary){summary.textContent='● DATABASE CONNECTED';summary.className='good';}
 }catch(error){
  status.textContent='Unavailable';status.className='health-error';
  if(summary){summary.textContent='● CONNECTION ISSUE';summary.className='good health-error';}
  console.error('PHANTOM X database health check failed:',error);
 }
}
function keyMessage(text,error=false){const el=document.getElementById('keyStatus');if(el){el.textContent=text;el.classList.toggle('error',error);el.setAttribute('aria-live','polite')}}
function resetMessage(text,error=false){let el=document.getElementById('resetDeviceStatus');if(!el){el=document.createElement('div');el.id='resetDeviceStatus';el.className='operation-status';el.setAttribute('role','status');document.querySelector('.reset-panel')?.appendChild(el)}el.textContent=text;el.classList.toggle('error',error)}
function renderLicenseOverview(key){
 const badge=document.getElementById('licenseOverviewBadge');
 const title=document.getElementById('licenseOverviewTitle');
 const detail=document.getElementById('licenseOverviewText');
 const signedIn=document.body.dataset.authState==='signed-in';
 if(badge){badge.textContent=key?'ACTIVE LICENSE':(signedIn?'ACCOUNT LINKED':'NOT CONNECTED');badge.classList.toggle('amber',!key);badge.classList.toggle('license-live',!!key||signedIn)}
 if(title)title.textContent=key?'License active':(signedIn?'Account connected':'License status');
 if(detail)detail.textContent=key?`Active key expires ${new Date(key.expires_at).toLocaleString()}`:(signedIn?'No active license found for this account yet.':'Sign in to check your active license.');
}
function renderKey(key){renderLicenseOverview(key);const licenseCard=document.querySelector('.stats .stat:nth-child(2)');if(licenseCard){const title=licenseCard.querySelector('strong'),description=licenseCard.querySelector('p');if(title)title.textContent=key?'ACTIVE':'— — —';if(description)description.textContent=key?`Expires ${new Date(key.expires_at).toLocaleString()}`:'No license connected'}const panel=document.getElementById('keyResult');if(!panel)return;if(!key){const pending=sessionStorage.getItem('phantomx_gp_pending')==='1';panel.innerHTML=`<div class="key-orbit">⌑</div><h2>${pending?'Verification in progress':'Your key starts here'}<span>.</span></h2><p>${pending?'We received your return from the link. Please wait while your verification is checked and your key is generated.':'Sign in and complete the GPLinks verification to receive your 24-hour key.'}</p><button class="primary" id="startKeyBtn" ${pending?'disabled':''}>${pending?'VERIFYING…':'⌑  GET KEY →'}</button><small>${pending?'Do not close this page while verification is processing.':'One key per account every 24 hours'}</small>`;document.getElementById('startKeyBtn')?.addEventListener('click',startKeyFlow);return}sessionStorage.removeItem('phantomx_gp_pending');panel.innerHTML=`<div class="key-live-label">● ACTIVE KEY</div><h2>Your access key<span>.</span></h2><div class="key-value" id="keyValue"></div><div class="key-meta"><span>EXPIRES</span><b>${new Date(key.expires_at).toLocaleString()}</b></div><button class="primary" id="copyKeyBtn">COPY KEY</button><small>Your active key is ready. A new key is available after expiry.</small>`;document.getElementById('keyValue').textContent=key.key_value;document.getElementById('copyKeyBtn').addEventListener('click',()=>navigator.clipboard.writeText(key.key_value).then(()=>keyMessage('Key copied to clipboard.')).catch(()=>keyMessage('Could not copy key. Select and copy it manually.',true)))}
async function refreshKey(){const session=await currentSession();if(!session){renderKey(null);return}keyMessage('Checking your active key…');try{const {data,error}=await invokeAuthedFunction('get-active-key');if(error)throw new Error(await functionErrorMessage(error));renderKey(data?.key||null);if(data?.key)keyMessage('Your active key is ready.');else if(sessionStorage.getItem('phantomx_gp_pending')==='1')keyMessage('Verification in progress. Waiting for key issuance…');else keyMessage('No active key found.');}catch(e){renderKey(null);keyMessage(e.message||'Key service request failed. Please check Supabase function logs.',true)}}
async function startKeyFlow(){let session;try{session=await currentSession()}catch(e){keyMessage(e.message||'Could not check your login session.',true);return}if(!session){showLogin('signin');return}const b=document.getElementById('startKeyBtn');setBusy(b,true,'Preparing request…');keyMessage('Preparing your secure key request…');try{const {data,error}=await invokeAuthedFunction('start-key',{body:{}});if(error)throw new Error(await functionErrorMessage(error));if(data?.key){renderKey({key_value:data.key,expires_at:data.expiresAt});keyMessage('Your existing active key is ready.');return}if(data?.shortUrl&&/^https:\/\//i.test(data.shortUrl)){sessionStorage.setItem('phantomx_gp_pending','1');keyMessage('Verification started. Redirecting to GPLinks…');window.location.assign(data.shortUrl);return}throw new Error(data?.error||'GPLinks did not return a valid short link.')}catch(e){keyMessage(e.message||'Could not start key request.',true);setBusy(b,false)}}
async function completeGpReturn(){const params=new URLSearchParams(window.location.search);const token=params.get('gp_return');if(!token)return;sessionStorage.setItem('phantomx_gp_pending','1');go('getkey');renderKey(null);keyMessage('VERIFICATION IN PROGRESS — checking your return and generating your key…');try{const {data,error}=await invokeAuthedFunction('return-key',{body:{token}});if(error)throw new Error(await functionErrorMessage(error));if(data?.success&&data?.key){renderKey({key_value:data.key,expires_at:data.expiresAt});keyMessage('Verification complete. Your PHANTOM X key is ready.');params.delete('gp_return');const clean=window.location.pathname+(params.toString()?'?'+params.toString():'')+window.location.hash;window.history.replaceState({},'',clean)}else throw new Error(data?.error||'Key could not be issued.')}catch(e){keyMessage(`Verification is not complete: ${e.message||'Key generation failed.'}`,true);renderKey(null)}}
async function resetDevice(){const session=await currentSession().catch(()=>null);if(!session){showLogin('signin');return}const key=document.getElementById('resetKeyInput').value.trim();if(!key){resetMessage('Enter your active key first.',true);return}const b=document.getElementById('resetDeviceBtn');const idle=b.textContent;setBusy(b,true,'RESETTING DEVICE…');resetMessage('Reset request sent. Clearing the saved device binding…');try{const {data,error}=await invokeAuthedFunction('reset-device',{body:{key_value:key}});if(error)throw new Error(await functionErrorMessage(error));if(data?.success===false)throw new Error(data?.message||'The server did not confirm the device reset.');document.getElementById('resetKeyInput').value='';resetMessage(data?.message||'SUCCESS — device binding reset. You can now bind this key to another device. Your key expiry has not changed.');}catch(e){resetMessage(e.message||'Device reset failed. Please try again.',true)}finally{setBusy(b,false);b.textContent=idle}}
async function callPaidAdmin(action,payload={}){
 const {data,error}=await invokeAuthedFunction('paid-license-admin',{body:{action,...payload}});
 if(error)throw new Error(await functionErrorMessage(error));
 if(data?.error)throw new Error(data.error);
 if(data?.success===false)throw new Error(data.message||'Admin request was not successful.');
 return data||{};
}
async function initAdminAccess(user){
 const nav=document.getElementById('adminNav');
 if(!nav)return;
 nav.hidden=true;
 if(!user)return;
 try{
  // The paid-license-admin endpoint verifies phantomx_admins on every request.
  await callPaidAdmin('list');
  nav.hidden=false;
  const activePage=document.getElementById('admin');
  if(activePage?.classList.contains('active'))loadAdminHistory();
 }catch(error){console.warn('Admin access check:',error.message);}
}
function adminMessage(message,type=''){
 const el=document.getElementById('adminKeyResult');if(!el)return;
 el.className='admin-result'+(type?' '+type:'');el.textContent=message;
}
function adminValue(record,...names){for(const name of names){if(record?.[name]!==undefined&&record[name]!==null)return record[name]}return ''}
function adminDate(value){if(!value)return '—';const d=new Date(value);return Number.isNaN(d.getTime())?'—':d.toLocaleString()}
async function loadAdminHistory(){
 const box=document.getElementById('adminHistoryList');if(!box)return;
 box.textContent='Loading paid license keys…';
 try{
  const result=await callPaidAdmin('list');
  const rows=Array.isArray(result.keys)?result.keys:Array.isArray(result.records)?result.records:Array.isArray(result.rows)?result.rows:Array.isArray(result.licenses)?result.licenses:Array.isArray(result.items)?result.items:Array.isArray(result.data)?result.data:[];
  if(!rows.length){box.textContent='No paid license keys created yet.';return;}
  box.replaceChildren();
  rows.forEach(row=>{
   const item=document.createElement('div');item.className='admin-history-row paid-key-row';
   const customer=document.createElement('b');customer.textContent=String(adminValue(row,'customer_name')||'Unnamed customer');
   const key=document.createElement('code');key.className='admin-key';key.textContent=String(adminValue(row,'key_value')||'—');
   const status=document.createElement('span');status.className='paid-key-status';status.textContent=String(adminValue(row,'status')||'unknown').toUpperCase();
   const created=document.createElement('span');created.textContent='Created: '+adminDate(adminValue(row,'created_at'));
   const expiry=document.createElement('span');expiry.textContent='Expires: '+adminDate(adminValue(row,'expires_at'));
   const activated=document.createElement('span');activated.textContent='Activated: '+adminDate(adminValue(row,'activated_at'));
   const device=document.createElement('span');device.textContent='Device ID: '+(adminValue(row,'device_id')||'Not bound');
   const actions=document.createElement('div');actions.className='paid-key-actions';
   const copy=document.createElement('button');copy.type='button';copy.className='secondary compact';copy.textContent='COPY KEY';copy.addEventListener('click',()=>navigator.clipboard.writeText(String(adminValue(row,'key_value')||'')).then(()=>adminMessage('Key copied.','success')).catch(()=>adminMessage('Copy failed. Select the key and copy it manually.','error')));
   const reset=document.createElement('button');reset.type='button';reset.className='secondary compact';reset.textContent='RESET DEVICE';
   reset.disabled=!adminValue(row,'device_id')||String(adminValue(row,'status')).toLowerCase()!=='activated';
   reset.addEventListener('click',()=>resetPaidKeyDevice(row,reset));
   actions.append(copy,reset);
   item.append(customer,key,status,created,expiry,activated,device,actions);box.append(item);
  });
 }catch(error){box.textContent=error.message||'Could not load paid key history.';}
}
async function resetPaidKeyDevice(row,button){
 const id=adminValue(row,'id');if(!id){adminMessage('Cannot reset device: this record has no ID.','error');return;}
 setBusy(button,true,'RESETTING…');
 try{
  await callPaidAdmin('reset_device',{id});
  adminMessage('Device binding reset. Key value, expiry and activation status were kept unchanged.','success');
  await loadAdminHistory();
 }catch(error){adminMessage(error.message||'Device reset failed.','error');}
 finally{setBusy(button,false);}
}
async function generateAdminKey(event){
 event.preventDefault();
 const btn=document.getElementById('adminGenerateBtn');
 const customerName=document.getElementById('adminCustomerName').value.trim();
 const duration=Number(document.getElementById('adminDuration').value);
 const customKey=document.getElementById('adminCustomKey')?.value.trim()||'';
 if(!customerName){adminMessage('Enter the customer name first.','error');return;}
 setBusy(btn,true,'GENERATING…');adminMessage('Creating paid license securely…');
 try{
  const payload={customer_name:customerName,duration_hours:duration};
  if(customKey)payload.custom_key=customKey;
  const result=await callPaidAdmin('create',payload);
  const record=result.record||result.key_record||result.data||result;
  const key=adminValue(record,'key_value','key')||adminValue(result,'key_value','key');
  if(!key)throw new Error('The server did not return the created key. Refresh the history to check whether it was saved.');
  adminMessage('Paid license created successfully. Validity: '+duration+' hours. Countdown starts from creation.','success');
  const keyLine=document.createElement('code');keyLine.className='admin-key';keyLine.textContent=key;
  const copy=document.createElement('button');copy.type='button';copy.className='secondary compact';copy.textContent='COPY KEY';copy.addEventListener('click',()=>navigator.clipboard.writeText(key).then(()=>adminMessage('Key copied successfully.','success')).catch(()=>adminMessage('Copy failed. Select the key and copy it manually.','error')));
  const resultBox=document.getElementById('adminKeyResult');resultBox.append(keyLine,copy);
  document.getElementById('adminCustomerName').value='';
  if(document.getElementById('adminCustomKey'))document.getElementById('adminCustomKey').value='';
  await loadAdminHistory();
 }catch(error){adminMessage(error.message||'Could not create paid license.','error');}
 finally{setBusy(btn,false);}
}
document.getElementById('adminKeyForm')?.addEventListener('submit',generateAdminKey);
document.getElementById('adminRefreshHistory')?.addEventListener('click',loadAdminHistory);
document.getElementById('adminNav')?.addEventListener('click',loadAdminHistory);

document.addEventListener('click',event=>{const trigger=event.target.closest('[data-modal]');if(!trigger)return;const action=trigger.dataset.modal;if(action==='login'){event.preventDefault();showLogin('signin')}else if(action==='logout'){event.preventDefault();logout()}else if(action==='notice'){event.preventDefault();document.getElementById('modalSymbol').textContent='♧';document.getElementById('modalLabel').textContent='PHANTOM X';document.getElementById('modalTitle').textContent='Notifications';document.getElementById('modalText').textContent='Follow the official Telegram community for announcements and updates.';document.getElementById('modalOkay').style.display='block';modal.classList.add('show')}});
document.getElementById('modalX').addEventListener('click',hideModal);document.getElementById('modalOkay').addEventListener('click',hideModal);modal.addEventListener('click',e=>{if(e.target===modal)hideModal()});document.addEventListener('keydown',e=>{if(e.key==='Escape'){hideModal();closeMenu()}});
document.querySelectorAll('.faq-item button').forEach(b=>b.addEventListener('click',()=>{const item=b.closest('.faq-item'),was=item.classList.contains('open');document.querySelectorAll('.faq-item').forEach(x=>x.classList.remove('open'));if(!was)item.classList.add('open')}));
document.getElementById('resetDeviceBtn')?.addEventListener('click',resetDevice);
let authEventSequence=0;
let gpReturnInProgress=false;
supabaseClient.auth.onAuthStateChange((event,session)=>{
 const sequence=++authEventSequence;
 const user=session?.user||null;
 updateProfile(user);
 initAdminAccess(user);
 if(new URLSearchParams(window.location.search).has('gp_return')){go('getkey');keyMessage('VERIFICATION IN PROGRESS — preparing your key…');}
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

// Initial service check; authentication state and license are loaded from Supabase.
checkDatabaseHealth();
