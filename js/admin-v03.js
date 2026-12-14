import { supabase, TENANT_SLUG } from './luff-supabase.js';
import { createMarketingMedia } from './marketing-media.js?v=20261213-17';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v = '') => String(v ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const slugify = (v = '') => v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const money = v => v == null ? '—' : Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const dateBR = v => v ? new Date(v).toLocaleDateString('pt-BR') : '—';
const dtBR = v => v ? new Date(v).toLocaleString('pt-BR') : '—';
const roleLabels = { owner:'Owner', manager:'Manager', staff:'Staff' };
const statusLabels = { active:'Ativo', inactive:'Inativo', archived:'Arquivado', draft:'Rascunho', planned:'Planejado', paused:'Pausado', completed:'Concluído', idea:'Ideia', production:'Produção', ready:'Pronto', scheduled:'Agendado', published:'Publicado', suspended:'Suspenso', not_configured:'Não configurado', configured:'Configurado', error:'Erro', synced:'Sincronizado' };

const state = { session:null, tenant:null, member:null, view:'dashboard', families:[], categories:[], brands:[], attributes:[], attributeValues:[], products:[], collections:[], looks:[] };
const views = ['dashboard','taxonomy','products','brands','attributes','collections','looks','site','marketing','clients','indicators','integrations','team','logs'];
const viewMeta = {
  dashboard:['LUFF Digital','Visão geral'], taxonomy:['Catálogo','Famílias e categorias'], products:['Catálogo','Produtos'], brands:['Catálogo','Marcas'], attributes:['Catálogo','Atributos'], collections:['Catálogo','Coleções'], looks:['Catálogo','Looks'], site:['Presença digital','Site'], marketing:['Negócio','Marketing'], clients:['Negócio','Clientes'], indicators:['Negócio','Indicadores'], integrations:['Sistema','Integrações'], team:['Administração','Equipe'], logs:['Administração','Logs']
};

const content = $('#content');
const loginView = $('#loginView');
const app = $('#app');
const loginForm = $('#loginForm');
const loginError = $('#loginError');
const dialog = $('#entityDialog');
const entityForm = $('#entityForm');
const dialogFields = $('#dialogFields');
const dialogError = $('#dialogError');
let dialogSubmit = null;
let recoverySession = null;
const recoveryRequested = new URLSearchParams(location.search).get('recover') === '1';
const recoveryForm = $('#recoveryForm');
const resetForm = $('#resetForm');
const authTitle = $('#authTitle');
const authIntro = $('#authIntro');

function authMode(mode){
  if(!recoveryForm || !resetForm) return;
  loginView.hidden=false; app.hidden=true;
  loginForm.hidden=mode!=='login';
  recoveryForm.hidden=mode!=='request';
  resetForm.hidden=mode!=='reset';
  authTitle.textContent=mode==='reset'?'Definir nova senha':mode==='request'?'Recuperar senha':'Gestão digital da LUFF';
  authIntro.textContent=mode==='reset'?'Digite e confirme sua nova senha.':mode==='request'?'Informe o e-mail cadastrado para receber um link seguro de recuperação.':'Acesso exclusivo para usuários criados internamente pela administração.';
}
function authMessage(error){
  const msg=String(error?.message||'');
  if(error?.code==='invalid_credentials'||/invalid login credentials/i.test(msg)) return 'E-mail ou senha inválidos.';
  if(/load failed|failed to fetch|network|fetch failed/i.test(msg)) return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
  if(error?.status===429||/rate limit|too many|security purposes/i.test(msg)) return 'Aguarde alguns instantes antes de tentar novamente.';
  if(/expired|invalid.*(token|link)|otp_expired/i.test(msg)) return 'Link inválido ou expirado. Solicite outro link.';
  return 'Não foi possível concluir a operação. Tente novamente.';
}
function clearRecoveryUrl(){
  const url=new URL(location.href);
  url.searchParams.delete('recover'); url.searchParams.delete('code'); url.hash='';
  history.replaceState(null,'',url.pathname+url.search);
}
function hidePassword(input){
  input.type='password';
  const btn=document.querySelector('[data-password-toggle="'+input.id+'"]');
  if(btn){btn.setAttribute('aria-label','Mostrar senha');btn.setAttribute('aria-pressed','false');}
}
async function leaveRecovery(){
  if(recoverySession){
    const {error}=await supabase.auth.signOut({scope:'local'});
    if(error) throw error;
  }
  recoverySession=null; clearRecoveryUrl(); showLogin();
}
if(recoveryForm && resetForm){
  $$('[data-password-toggle]').forEach(btn=>btn.addEventListener('click',()=>{
    const field=document.getElementById(btn.dataset.passwordToggle);
    const visible=field.type==='password';
    field.type=visible?'text':'password';
    btn.setAttribute('aria-pressed',String(visible));
    btn.setAttribute('aria-label',visible?'Ocultar senha':'Mostrar senha');
  }));
  $('#forgotPassword').addEventListener('click',()=>{
    $('#recoveryEmail').value=$('#email').value;
    $('#recoveryStatus').textContent=''; $('#recoveryError').textContent='';
    authMode('request'); $('#recoveryEmail').focus();
  });
  $('#backToLogin').addEventListener('click',async()=>{
    try{await leaveRecovery();}catch(e){$('#recoveryError').textContent=authMessage(e);}
  });
  $('#cancelReset').addEventListener('click',async()=>{
    try{await leaveRecovery();}catch(e){$('#resetError').textContent=authMessage(e);}
  });
  recoveryForm.addEventListener('submit',async e=>{
    e.preventDefault();
    const btn=$('button[type="submit"]',recoveryForm);
    btn.disabled=true; btn.textContent='Enviando…'; $('#recoveryError').textContent=''; $('#recoveryStatus').textContent='Solicitando o link de recuperação…';
    try{
      const {error}=await supabase.auth.resetPasswordForEmail($('#recoveryEmail').value.trim(),{redirectTo:new URL('/admin/?recover=1','https://luffstore.com.br').href});
      if(error) throw error;
      $('#recoveryStatus').textContent='Se o e-mail estiver cadastrado e habilitado para recuperação, você receberá um link. Confira também o spam.';
    }catch(error){$('#recoveryStatus').textContent=''; $('#recoveryError').textContent=authMessage(error);}
    finally{btn.disabled=false; btn.textContent='Enviar link de recuperação';}
  });
  resetForm.addEventListener('submit',async e=>{
    e.preventDefault(); $('#resetError').textContent='';
    const password=$('#newPassword').value;
    if(storeFormat(password)){$('#resetError').textContent='Formato reservado ao acesso da loja.';return;}
    if(password.length<10){$('#resetError').textContent='Use pelo menos 10 caracteres.';return;}
    if(password!==$('#confirmPassword').value){$('#resetError').textContent='As senhas não coincidem.';return;}
    if(!recoverySession){$('#resetError').textContent='Link inválido ou expirado. Solicite outro link.';return;}
    const btn=$('button[type="submit"]',resetForm);btn.disabled=true;
    try{
      const {data:{session},error:sessionError}=await supabase.auth.getSession();
      if(sessionError||!session||session.user.id!==recoverySession.user.id)throw new Error('Expired recovery token');
      const {error}=await supabase.auth.updateUser({password});
      if(error)throw error;
      $('#newPassword').value='';$('#confirmPassword').value='';
      const {error:signOutError}=await supabase.auth.signOut({scope:'local'});
      if(signOutError){$('#resetError').textContent='Senha atualizada. Não foi possível encerrar a sessão; feche esta aba e entre novamente.';return;}
      recoverySession=null;clearRecoveryUrl();showLogin();
      $('#loginStatus').textContent='Senha atualizada. Entre com sua nova senha.';
    }catch(error){$('#resetError').textContent=authMessage(error);}
    finally{btn.disabled=false;}
  });
}

const canManage = () => ['owner','manager'].includes(state.member?.role);
const marketingMediaUI=createMarketingMedia({supabase,state,content,esc,canManage,audit,flash});
const isOwner = () => state.member?.role === 'owner';
const routeFromHash = () => {
  const v = location.hash.replace(/^#/,'').split('?')[0];
  return views.includes(v) ? v : 'dashboard';
};

function loading(msg='Carregando…'){ content.innerHTML = `<div class="loading">${esc(msg)}</div>`; }
function flash(msg, kind='success'){
  const el = document.createElement('div');
  el.className = `flash ${kind}`;
  el.textContent = msg;
  if(content.dataset.adminWorkspace==='true'){el.classList.add('admin-toast');el.setAttribute('role',kind==='danger'?'alert':'status');}
  content.prepend(el);
  setTimeout(()=>el.remove(), 3500);
}
function showError(error, fallback='Não foi possível concluir a operação.'){
  console.error(error);
  const msg = error?.message || fallback;
  const el = document.createElement('div');
  el.className='flash danger'; el.textContent=msg; content.prepend(el);
}

async function audit(action, entityType, entityId=null, metadata={}){
  if(!state.tenant || !state.session) return;
  await supabase.from('audit_logs').insert({tenant_id:state.tenant.id,actor_user_id:state.session.user.id,action,entity_type:entityType,entity_id:entityId,metadata});
}

const storeModule=()=>import('./store-access.js?v=20261214-25');
const storeFormat=password=>/^Loja-[0-9a-f]{18}!A7$/.test(password);
function storeMessage(err){
  if(err?.status===429)return 'Muitas tentativas. Aguarde 5 minutos antes de tentar novamente.';
  if(err?.status===401)return err.stage==='login'?'Confira o e-mail e a senha da loja.':'Sessão da loja expirada ou encerrada. Entre novamente.';
  if(err?.status===403)return 'Acesso da loja não autorizado. Consulte o proprietário.';
  if(!err?.status)return 'Não foi possível conectar ao painel da loja. Verifique a conexão e recarregue a página.';
  return 'Serviço da loja indisponível. Tente novamente mais tarde.';
}
async function bootstrapSession(){
  const {data:{session},error}=await supabase.auth.getSession();
  if(recoverySession) return;
  if(recoveryRequested && recoveryForm){
    authMode('request');
    $('#recoveryError').textContent='Se o link não abrir a tela de nova senha, solicite outro link de recuperação.';
    return;
  }
  if(!session&&!error){
    try{
      if(sessionStorage.getItem('luff-store-access-v1')&&await (await storeModule()).storeLogin(supabase))return;
    }catch(err){return showLogin(storeMessage(err));}
  }
  if(error || !session) return showLogin();
  try { await authorize(session); } catch(e){ console.error(e); await supabase.auth.signOut(); showLogin('Sua conta não possui acesso ativo ao painel LUFF.'); }
}

async function authorize(session){
  if(session.user?.app_metadata?.luff_store_only)throw Error('Use o acesso da loja.');
  state.session=session;
  const {data:tenant,error:te}=await supabase.from('tenants').select('*').eq('slug',TENANT_SLUG).single();
  if(te) throw te;
  const {data:member,error:me}=await supabase.from('members').select('*').eq('tenant_id',tenant.id).eq('user_id',session.user.id).eq('status','active').single();
  if(me || !member) throw me || new Error('Conta sem acesso.');
  state.tenant=tenant; state.member=member;
  showApp();
  await refreshIntegrationBadge();
  navigate(routeFromHash(), true);
}

function showLogin(message=''){
  content.replaceChildren();
  plannerCleanup?.();plannerCleanup=null;app.classList.remove('pa-active');
  closeAdminLabs();
  forceCloseDialog();
  closeAdminMenu(false);
  uxReset();
  marketingMediaUI.closeViewer();
  adminScrollReset();
  state.session=null; state.member=null; state.tenant=null;
  app.hidden=true; loginView.hidden=false; loginError.textContent=message;
  authMode('login');
  if($('#loginStatus')) $('#loginStatus').textContent='';
  $('#password').value=''; hidePassword($('#password'));
  if(resetForm){$('#newPassword').value='';$('#confirmPassword').value='';hidePassword($('#newPassword'));hidePassword($('#confirmPassword'));}
  if(location.hash) history.replaceState(null,'',location.pathname+location.search);
}
function showApp(){
  loginView.hidden=true; app.hidden=false;
  $('#userEmail').textContent=state.member?.email || state.session?.user?.email || '';
  $('#userRole').textContent=roleLabels[state.member?.role] || state.member?.role || '';
  $$('.owner-only').forEach(el=>el.hidden=!isOwner());
}
function navigate(view, replace=false){
  if(adminPolishEnabled&&!allowDialogNavigation())return;
  if(view==='logs' && !isOwner()) view='dashboard';
  const hash=replace&&view==='marketing'&&routeFromHash()==='marketing'?location.hash:`#${view}`;
  if(replace) history.replaceState(null,'',`${location.pathname}${location.search}${hash}`);
  else if(location.hash!==hash) history.pushState(null,'',`${location.pathname}${location.search}${hash}`);
  renderView(view);
}

loginForm.addEventListener('submit', async e=>{
  e.preventDefault(); loginError.textContent=''; if($('#loginStatus')) $('#loginStatus').textContent='';
  const btn=$('button[type="submit"]',loginForm); btn.disabled=true; btn.textContent='Entrando…';
  try{
    if(storeFormat($('#password').value)){
      try{
        await (await storeModule()).storeLogin(supabase,{email:$('#email').value.trim(),password:$('#password').value});
      }catch(err){loginError.textContent=storeMessage(err);}
      return;
    }
    const {data,error}=await supabase.auth.signInWithPassword({email:$('#email').value.trim(),password:$('#password').value});
    if(error) throw error;
    if(!data.session) throw new Error('Sessão não foi criada.');
    await authorize(data.session);
    history.replaceState(null,'',`${location.pathname}${location.search}#dashboard`);
    await renderView('dashboard');
  }catch(error){
    console.error(error);
    loginError.textContent=authMessage(error);
  }finally{ btn.disabled=false; btn.textContent='Entrar'; }
});

// Reuse the original navigation buttons and permission checks. Progressive mobile-only enhancement.
const adminMenuMedia=window.matchMedia('(max-width:760px)');
const adminMenuSidebar=$('#adminSidebar'),adminMenuToggle=$('#adminMenuToggle'),adminMenuClose=$('#adminMenuClose'),adminMenuBackdrop=$('#adminMenuBackdrop'),adminMenuMode=$('#adminMenuMode'),adminMenuMain=app.querySelector('.main');
const adminMenuStorageKey='luff-admin-menu-mode-v1';
function readAdminMenuMode(){
 const requested=new URLSearchParams(location.search).get('menu');
 if(requested==='classic'||requested==='compact')return requested;
 try{return localStorage.getItem(adminMenuStorageKey)==='classic'?'classic':'compact';}catch{return 'compact';}
}
let adminMenuPreference=readAdminMenuMode(),adminMenuOpened=false;
function adminMenuIsCompact(){return adminMenuMedia.matches&&adminMenuPreference==='compact';}
function closeAdminMenu(restoreFocus=true){
 const wasOpen=adminMenuOpened;
 adminMenuOpened=false;
 app.classList.remove('admin-menu-open');
 document.documentElement.classList.remove('admin-menu-lock');
 adminMenuBackdrop.hidden=true;
 adminMenuToggle.setAttribute('aria-expanded','false');adminMenuToggle.setAttribute('aria-label','Abrir menu');
 if(wasOpen)adminMenuMain.inert=false;
 if(adminMenuIsCompact())adminMenuSidebar.inert=true;
 else adminMenuSidebar.inert=false;
 if(wasOpen&&restoreFocus&&adminMenuIsCompact()&&!app.hidden)adminMenuToggle.focus({preventScroll:true});
}
function syncAdminMenu(){
 closeAdminMenu(false);
 const mobile=adminMenuMedia.matches,compact=adminMenuIsCompact();
 app.classList.toggle('admin-menu-compact',compact);
 adminMenuToggle.hidden=!compact;adminMenuClose.hidden=!compact;adminMenuMode.hidden=!mobile;
 adminMenuMode.textContent=compact?'Usar menu clássico':'Usar menu sanduíche';
 adminMenuSidebar.inert=compact;
}
function openAdminMenu(){
 if(!adminMenuIsCompact()||app.hidden||adminMenuOpened)return;
 adminMenuOpened=true;
 adminMenuSidebar.inert=false;adminMenuMain.inert=true;
 adminMenuBackdrop.hidden=false;
 app.classList.add('admin-menu-open');document.documentElement.classList.add('admin-menu-lock');
 adminMenuToggle.setAttribute('aria-expanded','true');adminMenuToggle.setAttribute('aria-label','Fechar menu');
 adminMenuClose.focus({preventScroll:true});
}
function setAdminMenuMode(mode){
 if(mode!=='classic'&&mode!=='compact')return;
 const offset=adminScrollOffset();
 adminMenuPreference=mode;
 try{localStorage.setItem(adminMenuStorageKey,mode);}catch{}
 try{const url=new URL(location.href);url.searchParams.delete('menu');history.replaceState(history.state,'',url.pathname+url.search+url.hash);}catch{}
 syncAdminMenu();
 if(mode==='classic'){window.scrollTo(0,0);adminMenuMode.focus({preventScroll:true});}
 else{adminScrollRestore(offset);adminMenuToggle.focus({preventScroll:true});}
}
adminMenuToggle.addEventListener('click',()=>adminMenuOpened?closeAdminMenu():openAdminMenu());
adminMenuClose.addEventListener('click',()=>closeAdminMenu());
adminMenuBackdrop.addEventListener('click',()=>closeAdminMenu());
adminMenuMode.addEventListener('click',()=>setAdminMenuMode(adminMenuIsCompact()?'classic':'compact'));
document.addEventListener('keydown',e=>{
 if(!adminMenuOpened)return;
 if(e.key==='Escape'){e.preventDefault();closeAdminMenu();return;}
 if(e.key!=='Tab')return;
 const targets=Array.from(adminMenuSidebar.querySelectorAll('button:not([disabled]),a[href],select:not([disabled])')).filter(el=>!el.hidden&&el.getClientRects().length);
 if(!targets.length)return;
 const first=targets[0],last=targets[targets.length-1],active=document.activeElement;
 if(e.shiftKey&&(active===first||!adminMenuSidebar.contains(active))){e.preventDefault();last.focus({preventScroll:true});}
 else if(!e.shiftKey&&(active===last||!adminMenuSidebar.contains(active))){e.preventDefault();first.focus({preventScroll:true});}
});
const onAdminMenuResize=()=>syncAdminMenu();
if(adminMenuMedia.addEventListener)adminMenuMedia.addEventListener('change',onAdminMenuResize);
else if(adminMenuMedia.addListener)adminMenuMedia.addListener(onAdminMenuResize);
syncAdminMenu();

$('#logoutBtn').addEventListener('click', async()=>{ if(adminPolishEnabled&&!allowDialogNavigation())return;closeAdminMenu(false); await supabase.auth.signOut(); showLogin(); });
$$('.nav-item').forEach(b=>b.addEventListener('click',()=>{closeAdminMenu();navigate(b.dataset.view);}));
window.addEventListener('popstate',()=>{if(adminPolishEnabled&&!allowDialogNavigation()){restoreDialogRoute();return;}closeAdminMenu();if(state.session)renderView(routeFromHash());});

// Optional Admin navigation enhancements. No database writes or persisted business data.
const adminUXEnabled=new URLSearchParams(location.search).get('ux')!=='classic';
const adminUXDialog=$('#adminQuickDialog'),adminUXBody=$('#adminQuickBody');
const adminUXFavoritesKey='luff-admin-favorites-v1';
const adminUXDefaults=['marketing','products','dashboard'];
let adminUXRecent=[],adminUXIndex=null,adminUXGeneration=0,adminUXMode='';
const adminUXIcons={dashboard:'⌂',planner:'▦',marketing:'◈',products:'□'};
function uxAllowed(view){return views.includes(view)&&(view!=='logs'||isOwner());}
function uxFavorites(raw){
 const values=Array.isArray(raw)?raw:adminUXDefaults;
 return [...new Set(values.filter(uxAllowed))].slice(0,5);
}
function uxReadFavorites(){
 try{return uxFavorites(JSON.parse(localStorage.getItem(adminUXFavoritesKey)||'null'));}catch{return uxFavorites(null);}
}
function uxWriteFavorites(values){
 try{localStorage.setItem(adminUXFavoritesKey,JSON.stringify(uxFavorites(values)));}catch{}
}
function uxButton(action,label,value='',className=''){
 return '<button type="button" class="'+esc(className)+'" data-ux-action="'+esc(action)+'" data-ux-value="'+esc(value)+'">'+esc(label)+'</button>';
}
function uxRoute(view,params={}){
 if(view!=='marketing')return '#'+view;
 const q=new URLSearchParams();Object.entries(params).forEach(([k,v])=>{if(v)q.set(k,v);});
 return '#marketing'+(q.size?'?'+q.toString():'');
}
function uxRouteAllowed(hash){
 if(typeof hash!=='string'||!hash.startsWith('#'))return false;
 const [view,query]=hash.slice(1).split('?');
 return uxAllowed(view)&&(!query||view==='marketing');
}
function uxRemember(hash,label){
 if(!uxRouteAllowed(hash))return;
 adminUXRecent=[{hash,label},...adminUXRecent.filter(r=>r.hash!==hash)].slice(0,8);
 uxRender();
}
function uxResumeEntry(){return adminUXRecent.find(r=>r.hash.startsWith('#marketing?')&&r.hash!==location.hash)||adminUXRecent.find(r=>r.hash!==location.hash)||null;}
function uxRender(){
 if(!adminUXEnabled)return;
 app.classList.add('admin-ux-enabled');
 const active=state.view,p=active==='marketing'?marketingParams():null;
 const resume=uxResumeEntry();
 $('#adminFavorites').hidden=false;
 $('#adminFavoriteLinks').innerHTML=uxReadFavorites().map(v=>uxButton('route',viewMeta[v][1],uxRoute(v),'admin-favorite-link')).join('');
 $('#adminResume').hidden=!resume;
 $('#adminResume').textContent=resume?'Continuar: '+resume.label:'Continuar de onde parei';
 $('#adminSearch').hidden=false;$('#adminFloating').hidden=false;$('#adminBottom').hidden=false;
 $('#adminBottom').innerHTML=[['dashboard','Início'],['planner','Planner'],['marketing','Marketing'],['products','Produtos']].map(([v,label])=>{
   const selected=p?.has('plan')&&adminLabIsEnabled('planner')?v==='planner':v==='planner'?active==='marketing'&&!!p.get('campaign')&&!p.get('item'):v==='marketing'?active==='marketing'&&(!p.get('campaign')||!!p.get('item')):active===v;
   return '<button type="button" data-ux-action="'+(v==='planner'?'planner':'route')+'" data-ux-value="'+esc(v==='planner'?'':uxRoute(v))+'" '+(selected?'aria-current="page"':'')+'><span aria-hidden="true">'+adminUXIcons[v]+'</span><small>'+label+'</small></button>';
 }).join('');
}
function uxReset(){
 adminUXGeneration++;adminUXRecent=[];adminUXIndex=null;adminUXMode='';
 if(adminUXDialog.open)adminUXDialog.close();
 adminUXBody.replaceChildren();
}
async function uxLoadIndex(){
 const tenant=state.tenant?.id,user=state.session?.user?.id;
 if(!tenant||!user)throw Error('Sessão indisponível.');
 const [campaigns,items]=await Promise.all([
  supabase.from('marketing_campaigns').select('id,name,status,starts_at,ends_at').eq('tenant_id',tenant).order('updated_at',{ascending:false}),
  supabase.from('marketing_content').select('id,title,campaign_id,scheduled_at,status').eq('tenant_id',tenant).order('scheduled_at',{ascending:true,nullsFirst:false})
 ]);
 if(state.tenant?.id!==tenant||state.session?.user?.id!==user)throw Error('Sessão alterada.');
 if(campaigns.error||items.error)throw campaigns.error||items.error;
 return {campaigns:campaigns.data||[],items:items.data||[]};
}
function uxPlannerCampaign(index,p){
 const direct=p?.get('campaign'),item=p?.get('item');
 const linked=index.items.find(i=>i.id===item)?.campaign_id;
 const recent=adminUXRecent.map(r=>new URLSearchParams(r.hash.split('?')[1]||'').get('campaign')).find(id=>index.campaigns.some(c=>c.id===id));
 return index.campaigns.find(c=>c.id===(linked||direct))||index.campaigns.find(c=>c.id===recent)||index.campaigns.find(c=>c.status==='active')||index.campaigns[0]||null;
}
async function uxGo(hash){
 if(!state.session||!uxRouteAllowed(hash))return;
 if(adminUXDialog.open)adminUXDialog.close();closeAdminMenu();
 const [view,query]=hash.slice(1).split('?');
 if(view==='marketing')await marketingNavigate(Object.fromEntries(new URLSearchParams(query||'')));
 else navigate(view);
}
function uxSearchResults(query,index){
 const q=mkNormalize(query);
 const entries=views.filter(uxAllowed).map(v=>({label:viewMeta[v][1],kind:'Módulo',hash:uxRoute(v)}));
 if(index){
  index.campaigns.forEach(c=>entries.push({label:c.name,kind:'Campanha',hash:uxRoute('marketing',{campaign:c.id,tab:'overview'})}));
  index.items.forEach(i=>entries.push({label:i.title,kind:'Conteúdo',hash:uxRoute('marketing',{campaign:i.campaign_id,item:i.id})}));
 }
 return entries.filter(e=>!q||mkNormalize(e.label+' '+e.kind).includes(q)).slice(0,30);
}
function uxRenderSearch(){
 const field=$('#adminQuickQuery'),host=$('#adminQuickResults');if(!field||!host)return;
 const entries=uxSearchResults(field.value,adminUXIndex);
 host.innerHTML=entries.length?entries.map(e=>'<button type="button" class="admin-quick-result" data-ux-action="route" data-ux-value="'+esc(e.hash)+'"><strong>'+esc(e.label)+'</strong><small>'+esc(e.kind)+'</small></button>').join(''):'<p class="subtle">Nenhum resultado.</p>';
}
async function uxOpen(mode){
 if(!adminUXEnabled||app.hidden||!state.session||!state.tenant||typeof adminUXDialog.showModal!=='function')return;
 closeAdminMenu();
 if(adminUXDialog.open)adminUXDialog.close();
 const generation=++adminUXGeneration;adminUXMode=mode;
 $('#adminQuickTitle').textContent={search:'Busca rápida',favorites:'Favoritos',actions:'Ações rápidas'}[mode];
 if(mode==='search'){
  adminUXIndex=null;
  adminUXBody.innerHTML='<label class="admin-quick-label">Buscar módulos, campanhas ou publicações<input id="adminQuickQuery" type="search" maxlength="150" placeholder="Ex.: presentes" autocomplete="off"></label><p id="adminQuickStatus" class="subtle" role="status">Carregando conteúdos autorizados…</p><div id="adminQuickResults" class="admin-quick-results"></div>';
  uxRenderSearch();
 }else if(mode==='favorites'){
  const favorites=uxReadFavorites();
  adminUXBody.innerHTML='<p class="subtle">Selecione até cinco módulos. Preferência deste navegador.</p><form id="adminFavoritesForm">'+views.filter(uxAllowed).map(v=>'<label class="admin-favorite-choice"><input type="checkbox" name="favorite" value="'+esc(v)+'" '+(favorites.includes(v)?'checked':'')+'>'+esc(viewMeta[v][1])+'</label>').join('')+'<p id="adminFavoritesError" class="error" role="alert"></p><button class="btn primary" type="submit">Salvar favoritos</button></form>';
 }else{
  adminUXBody.innerHTML='<div class="admin-quick-results">'+(canManage()?uxButton('new-content','Novo conteúdo')+uxButton('new-campaign','Nova campanha')+uxButton('import','Importar mídias'):'')+uxButton('planner','Abrir calendário')+(uxResumeEntry()?uxButton('resume','Retomar última tela'):'')+uxButton('top','Voltar ao início do conteúdo')+'</div>';
 }
 adminUXDialog.showModal();
 if(mode==='search'){
  $('#adminQuickQuery').focus({preventScroll:true});
  try{const index=await uxLoadIndex();if(generation!==adminUXGeneration||!adminUXDialog.open||adminUXMode!=='search')return;adminUXIndex=index;$('#adminQuickStatus').textContent='Até 30 resultados · somente registros acessíveis.';uxRenderSearch();}
  catch{if(generation===adminUXGeneration&&adminUXDialog.open&&adminUXMode==='search')$('#adminQuickStatus').textContent='Não foi possível carregar campanhas e conteúdos. Busca de módulos disponível.';}
 }
}
async function uxAction(action,value){
 if(!adminUXEnabled||app.hidden||!state.session)return;
 if(['search','favorites','actions'].includes(action)){await uxOpen(action);return;}
 if(action==='route'){await uxGo(value);return;}
 if(action==='resume'){const entry=uxResumeEntry();if(entry)await uxGo(entry.hash);return;}
 if(action==='top'){if(adminUXDialog.open)adminUXDialog.close();adminScrollRestore(0);return;}
 if(action==='planner'){
  if(adminLabIsEnabled('planner'))return uxGo('#marketing?plan=agenda');
  const session=adminScrollSessionKey(),hash=location.hash;
  if(adminUXDialog.open)adminUXDialog.close();
  const index=await uxLoadIndex();if(session!==adminScrollSessionKey()||hash!==location.hash)return;
  const campaign=uxPlannerCampaign(index,state.view==='marketing'?marketingParams():null);
  await uxGo(uxRoute('marketing',campaign?{campaign:campaign.id,tab:'calendar'}:{}));return;
 }
 if(!canManage()||!['new-content','new-campaign','import'].includes(action))return;
 if(adminUXDialog.open)adminUXDialog.close();
 const session=adminScrollSessionKey(),params=state.view==='marketing'?marketingParams():null;
 const campaign=params?.get('campaign')||null;
 if(action==='import'){
  await marketingNavigate({});if(session!==adminScrollSessionKey()||location.hash!=='#marketing')return;
  content.querySelector('[data-media-package]')?.scrollIntoView({block:'center'});return;
 }
 if(state.view!=='marketing'){await marketingNavigate({});if(session!==adminScrollSessionKey()||state.view!=='marketing')return;}
 if(action==='new-campaign')await openCampaign();
 else await openContent(campaign?{campaign_id:campaign}:{});
}
if(adminUXEnabled){
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-ux-action]');if(!b||b.disabled)return;
  b.disabled=true;
  try{await uxAction(b.dataset.uxAction,b.dataset.uxValue||'');}catch(error){if(state.session)flash(error.message||'Não foi possível abrir o atalho.','danger');}
  finally{b.disabled=false;}
 });
 $('#adminQuickClose').addEventListener('click',()=>adminUXDialog.close());
 adminUXDialog.addEventListener('close',()=>{if(adminUXDialog.open)return;adminUXGeneration++;adminUXMode='';adminUXIndex=null;adminUXBody.replaceChildren();});
 adminUXDialog.addEventListener('input',e=>{if(e.target.id==='adminQuickQuery')uxRenderSearch();});
 adminUXDialog.addEventListener('submit',e=>{
  if(e.target.id!=='adminFavoritesForm')return;e.preventDefault();
  const values=new FormData(e.target).getAll('favorite');
  if(values.length>5){$('#adminFavoritesError').textContent='Selecione até cinco módulos.';return;}
  uxWriteFavorites(values);adminUXDialog.close();uxRender();
 });
}

