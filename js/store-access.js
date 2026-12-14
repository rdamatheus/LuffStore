// Console isolado. A conta da loja não recebe uma sessão Auth do projeto compartilhado.
const storageKey='luff-store-access-v1';
const html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=x=>x==null?'Preço a confirmar':Number(x).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const labels={planned:'Planejado',production:'Em produção',ready:'Pronto',scheduled:'Agendado',published:'Publicado'};
const date=d=>d?new Date(d).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Sem data';
const button=(key,label,id='')=>`<button type="button" class="btn secondary" data-op="${key}" data-key="${html(id)}">${html(label)}</button>`;
import { SUPABASE_URL } from './luff-config.js';
// Only owner actions use the authenticated Supabase client.
async function call(client,body){
 const {data,error}=await client.functions.invoke('luff-store-access',{body});
 if(error||data?.error||!data)throw Object.assign(Error('Operação indisponível'),{status:error?.context?.status});
 return data;
}
// This endpoint reads JSON from the body regardless of MIME type.
// A simple POST avoids preflight and never sends an owner token or cookies.
async function storeRequest(body){
 const form=body instanceof FormData;
 const stage=form?body.get('action'):body.action;
 const failure=status=>Object.assign(Error('Falha no acesso da loja'),{stage,status});
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),form?90000:25000);
 try{
  const res=await fetch(new URL('/functions/v1/luff-store-access',SUPABASE_URL),{
   method:'POST',body:form?body:JSON.stringify(body),credentials:'omit',
   redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal
  });
  if(!res.ok)throw failure(res.status);
  const data=await res.json().catch(()=>null);
  if(!data||data.error)throw failure(502);
  return data;
 }finally{clearTimeout(timer);}
}
export async function setupStore(client,host){
 const info=await call(client,{action:'info'});
 if(!host.isConnected)return;
 const panel=document.createElement('section');
 panel.className='panel store-panel';
 panel.innerHTML='<h2>Celular da loja</h2><p>'+html(info.email)+' · Produtos e marketing</p>'+
  button('issue',info.staff?'Gerar nova senha da loja':'Criar acesso da loja')+
  '<p role="status"></p><p>Guarde a senha em local seguro. Ela aparece uma única vez. Não salve o acesso de proprietário no celular da loja.</p>';
 host.prepend(panel);
 if(info.staff){
  for(const b of host.querySelectorAll('[data-id]')){
   if(b.dataset.id!==info.staff)continue;
   if(b.dataset.action==='password-user')b.remove();
   if(b.dataset.action==='edit-user'){b.textContent='Status';b.addEventListener('click',()=>queueMicrotask(()=>{const role=document.querySelector('#entityForm [name=role]');if(role)for(const option of role.options)option.disabled=option.value!=='staff';}));}
  }
 }
 const b=panel.querySelector('button'),msg=panel.querySelector('[role=status]');
 b.onclick=async()=>{
  if(!confirm(info.staff?'Substituir a senha atual do celular da loja?':'Criar o acesso restrito para o celular da loja?'))return;
  b.disabled=true;
  try{
   const result=await call(client,{action:info.staff?'rotate':'setup'});
   if(!panel.isConnected)return;
   msg.textContent='Senha da loja (inclua Loja- e todos os caracteres)';
   const code=document.createElement('code');code.textContent=result.password;msg.append(code);
   b.disabled=false;b.textContent='Ocultar e atualizar equipe';b.onclick=()=>location.reload();
  }catch(err){
   msg.textContent=[401,403].includes(err.status)
    ?'Sessão de proprietário inválida ou sem permissão. Entre novamente e confira a Equipe.'
    :'Não foi possível confirmar a alteração. Atualize a equipe antes de tentar novamente.';
  }
 };
}

async function photo(file){
 if(!file||!file.type.startsWith('image/')||file.size>25*1024*1024)throw Error();
 const img=new Image(),url=URL.createObjectURL(file);
 try{
  img.src=url;await img.decode();
  const scale=Math.min(1,2560/Math.max(img.naturalWidth,img.naturalHeight));
  const c=document.createElement('canvas');
  c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale);
  const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',0.94));
  if(!blob||blob.size>8388608)throw Error();
  return blob;
 }finally{URL.revokeObjectURL(url);}
}

