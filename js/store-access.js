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
 root.className='store-panel';
 root.id='storeConsole';
 root.innerHTML='<header><strong>LUFF · Loja</strong>'+button('reload','Atualizar')+button('logout','Sair')+'</header><nav>'+
   ['Início','Produtos','Planner','Marketing'].map(v=>button('tab',v,v)).join('')+'</nav><p role="status"></p><section></section>';
 document.querySelector('#loginForm').reset();
 document.querySelector('#loginView').hidden=true;
 document.body.append(root);
 const msg=root.querySelector('[role=status]'),area=root.querySelector('section');
 const item=id=>data.items.find(x=>x.id===id);
 let view='Início';
 function render(){
  for(const b of root.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.dataset.key===view));
  area.innerHTML='<h1>'+html(view)+'</h1>';
  if(view==='Produtos'){
   area.insertAdjacentHTML('beforeend','<input type="search" placeholder="Nome ou código" aria-label="Pesquisar produtos"><div></div>');
   const search=area.querySelector('input');
   search.oninput=()=>{
    area.querySelector('div').innerHTML=data.products.map(p=>{
      const vs=data.variants.filter(v=>v.product_id===p.id);
      if(![p.name,p.commercial_name,p.sku_base,...vs.map(v=>v.sku)].join(' ').toLowerCase().includes(search.value.toLowerCase()))return '';
      return '<article><h2>'+html(p.commercial_name||p.name)+'</h2>'+html(p.sku_base)+' · '+money(p.price)+
        (p.status==='draft'?'<p>Rascunho · confirmar disponibilidade</p>':'')+
        (vs.map(v=>'<p>'+html(v.sku)+' · '+money(v.price_override??p.price)+' · Estoque '+html(v.stock_quantity??v.stock_status??'a confirmar')+'</p>').join('')||'<p>Estoque a confirmar</p>')+'</article>';
    }).join('')||'<p>Nenhum produto encontrado.</p>';
   };search.oninput();return;
  }
  const cards=list=>list.map(i=>{
   const files=data.files.filter(m=>m.content_id===i.id);
   const campaign=data.campaigns.find(c=>c.id===i.campaign_id);
   return '<article><small>'+html(campaign?.name||'Marketing')+' · '+html(i.channel)+'</small><h2>'+html(i.title)+'</h2><p>'+
    date(i.scheduled_at)+' · '+html(labels[i.status])+'</p>'+
    (i.caption?'<details><summary>Legenda</summary><p>'+html(i.caption)+'</p>'+button('copy','Copiar legenda',i.id)+'</details>':'')+
    files.map((m,n)=>'<div>'+button('preview','Ver arte final '+(n+1),m.id)+button('download','Baixar',m.id)+'</div>').join('')+
    (i.status!=='published'?'<label>Foto de referência do produto<input type="file" accept="image/*" data-target="'+html(i.id)+'"></label>'+button('reference','Enviar foto',i.id):'')+
    (['scheduled','ready'].includes(i.status)?button('published','Confirmar postagem realizada',i.id):'')+'</article>';
  }).join('')||'<p>Nenhum conteúdo.</p>';
  if(view==='Início'){
    const open=data.items.filter(i=>i.status!=='published'),today=date(new Date());
    area.insertAdjacentHTML('beforeend','<h2>Hoje</h2>'+cards(open.filter(i=>date(i.scheduled_at)===today))+
     '<h2>Prontos e agendados nos demais dias</h2>'+cards(open.filter(i=>date(i.scheduled_at)!==today&&['ready','scheduled'].includes(i.status)))+
     '<h2>Outras pendências</h2>'+cards(open.filter(i=>date(i.scheduled_at)!==today&&!['ready','scheduled'].includes(i.status))));
  }else area.insertAdjacentHTML('beforeend',cards(data.items.filter(i=>view==='Marketing'||i.status!=='published')));
 }
 render();
 function exit(){sessionStorage.removeItem(storageKey);root.remove();location.replace(location.pathname);}
 root.onclick=async e=>{
   const b=e.target.closest('button');if(!b||b.disabled)return;
   const {op,key:id}=b.dataset;
   b.disabled=true;msg.textContent='';
   try{
    if(op==='logout'){try{await send('logout');}finally{exit();}return;}
    if(op==='tab'){view=id;render();return;}
    if(op==='copy'){await navigator.clipboard.writeText(item(id).caption);msg.textContent='Legenda copiada.';return;}
    if(op==='reference'){
      const input=b.closest('article').querySelector('input');
      if(!input.files.length){alert('Selecione a foto do produto.');return;}
      const fd=new FormData();fd.set('session',session);fd.set('action',op);fd.set('id',id);
      fd.set('photo',await photo(input.files[0]),'produto.jpg');
      const r=await storeRequest(fd);input.value='';alert(r.duplicate?'Foto já vinculada.':'Foto enviada como referência.');return;
    }
    if(op==='download'||op==='preview'){
      const {url}=await send('download',{id,save:op==='download'});
      if(!root.isConnected||new URL(url).protocol!=='https:')return;
      if(op==='download'){
       const a=document.createElement('a');a.href=url;a.textContent='Salvar arquivo';a.rel='noreferrer';a.download='';b.after(a);a.click();return;
      }
      const old=b.parentElement.querySelector('video,img');
      if(old){old.remove();return;}
      const m=data.files.find(x=>x.id===id);
      const node=document.createElement(m.mime_type.startsWith('video/')?'video':'img');
      node.controls=true;node.playsInline=true;node.src=url;b.parentElement.append(node);return;
    }
    if(op==='published'){
     if(!confirm('A postagem “'+item(id).title+'” já foi feita? Isso só registra a confirmação.'))return;
     await send(op,{id});
    }
    data=await send('list');render();
   }catch(err){
    if(err.status===401){alert('Sessão da loja expirada ou encerrada. Entre novamente.');return exit();}
    alert(op==='reference'?'Confira o arquivo e tente enviar uma imagem menor em JPEG.':'Não foi possível concluir. Atualize a lista.');
   }finally{b.disabled=false;}
 };
 return true;
}