// Local appearance only. No customer or business data is saved.
const adminPolishEnabled=new URLSearchParams(location.search).get('polish')!=='classic';
const adminThemeMedia=window.matchMedia('(prefers-color-scheme: dark)');
const adminThemeKey='luff-admin-theme-v1';
const adminThemeChoice=$('#adminThemeChoice'),adminThemeControl=$('#adminThemeControl');
function validAdminTheme(value){return ['light','dark','auto'].includes(value)?value:'light';}
function readAdminTheme(){
 const requested=new URLSearchParams(location.search).get('theme');
 if(['light','dark','auto'].includes(requested))return requested;
 try{return validAdminTheme(localStorage.getItem(adminThemeKey));}catch{return 'light';}
}
let adminThemePreference=readAdminTheme();
function resolveAdminTheme(preference,systemDark){return preference==='dark'||(preference==='auto'&&systemDark)?'dark':'light';}
function applyAdminTheme(){
 const theme=adminPolishEnabled?resolveAdminTheme(adminThemePreference,adminThemeMedia.matches):'light';
 document.documentElement.dataset.adminTheme=theme;
 adminThemeChoice.value=adminThemePreference;
 adminThemeControl.hidden=!adminPolishEnabled;
}
function setAdminTheme(value){
 adminThemePreference=validAdminTheme(value);
 try{localStorage.setItem(adminThemeKey,adminThemePreference);}catch{}
 try{const url=new URL(location.href);url.searchParams.delete('theme');history.replaceState(history.state,'',url.pathname+url.search+url.hash);}catch{}
 applyAdminTheme();
}
adminThemeChoice.addEventListener('change',()=>setAdminTheme(adminThemeChoice.value));
if(adminThemeMedia.addEventListener)adminThemeMedia.addEventListener('change',applyAdminTheme);
else if(adminThemeMedia.addListener)adminThemeMedia.addListener(applyAdminTheme);
applyAdminTheme();