export async function storeLogin(client,credentials){
 let session;
 if(credentials){
  const result=await storeRequest({action:'login',...credentials});
  session=result.session;
  if(typeof session!=='string'||session.length!==64)throw Object.assign(Error(),{status:502});
  sessionStorage.setItem(storageKey,session);
 }else session=sessionStorage.getItem(storageKey);
 if(!session)return false;
 const send=(action,params={})=>storeRequest({action,session,...params});
 let data;
 try{data=await send('list');}catch(e){if([401,403].includes(e.status))sessionStorage.removeItem(storageKey);throw e;}
 const root=document.createElement('main');
 root.id='storeConsole';root.className='ops';
 document.querySelector('#loginForm').reset();
 document.querySelector('#loginView').hidden=true;
 document.body.append(root);
 root.innerHTML='<header><strong>LUFF <small>Digital</small><em>● Loja conectada</em></strong>'+button('reload','Atualizar')+button('logout','Sair')+'</header><nav>'+['Início','Produtos','Planner','Marketing'].map((v,i)=>button('tab',v,v).replace('>'+v,'><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+['M3 10L12 3L21 10V21H15V14H9V21H3Z','M4 7H20L22 21H2ZM8 9V6A4 4 0 0 1 16 6V9','M3 5H21V21H3ZM3 10H21M8 2V7M16 2V7M7 15H11','M3 10L20 4V18L3 13ZM6 14L8 21H11L10 15'][i]+'"/></svg>'+v)).join('')+'</nav><output role="status"></output><section></section>';
 const area=root.querySelector('section'),msg=root.querySelector('output');
 let view='Início',f={},cursor=day(),period='Semana',group='Para publicar',grid=false;
 const filters={},positions={},expanded={};
 function exit(){sessionStorage.removeItem(storageKey);location.replace(location.pathname);}
 const task=id=>data.tasks.find(x=>x.id===id);
 const item=id=>data.items.find(x=>x.id===id);
 const ready=i=>['ready','scheduled'].includes(i.status);
 const finals=i=>data.files.filter(x=>x.content_id===i.id);
 const due=i=>i.due_at||i.scheduled_at||null;
 const active=i=>!['published','approved','submitted'].includes(i.status);
 const late=i=>active(i)&&due(i)&&(i.due_at?Date.parse(i.due_at)<Date.now():day(due(i))<day());
 const brand=i=>{
   const t=norm(i.title);
   return t.includes('chao de giz')?(t.includes('luff')?'Ambas':'Chão de Giz'):t.includes('luff')?'LUFF STORE':'Sem marca';
 };
 const type=i=>i.channel==='whatsapp'?'WhatsApp':finals(i).length>1&&i.content_type==='post'?'Carrossel':({story:'Stories',post:'Feed',reel:'Reels',carousel:'Carrossel',whatsapp:'WhatsApp'}[i.content_type]||'Outros');
 const card=i=>{
   const top='<small>'+html(when(due(i)))+' · <b class="'+(late(i)?'late':'')+'">'+(late(i)?'Atrasado · ':'')+html(labels[i.status])+'</b></small><h3>'+html(i.title)+'</h3>';
   if(i.checklist)return '<article data-task="'+html(i.id)+'">'+top+taskBody(data,i,false)+'</article>';
   const files=finals(i);
   return '<article>'+top+'<small>'+html([brand(i),i.channel,type(i)].filter(Boolean).join(' · '))+'</small>'+
    (files.length?gallery(files,'download')+(files.length>1?button('share','Compartilhar todas',i.id):''):i.status==='published'||ready(i)?'<p>Sem arte final vinculada</p>':'')+
    (i.caption?'<details><summary>Legenda</summary><p>'+html(i.caption)+'</p>'+button('copy','Copiar legenda',i.id)+'</details>':'')+
    (active(i)?button('attach','Enviar referência',i.id):'')+(ready(i)?button('published','Já publiquei',i.id):'')+'</article>';
 };
 function products(){
   const attrs=(v,key)=>(v.attrs||[]).find(a=>a.code.startsWith(key));
   const by=(v,k)=>attrs(v,k)?.label||'';
   const vals=k=>[...new Set(data.variants.map(v=>by(v,k)).filter(Boolean))];
   const controls=search('Nome, marca ou código')+select('category','Categoria',data.categories,f)+select('maker','Marca',data.brands,f)+select('color','Cor',vals('cor'),f)+select('size','Tamanho',vals('tamanho'),f)+button('grid',grid?'Lista':'Grade');
   const result=data.products.map(p=>{
     const variants=data.variants.filter(v=>v.product_id===p.id);
     const maker=name(data.brands,p.brand_id);
     const term=norm(f.q).trim();
     if(f.category&&f.category!==p.category_id||f.maker&&f.maker!==p.brand_id)return '';
     const match=norm([p.name,p.commercial_name,p.sku_base,maker].join(' ')).includes(term);
     const vs=variants.filter(v=>(match||norm(v.sku).includes(term))&&(!f.color||by(v,'cor')===f.color)&&(!f.size||by(v,'tamanho')===f.size));
     if(!vs.length&&(!match||f.color||f.size))return '';
     vs.sort((a,b)=>by(a,'cor').localeCompare(by(b,'cor'))||(attrs(a,'tamanho')?.sort??99)-(attrs(b,'tamanho')?.sort??99)||a.sku.localeCompare(b.sku,'pt',{numeric:true}));
     const photos=data.photos.filter(x=>x.product_id===p.id&&/^(https:\/\/|\/(?!\/)|\.\.?\/)/i.test(x.url));
     const sizes=[...new Set(vs.map(v=>by(v,'tamanho')).filter(Boolean))];
     return '<article>'+(photos.length?gallery(photos,'product'):'<small>Sem foto</small>')+'<h3>'+html(p.commercial_name||p.name)+'</h3><small>'+html([maker,p.sku_base].filter(Boolean).join(' · '))+'</small><p>'+money(p.price)+'</p>'+
      (p.status==='draft'?'<small>Rascunho · confirmar disponibilidade</small>':'')+
      (p.sku_base?.startsWith('MODEL-')?'<p class="late">Modelo · preço de exemplo</p>':'')+
      (vs.length?'<details><summary>'+html(sizes.join(' · ')||'Ver estoque')+' ('+vs.length+')</summary>'+vs.map(v=>'<p>'+html([by(v,'cor'),by(v,'tamanho'),v.sku].filter(Boolean).join(' · '))+'<br>'+stock(v)+(v.price_override!=null&&Number(v.price_override)!==Number(p.price)?' · '+money(v.price_override):'')+'</p>').join('')+'</details>':'')+button('upload','Enviar foto',p.id)+'</article>';
   }).join('');
   return toolbar(controls)+'<div class="'+(grid?'tiles':'rows')+'">'+(result||empty)+'</div>';
 }
 function toolbar(s){return '<div class="tools">'+s+'</div>';}
 function search(label){return '<input type="search" data-filter="q" placeholder="'+label+'" aria-label="'+label+'" value="'+html(f.q)+'">';}
 function render(){
   for(const k of ['tasks','materials','categories','brands','photos','variants','files','campaigns'])data[k]??=[];
   f=filters[view]??={};
   for(const b of root.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.dataset.key===view));
   let page='<h1>'+view+'</h1>';
   const all=[...data.tasks,...data.items].sort((a,b)=>String(due(a)||'z').localeCompare(String(due(b)||'z')));
   const list=xs=>'<div class="rows">'+(xs.map(card).join('')||empty)+'</div>';
   const history=xs=>'<div class="rows">'+(xs.map(x=>record(data,x,false)).join('')||empty)+'</div>';
   if(view==='Início'){
     const pending=all.filter(active),today=day();
     page+='<small>'+when(new Date())+' · Brasília</small>'+toolbar(button('upload','Enviar materiais')+button('history','Meus envios'));
     const groups=[['Hoje',pending.filter(x=>day(due(x))===today&&!late(x))],['Atrasados',pending.filter(late)],['Aguardando fotos',pending.filter(i=>i.status==='planned'&&!finals(i).length&&!data.materials.some(x=>x.content_id===i.id))],['Para publicar',pending.filter(ready)],['Próximos 7 dias',pending.filter(i=>day(due(i))>today&&day(due(i))<=shift(today,7))],['Fotos para refazer',data.materials.filter(x=>x.status==='returned')],['Envios recentes',data.materials.slice(0,5)]];
     page+=groups.map(([title,xs],j)=>'<details class="priority" data-group="'+j+'" '+((expanded[j]??(j===0))?'open':'')+'><summary>'+title+' <b>'+xs.length+'</b></summary>'+(j>=5?history(xs):list(xs))+'</details>').join('');
   }else if(view==='Produtos')page+=products();
   else{
     const planner=view==='Planner';
     if(!planner)page+=toolbar(['Para publicar','Em produção','Enviar materiais','Publicados','Acervo'].map(g=>choice('group',g,group)).join(''));
     const items=(planner?all:data.items).filter(i=>(!f.brand||brand(i)===f.brand||brand(i)==='Ambas'&&['Chão de Giz','LUFF STORE'].includes(f.brand))&&(!f.channel||i.channel===f.channel)&&(!f.type||type(i)===f.type)&&(!f.status||i.status===f.status)&&norm([i.title,i.instructions,i.caption,name(data.campaigns,i.campaign_id)].join(' ')).includes(norm(f.q)));
     const controls=toolbar(search('Buscar conteúdo')+select('brand','Marca',['LUFF STORE','Chão de Giz','Ambas','Sem marca'],f)+select('channel','Canal',[...new Set([...data.items.map(i=>i.channel).filter(Boolean),'whatsapp'])],f)+select('type','Formato',['Feed','Stories','Carrossel','Reels','WhatsApp','Outros'],f)+select('status','Situação',Object.entries(labels).map(([id,name])=>({id,name})),f));
     if(planner){
       page+=controls+toolbar(['Semana','Mês','Lista'].map(v=>choice('period',v,period)).join(''));
       if(period==='Lista')page+=list(items);
       else{
        const month=period==='Mês',start=month?cursor.slice(0,8)+'01':shift(cursor,-((new Date(cursor).getUTCDay()+6)%7));
        const end=month?nextMonth(start,1):shift(start,7);
        page+=toolbar(button('move','‹','-1')+button('move','Hoje','0')+button('move','›','1')+'<strong>'+short(start)+' — '+short(shift(end,-1))+'</strong>');
        page+='<div class="calendar">'+['S','T','Q','Q','S','S','D'].map(x=>'<small style="text-align:center">'+x+'</small>').join('')+'<span></span>'.repeat((new Date(start).getUTCDay()+6)%7);
        for(let d=start;d<end;d=shift(d,1)){
          const n=items.filter(i=>day(due(i))===d).length;
          page+=choice('jump',d,cursor,d.slice(-2)+(n?' •'+n:''));
        }
        page+='</div>';
        for(let d=start;d<end;d=shift(d,1)){
          const rows=items.filter(i=>day(due(i))===d);
          if(rows.length||d===cursor)page+='<h2 id="date-'+d+'">'+short(d)+(d===day()?' · Hoje':'')+'</h2>'+list(rows);
        }
       }
     }else if(group==='Enviar materiais')page+=button('upload','Adicionar fotos')+'<h2>Meus envios</h2>'+history(data.materials);
     else page+=controls+'<small>Marca identificada pelo título. O painel não publica nas redes.</small>'+list(items.filter(i=>group==='Para publicar'?ready(i):group==='Publicados'?i.status==='published':group==='Acervo'?finals(i).length:['planned','production'].includes(i.status)).sort((a,b)=>String(b.published_at||due(b)||'').localeCompare(String(a.published_at||due(a)||''))));
   }
   area.innerHTML=page;
   for(const el of area.querySelectorAll('[data-group]'))el.ontoggle=()=>{if(el.isConnected)expanded[el.dataset.group]=el.open;};
   previews(area,data,send);
 }
 render();
 area.oninput=e=>{
   const key=e.target.dataset.filter;
   if(!key)return;
   f[key]=e.target.value;
   const pos=e.target.selectionStart;
   render();
   const input=area.querySelector('[data-filter="'+key+'"]');input?.focus({preventScroll:true});
   if(key==='q')input.setSelectionRange(pos,pos);
 };
 async function refresh(){
   const y=scrollY;
   msg.textContent='Atualizando…';
   data=await send('list');render();scrollTo(0,y);msg.textContent='Atualizado';
 }
 root.onclick=async e=>{
   const b=e.target.closest('button[data-op]');if(!b)return;
   const {op,key:id}=b.dataset;
   if(op==='taskPhoto'){
    const t=task(id);
    upload(data,session,{task_id:id,product_id:t.product_id,campaign_id:t.campaign_id},refresh);return;
   }
   b.disabled=true;msg.textContent='';
   try{
    if(op==='logout'){try{await send('logout');}finally{exit();}return;}
    if(op==='tab'){positions[view]=scrollY;view=id;render();scrollTo(0,positions[view]||0);return;}
    if(op==='history'){view='Marketing';group='Enviar materiais';render();scrollTo(0,0);return;}
    if(op==='grid')grid=!grid;
    else if(op==='period')period=id;
    else if(op==='group'){group=id;filters[view]={};}
    else if(op==='move')cursor=id==='0'?day():period==='Mês'?nextMonth(cursor,+id):shift(cursor,7*id);
    else if(op==='jump'){cursor=id;render();document.getElementById('date-'+id)?.scrollIntoView();return;}
    else if(op==='copy'){
      try{await navigator.clipboard.writeText(item(id).caption);msg.textContent='Legenda copiada';}
      catch{const d=modal('Copiar legenda','<textarea readonly>'+html(item(id).caption)+'</textarea>');d.querySelector('textarea').select();}
      return;
    }else if(op==='attach'||op==='upload'){
      upload(data,session,op==='attach'?{content_id:id}:{product_id:id},refresh);return;
    }else if(op==='published'){
      if(!confirm('“'+item(id).title+'” já foi publicado? O painel só registra a confirmação.'))return;
      await send(op,{id});return await refresh();
    }else if(op==='check'||op==='finish'){
      const checked=[...b.closest('article').querySelectorAll('input:checked')].map(x=>+x.value);
      if(op==='finish'&&checked.length!==task(id).checklist.length)return alert('Complete o checklist antes de enviar.');
      await send('progress',{id,checked,revision:task(id).revision,submit:op==='finish'});return await refresh();
    }else if(op==='reload')return await refresh();
    else if(op==='share')return await share(finals(item(id)),send);
    else return await mediaClick(b,data,send);
    render();
   }catch(err){
    if(err.status===401){alert('Sessão expirada. Entre novamente.');return exit();}
    if(err.name!=='AbortError')alert('Não foi possível confirmar a operação. Atualize a lista e confira antes de repetir.');
   }finally{b.disabled=false;}
 };
 return true;
}

Object.assign(labels,{open:'Aberta',submitted:'Em revisão',returned:'Ajustes solicitados',approved:'Aprovado'});
const empty='<p class="quiet">Nenhum item aqui.</p>';
const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const zone='America/Sao_Paulo';
const day=(x=new Date())=>x?new Date(x).toLocaleDateString('sv-SE',{timeZone:zone}):'';
const when=x=>x?date(x)+' · '+new Date(x).toLocaleTimeString('pt-BR',{timeZone:zone,hour:'2-digit',minute:'2-digit'}):'Sem data';
const short=x=>date(x+'T12:00:00Z');
const shift=(x,n)=>new Date(Date.parse(x)+n*86400000).toISOString().slice(0,10);
function nextMonth(x,n){const d=new Date(x);d.setUTCMonth(d.getUTCMonth()+n,1);return d.toISOString().slice(0,10);}
const name=(rows,id)=>rows?.find(x=>x.id===id)?.name||rows?.find(x=>x.id===id)?.title||'';
const stock=v=>v.stock_status==='unknown'?'Estoque a confirmar':v.stock_quantity!=null?'Estoque '+html(v.stock_quantity):({in_stock:'Disponível',out_of_stock:'Esgotado',low_stock:'Estoque baixo'}[v.stock_status]||'Estoque a confirmar');
const choice=(op,key,current,label=key)=>button(op,label,key).replace('<button','<button aria-pressed="'+(key===current)+'"');
const select=(key,label,rows,f={})=>'<select name="'+key+'" data-filter="'+key+'" aria-label="'+html(label)+'"><option value="">'+html(label)+'</option>'+rows.map(x=>'<option value="'+html(x.id??x)+'" '+(f[key]===(x.id??x)?'selected':'')+'>'+html(x.name||x.title||x)+'</option>').join('')+'</select>';
function modal(title,body){
 const d=document.createElement('dialog');d.className='ops sheet';
 d.innerHTML='<header><h2>'+html(title)+'</h2>'+button('close','Fechar')+'</header><section>'+body+'</section>';
 d.querySelector('button').onclick=()=>d.close();
 document.body.append(d);d.onclose=()=>d.remove();d.showModal();return d;
}
function linked(data,x){
 return html([name(data.products,x.product_id),name(data.campaigns,x.campaign_id),name(data.items,x.content_id),name(data.tasks,x.task_id)].filter(Boolean).join(' · '));
}
const review=(x,kind)=>x.status==='submitted'?'<div data-kind="'+kind+'">'+button('approved','Aprovar',x.id)+button('returned','Solicitar ajustes',x.id)+'</div>':'';
function taskBody(data,x,owner){
 const edit=!owner&&['open','returned'].includes(x.status);
 return '<small>'+linked(data,x)+'</small><p>'+html(x.instructions)+'</p><p class="late">'+html(x.feedback)+'</p>'+
 x.checklist.map((line,i)=>'<label><input type="checkbox" value="'+i+'" '+(x.checked.includes(i)?'checked ':'')+(edit?'':'disabled')+'> '+html(line)+'</label>').join('')+
 (edit?((x.checklist.length?button('check','Salvar progresso',x.id):'')+button('taskPhoto','Enviar fotos',x.id)+button('finish','Concluir tarefa',x.id)):owner?review(x,'task'):'');
}
function record(data,x,owner){
 return '<article><small>Loja · '+when(x.created_at)+'</small><h3>'+(linked(data,x)||'Material avulso')+'</h3><p>'+html(x.observation)+'</p>'+gallery([x],owner?'inspect':'material')+'<small>'+html(labels[x.status]||'Referência enviada')+'</small><p class="late">'+html(x.feedback)+'</p>'+(owner?review(x,'photo'):'')+'</article>';
}
function gallery(rows,action){
 return '<div class="strip">'+rows.map((x,j)=>'<figure data-source="'+action+'" data-id="'+html(x.id)+'" data-url="'+html(x.url)+'"><button type="button" data-op="zoom" aria-label="Ampliar '+(j+1)+'"><span>'+(j+1)+'</span><i>Ver</i></button>'+(action==='product'?'':button('save','Baixar'))+'</figure>').join('')+'</div>';
}
async function source(el,data,send,save=false){
 const {id,source,url}=el.dataset;
 const ref=data.materials.some(x=>x.id===id&&x.ref);
 const address=new URL(source==='product'?url:(await send(source,{id,ref,save})).url,location.href);
 if(address.protocol!=='https:')throw Error();
 return address.href;
}
function visual(el,data,url,full){
 const video=data.files?.find(x=>x.id===el.dataset.id)?.mime_type?.startsWith('video/')||/\.(webm|mp4)(\?|$)/i.test(url);
 const node=document.createElement(video?'video':'img');
 if(video){node.controls=full;node.playsInline=true;node.muted=!full;node.preload='metadata';}
 node.alt='Prévia';node.referrerPolicy='no-referrer';node.src=url;
 node.onerror=()=>node.replaceWith('Abrir novamente');
 return node;
}
const watchers=new WeakMap();
function previews(area,data,send){
 watchers.get(area)?.disconnect();
 const io=new IntersectionObserver(entries=>entries.forEach(async entry=>{
  if(!entry.isIntersecting)return;
  const el=entry.target;io.unobserve(el);
  try{const url=await source(el,data,send);if(el.isConnected)el.querySelector('i').replaceWith(visual(el,data,url,false));}catch{}
 }));
 watchers.set(area,io);
 area.querySelectorAll('figure').forEach(el=>io.observe(el));
}
async function mediaClick(b,data,send){
 const el=b.closest('figure');if(!el)return;
 const save=b.dataset.op==='save',url=await source(el,data,send,save);
 if(!el.isConnected)return;
 if(save){const a=document.createElement('a');a.href=url;a.download='';a.rel='noreferrer';a.target='_blank';a.click();return;}
 const d=modal('Visualizar','');d.classList.add('viewer');
 const rows=[...el.parentElement.children],area=d.querySelector('section');
 let index=rows.indexOf(el),start;
 const show=async n=>{
   const next=(n+rows.length)%rows.length;
   const src=await source(rows[next],data,send);
   index=next;paint(src);
 };
 function paint(src){
   area.replaceChildren(visual(rows[index],data,src,true));
   if(rows.length>1){
    area.insertAdjacentHTML('beforeend','<div>'+button('prev','Anterior')+' '+(index+1)+' / '+rows.length+' '+button('next','Próxima')+'</div>');
    area.onclick=e=>{if(e.target.dataset.op)show(index+(e.target.dataset.op==='next'?1:-1)).catch(()=>alert('Não foi possível abrir a mídia.'));};
   }
 }
 area.ontouchstart=e=>start=e.touches[0].clientX;
 area.ontouchend=e=>{const dx=e.changedTouches[0].clientX-start;if(Math.abs(dx)>60&&rows.length>1)show(index+Math.sign(-dx)).catch(()=>alert('Atualize a galeria.'));};
 paint(url);
}
async function share(rows,send){
 if(!navigator.canShare||!navigator.share)return alert('Use Baixar em cada arte neste navegador.');
 const files=[];
 for(const x of rows){
  const {url}=await send('download',{id:x.id});
  if(new URL(url).protocol!=='https:')throw Error();
  const r=await fetch(url,{credentials:'omit'});if(!r.ok)throw Error();
  files.push(new File([await r.blob()],x.file_name,{type:x.mime_type}));
 }
 if(!navigator.canShare({files}))return alert('Use Baixar em cada arte neste dispositivo.');
 const d=modal('Artes prontas',button('send','Salvar ou compartilhar '+files.length+' arquivos'));
 d.querySelector('section button').onclick=async()=>{try{await navigator.share({files});d.close();}catch(e){if(e.name!=='AbortError')alert('Use Baixar em cada arte.');}};
}
function upload(data,session,target,refresh){
 const content=target.content_id;
 const d=modal('Enviar fotos','<form>'+(content?'<h3>'+html(name(data.items,content))+'</h3>':
 select('product_id','Produto',data.products,target)+select('campaign_id','Campanha',data.campaigns,target)+select('task_id','Tarefa',data.tasks.filter(x=>['open','returned'].includes(x.status)),target)+'<textarea name="observation" maxlength="1000" placeholder="Observação opcional"></textarea>')+
 '<div class="tools"><label class="pick">Câmera<input type="file" accept="image/*" capture="environment"></label><label class="pick">Galeria<input type="file" accept="image/*" multiple></label></div><small>Até 12 fotos de 25 MB por vez. Envio em JPEG.</small><div class="strip"></div><output role="status"></output>'+button('reference','Enviar fotos')+'</form>');
 const form=d.querySelector('form'),queue=[],strip=form.querySelector('.strip'),msg=form.querySelector('output');
 let busy=false;
 d.oncancel=e=>{if(busy)e.preventDefault();};
 d.addEventListener('close',()=>queue.forEach(x=>URL.revokeObjectURL(x.url)));
 form.onchange=e=>{
  if(!e.target.files)return;
  for(const file of e.target.files){
   if(queue.length>=12||file.size>25*1024*1024){msg.textContent='Limite excedido. Confira os arquivos selecionados.';continue;}
   const url=URL.createObjectURL(file),fig=document.createElement('figure');
   const x={file,url,fig};queue.push(x);fig.innerHTML='<img src="'+url+'" alt="Seleção">'+button('remove','Remover');
   fig.querySelector('button').onclick=()=>{queue.splice(queue.indexOf(x),1);URL.revokeObjectURL(url);fig.remove();};
   strip.append(fig);
  }
  e.target.value='';
 };
 form.querySelector('[data-op=reference]').onclick=async()=>{
  if(!queue.length)return alert('Selecione uma foto.');
  busy=true;
  const fields=Object.fromEntries(new FormData(form));
  const controls=d.querySelectorAll('button,input,select,textarea');controls.forEach(x=>x.disabled=true);
  const total=queue.length;let duplicates=0;
  try{
   while(queue.length){
    const x=queue[0],fd=new FormData();
    msg.textContent='Enviando '+(total-queue.length+1)+' de '+total;
    for(const [key,value] of Object.entries({...fields,session,action:content?'reference':'submitPhoto',id:content||''}))fd.set(key,value);
    fd.set('photo',await photo(x.file),'foto.jpg');
    const result=await storeRequest(fd);if(result.duplicate)duplicates++;
    x.fig.remove();URL.revokeObjectURL(x.url);queue.shift();
   }
   msg.textContent=(total-duplicates)+' enviada(s) · '+duplicates+' já vinculada(s)';
  }catch(e){msg.textContent=e.status===401?'Sessão expirada. Entre novamente.':'Envio interrompido. Confira a conexão e o formato. Fotos restantes na fila.';}
  finally{busy=false;controls.forEach(x=>x.disabled=false);if(total!==queue.length)try{await refresh();}catch{msg.textContent+=' Atualize o painel.';}}
 };
}
export async function ownerDesk(client){
 const send=(action,params={})=>call(client,{action,...params});
 let data=await send('desk');
 const d=modal('Tarefas e envios',''),area=d.querySelector('section');
 function render(){
  area.innerHTML='<details><summary>Nova tarefa para a loja</summary><form><input name="title" required maxlength="160" placeholder="Título"><label>Prazo em Brasília<input type="datetime-local" name="due_at" required></label><textarea name="instructions" maxlength="2000" placeholder="Instruções"></textarea><textarea name="checklist" placeholder="Checklist, um item por linha"></textarea>'+select('product_id','Produto',data.products)+select('campaign_id','Campanha',data.campaigns)+select('content_id','Conteúdo',data.items.filter(x=>x.status!=='published'))+'<button type="submit">Criar tarefa</button></form></details><h2>Tarefas</h2>'+
  (data.tasks.map(x=>'<article><small>'+when(x.due_at)+' · '+html(labels[x.status])+'</small><h3>'+html(x.title)+'</h3>'+taskBody(data,x,true)+'</article>').join('')||empty)+'<h2>Envios da loja</h2>'+(data.materials.map(x=>record(data,x,true)).join('')||empty);
  previews(area,data,send);
 }
 async function save(b,action,params){
  b.disabled=true;
  try{await send(action,params);data=await send('desk');render();}
  catch{alert('Não foi possível confirmar. Reabra a lista antes de repetir.');}finally{b.disabled=false;}
 }
 area.onsubmit=e=>{
  e.preventDefault();const fields=Object.fromEntries(new FormData(e.target));
  fields.due_at+=':00-03:00';fields.checklist=fields.checklist.split('\n').map(x=>x.trim()).filter(Boolean);
  if(!fields.title.trim()||fields.checklist.length>30||fields.checklist.some(x=>x.length>200))return alert('Informe o título e até 30 itens de 200 caracteres.');
  save(e.submitter||e.target.querySelector('button[type=submit]'),'assign',fields);
 };
 area.onclick=async e=>{
  const b=e.target.closest('[data-op]');if(!b)return;
  const {op:status,key:id}=b.dataset;
  if(['approved','returned'].includes(status)){
    const feedback=status==='returned'?prompt('Que ajustes a loja deve fazer?'):'';
    if(status==='returned'&&!feedback?.trim())return;
    await save(b,'review',{kind:b.parentElement.dataset.kind,id,status,feedback,revision:data.tasks.find(x=>x.id===id)?.revision});
  }else try{await mediaClick(b,data,send);}catch{alert('Não foi possível abrir o arquivo.');}
 };
 render();
}