// LUFF Labs: local opt-in gates. Never use these flags as authorization.
const adminLabsKey='luff-admin-labs-v1';
const adminLabsSafeMode=new URLSearchParams(location.search).get('labs')==='off';
const adminLabsRegistry=Object.freeze([
 Object.freeze({id:'workspace',title:'Central de trabalho',description:'Agenda, pendências e acessos recentes na Visão geral.',available:true}),
 Object.freeze({id:'planner',title:'Planner avançado',description:'Agenda unificada, filtros salvos e novas visualizações.',available:true}),
 Object.freeze({id:'studio',title:'Estúdio de conteúdo',description:'Conferência, prévias e biblioteca de mídias.',available:false}),
 Object.freeze({id:'appExperience',title:'Experiência de aplicativo',description:'Preferências, conexão e ajustes de interface.',available:false})
]);
function normalizeAdminLabs(value,registry=adminLabsRegistry){
 const selected=value&&typeof value==='object'&&!Array.isArray(value)&&Array.isArray(value.features)?value.features:[];
 const allowed=new Set(registry.filter(f=>f.available===true).map(f=>f.id));
 return {enabled:value?.enabled===true,features:[...new Set(selected.filter(id=>allowed.has(id)))]};
}
function readAdminLabs(){
 try{return normalizeAdminLabs(JSON.parse(localStorage.getItem(adminLabsKey)||'null'));}catch{return normalizeAdminLabs(null);}
}
let adminLabsSettings=readAdminLabs();
function adminLabIsEnabled(id){
 return !adminLabsSafeMode&&adminLabsSettings.enabled===true&&adminLabsRegistry.some(f=>f.id===id&&f.available===true)&&adminLabsSettings.features.includes(id);
}
function adminLabsPersist(value){
 const normalized=normalizeAdminLabs(value);
 try{localStorage.setItem(adminLabsKey,JSON.stringify(normalized));return true;}catch{return false;}
}
const adminLabsDialog=$('#adminLabsDialog'),adminLabsMaster=$('#adminLabsMaster'),adminLabsFeatures=$('#adminLabsFeatures'),adminLabsMessage=$('#adminLabsMessage');
function refreshAdminLabsEntry(){
 $('#adminLabsEntry').hidden=false;
 const release=app.dataset.adminRelease||'não identificada';
 $('#adminReleaseLabel').textContent=release;
 $('#adminLabsBadge').textContent=adminLabsSafeMode?'Modo de segurança':adminLabsSettings.enabled?'Experimentos permitidos':'Modo estável';
}
function refreshAdminLabsControls(){
 const blocked=adminLabsSafeMode||!adminLabsMaster.checked;
 adminLabsFeatures.querySelectorAll('input[data-lab-feature]').forEach(input=>{input.disabled=blocked;});
}
function openAdminLabs(){
 if(app.hidden||!state.session||!state.tenant||adminLabsDialog.open||dialog.open||adminUXDialog.open)return;
 if(typeof adminLabsDialog.showModal!=='function')return;
 closeAdminMenu();
 refreshAdminLabsEntry();
 $('#adminLabsVersion').textContent='Versão atual: '+(app.dataset.adminRelease||'não identificada')+' · Base estável: 20261213-19';
 $('#adminLabsSafe').hidden=!adminLabsSafeMode;
 adminLabsMaster.checked=!adminLabsSafeMode&&adminLabsSettings.enabled;
 adminLabsMaster.disabled=adminLabsSafeMode;
 adminLabsFeatures.innerHTML=adminLabsRegistry.map(f=>'<div class="admin-labs-feature">'+(f.available?'<label><input type="checkbox" data-lab-feature="'+esc(f.id)+'" '+(adminLabsSettings.features.includes(f.id)?'checked':'')+'><strong>'+esc(f.title)+'</strong></label>':'<div class="admin-labs-feature-head"><strong>'+esc(f.title)+'</strong><small>Em planejamento</small></div>')+'<p>'+esc(f.description)+'</p></div>').join('');
 adminLabsMessage.textContent=adminLabsSafeMode?'O modo de segurança prevalece sobre preferências salvas.':adminLabsRegistry.some(f=>f.available)?'Escolha os recursos disponibilizados e salve para aplicar.':'Ainda não há experimentos liberados nesta versão. Permitir experimentos não ativa recursos em planejamento.';
 $('#adminLabsApply').disabled=adminLabsSafeMode;
 $('#adminLabsReset').disabled=adminLabsSafeMode;
 refreshAdminLabsControls();
 adminLabsDialog.showModal();
 $('#adminLabsClose').focus({preventScroll:true});
}
function closeAdminLabs(){if(adminLabsDialog.open)adminLabsDialog.close();}
function applyAdminLabs(reset=false){
 if(adminLabsSafeMode||!adminLabsDialog.open||app.hidden||!state.session)return;
 const selected=Array.from(adminLabsFeatures.querySelectorAll('input[data-lab-feature]:checked'),el=>el.dataset.labFeature);
 const next=normalizeAdminLabs(reset?null:{enabled:adminLabsMaster.checked,features:selected});
 if(!adminLabsPersist(next)){adminLabsMessage.textContent='Não foi possível salvar as preferências neste navegador. Nada foi alterado; use ?labs=off para desativar os experimentos nesta página.';return;}
 // Reload the current authorized route to apply future gates from a consistent initial state.
 adminLabsSettings=next;refreshAdminLabsEntry();closeAdminLabs();location.reload();
}
$('#adminLabsOpen').addEventListener('click',openAdminLabs);
$('#adminLabsClose').addEventListener('click',closeAdminLabs);
adminLabsMaster.addEventListener('change',refreshAdminLabsControls);
$('#adminLabsApply').addEventListener('click',()=>applyAdminLabs());
$('#adminLabsReset').addEventListener('click',()=>applyAdminLabs(true));
window.addEventListener('popstate',closeAdminLabs);
refreshAdminLabsEntry();

const adminScrollPositions=new Map();
let adminScrollRendered=null,adminScrollPending=null,adminScrollSession='';
function adminScrollKey(view,p){
 if(view!=='marketing')return 'module:'+view;
 if(p.has('plan')&&adminLabIsEnabled('planner'))return 'marketing:plan:'+p.toString();
 return p.get('item')?'marketing:item:'+p.get('item'):p.get('campaign')?'marketing:campaign:'+p.get('campaign')+':'+(p.get('tab')||'overview'):'marketing:home';
}
function adminScrollTopbar(){const el=document.querySelector('.topbar');return el&&getComputedStyle(el).position==='sticky'?el.getBoundingClientRect().height:0;}
function adminScrollOffset(){return Math.max(0,adminScrollTopbar()-content.getBoundingClientRect().top);}
function adminScrollRestore(offset){
 const top=window.scrollY+content.getBoundingClientRect().top-adminScrollTopbar()+Math.max(0,Number(offset)||0);
 window.scrollTo(window.scrollX,Math.max(0,top));
}
function adminScrollRemember(key,snapshot){
 if(!key)return;
 adminScrollPositions.delete(key);adminScrollPositions.set(key,snapshot);
 if(adminScrollPositions.size>80)adminScrollPositions.delete(adminScrollPositions.keys().next().value);
}
function adminScrollCapture(){
 return {folds:Array.from(content.querySelectorAll('.pa details[data-fold]:not([open])'),d=>d.dataset.fold),offset:adminScrollOffset(),media:adminScrollRendered?.startsWith('marketing:')?marketingMediaUI.captureView():null,
   filters:Array.from(content.querySelectorAll('[data-filter-input]'),el=>el.value),
   tables:Array.from(content.querySelectorAll('.table-wrap'),el=>el.scrollLeft)};
}
function adminScrollRestoreControls(saved){
 content.querySelectorAll('.pa details[data-fold]').forEach(d=>{if(saved.folds?.includes(d.dataset.fold))d.open=false;});
 content.querySelectorAll('[data-filter-input]').forEach((input,i)=>{
   if(typeof saved.filters?.[i]==='string'){input.value=saved.filters[i];input.dispatchEvent(new Event('input',{bubbles:true}));}
 });
 content.querySelectorAll('.table-wrap').forEach((el,i)=>{if(Number.isFinite(saved.tables?.[i]))el.scrollLeft=saved.tables[i];});
}
function adminScrollSessionKey(){return String(state.tenant?.id||'')+':'+String(state.session?.user?.id||'');}
function adminScrollReset(){
 adminScrollPending=null;adminScrollRendered=null;adminScrollPositions.clear();adminScrollSession='';
 delete content.dataset.adminWorkspace;content.style.minHeight='';content.inert=false;content.removeAttribute('aria-busy');
}
function adminScrollBegin(view){
 const session=adminScrollSessionKey();
 if(session!==adminScrollSession){adminScrollReset();adminScrollSession=session;}
 const key=adminScrollKey(view,view==='marketing'?marketingParams():null);
 if(adminScrollRendered&&!adminScrollPending)adminScrollRemember(adminScrollRendered,adminScrollCapture());
 const saved=adminScrollPositions.get(key)||{offset:0,media:null,filters:[],tables:[]};
 const request={key,view,saved,session,hash:location.hash,hadRendered:!!adminScrollRendered};
 adminScrollPending=request;
 content.dataset.adminWorkspace='true';
 // Preserve document height and prevent actions against stale markup while loading.
 content.style.minHeight=Math.max(content.offsetHeight,window.innerHeight)+'px';
 content.setAttribute('aria-busy','true');content.inert=true;
 return request;
}
function adminScrollCurrent(request){
 return !!request&&adminScrollPending===request&&state.view===request.view&&location.hash===request.hash&&request.session===adminScrollSessionKey()&&!!state.session&&!!state.tenant;
}
function adminScrollFinish(request){
 if(!adminScrollCurrent(request))return;
 adminScrollRendered=request.key;adminScrollPending=null;
 adminScrollRestoreControls(request.saved);
 content.style.minHeight='';content.inert=false;content.removeAttribute('aria-busy');
 adminScrollRestore(request.saved.offset);
 if(request.jump)document.getElementById(request.jump)?.scrollIntoView({block:'start'});
 if(adminUXEnabled){
  const heading=content.querySelector('.mk-section .panel-head h2,.mk-hero h2');
  const label=request.view==='marketing'&&adminLabIsEnabled('planner')&&marketingParams().has('plan')&&!marketingParams().has('item')?'Planner avançado':request.view==='marketing'&&marketingParams().get('item')&&heading?heading.textContent:request.view==='marketing'&&marketingParams().get('campaign')&&heading?heading.textContent+' · '+(marketingParams().get('tab')||'Visão geral'):viewMeta[request.view][1];
  uxRemember(request.hash||uxRoute(request.view),label);
 }
}

let plannerCleanup=null;
async function renderView(view){
 if(view==='logs'&&!isOwner())view='dashboard';
 const advanced=view==='marketing'&&adminLabIsEnabled('planner')&&marketingParams().has('plan');
 const request=adminScrollBegin(view);
 app.classList.toggle('pa-active',advanced);
 plannerCleanup?.();plannerCleanup=null;
 marketingMediaUI.closeViewer();
 state.view=view;
 $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
 const [eyebrow,title]=viewMeta[view]||['LUFF Digital','Painel'];
 $('#sectionEyebrow').textContent=eyebrow;$('#sectionTitle').textContent=advanced?'Planner':title;
 if(!request.hadRendered)loading();
 try{
  const renderers={dashboard:renderDashboard,taxonomy:renderTaxonomy,products:renderProducts,brands:renderBrands,attributes:renderAttributes,collections:renderCollections,looks:renderLooks,site:renderSite,marketing:renderMarketing,clients:renderClients,indicators:renderIndicators,integrations:renderIntegrations,team:renderTeam,logs:renderLogs};
  await renderers[view](request);
  if(view==="marketing"&&!advanced&&isOwner()&&adminScrollCurrent(request)){
   const tasks=document.createElement("button");tasks.className="btn";tasks.textContent="Loja · Tarefas e envios";
   tasks.onclick=async()=>{try{await (await storeModule()).ownerDesk(supabase);}catch(e){showError(e);}};content.prepend(tasks);
  }
 }catch(error){if(adminScrollCurrent(request)){content.innerHTML='<div class="empty">Não foi possível carregar esta área.</div>';showError(error);}}
 finally{adminScrollFinish(request);}
}

async function refreshIntegrationBadge(){
  const {data}=await supabase.from('integration_connections').select('provider,status,last_synced_at').eq('tenant_id',state.tenant.id).eq('provider','velo').maybeSingle();
  const b=$('#syncBadge');
  if(!data||data.status==='not_configured'){b.className='status neutral';b.textContent='Velo não configurado';return;}
  b.className=`status ${data.status==='active'?'success':data.status==='error'?'danger':'warning'}`; b.textContent=`Velo · ${statusLabels[data.status]||data.status}`;
}

async function count(table, fn=q=>q){ let q=supabase.from(table).select('id',{count:'exact',head:true}).eq('tenant_id',state.tenant.id); q=fn(q); const {count,error}=await q; if(error)throw error; return count||0; }
function metric(label,value,small){return `<div class="metric"><span>${esc(label)}</span><strong>${typeof value==='number'?value.toLocaleString('pt-BR'):esc(value)}</strong><small>${esc(small)}</small></div>`;}

async function renderDashboard(request){
  const [products,categories,collections,looks,campaigns,clients,banners,published]=await Promise.all([count('products'),count('catalog_categories'),count('collections'),count('looks'),count('marketing_campaigns'),count('customers'),count('site_banners'),count('products',q=>q.eq('published',true))]);
  if(!adminScrollCurrent(request))return;
  const {data:sales}=await supabase.from('sales_daily').select('*').eq('tenant_id',state.tenant.id).order('sale_date',{ascending:false}).limit(1);
  if(!adminScrollCurrent(request))return;
  const latest=sales?.[0];
  content.innerHTML=`<section class="hero-card"><div><span class="eyebrow">LUFF Store</span><h2>Operação digital</h2><p>Catálogo, site, marketing, clientes, equipe e integração em uma única operação.</p></div><span class="badge gold">v0.3 · Operacional</span></section>
  <div class="metric-grid">${metric('Produtos',products,`${published} publicados`)}${metric('Categorias',categories,'Taxonomia LUFF')}${metric('Clientes',clients,'CRM interno')}${metric('Campanhas',campaigns,'Marketing')}</div>
  <div class="split"><section class="panel"><div class="panel-head"><div><h2>Prontidão</h2><p>Estado atual dos módulos.</p></div></div><div class="mini-list"><div class="mini-item"><span>Taxonomia</span><span class="badge green">Ativa</span></div><div class="mini-item"><span>Banners</span><strong>${banners}</strong></div><div class="mini-item"><span>Coleções</span><strong>${collections}</strong></div><div class="mini-item"><span>Looks</span><strong>${looks}</strong></div><div class="mini-item"><span>RLS e permissões</span><span class="badge green">Ativas</span></div></div></section>
  <section class="panel"><div class="panel-head"><div><h2>Indicador mais recente</h2><p>Será alimentado pelo Velo.</p></div></div>${latest?`<div class="mini-list"><div class="mini-item"><span>Data</span><strong>${dateBR(latest.sale_date)}</strong></div><div class="mini-item"><span>Venda líquida</span><strong>${money(latest.net_sales)}</strong></div><div class="mini-item"><span>Pedidos</span><strong>${latest.orders_count}</strong></div></div>`:'<div class="empty compact">Sem dados de vendas ainda. A estrutura já está pronta para a sincronização do Velo.</div>'}</section></div>`;
  if(adminLabIsEnabled('workspace')){
    try{await renderWorkspace(request);}
    catch{
      if(adminScrollCurrent(request))content.insertAdjacentHTML('afterbegin','<p role="status">Central de trabalho indisponível. A visão geral continua disponível.</p>');
    }
  }
}

// LUFF Labs 4.2 · read-only overview. Keep all data scoped to this render.
async function workspaceRows(table,fields,tenant,filter){
  try{
    const {data,error,count}=await filter(supabase.from(table).select(fields,{count:'exact'}).eq('tenant_id',tenant)).order('id');
    // A capped result cannot establish absence of an attachment.
    return !error && Array.isArray(data) && data.length===count ? data : null;
  }catch{return null;}
}

async function renderWorkspace(request){
  const tenant=state.tenant.id;
  const [items,media]=await Promise.all([
    workspaceRows('marketing_content','id,title,campaign_id,scheduled_at,status,content_type,media_url',tenant,
      q=>q.in('status',['idea','planned','production','ready','scheduled'])),
    workspaceRows('marketing_media','content_id,category',tenant,q=>q.eq('category','final'))
  ]);
  if(!adminScrollCurrent(request)||!adminLabIsEnabled('workspace'))return;
  const now=new Date(),today=mkDay(now),end=mkShift(today,7);
  const date=now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',timeZone:'America/Sao_Paulo'});
  const finals=new Set(media?.map(m=>m.content_id));
  const rows=(items||[]).map(item=>({item,when:marketingLocal(item.scheduled_at)}))
    .sort((a,b)=>(a.when||'9999').localeCompare(b.when||'9999','pt-BR',{ignorePunctuation:false}));
  const groups={today:[],pending:[],review:[],next:[]};
  const link=(hash,title,detail='')=>`<a href="${esc(hash)}"><strong>${esc(title)}</strong>${detail?'<small>'+esc(detail)+'</small>':''}</a>`;
  for(const {item:i,when} of rows){
    const day=when.slice(0,10);
    const stamp=day?day.slice(8)+'/'+day.slice(5,7)+' · '+when.slice(11):'Sem data';
    const reasons=[];
    if(day&&day<today)reasons.push('Data vencida');
    if(media&&['post','story','reel'].includes(i.content_type)&&['production','ready','scheduled'].includes(i.status)&&!finals.has(i.id)&&!i.media_url?.trim())reasons.push('Sem arte final ou link');
    const row=link(uxRoute('marketing',{campaign:i.campaign_id,item:i.id}),i.title||'Sem título',stamp+' · '+statusLabels[i.status]);
    if(day===today)groups.today.push(row);
    if(day>today&&day<=end)groups.next.push(row);
    if(reasons.length)groups.pending.push(row.replace('</a>','<small class="work-alert">'+reasons.join(' · ')+'</small></a>'));
    if(i.status==='ready')groups.review.push(row);
  }
  const recent=adminUXRecent.filter(r=>r.hash!=='#dashboard'&&uxRouteAllowed(r.hash)).slice(0,3).map(r=>link(r.hash,r.label));
  const actions=['marketing','products','collections','site'].filter(uxAllowed).map(v=>link(uxRoute(v),viewMeta[v][1]));
  function card(title,entries,empty,note='',known=true){
    const destinations={'Hoje':{plan:'day',only:'active'},'Pendências':{plan:'agenda',issue:'pending'},'Aguardando aprovação':{plan:'agenda',status:'ready'},'Próximos 7 dias':{plan:'agenda',period:'next',only:'active'}};
    if(adminLabIsEnabled('planner')&&destinations[title])title=link(uxRoute('marketing',destinations[title]),title+' ›');
    return `<section><h3>${title}${known?'<span>'+entries.length+'</span>':''}</h3>
      ${note?'<p>'+note+'</p>':''}
      ${!known?'<p>Dados indisponíveis.</p>':entries.length?entries.slice(0,3).join(''):'<p>'+empty+'</p>'}
      ${known&&entries.length>3?'<details><summary>Ver mais ('+(entries.length-3)+')</summary>'+entries.slice(3).join('')+'</details>':''}</section>`;
  }
  const root=document.createElement('section');
  root.className='work-hub';
  root.setAttribute('aria-label','Central de trabalho');
  root.innerHTML=`<header><span>LUFF LABS · ${esc(date)}</span><h2>Central de trabalho</h2><p>Agenda do Marketing · Horário de Brasília</p></header>
    <nav aria-label="Ações rápidas"><strong>Ações rápidas</strong>${actions.join('')}</nav>
    ${!items?'<p role="status">Agenda indisponível ou incompleta. Consulte o Marketing.</p>':!media?'<p role="status">Mídias indisponíveis ou incompletas. Apenas atrasos podem ser verificados.</p>':''}
    <div class="work-grid">
    ${card('Hoje',groups.today,'Nenhum conteúdo em aberto para hoje.','',!!items)}
    ${card('Pendências',groups.pending,media?'Nenhuma pendência identificada.':'Nenhum atraso identificado.',media?'Datas vencidas e peças visuais sem arte final ou link, a partir da produção.':'Verificação de mídias indisponível.',!!items)}
    ${card('Aguardando aprovação',groups.review,'Nenhum conteúdo pronto para revisar.','Sugestões pelo status “Pronto”. O Planner não registra aprovação formal.',!!items)}
    ${card('Próximos 7 dias',groups.next,'Nenhum conteúdo previsto.','',!!items)}
    </div>
    ${card('Continuar de onde parei',recent,adminUXEnabled?'Os últimos acessos desta sessão aparecerão aqui.':'Histórico indisponível no modo clássico.')}
  `;
  root.addEventListener('click',e=>{
    const a=e.target.closest('a');
    if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
    e.preventDefault();
    if(adminLabIsEnabled('workspace')&&state.view==='dashboard'&&state.tenant?.id===tenant)uxGo(a.hash);
  });
  content.prepend(root);
}


async function loadTaxonomy(request){
  const [{data:f,error:fe},{data:c,error:ce}]=await Promise.all([supabase.from('catalog_families').select('*').eq('tenant_id',state.tenant.id).order('sort_order'),supabase.from('catalog_categories').select('*').eq('tenant_id',state.tenant.id).order('sort_order')]); if(!adminScrollCurrent(request))return;if(fe)throw fe;if(ce)throw ce;state.families=f||[];state.categories=c||[];
}
function categoryTreeRow(c){ const kids=state.categories.filter(x=>x.parent_id===c.id); return `<div class="tree-row"><div class="tree-name"><strong>${esc(c.name)}</strong><div class="subtle">/${esc(c.slug)}</div></div><span class="subtle">${c.show_on_site?'No site':'Interna'}</span>${canManage()?`<button class="btn small secondary" data-action="edit-category" data-id="${c.id}">Editar</button>`:''}</div>${kids.map(k=>`<div class="tree-row child"><div class="tree-name">${esc(k.name)}<div class="subtle">/${esc(k.slug)}</div></div><span class="subtle">Subcategoria</span>${canManage()?`<button class="btn small secondary" data-action="edit-category" data-id="${k.id}">Editar</button>`:''}</div>`).join('')}`; }
async function renderTaxonomy(request){ await loadTaxonomy(request);if(!adminScrollCurrent(request))return; const actions=canManage()?'<button class="btn primary" data-action="new-category">Nova categoria</button><button class="btn secondary" data-action="new-family">Nova família</button>':''; content.innerHTML=`<section class="panel"><div class="panel-head"><div><h2>Central de taxonomia</h2><p>Família → Categoria → Subcategoria.</p></div><div class="toolbar">${actions}</div></div><div class="tree">${state.families.map(f=>{const top=state.categories.filter(c=>c.family_id===f.id&&!c.parent_id);return `<div class="tree-family"><div class="tree-family-head"><div><strong>${esc(f.name)}</strong> <span class="badge ${f.is_active?'green':''}">${f.is_active?'Ativa':'Inativa'}</span><div class="subtle">${top.length} categorias principais</div></div>${canManage()?`<button class="btn small secondary" data-action="edit-family" data-id="${f.id}">Editar</button>`:''}</div><div class="tree-rows">${top.map(categoryTreeRow).join('')||'<div class="empty compact">Sem categorias.</div>'}</div></div>`}).join('')}</div></section>`; }

async function renderProducts(request){
  const [{data:p,error},{data:c},{data:b}]=await Promise.all([supabase.from('products').select('*').eq('tenant_id',state.tenant.id).order('updated_at',{ascending:false}).limit(500),supabase.from('catalog_categories').select('id,name').eq('tenant_id',state.tenant.id),supabase.from('brands').select('id,name').eq('tenant_id',state.tenant.id)]); if(!adminScrollCurrent(request))return;if(error)throw error; state.products=p||[]; state.categories=c||[]; state.brands=b||[];
  const cm=Object.fromEntries(state.categories.map(x=>[x.id,x.name])), bm=Object.fromEntries(state.brands.map(x=>[x.id,x.name]));
  const rows=state.products.map(x=>`<tr data-filter-row="${esc(`${x.name} ${x.commercial_name||''} ${x.sku_base||''}`.toLowerCase())}"><td><strong>${esc(x.commercial_name||x.name)}</strong><div class="subtle">${esc(x.sku_base||x.external_reference||'Sem SKU')}</div></td><td>${esc(cm[x.category_id]||'—')}</td><td>${esc(bm[x.brand_id]||'—')}</td><td>${money(x.price)}</td><td><span class="badge ${x.published?'green':''}">${x.published?'Publicado':statusLabels[x.status]||x.status}</span></td><td>${canManage()?`<button class="btn small secondary" data-action="edit-product" data-id="${x.id}">Editar digital</button>`:''}</td></tr>`).join('');
  content.innerHTML=`<div class="callout"><strong>Regra:</strong> preço, estoque, SKU e variações serão sincronizados pelo Velo. O painel edita somente a camada digital e editorial.</div><section class="panel"><div class="panel-head"><div><h2>Produtos</h2><p>Catálogo canônico da LUFF.</p></div><input class="search" data-filter-input placeholder="Buscar produto…"></div>${rows?`<div class="table-wrap"><table><thead><tr><th>Produto</th><th>Categoria</th><th>Marca</th><th>Preço</th><th>Status</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="empty">Nenhum produto sincronizado ainda. A tela ficará ativa automaticamente quando o Velo for conectado.</div>'}</section>`;
}

async function renderBrands(request){ const {data,error}=await supabase.from('brands').select('*').eq('tenant_id',state.tenant.id).order('name');if(!adminScrollCurrent(request))return;if(error)throw error;state.brands=data||[];const rows=state.brands.map(x=>`<tr><td><strong>${esc(x.name)}</strong><div class="subtle">/${esc(x.slug)}</div></td><td>${x.is_active?'Ativa':'Inativa'}</td><td>${canManage()?`<button class="btn small secondary" data-action="edit-brand" data-id="${x.id}">Editar</button>`:''}</td></tr>`).join('');content.innerHTML=`<section class="panel"><div class="panel-head"><div><h2>Marcas</h2><p>Marcas permanecem separadas da taxonomia.</p></div>${canManage()?'<button class="btn primary" data-action="new-brand">Nova marca</button>':''}</div>${rows?`<div class="table-wrap"><table><thead><tr><th>Marca</th><th>Status</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="empty">Nenhuma marca cadastrada.</div>'}</section>`; }

async function renderAttributes(request){ const [{data:a,error},{data:v}]=await Promise.all([supabase.from('attributes').select('*').eq('tenant_id',state.tenant.id).order('sort_order'),supabase.from('attribute_values').select('*').eq('tenant_id',state.tenant.id).order('sort_order')]);if(!adminScrollCurrent(request))return;if(error)throw error;state.attributes=a||[];state.attributeValues=v||[];content.innerHTML=`<section class="panel"><div class="panel-head"><div><h2>Atributos de moda</h2><p>Cor, tamanho, modelagem, material e ocasião.</p></div></div><div class="planned-grid">${state.attributes.map(x=>{const vals=state.attributeValues.filter(v=>v.attribute_id===x.id);return `<div class="planned-card"><span class="kicker">${x.is_variant?'Variação':'Editorial'}</span><h3>${esc(x.name)}</h3><p>${vals.slice(0,12).map(v=>esc(v.label)).join(' · ')||'Sem valores'}</p></div>`}).join('')}</div></section>`; }

async function renderCollections(request){ const {data,error}=await supabase.from('collections').select('*').eq('tenant_id',state.tenant.id).order('updated_at',{ascending:false});if(!adminScrollCurrent(request))return;if(error)throw error;state.collections=data||[];const rows=state.collections.map(x=>`<tr><td><strong>${esc(x.name)}</strong><div class="subtle">/${esc(x.slug)}</div></td><td>${statusLabels[x.status]||x.status}</td><td>${x.show_on_site?'Sim':'Não'}</td><td>${canManage()?`<div class="row-actions"><button class="btn small secondary" data-action="edit-collection" data-id="${x.id}">Editar</button><button class="btn small secondary" data-action="collection-items" data-id="${x.id}">Produtos</button></div>`:''}</td></tr>`).join('');content.innerHTML=`<section class="panel"><div class="panel-head"><div><h2>Coleções</h2><p>Curadorias independentes das categorias.</p></div>${canManage()?'<button class="btn primary" data-action="new-collection">Nova coleção</button>':''}</div>${rows?`<div class="table-wrap"><table><thead><tr><th>Coleção</th><th>Status</th><th>No site</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="empty">Nenhuma coleção cadastrada.</div>'}</section>`; }

async function renderLooks(request){ const {data,error}=await supabase.from('looks').select('*').eq('tenant_id',state.tenant.id).order('updated_at',{ascending:false});if(!adminScrollCurrent(request))return;if(error)throw error;state.looks=data||[];const rows=state.looks.map(x=>`<tr><td><strong>${esc(x.name)}</strong><div class="subtle">${esc(x.occasion||'Sem ocasião')}</div></td><td>${statusLabels[x.status]||x.status}</td><td>${x.published?'Sim':'Não'}</td><td>${canManage()?`<div class="row-actions"><button class="btn small secondary" data-action="edit-look" data-id="${x.id}">Editar</button><button class="btn small secondary" data-action="look-items" data-id="${x.id}">Produtos</button></div>`:''}</td></tr>`).join('');content.innerHTML=`<section class="panel"><div class="panel-head"><div><h2>Looks</h2><p>Combinações comerciais reutilizáveis no site e atendimento.</p></div>${canManage()?'<button class="btn primary" data-action="new-look">Novo look</button>':''}</div>${rows?`<div class="table-wrap"><table><thead><tr><th>Look</th><th>Status</th><th>Publicado</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="empty">Nenhum look cadastrado.</div>'}</section>`; }

async function renderSite(request){
  const [{data:settings,error},{data:banners},{data:sections}]=await Promise.all([supabase.from('site_settings').select('*').eq('tenant_id',state.tenant.id).maybeSingle(),supabase.from('site_banners').select('*').eq('tenant_id',state.tenant.id).order('sort_order'),supabase.from('site_sections').select('*').eq('tenant_id',state.tenant.id).order('sort_order')]);if(!adminScrollCurrent(request))return;if(error)throw error;
  content.innerHTML=`<div class="split"><section class="panel"><div class="panel-head"><div><h2>Configurações do site</h2><p>Identidade, contato e SEO.</p></div>${canManage()?'<button class="btn primary" data-action="edit-site-settings">Editar</button>':''}</div><div class="mini-list"><div class="mini-item"><span>Marca</span><strong>${esc(settings?.brand_name||'LUFF Store')}</strong></div><div class="mini-item"><span>Slogan</span><strong>${esc(settings?.slogan||'—')}</strong></div><div class="mini-item"><span>WhatsApp</span><strong>${esc(settings?.whatsapp||'—')}</strong></div><div class="mini-item"><span>Instagram</span><strong>${esc(settings?.instagram||'—')}</strong></div><div class="mini-item"><span>Publicação</span><span class="badge ${settings?.is_published?'green':''}">${settings?.is_published?'Publicada':'Rascunho'}</span></div></div></section>
  <section class="panel"><div class="panel-head"><div><h2>Seções da Home</h2><p>Ordem editorial.</p></div></div><div class="mini-list">${(sections||[]).map(s=>`<div class="mini-item"><span>${esc(s.title)}</span><span class="badge ${s.is_active?'green':''}">${s.is_active?'Ativa':'Inativa'}</span></div>`).join('')}</div></section></div>
  <section class="panel"><div class="panel-head"><div><h2>Banners</h2><p>Campanhas e destaques visuais da Home.</p></div>${canManage()?'<button class="btn primary" data-action="new-banner">Novo banner</button>':''}</div>${(banners||[]).length?`<div class="table-wrap"><table><thead><tr><th>Título</th><th>CTA</th><th>Ordem</th><th>Status</th><th></th></tr></thead><tbody>${banners.map(b=>`<tr><td><strong>${esc(b.title)}</strong><div class="subtle">${esc(b.subtitle||'')}</div></td><td>${esc(b.cta_label||'—')}</td><td>${b.sort_order}</td><td>${b.is_active?'Ativo':'Inativo'}</td><td>${canManage()?`<button class="btn small secondary" data-action="edit-banner" data-id="${b.id}">Editar</button>`:''}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Nenhum banner cadastrado.</div>'}</section>`;
}

function marketingLocal(value){
  if(!value)return '';
  const d=new Date(value);
  if(Number.isNaN(d.getTime()))return '';
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(p=>[p.type,p.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function marketingTimestamp(value,original){
  if(!value)return null;
  if(original&&marketingLocal(original)===value)return original;
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw new Error('Data ou horário inválido.');
  const target=Date.parse(value+':00Z');
  if(!Number.isFinite(target))throw new Error('Data ou horário inválido.');
  let instant=target;
  for(let i=0;i<4;i++){
    const local=marketingLocal(new Date(instant));
    if(local===value)return new Date(instant).toISOString();
    instant+=target-Date.parse(local+':00Z');
  }
  throw new Error('Horário inválido no fuso de Brasília.');
}

function marketingDate(value,withTime=false){
  const d=marketingLocal(value);
  return d?`${d.slice(8,10)}/${d.slice(5,7)}/${d.slice(0,4)}${withTime?' às '+d.slice(11):''}`:'—';
}

function marketingParams(){
  return new URLSearchParams(location.hash.split('?')[1]||'');
}

function marketingNavigate(params){
  if(adminPolishEnabled&&!allowDialogNavigation())return;
  const q=new URLSearchParams();
  Object.entries(params).forEach(([k,v])=>{if(v)q.set(k,v);});
  const hash='#marketing'+(q.size?'?'+q.toString():'');
  if(location.hash!==hash)history.pushState(null,'',location.pathname+location.search+hash);
  return renderView('marketing');
}

function marketingStats(items){
  const counts=Object.create(null);
  items.forEach(i=>{counts[i.status]=(counts[i.status]||0)+1;});
  return {counts,total:items.length,published:counts.published||0,progress:items.length?Math.round((counts.published||0)/items.length*100):0};
}

function marketingBadge(status){
  const cls=['active','published','completed'].includes(status)?'green':['production','ready','scheduled','planned'].includes(status)?'gold':'';
  return `<span class="badge ${cls}">${esc(status==='production'?'Em produção':statusLabels[status]||status||'Sem status')}</span>`;
}

function marketingButton(action,id,label,style='secondary'){
  return `<button type="button" class="btn small ${style}" data-action="${esc(action)}" data-id="${esc(id||'')}">${esc(label)}</button>`;
}

function mkBrand(i){const t=String(i.title||''),l=/\bluff\b/i.test(t),g=/ch[aã]o\s+de\s+giz/i.test(t);return l&&g?'joint':l?'luff':g?'giz':'unknown';}

function mkBrandLabel(i){return {luff:'LUFF STORE',giz:'Chão de Giz',joint:'Conjunto',unknown:'Marca não identificada'}[mkBrand(i)];}

function mkNormalize(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();}

function mkFiltered(items,p,names=new Map()){const q=mkNormalize(p.get('q')),b=p.get('brand'),f=p.get('format'),s=p.get('status');return items.filter(i=>(!b||mkBrand(i)===b)&&(!f||i.content_type===f)&&(!s||i.status===s)&&(!q||mkNormalize([i.title,i.caption,names.get(i.campaign_id),i.channel,i.content_type,mkBrandLabel(i),statusLabels[i.status]].join(' ')).includes(q)));}

function mkFilters(p,total,shown){const select=(name,label,opts)=>`<label>${esc(label)}<select name="${name}"><option value="">Todos</option>${opts.map(([v,l])=>`<option value="${esc(v)}" ${p.get(name)===v?'selected':''}>${esc(l)}</option>`).join('')}</select></label>`;return `<form class="mk-filters" data-mk-filters><div class="mk-filter-grid"><label>Buscar<input type="search" name="q" value="${esc(p.get('q')||'')}" placeholder="Título, legenda, campanha…" maxlength="150"></label>${select('brand','Marca',[['luff','LUFF STORE'],['giz','Chão de Giz'],['joint','Conjunto'],['unknown','Não identificada']])}${select('format','Formato',[['post','Post'],['reel','Reel'],['story','Story'],['email','E-mail'],['whatsapp','WhatsApp'],['other','Outro']])}${select('status','Status',['idea','planned','production','ready','scheduled','published','archived'].map(s=>[s,statusLabels[s]||s]))}</div><div class="mk-filter-foot"><span class="subtle">${shown} de ${total} conteúdos · marca identificada somente por título explícito</span><div class="row-actions"><button type="submit" class="btn small primary">Filtrar</button>${marketingButton('mk-clear','','Limpar')}</div></div></form>`;}

function mkRoute(patch){return marketingNavigate({...Object.fromEntries(marketingParams()),...patch});}

function mkDay(v){return marketingLocal(v).slice(0,10);}

function mkValidDay(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return false;const t=Date.parse(v+'T12:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v;}

function mkShift(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}

function mkAgenda(items,names){const today=mkDay(new Date()),pending=items.filter(i=>!['published','archived'].includes(i.status));const current=pending.filter(i=>mkDay(i.scheduled_at)===today),previous=pending.filter(i=>i.scheduled_at&&mkDay(i.scheduled_at)<today),next=pending.filter(i=>i.scheduled_at&&mkDay(i.scheduled_at)>today).slice(0,3);const rows=(l,e)=>l.length?l.map(i=>marketingItem(i,names.get(i.campaign_id)||'Sem campanha')).join(''):`<p class="subtle">${e}</p>`;return `<section class="panel mk-section mk-workspace"><div class="panel-head"><div><span class="kicker">Central de trabalho</span><h2>Marketing · ${today.split('-').reverse().join('/')}</h2><p>Prioridades editoriais · horário de Brasília.</p></div>${canManage()?marketingButton('new-content','','Novo conteúdo','primary'):''}</div>${marketingSummary(items)}<div class="mk-agenda-grid"><section><h3>Hoje · ${current.length}</h3>${rows(current,'Nenhum conteúdo pendente para hoje.')}</section><section><h3>Datas anteriores · ${previous.length}</h3>${rows(previous,'Nenhuma data anterior pendente.')}</section><section><h3>Próximos conteúdos</h3>${rows(next,'Nenhum próximo conteúdo com data.')}</section></div><p class="subtle">Datas editoriais não são horários confirmados de publicação. Nenhuma publicação automática.</p></section>`;}

function marketingItem(i,campaignName=''){
  return `<article class="mk-item mk-content-card"><div class="mk-item-text"><span class="mk-brand mk-brand-${mkBrand(i)}">${esc(mkBrandLabel(i))}</span><strong>${esc(i.title)}</strong><div class="subtle">${esc([campaignName,i.channel,i.content_type,i.scheduled_at?marketingDate(i.scheduled_at):'Sem data'].filter(Boolean).join(' · '))}</div></div><div class="row-actions">${marketingBadge(i.status)}${marketingButton('view-content',i.id,'Visualizar')}${canManage()?marketingButton('edit-content',i.id,'Editar'):''}</div></article>`;
}

function marketingSummary(items){
  const {counts,total,published,progress}=marketingStats(items);
  return `<div class="mk-stats"><div><span>Conteúdos</span><strong>${total}</strong></div><div><span>Publicados</span><strong>${published}</strong></div><div><span>Prontos</span><strong>${counts.ready||0}</strong></div><div><span>Pendentes*</span><strong>${total-published-(counts.archived||0)}</strong></div></div><div class="mk-progress-label"><span>Progresso de publicação</span><strong>${progress}%</strong></div><progress class="mk-progress" value="${progress}" max="100" aria-label="Progresso de publicação">${progress}%</progress><p class="subtle">* Não publicados, excluindo arquivados. O progresso considera todos os conteúdos cadastrados.</p>`;
}

function marketingNotes(notes,promptsOnly=false){
  const lines=String(notes||'').split(/\r?\n/);
  const sections=[];let current={title:'Planejamento e observações',lines:[],heading:false};
  const promptTitle=/^(?:PROMPT (?:MESTRE|\d+)\s*(?:[—–:-]|\()|DIRETRIZ OPERACIONAL PARA PROMPT MESTRE\s*\()/iu;
  const majorTitle=/^(?:REGISTRO OPERACIONAL\s*[—–:-]|CALENDÁRIO EDITORIAL\s|AUDITORIA\s*[—–:-]|POST \d+\s*[—–:-]|INVENTÁRIO EDITORIAL\s*[—–:-]|PROPOSTA EXECUTIVA\s*[—–:-]|ADENDO APROVADO\s|ADENDO OPERACIONAL\s|ADENDO DOCUMENTAL\s|CHECKLIST PRIORITÁRIO\s|CHECKLIST DE RETOMADA:|LEGENDA PRINCIPAL PRELIMINAR\s|DIRETRIZ OPERACIONAL PARA PROMPT MESTRE\s)/u;
  const genericTitle=/^[A-ZÁÉÍÓÚÃÕÇ][A-ZÁÉÍÓÚÃÕÇ /—–:0-9-]{8,}$/u;
  function finish(){if(current.heading||current.lines.some(line=>line.trim()))sections.push(current);}
  for(const line of lines){
    const t=line.trim();
    const heading=promptTitle.test(t)||majorTitle.test(t)||(!promptTitle.test(current.title)&&genericTitle.test(t));
    if(heading){finish();current={title:t,lines:[],heading:true};}
    else current.lines.push(line);
  }
  finish();
  const selected=promptsOnly?sections.filter(x=>promptTitle.test(x.title)):sections;
  return selected.length?selected.map((x,i)=>`<details class="mk-note" ${i===0&&!promptsOnly?'open':''}><summary>${esc(x.title)}</summary><div class="mk-note-body"><div class="mk-read" data-copy-source>${esc(x.lines.join('\n').trim())}</div>${marketingButton('copy-text','','Copiar texto')}</div></details>`).join(''):`<p class="subtle">${promptsOnly?'Nenhum prompt identificado nas observações.':'Nenhuma observação cadastrada.'}</p>`;
}

function marketingCalendar(items,campaign,p){
 const today=mkDay(new Date()),first=mkDay(campaign.starts_at)||mkDay(items.find(i=>i.scheduled_at)?.scheduled_at)||today;
 let month=p.get('month')||first.slice(0,7);
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||Number(month.slice(0,4))<1900||Number(month.slice(0,4))>2199)month=first.slice(0,7);
 const weekly=p.get('span')==='week';let anchor=p.get('week')||p.get('day')||(today.startsWith(month)?today:month+'-01');
 if(!mkValidDay(anchor)||Number(anchor.slice(0,4))<1900||Number(anchor.slice(0,4))>2199)anchor=month+'-01';
 const [y,m]=month.split('-').map(Number),date=new Date(Date.UTC(y,m-1,1)),shift=(date.getUTCDay()+6)%7,last=new Date(Date.UTC(y,m,0)).getUTCDate();
 const move=n=>new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7),monday=mkShift(anchor,-((new Date(anchor+'T12:00:00Z').getUTCDay()+6)%7));
 const days=weekly?Array.from({length:7},(_,i)=>mkShift(monday,i)):Array.from({length:last},(_,i)=>`${month}-${String(i+1).padStart(2,'0')}`);
 const byDay=new Map();items.forEach(i=>{const day=mkDay(i.scheduled_at);if(day){if(!byDay.has(day))byDay.set(day,[]);byDay.get(day).push(i);}});
 const active=days.includes(p.get('day'))?p.get('day'):'',list=active?(byDay.get(active)||[]):items.filter(i=>days.includes(mkDay(i.scheduled_at)));
 const weekdays=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'],fmt=d=>d.split('-').reverse().join('/');
 const period=weekly?`${fmt(days[0])} – ${fmt(days[6])}`:new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',month:'long',year:'numeric'}).format(date);
 const cells=days.map((day,index)=>{const entries=byDay.get(day)||[];return `<button type="button" class="mk-day ${entries.length?'has-items':''} ${day===active?'selected':''} ${day===today?'mk-today':''}" data-action="planner-day" data-id="${day}" aria-pressed="${day===active}" ${day===today?'aria-current="date"':''} aria-label="${fmt(day)}, ${entries.length} conteúdos"><span class="mk-day-head"><span>${weekly?weekdays[index]+' · '+day.slice(8)+'/'+day.slice(5,7):day.slice(8)}</span>${entries.length?`<small>${entries.length}</small>`:''}</span>${entries.slice(0,2).map(i=>`<span class="mk-day-entry mk-entry-${esc(i.status)}">${esc(i.content_type)} · ${esc(i.title)}</span>`).join('')}${entries.length>2?`<span class="mk-day-entry">+${entries.length-2}</span>`:''}</button>`;}).join('');
 return `<section class="panel mk-section"><div class="panel-head"><div><h2>Calendário editorial</h2><p>Datas de referência · horário de Brasília. Não realiza publicação automática.</p></div>${canManage()?marketingButton('new-content',campaign.id,'Novo conteúdo','primary'):''}</div><div class="mk-calendar-tools">${marketingButton('mk-span','month','Mês',weekly?'secondary':'primary')}${marketingButton('mk-span','week','Semana',weekly?'primary':'secondary')}${marketingButton('mk-today','','Hoje')}</div><div class="mk-calendar-head">${marketingButton(weekly?'mk-week':'planner-month',weekly?mkShift(monday,-7):move(-1),'‹ Anterior')}<strong>${esc(period)}</strong>${marketingButton(weekly?'mk-week':'planner-month',weekly?mkShift(monday,7):move(1),'Próximo ›')}</div><div class="mk-calendar ${weekly?'mk-week':''}">${weekdays.map(d=>`<span class="mk-weekday">${d}</span>`).join('')}${weekly?'':Array.from({length:shift},()=>'<span></span>').join('')}${cells}</div><div class="mk-calendar-head"><strong>${active?'Dia '+fmt(active):weekly?'Conteúdos da semana':'Conteúdos do mês'} · ${list.length}</strong><div class="row-actions">${active?marketingButton('planner-day','','Ver período inteiro'):''}${active&&canManage()?marketingButton('mk-new-day',active,'Criar neste dia','primary'):''}</div></div>${list.length?list.map(i=>marketingItem(i)).join(''):'<div class="empty compact">Nenhum conteúdo neste período com os filtros atuais.</div>'}${items.some(i=>!i.scheduled_at)?`<h3>Sem data definida</h3>${items.filter(i=>!i.scheduled_at).map(i=>marketingItem(i)).join('')}`:''}</section>`;
}

function marketingMedia(i){
  if(!i.media_url)return '<p class="subtle">Nenhuma mídia vinculada.</p>';
  let url;
  try{url=new URL(i.media_url);}catch{}
  return url&&url.protocol==='https:'?`<a class="mk-media-link" href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">Abrir mídia vinculada ↗</a>`:'<p class="subtle">Endereço de mídia não disponível como link HTTPS.</p>';
}

function marketingNeighbors(item,items){
 const ordered=items.filter(i=>i.campaign_id===item.campaign_id&&(i.status!=='archived'||item.status==='archived')).slice().sort((a,b)=>{
  const date=(a.scheduled_at||'9999').localeCompare(b.scheduled_at||'9999');
  return date||String(a.title).localeCompare(String(b.title),'pt-BR')||String(a.id).localeCompare(String(b.id));
 });
 const index=ordered.findIndex(i=>i.id===item.id);
 return {previous:index>0?ordered[index-1]:null,next:index>=0&&index<ordered.length-1?ordered[index+1]:null,index:index+1,total:ordered.length};
}
function marketingNeighborHTML(item,items){
 if(new URLSearchParams(location.search).get('media')==='classic')return '';
 const n=marketingNeighbors(item,items);
 const button=(record,label)=>record?'<button class="btn small secondary mk-neighbor" type="button" data-action="view-content" data-id="'+esc(record.id)+'"><span>'+esc(label)+'</span><strong>'+esc(record.title)+'</strong></button>':'<span class="mk-neighbor mk-neighbor-empty">'+esc(label)+' · indisponível</span>';
 return '<nav id="mk-neighbor-anchor" class="mk-neighbors" aria-label="Navegação entre publicações"><p class="subtle">'+n.index+' de '+n.total+' · '+(item.campaign_id?'Mesma campanha':'Sem campanha')+' · ordem editorial, sem filtros</p><div>'+button(n.previous,'‹ Anterior')+button(n.next,'Próxima ›')+'</div></nav>';
}
function marketingDetail(item,campaign,items=[]){
  return `<section class="panel mk-section"><div class="mk-breadcrumb">${marketingButton('back-planner',campaign?.id||'',campaign?'← Voltar ao planner':'← Voltar ao Marketing')}</div><div class="panel-head"><div><span class="kicker">Ficha de conteúdo · ${esc(mkBrandLabel(item))}</span><h2>${esc(item.title)}</h2><p>${esc(campaign?.name||'Sem campanha vinculada')}</p></div><div class="row-actions">${marketingBadge(item.status)}${canManage()?marketingButton('edit-content',item.id,'Editar','primary'):''}</div></div><nav class="mk-detail-nav" aria-label="Atalhos da ficha">${marketingButton('mk-jump','mk-detail-caption','Legenda')}${marketingButton('mk-jump','mk-detail-media','Mídias')}${new URLSearchParams(location.search).get('media')!=='classic'?marketingButton('mk-jump','mk-neighbor-anchor','Anterior / próxima'):''}${campaign?marketingButton('planner-materials',campaign.id,'Materiais da campanha'):''}</nav><div class="mk-facts"><div><span>Canal</span><strong>${esc(item.channel||'—')}</strong></div><div><span>Formato</span><strong>${esc(item.content_type||'—')}</strong></div><div><span>Data editorial</span><strong>${marketingDate(item.scheduled_at,true)}</strong></div><div><span>Publicação registrada</span><strong>${marketingDate(item.published_at,true)}</strong></div></div><p class="subtle">Horário de Brasília. Data editorial pode ser apenas referência; não confirma horário de publicação.</p><div data-media-caption-home><section data-media-caption-block><h3 id="mk-detail-caption">Legenda / roteiro</h3><div class="mk-note-body"><div class="mk-read" data-copy-source>${esc(item.caption||'Nenhuma legenda ou roteiro cadastrado.')}</div>${item.caption?marketingButton('copy-text','','Copiar texto'):''}</div></section></div><h3 id="mk-detail-media">Galeria de mídias</h3><div data-media-gallery="${esc(item.id)}" aria-live="polite">Carregando mídias…</div>${item.media_url?`<h3>Link externo legado</h3>${marketingMedia(item)}`:''}${marketingNeighborHTML(item,items)}${campaign?`<div class="mk-linked"><h3>Materiais e estratégia da campanha</h3><p class="subtle">Prompts, produtos e referências que ainda não estão estruturados individualmente podem ser consultados no planner.</p>${marketingButton('planner-materials',campaign.id,'Abrir materiais')}</div>`:''}</section>`;
}

function marketingPlanner(c,items,params){
  const tabs=[['overview','Visão geral'],['calendar','Calendário'],['production','Produção'],['strategy','Estratégia'],['materials','Materiais']];
  const tab=tabs.some(x=>x[0]===params.get('tab'))?params.get('tab'):'overview';
  const {counts}=marketingStats(items),allItems=items;
  const filterable=['overview','calendar','production'].includes(tab);
  if(filterable)items=mkFiltered(items,params,new Map([[c.id,c.name]]));
  let body='';
  if(tab==='overview'){
    body=`<section class="panel mk-section"><h2>Resumo da campanha</h2><div class="mk-facts"><div><span>Canal</span><strong>${esc(c.channel||'Multicanal')}</strong></div><div><span>Período</span><strong>${marketingDate(c.starts_at)} – ${marketingDate(c.ends_at)}</strong></div><div><span>Orçamento</span><strong>${c.budget==null?'Não definido':money(c.budget)}</strong></div><div><span>Fuso horário</span><strong>Brasília</strong></div></div><h3>Objetivo</h3><div class="mk-read">${esc(c.objective||'Não definido.')}</div><h3>Andamento</h3>${marketingSummary(allItems)}<div class="mk-status-list">${['idea','planned','production','ready','scheduled','published','archived'].map(st=>`<div>${marketingBadge(st)}<strong>${counts[st]||0}</strong></div>`).join('')}</div></section><section class="panel mk-section"><div class="panel-head"><div><h2>Conteúdos</h2><p>Todos os conteúdos vinculados.</p></div>${canManage()?marketingButton('new-content',c.id,'Novo conteúdo','primary'):''}</div>${items.length?items.map(i=>marketingItem(i)).join(''):'<div class="empty compact">Nenhum conteúdo vinculado.</div>'}</section>`;
  }else if(tab==='calendar'){body=marketingCalendar(items,c,params);}
  else if(tab==='production'){
    const order=['production','ready','scheduled','planned','idea','published','archived'];
    const groups=[...order,...new Set(items.map(i=>i.status).filter(st=>!order.includes(st)))];
    body=`<section class="panel mk-section"><div class="panel-head"><div><h2>Fluxo de produção</h2><p>Conteúdos agrupados por status registrado.</p></div>${canManage()?marketingButton('new-content',c.id,'Novo conteúdo','primary'):''}</div><div class="mk-production">${groups.map(st=>{const group=items.filter(i=>i.status===st);return `<section class="mk-stage"><div class="mk-calendar-head">${marketingBadge(st)}<strong>${group.length}</strong></div>${group.length?group.map(i=>marketingItem(i)).join(''):'<p class="subtle">Nenhum conteúdo.</p>'}</section>`;}).join('')}</div></section>`;
  }else if(tab==='strategy'){
    body=`<section class="panel mk-section"><h2>Estratégia e planejamento</h2><h3>Objetivo</h3><div class="mk-read">${esc(c.objective||'Não definido.')}</div><h3>Registro estratégico e operacional</h3><p class="subtle">Texto original das observações, organizado por seções identificáveis. Os dados não foram reclassificados nem alterados.</p>${marketingNotes(c.notes)}</section>`;
  }else{
    body=`<section class="panel mk-section"><h2>Materiais</h2><p class="subtle">Prompts existentes nas observações e materiais vinculados aos conteúdos. Referências ainda não anexadas não são exibidas como arquivos.</p><h3>Prompts registrados na campanha</h3>${marketingNotes(c.notes,true)}<h3>Legendas e mídias</h3>${items.length?items.map(i=>`<details class="mk-note"><summary>${esc(i.title)}</summary><div class="mk-note-body">${i.caption?`<div class="mk-read" data-copy-source>${esc(i.caption)}</div>${marketingButton('copy-text','','Copiar texto')}`:''}${marketingMedia(i)}${marketingButton('view-content',i.id,'Abrir galeria e conteúdo')}</div></details>`).join(''):'<p class="subtle">Nenhum material vinculado.</p>'}</section>`;
  }
  return `<div class="mk-planner"><div class="mk-breadcrumb">${marketingButton('back-marketing','','← Todas as campanhas')}</div><section class="panel mk-hero"><div class="panel-head"><div><span class="kicker">Planner de campanha</span><h2>${esc(c.name)}</h2><p>${esc(c.channel||'Multicanal')} · ${marketingDate(c.starts_at)} a ${marketingDate(c.ends_at)}</p></div><div class="row-actions">${marketingBadge(c.status)}${canManage()?marketingButton('edit-campaign',c.id,'Editar campanha'):''}</div></div><nav class="mk-tabs" aria-label="Seções do planner">${tabs.map(([id,label])=>`<button type="button" class="mk-tab ${tab===id?'active':''}" aria-current="${tab===id?'page':'false'}" data-action="planner-tab" data-id="${id}">${label}</button>`).join('')}</nav></section>${filterable?mkFilters(params,allItems.length,items.length):''}${body}</div>`;
}

async function renderMarketing(request){
  if(adminLabIsEnabled('planner')&&marketingParams().has('plan')){
    try{
      const {showPlanner}=await import('./planner.js?v=20261213-22');
      if(!adminScrollCurrent(request))return;
      const cleanup=await showPlanner({supabase,tenant:state.tenant.id,key:adminScrollSessionKey(),
        current:()=>adminScrollCurrent(request),request,content,params:marketingParams(),esc,marketingLocal,
        mkShift,mkValidDay,mkNormalize,mkBrand,mkBrandLabel,statusLabels,marketingBadge,
        marketingDetail,marketingMediaUI,canManage,go:marketingNavigate,openContent,marketingTimestamp});
      if(adminScrollCurrent(request))plannerCleanup=cleanup;else cleanup?.();
    }catch(error){
      if(adminScrollCurrent(request))content.innerHTML='<section class="panel"><p role="alert">Não foi possível carregar a agenda completa. Tente novamente ou abra o Marketing.</p>'+marketingButton('back-marketing','','Abrir Marketing')+'</section>';
    }
    return;
  }
  const tenant=state.tenant.id,hash=location.hash;
  const [campaignResult,itemResult]=await Promise.all([supabase.from('marketing_campaigns').select('*').eq('tenant_id',tenant).order('updated_at',{ascending:false}),supabase.from('marketing_content').select('*').eq('tenant_id',tenant).order('scheduled_at',{ascending:true,nullsFirst:false})]);
  if(!adminScrollCurrent(request)||state.tenant?.id!==tenant||location.hash!==hash)return;
  if(campaignResult.error)throw campaignResult.error;
  if(itemResult.error)throw itemResult.error;
  const campaigns=campaignResult.data||[],items=itemResult.data||[],params=marketingParams();
  const campaign=campaigns.find(c=>c.id===params.get('campaign'));
  const item=items.find(i=>i.id===params.get('item'));
  if(params.has('item')){
    if(item){content.innerHTML=marketingDetail(item,campaigns.find(c=>c.id===item.campaign_id),items);await marketingMediaUI.mount(item,request.saved.media);return;}
    content.innerHTML=`<section class="panel"><p>Conteúdo não encontrado ou sem acesso.</p>${marketingButton('back-marketing','','Voltar ao Marketing')}</section>`;return;
  }
  if(params.has('campaign')){
    if(campaign){content.innerHTML=marketingPlanner(campaign,items.filter(i=>i.campaign_id===campaign.id),params);return;}
    content.innerHTML=`<section class="panel"><p>Campanha não encontrada ou sem acesso.</p>${marketingButton('back-marketing','','Voltar ao Marketing')}</section>`;return;
  }
  const names=new Map(campaigns.map(c=>[c.id,c.name]));
  const filtered=mkFiltered(items,params,names);
  content.innerHTML=`<section class="panel mk-section"><div class="panel-head"><div><h2>Campanhas</h2><p>Planejamento e acompanhamento de ações comerciais.</p></div>${canManage()?marketingButton('new-campaign','','Nova campanha','primary'):''}</div><div class="mk-campaign-grid">${campaigns.length?campaigns.map(c=>`<article class="mk-campaign-card"><div class="mk-calendar-head"><span class="kicker">Campanha</span>${marketingBadge(c.status)}</div><h3>${esc(c.name)}</h3><p class="subtle">${esc(c.channel||'Multicanal')} · ${marketingDate(c.starts_at)} a ${marketingDate(c.ends_at)}</p>${marketingSummary(items.filter(i=>i.campaign_id===c.id))}<div class="row-actions">${marketingButton('open-planner',c.id,'Abrir planner','primary')}${canManage()?marketingButton('edit-campaign',c.id,'Editar'):''}</div></article>`).join(''):'<div class="empty compact">Nenhuma campanha.</div>'}</div></section><section class="panel mk-section"><div class="panel-head"><div><h2>Todos os conteúdos</h2><p>Visão transversal, incluindo conteúdos sem campanha.</p></div>${canManage()?marketingButton('new-content','','Novo conteúdo','primary'):''}</div>${mkFilters(params,items.length,filtered.length)}${filtered.length?filtered.map(i=>marketingItem(i,names.get(i.campaign_id)||'Sem campanha')).join(''):'<div class="empty compact">Nenhum conteúdo com os filtros atuais.</div>'}</section>`;
  content.querySelector('.mk-section')?.insertAdjacentHTML('afterend',marketingMediaUI.importHTML());
  if(adminLabIsEnabled('planner'))content.insertAdjacentHTML('afterbegin','<button type="button" class="btn primary" data-action="advanced-plan">Abrir Planner avançado</button>');
  content.insertAdjacentHTML('beforeend',`<section class="panel mk-section"><div class="panel-head"><div><h2>Identidade Visual</h2><p>Fonte oficial para criação de marketing LUFF.</p></div></div><div class="mk-media-grid"><article class="mk-media-card"><img src="../assets/brand/luff-logo.webp" alt="Logotipo LUFF" style="max-width:220px;background:#fff"><a href="../assets/brand/luff-original.png" download>Baixar logo original PNG</a><a href="../assets/brand/luff-horizontal.svg" download>Baixar versão horizontal SVG</a></article></div><p><strong>Direção visual:</strong> preto, dourado, branco e grafite; títulos editoriais, tipografia de apoio limpa e fotografia real.</p><p>Antes de criar qualquer peça, consulte esta central. Preserve proporções e cores da marca. Não invente logotipos, preços ou disponibilidade.</p><p class="subtle">Acervo complementar do Drive: importação privada ainda pendente. Arquivos CorelDRAW fora do escopo.</p><div class="mk-brand-guide"><h3>Chão de Giz</h3><div class="mk-swatches" aria-label="Paleta aproximada de referência">${['#FBF8F4','#F0E5DA','#D9C5B2','#6B5042','#392A24'].map(c=>`<span style="background:${c}" title="${c}"></span>`).join('')}</div><p>Moda feminina · luz natural · marfim e café · traços finos. Paleta estimada da auditoria; não substitui manual oficial.</p><p class="subtle">Arquivo oficial da logo ainda não disponível nesta central. Consultar dossiê na campanha de transição.</p>${campaigns.filter(c=>/transi[cç][aã]o/i.test(c.name)).map(c=>marketingButton('open-planner',c.id,'Consultar campanha de transição')).join('')}</div></section>`);
  content.insertAdjacentHTML('afterbegin',mkAgenda(items,names));
}
async function renderClients(request){ const {data,error}=await supabase.from('customers').select('*').eq('tenant_id',state.tenant.id).order('updated_at',{ascending:false}).limit(500);if(!adminScrollCurrent(request))return;if(error)throw error;const rows=(data||[]).map(c=>`<tr data-filter-row="${esc(`${c.name} ${c.phone||''} ${c.email||''}`.toLowerCase())}"><td><strong>${esc(c.name)}</strong><div class="subtle">${esc(c.phone||c.email||'Sem contato')}</div></td><td>${esc(c.clothing_size||'—')}</td><td>${esc(c.pants_size||'—')}</td><td>${esc(c.shoe_size||'—')}</td><td>${c.marketing_consent?'Sim':'Não'}</td><td>${canManage()?`<button class="btn small secondary" data-action="edit-client" data-id="${c.id}">Editar</button>`:''}</td></tr>`).join('');content.innerHTML=`<section class="panel"><div class="panel-head"><div><h2>Clientes</h2><p>CRM, tamanhos e preferências.</p></div><div class="toolbar"><input class="search" data-filter-input placeholder="Buscar cliente…">${canManage()?'<button class="btn primary" data-action="new-client">Novo cliente</button>':''}</div></div>${rows?`<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Roupa</th><th>Calça</th><th>Calçado</th><th>Marketing</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="empty">Nenhum cliente cadastrado. Quando o Velo for integrado, o CRM poderá ser sincronizado.</div>'}</section>`; }

async function renderIndicators(request){ const {data,error}=await supabase.from('sales_daily').select('*').eq('tenant_id',state.tenant.id).order('sale_date',{ascending:false}).limit(90);if(!adminScrollCurrent(request))return;if(error)throw error;const rows=data||[];const total=rows.reduce((a,x)=>a+Number(x.net_sales||0),0), orders=rows.reduce((a,x)=>a+Number(x.orders_count||0),0), items=rows.reduce((a,x)=>a+Number(x.items_count||0),0);const ticket=orders?total/orders:0, ipp=orders?items/orders:0;content.innerHTML=`<div class="metric-grid">${metric('Venda líquida',money(total),'Período carregado')}${metric('Pedidos',orders,'Período carregado')}${metric('Ticket médio',money(ticket),'Venda líquida ÷ pedidos')}${metric('Itens por pedido',ipp.toFixed(2).replace('.',','),'Peças por atendimento')}</div><section class="panel"><div class="panel-head"><div><h2>Histórico diário</h2><p>Fonte prevista: Velo.</p></div></div>${rows.length?`<div class="table-wrap"><table><thead><tr><th>Data</th><th>Venda líquida</th><th>Pedidos</th><th>Itens</th><th>Clientes</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${dateBR(x.sale_date)}</td><td>${money(x.net_sales)}</td><td>${x.orders_count}</td><td>${x.items_count}</td><td>${x.customers_count}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Ainda não existem dados de venda. O módulo está pronto para receber os indicadores quando o Velo for homologado.</div>'}</section>`; }

async function renderIntegrations(request){ const {data,error}=await supabase.from('integration_connections').select('*').eq('tenant_id',state.tenant.id).order('provider');if(!adminScrollCurrent(request))return;if(error)throw error;content.innerHTML=`<section class="panel"><div class="panel-head"><div><h2>Integrações</h2><p>Conectores externos isolados do catálogo canônico.</p></div></div>${(data||[]).map(i=>`<div class="planned-card"><span class="kicker">ERP</span><h3>${esc(i.provider.toUpperCase())}</h3><p>Status: <strong>${esc(statusLabels[i.status]||i.status)}</strong></p><p>${esc(i.config?.notes||'')}</p><div style="margin-top:14px"><span class="badge ${i.status==='active'?'green':'gold'}">${esc(i.status)}</span></div></div>`).join('')||'<div class="empty">Nenhuma integração.</div>'}</section>`; }

async function invokeUsers(body){ const {data,error}=await supabase.functions.invoke('luff-admin-users',{body}); if(error)throw error; if(data?.error)throw new Error(data.error); return data; }
async function renderTeam(request){
  if(!isOwner()){
    const {data,error}=await supabase.from('members').select('*').eq('tenant_id',state.tenant.id).order('created_at');if(!adminScrollCurrent(request))return;if(error)throw error;content.innerHTML=`<section class="panel"><div class="panel-head"><div><h2>Equipe</h2><p>Consulta de usuários autorizados.</p></div></div><div class="mini-list">${(data||[]).map(m=>`<div class="mini-item"><span>${esc(m.display_name||m.email||m.user_id)}</span><span class="badge dark">${esc(roleLabels[m.role]||m.role)}</span></div>`).join('')}</div></section>`;return;
  }
  const data=await invokeUsers({action:'list'});if(!adminScrollCurrent(request))return; const users=data.users||[];
  content.innerHTML=`<div class="callout"><strong>Acesso interno:</strong> não existe cadastro público. Somente o Owner cria contas e define permissões.</div><section class="panel"><div class="panel-head"><div><h2>Equipe e permissões</h2><p>Owner, Manager e Staff.</p></div><button class="btn primary" data-action="new-user">Novo usuário</button></div><div class="table-wrap"><table><thead><tr><th>Usuário</th><th>E-mail</th><th>Papel</th><th>Status</th><th>Último acesso</th><th></th></tr></thead><tbody>${users.map(u=>`<tr><td><strong>${esc(u.display_name)}</strong></td><td>${esc(u.email||'—')}</td><td><span class="badge dark">${esc(roleLabels[u.role]||u.role)}</span></td><td>${esc(statusLabels[u.status]||u.status)}</td><td>${dtBR(u.last_sign_in_at)}</td><td><div class="row-actions"><button class="btn small secondary" data-action="edit-user" data-id="${u.user_id}" data-json="${esc(JSON.stringify(u))}">Editar</button><button class="btn small secondary" data-action="password-user" data-id="${u.user_id}">Senha</button></div></td></tr>`).join('')}</tbody></table></div></section>`;
  const storeHost=document.createElement('div');content.prepend(storeHost);
  try{await (await storeModule()).setupStore(supabase,storeHost);}
  catch(err){storeHost.textContent=[401,403].includes(err.status)?'Sessão de proprietário inválida ou sem permissão. Entre novamente.':'Gestão do celular da loja indisponível.';}
}

async function renderLogs(request){ const {data,error}=await supabase.from('audit_logs').select('*').eq('tenant_id',state.tenant.id).order('created_at',{ascending:false}).limit(200);if(!adminScrollCurrent(request))return;if(error)throw error;content.innerHTML=`<section class="panel"><div class="panel-head"><div><h2>Auditoria</h2><p>Últimas 200 ações registradas.</p></div></div>${(data||[]).length?`<div class="table-wrap"><table><thead><tr><th>Data</th><th>Ação</th><th>Entidade</th><th>Usuário</th></tr></thead><tbody>${data.map(l=>`<tr><td>${dtBR(l.created_at)}</td><td><strong>${esc(l.action)}</strong></td><td>${esc(l.entity_type)}</td><td>${esc(l.actor_user_id||'Sistema')}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Nenhum log.</div>'}</section>`; }

function fieldHtml(f,v){
  const val=v?.[f.name]; const cls=f.wide?'wide':'';
  if(f.type==='checkbox') return `<label class="check ${cls}"><input name="${f.name}" type="checkbox" ${val?'checked':''}> <span>${esc(f.label)}</span></label>`;
  if(f.type==='textarea') return `<label class="${cls}">${esc(f.label)}<textarea name="${f.name}" rows="${f.rows||4}" ${f.required?'required':''}>${esc(val||'')}</textarea></label>`;
  if(f.type==='select') return `<label class="${cls}">${esc(f.label)}<select name="${f.name}" ${f.required?'required':''}><option value="">${esc(f.placeholder||'Selecione')}</option>${(f.options||[]).map(o=>`<option value="${esc(o.value)}" ${String(val??'')===String(o.value)?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label>`;
  if(f.type==='multiselect') { const selected=new Set(f.value||[]); return `<label class="${cls}">${esc(f.label)}<select name="${f.name}" multiple size="${f.size||8}">${(f.options||[]).map(o=>`<option value="${esc(o.value)}" ${selected.has(o.value)?'selected':''}>${esc(o.label)}</option>`).join('')}</select><span class="subtle">Use Ctrl/Cmd para selecionar vários.</span></label>`; }
  return `<label class="${cls}">${esc(f.label)}<input name="${f.name}" type="${f.type||'text'}" value="${esc(val??'')}" ${f.required?'required':''} ${f.min!=null?`min="${f.min}"`:''} ${f.step?`step="${f.step}"`:''}></label>`;
}
// Central entity dialog: guard unsaved edits without changing save callbacks.
let dialogBaseline=null,dialogSaving=false,dialogRoute=null,dialogUnloadListening=false;
function dialogSnapshot(){
 return JSON.stringify(Array.from(dialogFields.querySelectorAll('input,select,textarea')).map(el=>[
  el.name,el.type,
  el.type==='checkbox'||el.type==='radio'?el.checked:
  el.multiple?Array.from(el.selectedOptions,o=>o.value):el.value,
  !!el.validity?.badInput
 ]));
}
function dialogHasChanges(){return !!(dialog.open&&dialogBaseline!==null&&dialogSnapshot()!==dialogBaseline);}
function dialogBeforeUnload(e){
 if(!adminPolishEnabled||(!dialogSaving&&!dialogHasChanges()))return;
 e.preventDefault();e.returnValue='';
}
function syncDialogProtection(){
 const dirty=adminPolishEnabled&&dialogHasChanges();
 const status=$('#dialogDirtyStatus');
 status.hidden=!adminPolishEnabled||(!dirty&&!dialogSaving);
 status.textContent=dialogSaving?'Salvando alterações…':'Alterações não salvas';
 const needed=adminPolishEnabled&&(dirty||dialogSaving);
 if(needed&&!dialogUnloadListening){window.addEventListener('beforeunload',dialogBeforeUnload);dialogUnloadListening=true;}
 else if(!needed&&dialogUnloadListening){window.removeEventListener('beforeunload',dialogBeforeUnload);dialogUnloadListening=false;}
}
function setDialogSaving(value){
 dialogSaving=value;
 dialogFields.inert=value;
 $('#dialogClose').disabled=value;$('#dialogCancel').disabled=value;
 $('button[type="submit"]',entityForm).disabled=value;
 syncDialogProtection();
}
function clearDialogState(){
 dialogSubmit=null;dialogBaseline=null;dialogRoute=null;
 setDialogSaving(false);
 dialogFields.replaceChildren();dialogError.textContent='';
}
function forceCloseDialog(){
 if(dialog.open)dialog.close();
 clearDialogState();
}
function requestCloseDialog(){
 if(!dialog.open)return true;
 if(dialogSaving)return false;
 if(adminPolishEnabled&&dialogHasChanges()&&!window.confirm('Há alterações não salvas. Deseja descartá-las?'))return false;
 forceCloseDialog();return true;
}
function allowDialogNavigation(){
 return !dialog.open||requestCloseDialog();
}
function restoreDialogRoute(){
 if(!dialogRoute)return;
 const current=location.pathname+location.search+location.hash;
 if(current!==dialogRoute)history.pushState(null,'',dialogRoute);
}
function openDialog({title,eyebrow='Cadastro',fields,values={},onSubmit}){
 if(dialog.open&&!requestCloseDialog())return;
 $('#dialogEyebrow').textContent=eyebrow;$('#dialogTitle').textContent=title;dialogError.textContent='';
 dialogFields.innerHTML=fields.map(f=>fieldHtml(f,values)).join('');
 dialogSubmit=async fd=>onSubmit(fd);
 dialogRoute=location.pathname+location.search+location.hash;
 dialog.showModal();dialogBaseline=dialogSnapshot();syncDialogProtection();
}
$('#dialogClose').onclick=requestCloseDialog;$('#dialogCancel').onclick=requestCloseDialog;
dialog.addEventListener('cancel',e=>{e.preventDefault();requestCloseDialog();});
dialog.addEventListener('close',()=>{if(!dialog.open)clearDialogState();});
dialogFields.addEventListener('input',syncDialogProtection);dialogFields.addEventListener('change',syncDialogProtection);
entityForm.addEventListener('submit',async e=>{
 e.preventDefault();if(!dialogSubmit||dialogSaving)return;
 const fd=new FormData(entityForm),submit=dialogSubmit,session=adminScrollSessionKey();
 setDialogSaving(true);dialogError.textContent='';
 try{
  await submit(fd);
  if(dialogSubmit!==submit||session!==adminScrollSessionKey())return;
  forceCloseDialog();await renderView(state.view);
  if(session===adminScrollSessionKey())flash('Alteração salva.');
 }catch(error){
  console.error(error);
  if(dialogSubmit===submit&&session===adminScrollSessionKey())dialogError.textContent=error?.message||'Não foi possível salvar.';
 }finally{if(dialogSubmit===submit)setDialogSaving(false);}
});
const val=(fd,n)=>String(fd.get(n)||'').trim(); const bool=(fd,n)=>fd.get(n)==='on'; const num=(fd,n)=>{const x=val(fd,n);return x===''?null:Number(x)};

async function save(table,payload,id){ let q=id?supabase.from(table).update(payload).eq('tenant_id',state.tenant.id).eq('id',id):supabase.from(table).insert({tenant_id:state.tenant.id,...payload});const {data,error}=await q.select('*').single();if(error)throw error;await audit(id?'update':'create',table,data.id);return data; }

function openFamily(item={}){openDialog({title:item.id?'Editar família':'Nova família',fields:[{name:'name',label:'Nome',required:true},{name:'slug',label:'Slug'},{name:'sort_order',label:'Ordem',type:'number'},{name:'is_active',label:'Ativa',type:'checkbox'},{name:'show_on_site',label:'Exibir no site',type:'checkbox'}],values:{sort_order:0,is_active:true,...item},onSubmit:fd=>save('catalog_families',{name:val(fd,'name'),slug:val(fd,'slug')||slugify(val(fd,'name')),sort_order:num(fd,'sort_order')||0,is_active:bool(fd,'is_active'),show_on_site:bool(fd,'show_on_site')},item.id)});}
function openCategory(item={}){const familyOpts=state.families.map(x=>({value:x.id,label:x.name}));const parentOpts=state.categories.filter(x=>!x.parent_id&&x.id!==item.id).map(x=>({value:x.id,label:x.name}));openDialog({title:item.id?'Editar categoria':'Nova categoria',fields:[{name:'name',label:'Nome',required:true},{name:'slug',label:'Slug'},{name:'family_id',label:'Família',type:'select',options:familyOpts,required:true},{name:'parent_id',label:'Categoria-pai',type:'select',options:parentOpts},{name:'sort_order',label:'Ordem',type:'number'},{name:'description',label:'Descrição',type:'textarea',wide:true},{name:'is_active',label:'Ativa',type:'checkbox'},{name:'show_on_site',label:'Exibir no site',type:'checkbox'},{name:'show_in_menu',label:'Exibir no menu',type:'checkbox'},{name:'is_featured',label:'Destaque',type:'checkbox'}],values:{sort_order:0,is_active:true,...item},onSubmit:fd=>save('catalog_categories',{name:val(fd,'name'),slug:val(fd,'slug')||slugify(val(fd,'name')),family_id:val(fd,'family_id'),parent_id:val(fd,'parent_id')||null,sort_order:num(fd,'sort_order')||0,description:val(fd,'description')||null,is_active:bool(fd,'is_active'),show_on_site:bool(fd,'show_on_site'),show_in_menu:bool(fd,'show_in_menu'),is_featured:bool(fd,'is_featured')},item.id)});}
function openBrand(item={}){openDialog({title:item.id?'Editar marca':'Nova marca',fields:[{name:'name',label:'Nome',required:true},{name:'slug',label:'Slug'},{name:'logo_url',label:'Logo URL',type:'url'},{name:'description',label:'Descrição',type:'textarea',wide:true},{name:'is_active',label:'Ativa',type:'checkbox'}],values:{is_active:true,...item},onSubmit:fd=>save('brands',{name:val(fd,'name'),slug:val(fd,'slug')||slugify(val(fd,'name')),logo_url:val(fd,'logo_url')||null,description:val(fd,'description')||null,is_active:bool(fd,'is_active')},item.id)});}
async function openProduct(item){const {data:media}=await supabase.from('product_media').select('*').eq('tenant_id',state.tenant.id).eq('product_id',item.id).eq('is_primary',true).order('sort_order').limit(1).maybeSingle();openDialog({title:`Editar ${item.commercial_name||item.name}`,eyebrow:'Camada digital',fields:[{name:'commercial_name',label:'Nome comercial'},{name:'category_id',label:'Categoria',type:'select',options:state.categories.map(x=>({value:x.id,label:x.name}))},{name:'brand_id',label:'Marca',type:'select',options:state.brands.map(x=>({value:x.id,label:x.name}))},{name:'short_description',label:'Descrição curta',type:'textarea',wide:true},{name:'description',label:'Descrição completa',type:'textarea',wide:true,rows:6},{name:'primary_image_url',label:'Imagem principal URL',type:'url',wide:true},{name:'seo_title',label:'SEO title',wide:true},{name:'seo_description',label:'SEO description',type:'textarea',wide:true},{name:'published',label:'Publicado',type:'checkbox'},{name:'is_featured',label:'Destaque',type:'checkbox'},{name:'is_new',label:'Novidade',type:'checkbox'}],values:{...item,primary_image_url:media?.url||''},onSubmit:async fd=>{const updated=await save('products',{commercial_name:val(fd,'commercial_name')||null,category_id:val(fd,'category_id')||null,brand_id:val(fd,'brand_id')||null,short_description:val(fd,'short_description')||null,description:val(fd,'description')||null,seo_title:val(fd,'seo_title')||null,seo_description:val(fd,'seo_description')||null,published:bool(fd,'published'),is_featured:bool(fd,'is_featured'),is_new:bool(fd,'is_new')},item.id);const url=val(fd,'primary_image_url');if(url){if(media){const {error}=await supabase.from('product_media').update({url,alt_text:updated.commercial_name||updated.name}).eq('tenant_id',state.tenant.id).eq('id',media.id);if(error)throw error;}else{const {error}=await supabase.from('product_media').insert({tenant_id:state.tenant.id,product_id:item.id,url,alt_text:updated.commercial_name||updated.name,is_primary:true,sort_order:0});if(error)throw error;}}}});}
function openCollection(item={}){openDialog({title:item.id?'Editar coleção':'Nova coleção',fields:[{name:'name',label:'Nome',required:true},{name:'slug',label:'Slug'},{name:'description',label:'Descrição',type:'textarea',wide:true},{name:'cover_url',label:'Capa URL',type:'url',wide:true},{name:'status',label:'Status',type:'select',required:true,options:['active','inactive','archived'].map(x=>({value:x,label:statusLabels[x]}))},{name:'show_on_site',label:'Exibir no site',type:'checkbox'},{name:'starts_at',label:'Início',type:'datetime-local'},{name:'ends_at',label:'Fim',type:'datetime-local'}],values:{status:'active',...item,starts_at:item.starts_at?.slice?.(0,16)||'',ends_at:item.ends_at?.slice?.(0,16)||''},onSubmit:fd=>save('collections',{name:val(fd,'name'),slug:val(fd,'slug')||slugify(val(fd,'name')),description:val(fd,'description')||null,cover_url:val(fd,'cover_url')||null,status:val(fd,'status'),show_on_site:bool(fd,'show_on_site'),starts_at:val(fd,'starts_at')||null,ends_at:val(fd,'ends_at')||null},item.id)});}
function openLook(item={}){openDialog({title:item.id?'Editar look':'Novo look',fields:[{name:'name',label:'Nome',required:true},{name:'slug',label:'Slug'},{name:'occasion',label:'Ocasião'},{name:'description',label:'Descrição',type:'textarea',wide:true},{name:'cover_url',label:'Capa URL',type:'url',wide:true},{name:'status',label:'Status',type:'select',required:true,options:['draft','active','inactive','archived'].map(x=>({value:x,label:statusLabels[x]}))},{name:'published',label:'Publicado',type:'checkbox'}],values:{status:'draft',...item},onSubmit:fd=>save('looks',{name:val(fd,'name'),slug:val(fd,'slug')||slugify(val(fd,'name')),occasion:val(fd,'occasion')||null,description:val(fd,'description')||null,cover_url:val(fd,'cover_url')||null,status:val(fd,'status'),published:bool(fd,'published')},item.id)});}
async function openCollectionItems(item){const [{data:p},{data:links}]=await Promise.all([supabase.from('products').select('id,name,commercial_name').eq('tenant_id',state.tenant.id).order('name'),supabase.from('collection_products').select('product_id').eq('tenant_id',state.tenant.id).eq('collection_id',item.id)]);openDialog({title:`Produtos · ${item.name}`,fields:[{name:'products',label:'Produtos',type:'multiselect',wide:true,size:12,options:(p||[]).map(x=>({value:x.id,label:x.commercial_name||x.name})),value:(links||[]).map(x=>x.product_id)}],onSubmit:async fd=>{const selected=fd.getAll('products').map(String);const {error:de}=await supabase.from('collection_products').delete().eq('tenant_id',state.tenant.id).eq('collection_id',item.id);if(de)throw de;if(selected.length){const {error}=await supabase.from('collection_products').insert(selected.map((product_id,i)=>({tenant_id:state.tenant.id,collection_id:item.id,product_id,sort_order:i})));if(error)throw error;}await audit('update_items','collections',item.id,{count:selected.length});}});}
async function openLookItems(item){const [{data:p},{data:links}]=await Promise.all([supabase.from('products').select('id,name,commercial_name').eq('tenant_id',state.tenant.id).order('name'),supabase.from('look_items').select('product_id').eq('tenant_id',state.tenant.id).eq('look_id',item.id)]);openDialog({title:`Produtos · ${item.name}`,fields:[{name:'products',label:'Produtos',type:'multiselect',wide:true,size:12,options:(p||[]).map(x=>({value:x.id,label:x.commercial_name||x.name})),value:(links||[]).map(x=>x.product_id)}],onSubmit:async fd=>{const selected=fd.getAll('products').map(String);const {error:de}=await supabase.from('look_items').delete().eq('tenant_id',state.tenant.id).eq('look_id',item.id);if(de)throw de;if(selected.length){const {error}=await supabase.from('look_items').insert(selected.map((product_id,i)=>({tenant_id:state.tenant.id,look_id:item.id,product_id,sort_order:i})));if(error)throw error;}await audit('update_items','looks',item.id,{count:selected.length});}});}

async function openSiteSettings(){const {data:item}=await supabase.from('site_settings').select('*').eq('tenant_id',state.tenant.id).single();openDialog({title:'Configurações do site',fields:[{name:'brand_name',label:'Marca',required:true},{name:'slogan',label:'Slogan',wide:true},{name:'whatsapp',label:'WhatsApp'},{name:'instagram',label:'Instagram'},{name:'address',label:'Endereço',wide:true},{name:'map_url',label:'Mapa URL',type:'url',wide:true},{name:'seo_title',label:'SEO title',wide:true},{name:'seo_description',label:'SEO description',type:'textarea',wide:true},{name:'is_published',label:'Publicar configurações',type:'checkbox'}],values:item||{},onSubmit:async fd=>{const {error}=await supabase.from('site_settings').update({brand_name:val(fd,'brand_name'),slogan:val(fd,'slogan')||null,whatsapp:val(fd,'whatsapp')||null,instagram:val(fd,'instagram')||null,address:val(fd,'address')||null,map_url:val(fd,'map_url')||null,seo_title:val(fd,'seo_title')||null,seo_description:val(fd,'seo_description')||null,is_published:bool(fd,'is_published')}).eq('tenant_id',state.tenant.id);if(error)throw error;await audit('update','site_settings',null);}});}
async function openBanner(item={}){openDialog({title:item.id?'Editar banner':'Novo banner',fields:[{name:'title',label:'Título',required:true},{name:'subtitle',label:'Subtítulo',wide:true},{name:'image_url',label:'Imagem URL',type:'url',wide:true},{name:'cta_label',label:'Texto do botão'},{name:'cta_url',label:'URL do botão',type:'url'},{name:'sort_order',label:'Ordem',type:'number'},{name:'starts_at',label:'Início',type:'datetime-local'},{name:'ends_at',label:'Fim',type:'datetime-local'},{name:'is_active',label:'Ativo',type:'checkbox'}],values:{sort_order:0,is_active:true,...item,starts_at:item.starts_at?.slice?.(0,16)||'',ends_at:item.ends_at?.slice?.(0,16)||''},onSubmit:fd=>save('site_banners',{title:val(fd,'title'),subtitle:val(fd,'subtitle')||null,image_url:val(fd,'image_url')||null,cta_label:val(fd,'cta_label')||null,cta_url:val(fd,'cta_url')||null,sort_order:num(fd,'sort_order')||0,starts_at:val(fd,'starts_at')||null,ends_at:val(fd,'ends_at')||null,is_active:bool(fd,'is_active')},item.id)});}
async function openCampaign(item={}){openDialog({title:item.id?'Editar campanha':'Nova campanha',fields:[{name:'name',label:'Nome',required:true},{name:'objective',label:'Objetivo',wide:true},{name:'channel',label:'Canal'},{name:'status',label:'Status',type:'select',required:true,options:['draft','planned','active','paused','completed','archived'].map(x=>({value:x,label:statusLabels[x]}))},{name:'starts_at',label:'Início (Brasília)',type:'datetime-local'},{name:'ends_at',label:'Fim (Brasília)',type:'datetime-local'},{name:'budget',label:'Orçamento',type:'number',step:'0.01'},{name:'notes',label:'Observações',type:'textarea',wide:true,rows:8}],values:{status:'draft',...item,starts_at:marketingLocal(item.starts_at),ends_at:marketingLocal(item.ends_at)},onSubmit:fd=>save('marketing_campaigns',{name:val(fd,'name'),objective:val(fd,'objective')||null,channel:val(fd,'channel')||null,status:val(fd,'status'),starts_at:marketingTimestamp(val(fd,'starts_at'),item.starts_at),ends_at:marketingTimestamp(val(fd,'ends_at'),item.ends_at),budget:num(fd,'budget'),notes:val(fd,'notes')||null},item.id)});}
async function openContent(item={},stillHere=null){const {data:campaigns,error}=await supabase.from('marketing_campaigns').select('id,name').eq('tenant_id',state.tenant.id).order('name');if(stillHere&&!stillHere())return;if(error)throw error;openDialog({title:item.id?'Editar conteúdo':'Novo conteúdo',fields:[{name:'title',label:'Título interno',required:true},{name:'campaign_id',label:'Campanha',type:'select',options:(campaigns||[]).map(x=>({value:x.id,label:x.name}))},{name:'channel',label:'Canal',required:true},{name:'content_type',label:'Tipo',type:'select',required:true,options:['post','reel','story','email','whatsapp','other'].map(x=>({value:x,label:x}))},{name:'status',label:'Status',type:'select',required:true,options:['idea','planned','production','ready','scheduled','published','archived'].map(x=>({value:x,label:statusLabels[x]}))},{name:'scheduled_at',label:'Data editorial (Brasília)',type:'datetime-local'},{name:'media_url',label:'Mídia URL',type:'url',wide:true},{name:'caption',label:'Legenda / texto',type:'textarea',wide:true,rows:6}],values:{channel:'instagram',content_type:'post',status:'idea',...item,scheduled_at:marketingLocal(item.scheduled_at)},onSubmit:fd=>save('marketing_content',{title:val(fd,'title'),campaign_id:val(fd,'campaign_id')||null,channel:val(fd,'channel'),content_type:val(fd,'content_type'),status:val(fd,'status'),scheduled_at:marketingTimestamp(val(fd,'scheduled_at'),item.scheduled_at),media_url:val(fd,'media_url')||null,caption:val(fd,'caption')||null,published_at:val(fd,'status')==='published'?(item.status==='published'?(item.published_at||null):(item.published_at||new Date().toISOString())):item.published_at||null},item.id)});}
async function openClient(item={}){openDialog({title:item.id?'Editar cliente':'Novo cliente',fields:[{name:'name',label:'Nome',required:true},{name:'phone',label:'Telefone'},{name:'email',label:'E-mail',type:'email'},{name:'birthday',label:'Aniversário',type:'date'},{name:'clothing_size',label:'Tamanho roupa'},{name:'pants_size',label:'Tamanho calça'},{name:'shoe_size',label:'Tamanho calçado'},{name:'preferred_colors',label:'Cores preferidas (separadas por vírgula)',wide:true},{name:'preferred_styles',label:'Estilos preferidos (separados por vírgula)',wide:true},{name:'notes',label:'Observações',type:'textarea',wide:true},{name:'marketing_consent',label:'Consentiu receber comunicações',type:'checkbox'}],values:{...item,preferred_colors:(item.preferred_colors||[]).join(', '),preferred_styles:(item.preferred_styles||[]).join(', ')},onSubmit:fd=>save('customers',{name:val(fd,'name'),phone:val(fd,'phone')||null,email:val(fd,'email')||null,birthday:val(fd,'birthday')||null,clothing_size:val(fd,'clothing_size')||null,pants_size:val(fd,'pants_size')||null,shoe_size:val(fd,'shoe_size')||null,preferred_colors:val(fd,'preferred_colors')?val(fd,'preferred_colors').split(',').map(x=>x.trim()).filter(Boolean):null,preferred_styles:val(fd,'preferred_styles')?val(fd,'preferred_styles').split(',').map(x=>x.trim()).filter(Boolean):null,notes:val(fd,'notes')||null,marketing_consent:bool(fd,'marketing_consent')},item.id)});}
function openNewUser(){openDialog({title:'Novo usuário interno',eyebrow:'Equipe',fields:[{name:'display_name',label:'Nome',required:true},{name:'email',label:'E-mail',type:'email',required:true},{name:'password',label:'Senha inicial',type:'password',required:true},{name:'role',label:'Papel',type:'select',required:true,options:['owner','manager','staff'].map(x=>({value:x,label:roleLabels[x]}))}],values:{role:'staff'},onSubmit:async fd=>{if(storeFormat(val(fd,'password')))throw Error('Formato reservado à loja.');await invokeUsers({action:'create',display_name:val(fd,'display_name'),email:val(fd,'email'),password:val(fd,'password'),role:val(fd,'role')});await audit('create_user','members',null,{email:val(fd,'email'),role:val(fd,'role')});}});}
function openEditUser(u){openDialog({title:`Editar ${u.display_name}`,eyebrow:'Equipe',fields:[{name:'display_name',label:'Nome',required:true},{name:'role',label:'Papel',type:'select',required:true,options:['owner','manager','staff'].map(x=>({value:x,label:roleLabels[x]}))},{name:'status',label:'Status',type:'select',required:true,options:[{value:'active',label:'Ativo'},{value:'suspended',label:'Suspenso'}]}],values:u,onSubmit:async fd=>{await invokeUsers({action:'update_member',user_id:u.user_id,display_name:val(fd,'display_name'),role:val(fd,'role'),status:val(fd,'status')});await audit('update_user','members',null,{user_id:u.user_id,role:val(fd,'role'),status:val(fd,'status')});}});}
function openPasswordUser(id){openDialog({title:'Definir nova senha',eyebrow:'Equipe',fields:[{name:'password',label:'Nova senha',type:'password',required:true}],onSubmit:async fd=>{if(storeFormat(val(fd,'password')))throw Error('Formato reservado à loja.');await invokeUsers({action:'set_password',user_id:id,password:val(fd,'password')});await audit('set_password','members',null,{user_id:id});}});}

content.addEventListener('submit',e=>{const form=e.target.closest('[data-mk-filters]');if(!form)return;e.preventDefault();const fd=new FormData(form);mkRoute({q:String(fd.get('q')||'').trim().slice(0,150),brand:fd.get('brand'),format:fd.get('format'),status:fd.get('status')});});
content.addEventListener('input',e=>{const input=e.target.closest('[data-filter-input]');if(!input)return;const q=input.value.trim().toLowerCase();$$('[data-filter-row]',content).forEach(r=>r.hidden=!r.dataset.filterRow.includes(q));});
content.addEventListener('click',async e=>{
  const b=e.target.closest('[data-action]');if(!b)return;const {action,id}=b.dataset;
  try{
    if(action==='new-family')openFamily();
    else if(action==='edit-family')openFamily(state.families.find(x=>x.id===id));
    else if(action==='new-category')openCategory();
    else if(action==='edit-category')openCategory(state.categories.find(x=>x.id===id));
    else if(action==='new-brand')openBrand();
    else if(action==='edit-brand')openBrand(state.brands.find(x=>x.id===id));
    else if(action==='edit-product')await openProduct(state.products.find(x=>x.id===id));
    else if(action==='new-collection')openCollection();
    else if(action==='edit-collection')openCollection(state.collections.find(x=>x.id===id));
    else if(action==='collection-items')await openCollectionItems(state.collections.find(x=>x.id===id));
    else if(action==='new-look')openLook();
    else if(action==='edit-look')openLook(state.looks.find(x=>x.id===id));
    else if(action==='look-items')await openLookItems(state.looks.find(x=>x.id===id));
    else if(action==='edit-site-settings')await openSiteSettings();
    else if(action==='new-banner')await openBanner();
    else if(action==='edit-banner'){const {data}=await supabase.from('site_banners').select('*').eq('tenant_id',state.tenant.id).eq('id',id).single();await openBanner(data);}
    else if(action==='advanced-plan'&&adminLabIsEnabled('planner'))await marketingNavigate({plan:'agenda'});
    else if(action==='open-planner')await marketingNavigate({campaign:id,tab:'overview'});
    else if(action==='back-marketing')await marketingNavigate({});
    else if(action==='back-planner')await (id?mkRoute({campaign:id,item:null,tab:marketingParams().get('tab')||'overview'}):marketingNavigate({}));
    else if(action==='planner-tab')await mkRoute({tab:id,item:null});
    else if(action==='planner-month')await mkRoute({tab:'calendar',month:id,day:null,week:null,span:'month'});
    else if(action==='planner-day')await mkRoute({tab:'calendar',day:id||null});
    else if(action==='mk-span'){const p=marketingParams(),today=mkDay(new Date()),month=p.get('month')||today.slice(0,7);await mkRoute({span:id,month,week:p.get('day')||p.get('week')||(today.startsWith(month)?today:month+'-01'),day:null});}
    else if(action==='mk-week')await mkRoute({span:'week',week:id,month:id.slice(0,7),day:null});
    else if(action==='mk-today'){const today=mkDay(new Date());await mkRoute({month:today.slice(0,7),week:today,day:today});}
    else if(action==='mk-clear')await mkRoute({q:null,brand:null,format:null,status:null});
    else if(action==='mk-new-day'&&canManage()&&mkValidDay(id)){await openContent({campaign_id:marketingParams().get('campaign'),scheduled_at:marketingTimestamp(id+'T00:00',null)});}
    else if(action==='mk-jump'){const target=document.getElementById(id);if(target&&content.contains(target))target.scrollIntoView({block:'start',behavior:'auto'});}
    else if(action==='planner-materials')await (adminLabIsEnabled('planner')&&marketingParams().has('plan')?marketingNavigate({campaign:id,tab:'materials'}):mkRoute({campaign:id,tab:'materials',item:null}));
    else if(action==='view-content')await mkRoute({item:id});
    else if(action==='copy-text'){const source=b.closest('.mk-note-body')?.querySelector('[data-copy-source]');if(!source)return;if(!navigator.clipboard?.writeText)throw new Error('Cópia automática indisponível; selecione o texto manualmente.');await navigator.clipboard.writeText(source.textContent);b.textContent='Copiado';}
    else if(action==='new-campaign'&&canManage())await openCampaign();
    else if(action==='edit-campaign'&&canManage()){const {data,error}=await supabase.from('marketing_campaigns').select('*').eq('tenant_id',state.tenant.id).eq('id',id).single();if(error)throw error;await openCampaign(data);}
    else if(action==='new-content'&&canManage())await openContent(id?{campaign_id:id}:{});
    else if(action==='edit-content'&&canManage()){const {data,error}=await supabase.from('marketing_content').select('*').eq('tenant_id',state.tenant.id).eq('id',id).single();if(error)throw error;await openContent(data);}
    else if(action==='new-client')await openClient();
    else if(action==='edit-client'){const {data}=await supabase.from('customers').select('*').eq('tenant_id',state.tenant.id).eq('id',id).single();await openClient(data);}
    else if(action==='new-user')openNewUser();
    else if(action==='edit-user')openEditUser(JSON.parse(b.dataset.json));
    else if(action==='password-user')openPasswordUser(id);
  }catch(error){showError(error);}
});

supabase.auth.onAuthStateChange((event,session)=>{
  if(document.getElementById('storeConsole')){
    if(session&&event==='SIGNED_IN'){sessionStorage.removeItem('luff-store-access-v1');location.reload();}
    return;
  }
  if(event==='PASSWORD_RECOVERY' && session && resetForm){
    closeAdminLabs();
    forceCloseDialog();
    closeAdminMenu(false);
    uxReset();
    marketingMediaUI.closeViewer();
    recoverySession=session;
    $('#resetError').textContent='';
    authMode('reset');
    return;
  }
  if(event==='SIGNED_OUT'){ recoverySession=null; showLogin(); }
  if(event==='TOKEN_REFRESHED'&&session) state.session=session;
});

bootstrapSession();
