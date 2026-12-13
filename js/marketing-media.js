export function createMarketingMedia({supabase,state,content,esc,canManage,audit,flash}){
  const bucket='luff-marketing-media';
  const types={'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp','video/mp4':'.mp4','video/webm':'.webm'};
  const labels={reference:'Referência',draft:'Em produção',final:'Arte final'};
  const limit=50*1024*1024;
  const validUUID=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
  const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  const btn=(action,label,id='',style='secondary')=>`<button type="button" class="btn small ${style}" data-media-action="${esc(action)}" data-media-id="${esc(id)}">${esc(label)}</button>`;
  const options=selected=>Object.entries(labels).map(([k,v])=>`<option value="${k}" ${k===selected?'selected':''}>${v}</option>`).join('');
  const formatSize=n=>n>=1024*1024?`${(n/1024/1024).toFixed(1)} MB`:`${Math.ceil(n/1024)} KB`;
  let pendingPackage=null;
  const galleryUX=new URLSearchParams(location.search).get('media')!=='classic';
  let presentation=null,swipe=null;
  function ensureManager(){if(!canManage()||!state.tenant?.id)throw Error('Sem permissão para alterar mídias.');}
  function setStatus(node,msg,error=false){if(node?.isConnected){node.textContent=msg;node.classList.toggle('media-error',error);}}
  function inferType(name){return ({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',mp4:'video/mp4',webm:'video/webm'})[name.split('.').pop().toLowerCase()];}
  function validBytes(type,bytes){
    const b=new Uint8Array(bytes);const ascii=(s,n)=>String.fromCharCode(...b.slice(s,s+n));
    if(type==='image/jpeg')return b[0]===255&&b[1]===216&&b[2]===255;
    if(type==='image/png')return b[0]===137&&ascii(1,3)==='PNG'&&b[4]===13&&b[5]===10;
    if(type==='image/webp')return ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP';
    if(type==='video/mp4')return ascii(4,4)==='ftyp';
    if(type==='video/webm')return b[0]===26&&b[1]===69&&b[2]===223&&b[3]===163;
    return false;
  }
  async function list(contentId){
    const {data,error}=await supabase.from('marketing_media').select('*').eq('tenant_id',state.tenant.id).eq('content_id',contentId).order('sort_order').order('created_at').order('id');
    if(error)throw error;return data||[];
  }
  async function addAsset({content_id,file_name,mime_type,bytes,sha256,category,sort_order},tenant){
    ensureManager();if(state.tenant.id!==tenant)throw Error('Unidade alterada. Importação interrompida.');
    if(!validUUID(content_id)||!types[mime_type]||!labels[category]||typeof file_name!=='string'||!file_name.length||file_name.length>255||bytes.byteLength<1||bytes.byteLength>limit||!validBytes(mime_type,bytes))throw Error('Arquivo inválido ou formato não permitido.');
    if(!Number.isInteger(sort_order)||sort_order<0||sort_order>2147483647)throw Error('Ordem inválida.');
    const digest=await hash(bytes);if(sha256&&sha256!==digest)throw Error('Integridade do arquivo não conferiu.');
    const object_path=`${tenant}/${content_id}/${digest}${types[mime_type]}`;
    const find=async()=>{const {data,error}=await supabase.from('marketing_media').select('id').eq('tenant_id',tenant).eq('content_id',content_id).eq('sha256',digest).maybeSingle();if(error)throw error;return data;};
    if(await find())return 'duplicate';
    const store=supabase.storage.from(bucket);
    const {error:uploadError}=await store.upload(object_path,new Blob([bytes],{type:mime_type}),{contentType:mime_type,upsert:false,cacheControl:'60'});
    if(uploadError){
      if(await find())return 'duplicate';
      // A prior upload may have completed before its metadata write. Recover only after verifying bytes.
      const {data:existing,error:downloadError}=await store.download(object_path);
      if(downloadError||!existing||existing.size!==bytes.byteLength||await hash(await existing.arrayBuffer())!==digest)throw uploadError;
    }
    const {data,error}=await supabase.from('marketing_media').insert({tenant_id:tenant,content_id,file_name,mime_type,byte_size:bytes.byteLength,sha256:digest,object_path,category,sort_order}).select('id').single();
    if(error){if(await find())return 'duplicate';throw Error('Arquivo recebido, mas vínculo não salvo. Reimporte o mesmo arquivo para tentar recuperar o vínculo: '+error.message);}
    await audit('create','marketing_media',data.id,{content_id,category});
    return 'added';
  }
function mediaCard(r,final=false,index=0){
 return `<article class="mk-media-card ${final?'mk-final-slide':''}" data-media-row="${esc(r.id)}" ${final?`data-final-index="${index}" ${index?'hidden':''}`:''}><div class="mk-media-preview ${final?'mk-final-stage':''}" data-media-preview="${esc(r.id)}">${r.mime_type.startsWith('image/')?'Prévia de imagem':'Vídeo privado'}</div><div class="mk-media-file"><strong>${esc(r.file_name)}</strong><small>${esc(formatSize(r.byte_size))} · Ordem ${r.sort_order}</small></div><div class="row-actions">${btn('preview',galleryUX&&!final?'Abrir':'Visualizar ampliado',r.id)}${btn('download',galleryUX&&!final?'Baixar':'Baixar original',r.id)}</div>${canManage()?`<details class="mk-media-organize"><summary>Organizar arquivo</summary><div class="mk-media-edit"><label>Classificação<select data-media-edit-category>${options(r.category)}</select></label><label>Ordem<input type="number" min="0" max="2147483647" step="1" value="${r.sort_order}" data-media-order></label>${btn('save','Salvar organização',r.id)}</div></details>`:''}<p class="mk-media-status" data-media-row-status role="status"></p></article>`;
}
function galleryHTML(item,rows){
 const finals=rows.filter(r=>r.category==='final');
 const groups=[['reference','Fotos e vídeos de referência'],['draft','Versões em produção']];
 return `<div class="mk-media-gallery"><div class="mk-calendar-head"><strong>${rows.length} arquivo(s) privado(s)</strong>${btn('refresh','Atualizar',item.id)}</div><p class="subtle">Prévia interna. Arquivos originais com acesso autenticado.</p><section class="mk-final-section"><div class="mk-final-heading"><h3>Artes finais · ${finals.length}</h3>${galleryUX&&finals.length?`<button type="button" class="btn small secondary" data-presentation-open>Apresentação</button>`:''}</div>${finals.length?`<div class="mk-final-post" data-final-post ${galleryUX?'data-final-gesture':''} aria-label="Prévia das artes finais"><header class="mk-final-header"><div class="mk-final-mark" aria-hidden="true">✓</div><div><strong>Artes finais</strong><small>Prévia da publicação · ordem registrada</small></div><span class="mk-final-total">${finals.length} ${finals.length===1?'arquivo':'arquivos'}</span></header><div class="mk-final-slides">${finals.map((r,i)=>mediaCard(r,true,i)).join('')}</div>${finals.length>1?`<nav class="mk-final-nav" aria-label="Navegação do carrossel"><button type="button" class="mk-final-arrow" data-final-step="-1" aria-label="Arte anterior" disabled>‹</button><span data-final-count role="status">1 / ${finals.length}</span><button type="button" class="mk-final-arrow" data-final-step="1" aria-label="Próxima arte">›</button></nav>`:''}<div data-final-caption-slot></div></div>`:'<p class="subtle">Nenhuma arte final vinculada.</p>'}</section>${groups.map(([key,label])=>{const list=rows.filter(r=>r.category===key);return `<details class="mk-media-fold" data-media-fold-key="${esc(key)}"><summary><span>${label}</span><span class="mk-fold-count">${list.length}</span><span class="mk-fold-arrow" aria-hidden="true">⌄</span></summary><div class="mk-fold-body">${list.length?`${galleryUX&&key==='reference'?'<div class="mk-ref-tools"><span class="subtle">Visão compacta · originais preservados</span><button type="button" class="btn small secondary" data-reference-layout aria-pressed="false">Ver detalhes</button></div>':''}<div class="mk-media-grid ${galleryUX&&key==='reference'?'mk-ref-compact':''}">${list.map(r=>mediaCard(r)).join('')}</div>`:'<p class="subtle">Nenhum arquivo nesta categoria.</p>'}</div></details>`;}).join('')}${canManage()?`<details class="mk-media-fold" data-media-fold-key="upload"><summary><span>Adicionar arquivos</span><span class="mk-fold-arrow" aria-hidden="true">⌄</span></summary><div class="mk-fold-body"><div class="mk-media-upload"><label>Classificação dos novos arquivos<select data-media-category>${options('reference')}</select></label><label>Fotos e vídeos (até 50 MB por arquivo)<input type="file" data-media-files multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"></label>${btn('upload','Enviar arquivos',item.id,'primary')}<p class="mk-media-status" data-media-status role="status"></p></div></div></details>`:''}</div>`;
}
  async function getRow(id){
    const {data,error}=await supabase.from('marketing_media').select('*').eq('tenant_id',state.tenant.id).eq('id',id).single();if(error)throw error;return data;
  }
  let activeViewer=null;
  function closeViewer(){
    const viewer=activeViewer;
    if(!viewer)return;
    activeViewer=null;
    const {dialog,media,trigger}=viewer;
    if(media){
      if(media.tagName==='VIDEO')media.pause();
      media.removeAttribute('src');
      if(media.tagName==='VIDEO')media.load();
    }
    if(dialog.open)dialog.close();
    dialog.remove();
    if(trigger?.isConnected&&!trigger.disabled)trigger.focus({preventScroll:true});
  }
  async function openMediaViewer(id,trigger){
    closeViewer();
    const tenant=state.tenant?.id,user=state.session?.user?.id;
    if(!tenant||!user)throw Error('Sessão indisponível. Entre novamente.');
    const dialog=document.createElement('dialog');
    if(typeof dialog.showModal!=='function')throw Error('Seu navegador não suporta a visualização ampliada. Atualize o navegador.');
    dialog.className='mk-media-viewer';
    dialog.setAttribute('aria-label','Visualização de mídia');
    const close=document.createElement('button');
    close.type='button';close.className='mk-media-viewer-close';close.textContent='×';close.setAttribute('aria-label','Fechar visualização');
    const stage=document.createElement('div');stage.className='mk-media-viewer-stage';
    const message=document.createElement('p');message.className='mk-media-viewer-message';message.setAttribute('role','status');message.textContent='Carregando mídia…';
    stage.append(message);dialog.append(close,stage);
    const viewer={dialog,trigger,media:null};
    activeViewer=viewer;
    close.addEventListener('click',closeViewer);
    dialog.addEventListener('cancel',e=>{e.preventDefault();if(activeViewer===viewer)closeViewer();});
    dialog.addEventListener('close',()=>{if(activeViewer===viewer)closeViewer();});
    try{
      document.body.append(dialog);
      dialog.showModal();
      close.focus({preventScroll:true});
      const row=await getRow(id);
      if(activeViewer!==viewer)return;
      const {data,error}=await supabase.storage.from(bucket).createSignedUrl(row.object_path,600);
      if(activeViewer!==viewer)return;
      if(error)throw error;
      if(state.tenant?.id!==tenant||state.session?.user?.id!==user){closeViewer();return;}
      const url=new URL(data?.signedUrl);
      if(url.protocol!=='https:')throw Error('Endereço de visualização inválido.');
      const isImage=row.mime_type.startsWith('image/');
      const el=document.createElement(isImage?'img':'video');
      viewer.media=el;
      if(isImage)el.alt=row.file_name;
      else{el.controls=true;el.playsInline=true;el.preload='metadata';el.setAttribute('aria-label',row.file_name);}
      el.addEventListener('error',()=>{if(activeViewer===viewer){message.textContent='Não foi possível exibir a mídia. Feche e tente novamente.';el.hidden=true;message.hidden=false;}});
      message.hidden=true;stage.append(el);
      el.src=url.href;
    }catch(error){
      if(activeViewer===viewer){
        if(!dialog.open){closeViewer();throw error;}
        message.textContent=error.message||'Não foi possível carregar a mídia.';
        message.hidden=false;
      }
    }
  }
  const previewRequests=new WeakMap(),mountRequests=new WeakMap(),finalRows=new WeakMap();
function releasePreview(host){
 if(!host)return;
 previewRequests.delete(host);
 const video=host.querySelector('video');
 if(video){video.pause();video.removeAttribute('src');video.load();host.textContent='Vídeo privado';}
}
async function showPreview(row,host,visible=()=>true){
 if(!host?.isConnected||!visible())return;
 const tenant=state.tenant?.id,user=state.session?.user?.id,request={};
 if(!tenant||!user)return;
 previewRequests.set(host,request);
 const {data,error}=await supabase.storage.from(bucket).createSignedUrl(row.object_path,600);
 if(!host.isConnected||previewRequests.get(host)!==request||!visible()||state.tenant?.id!==tenant||state.session?.user?.id!==user)return;
 if(error)throw error;
 const url=new URL(data?.signedUrl);if(url.protocol!=='https:')throw Error('Endereço de visualização inválido.');
 const el=document.createElement(row.mime_type.startsWith('image/')?'img':'video');
 if(el.tagName==='IMG'){el.alt=row.file_name;el.loading='lazy';}
 else{el.controls=true;el.playsInline=true;el.preload='metadata';el.setAttribute('aria-label',row.file_name);}
 el.addEventListener('error',()=>{if(host.isConnected&&previewRequests.get(host)===request&&visible())host.textContent='Prévia indisponível. Use Visualizar ampliado.';});
 el.src=url.href;host.replaceChildren(el);
}
function finalIndex(index,step,total){return Math.max(0,Math.min(total-1,index+step));}
function showFinal(post,rows,index){
 const slides=Array.from(post.querySelectorAll('[data-final-index]'));
 if(!slides.length)return;
 const chosen=finalIndex(0,index,slides.length);
 slides.forEach((slide,i)=>{if(i!==chosen){releasePreview(slide.querySelector('[data-media-preview]'));slide.hidden=true;}else slide.hidden=false;});
 post.dataset.finalActive=String(chosen);
 const count=post.querySelector('[data-final-count]');if(count)count.textContent=`${chosen+1} / ${slides.length}`;
 const prev=post.querySelector('[data-final-step="-1"]'),next=post.querySelector('[data-final-step="1"]');
 if(prev)prev.disabled=chosen===0;if(next)next.disabled=chosen===slides.length-1;
 const slide=slides[chosen],target=slide.querySelector('[data-media-preview]'),row=rows.find(r=>r.id===target?.dataset.mediaPreview);
 if(!row||!target)return;
 const visible=()=>post.isConnected&&!slide.hidden&&post.dataset.finalActive===String(chosen);
 // Request only the currently displayed final. Renew on revisiting to avoid expired signed URLs.
 showPreview(row,target,visible).catch(()=>{if(target.isConnected&&visible())target.textContent='Prévia indisponível. Use Visualizar ampliado.';});
}
function swipeStep(dx,dy){
 return Math.abs(dx)>=48&&Math.abs(dx)>Math.abs(dy)*1.5?(dx<0?1:-1):0;
}
function stepFinal(post,step){
 const rows=finalRows.get(post);if(!rows||!step)return;
 const index=Number(post.dataset.finalActive)||0,next=finalIndex(index,step,rows.length);
 if(next!==index)showFinal(post,rows,next);
}
function setReferenceLayout(fold,detailed){
 const grid=fold.querySelector('.mk-media-grid'),button=fold.querySelector('[data-reference-layout]');
 if(!grid||!button)return;
 grid.classList.toggle('mk-ref-compact',!detailed);
 button.setAttribute('aria-pressed',String(detailed));
 button.textContent=detailed?'Visão compacta':'Ver detalhes';
 const hint=fold.querySelector('.mk-ref-tools .subtle');if(hint)hint.textContent=detailed?'Visão detalhada · organização disponível':'Visão compacta · originais preservados';
}
function closePresentation(restoreFocus=true){
 const p=presentation;if(!p)return;
 presentation=null;swipe=null;
 p.post.querySelectorAll('video').forEach(v=>v.pause());
 if(p.marker.parentNode)p.marker.replaceWith(p.post);
 if(p.dialog.open)p.dialog.close();
 p.dialog.remove();
 if(restoreFocus&&p.trigger.isConnected){window.scrollTo(p.x,p.y);p.trigger.focus({preventScroll:true});}
}
function openPresentation(trigger){
 if(!galleryUX||presentation)return;
 const section=trigger.closest('.mk-final-section'),post=section?.querySelector('[data-final-post]');
 if(!post||!post.isConnected)return;
 const dialog=document.createElement('dialog');
 if(typeof dialog.showModal!=='function'){flash('Apresentação indisponível neste navegador. Use Visualizar ampliado.','danger');return;}
 dialog.className='mk-presentation';dialog.setAttribute('aria-label','Apresentação das artes finais');
 const close=document.createElement('button');close.type='button';close.className='mk-presentation-close';close.textContent='×';close.setAttribute('aria-label','Sair da apresentação');
 const bar=document.createElement('header');bar.className='mk-presentation-bar';const title=document.createElement('strong');title.textContent='Apresentação · prévia interna';bar.append(title,close);
 const marker=document.createComment('final-post-position');
 post.before(marker);dialog.append(bar,post);
 const p={post,dialog,marker,trigger,x:window.scrollX,y:window.scrollY};presentation=p;
 close.addEventListener('click',()=>closePresentation());
 dialog.addEventListener('cancel',e=>{e.preventDefault();if(presentation===p)closePresentation();});
 dialog.addEventListener('close',()=>{if(presentation===p)closePresentation();});
 try{section.append(dialog);dialog.showModal();close.focus({preventScroll:true});}
 catch(error){closePresentation();flash(error.message||'Não foi possível abrir a apresentação.','danger');}
}
function captureView(host=content.querySelector('[data-media-gallery]')){
 if(!host)return null;
 const post=host.querySelector('[data-final-post]');
 const active=post?.querySelector('[data-final-index="'+(post.dataset.finalActive||'0')+'"]');
 return {id:host.dataset.mediaGallery,activeId:active?.dataset.mediaRow||null,
   referenceDetailed:!!host.querySelector('[data-reference-layout][aria-pressed="true"]'),
   folds:Array.from(host.querySelectorAll('[data-media-fold-key][open]'),el=>el.dataset.mediaFoldKey),
   organize:Array.from(host.querySelectorAll('[data-media-row] .mk-media-organize[open]'),el=>el.closest('[data-media-row]').dataset.mediaRow)};
}
function restoreMediaView(host,saved){
 if(!saved||saved.id!==host.dataset.mediaGallery)return;
 const reference=host.querySelector('[data-media-fold-key="reference"]');if(reference&&galleryUX)setReferenceLayout(reference,!!saved.referenceDetailed);
 host.querySelectorAll('[data-media-fold-key]').forEach(el=>{el.open=saved.folds.includes(el.dataset.mediaFoldKey);});
 host.querySelectorAll('[data-media-row] .mk-media-organize').forEach(el=>{el.open=saved.organize.includes(el.closest('[data-media-row]').dataset.mediaRow);});
}
function mediaActiveIndex(rows,saved){return Math.max(0,rows.findIndex(r=>r.id===saved?.activeId));}
async function mount(item,savedView=null){
 const host=content.querySelector('[data-media-gallery]');
 if(!host||host.dataset.mediaGallery!==item.id)return;
 const tenant=state.tenant?.id,user=state.session?.user?.id,request={};
 if(!tenant||!user)return;
 mountRequests.set(host,request);
 const current=()=>host.isConnected&&mountRequests.get(host)===request&&state.tenant?.id===tenant&&state.session?.user?.id===user;
 try{
  const rows=await list(item.id);if(!current())return;
  closePresentation(false);
  const localRefresh=!!host.querySelector('.mk-media-gallery');
  const saved=savedView?.id===item.id?savedView:captureView(host);
  const position=localRefresh?{x:window.scrollX,y:window.scrollY}:null;
  const captionHome=content.querySelector('[data-media-caption-home]');
  const caption=content.querySelector('[data-media-caption-block]');
  if(captionHome&&caption)captionHome.append(caption);
  host.querySelectorAll('[data-media-preview]').forEach(releasePreview);
  host.innerHTML=galleryHTML(item,rows);
  restoreMediaView(host,saved);
  const post=host.querySelector('[data-final-post]');
  if(post){
    const slot=post.querySelector('[data-final-caption-slot]');
    if(slot&&caption)slot.append(caption);
    finalRows.set(post,rows.filter(r=>r.category==='final'));
    showFinal(post,finalRows.get(post),mediaActiveIndex(finalRows.get(post),saved));
  }
  if(position)window.scrollTo(position.x,position.y);
  const previews=Array.from(host.querySelectorAll('.mk-media-fold [data-media-preview]'));
  const byId=new Map(rows.map(r=>[r.id,r]));
  const load=target=>{const row=byId.get(target.dataset.mediaPreview);const fold=target.closest('details.mk-media-fold');if(!row||!fold?.open||!row.mime_type.startsWith('image/')||target.querySelector('img'))return;
    showPreview(row,target,()=>current()&&fold.open).catch(()=>{if(current()&&fold.open&&target.isConnected)target.textContent='Prévia indisponível. Use Visualizar ampliado.';});};
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting)load(entry.target);}),{rootMargin:'100px'});
    previews.forEach(target=>observer.observe(target));
    const mutation=new MutationObserver(()=>{if(!current()||!previews.some(target=>target.isConnected)){observer.disconnect();mutation.disconnect();}});
    if(previews.length)mutation.observe(content,{childList:true,subtree:true});
  }else{
    // Older browsers: load references only when explicitly expanded.
    host.querySelectorAll('details.mk-media-fold').forEach(fold=>fold.addEventListener('toggle',()=>{if(fold.open)previews.filter(target=>fold.contains(target)).forEach(load);}));
  }
 }catch(error){if(current())host.textContent='Não foi possível carregar a galeria: '+(error.message||'erro de acesso');}
}
  function importHTML(){
    if(!canManage())return '';
    return `<section class="panel mk-section"><div class="panel-head"><div><h2>Importar acervo de mídias</h2><p>Pacote LUFF com manifesto: vínculo automático de cada arquivo à publicação correta.</p></div></div><div class="mk-media-upload"><label>Selecione o pacote de importação LUFF (.zip)<input type="file" accept=".zip,application/zip" data-media-package></label>${btn('inspect-package','Conferir pacote')}<div data-media-package-summary></div>${btn('import-package','Importar para o acervo','','primary')}<p class="mk-media-status" role="status" data-media-import-status></p></div><p class="subtle">Somente o pacote LUFF preparado para importação. A importação não altera status, legenda, datas ou publicação nas redes sociais.</p></section>`;
  }
  function readStoredZip(buffer){
    if(buffer.byteLength>100*1024*1024)throw Error('Pacote acima de 100 MB.');
    const view=new DataView(buffer),files=new Map(),decoder=new TextDecoder('utf-8',{fatal:true});
    let pos=0,total=0;
    while(pos+4<=view.byteLength&&view.getUint32(pos,true)===0x04034b50){
      if(pos+30>view.byteLength)throw Error('ZIP truncado.');
      const flag=view.getUint16(pos+6,true),method=view.getUint16(pos+8,true),compressed=view.getUint32(pos+18,true),size=view.getUint32(pos+22,true),nameLength=view.getUint16(pos+26,true),extraLength=view.getUint16(pos+28,true);
      if((flag&9)||method!==0||compressed!==size||size>limit)throw Error('Formato de ZIP não suportado. Use o pacote LUFF preparado.');
      const start=pos+30+nameLength+extraLength,end=start+size;
      if(end>view.byteLength||pos+30+nameLength>view.byteLength)throw Error('ZIP truncado.');
      const name=decoder.decode(new Uint8Array(buffer,pos+30,nameLength));
      if(!/^(manifest\.json|media\/[0-9]{2,4}\.(jpg|jpeg|png|webp|mp4|webm))$/.test(name)||files.has(name))throw Error('Entrada inválida ou duplicada no pacote.');
      if(++total>201)throw Error('Muitos arquivos no pacote.');
      files.set(name,buffer.slice(start,end));pos=end;
    }
    if(pos+4>view.byteLength||view.getUint32(pos,true)!==0x02014b50)throw Error('Estrutura ZIP inválida.');
    return files;
  }
  async function inspectPackage(file){
    ensureManager();
    if(!file||file.size>100*1024*1024)throw Error('Selecione o pacote LUFF de até 100 MB.');
    const files=readStoredZip(await file.arrayBuffer());
    if(!files.has('manifest.json'))throw Error('Manifesto ausente.');
    const manifest=JSON.parse(new TextDecoder().decode(files.get('manifest.json')));
    const tenant=state.tenant.id;
    if(manifest.format!=='luff-marketing-media-v1'||manifest.tenant_id!==tenant||!validUUID(manifest.campaign_id)||!Array.isArray(manifest.assets)||manifest.assets.length<1||manifest.assets.length>200||files.size!==manifest.assets.length+1)throw Error('Manifesto incompatível com esta unidade.');
    const {data,error}=await supabase.from('marketing_content').select('id,title').eq('tenant_id',tenant).eq('campaign_id',manifest.campaign_id);if(error)throw error;
    const known=new Map((data||[]).map(x=>[x.id,x.title])),used=new Set(),hashes=new Set(),assets=[];
    for(const a of manifest.assets){
      const bytes=files.get(a.path),key=a.content_id+':'+a.sha256;
      if(!known.has(a.content_id)||known.get(a.content_id)!==a.title||!bytes||used.has(a.path)||hashes.has(key)||!types[a.mime_type]||!labels[a.category]||!Number.isInteger(a.sort_order)||a.sort_order<0||a.sort_order>2147483647||typeof a.file_name!=='string'||!a.file_name.length||a.file_name.length>255||bytes.byteLength!==a.byte_size||!validBytes(a.mime_type,bytes)||await hash(bytes)!==a.sha256)throw Error('Arquivo ou vínculo inválido: '+String(a.file_name||''));
      used.add(a.path);hashes.add(key);assets.push({...a,bytes});
    }
    return {tenant,assets,file};
  }
  async function importAll(entries,tenant,status){
    let added=0,duplicate=0,errors=[];
    for(let i=0;i<entries.length;i++){
      if(state.tenant?.id!==tenant||!canManage())throw Error('Sessão ou permissão alterada. Importação interrompida.');
      const a=entries[i];setStatus(status,`Enviando ${i+1}/${entries.length}: ${a.file_name}…`);
      try{const result=await addAsset(a.file?{...a,bytes:await a.file.arrayBuffer()}:a,tenant);if(result==='added')added++;else duplicate++;}
      catch(error){errors.push(`${a.file_name}: ${error.message||error}`);}
    }
    const msg=`${added} vinculado(s), ${duplicate} já existente(s), ${errors.length} falha(s).${errors.length?' '+errors.join(' | '):''}`;
    setStatus(status,msg,errors.length>0);
    return {added,duplicate,errors,msg};
  }
  content.addEventListener('change',e=>{
    if(e.target.matches('[data-media-package]')){pendingPackage=null;const box=e.target.closest('.mk-media-upload');box.querySelector('[data-media-package-summary]').textContent='';setStatus(box.querySelector('[data-media-import-status]'),'Confira o pacote antes de importar.');}
  });
  if(galleryUX){
    content.addEventListener('touchstart',e=>{
      const stage=e.target.closest('.mk-final-stage'),post=stage?.closest('[data-final-gesture]');
      swipe=null;
      if(!post||e.touches.length!==1||stage.querySelector('video')||e.target.closest('video'))return;
      const t=e.touches[0];swipe={stage,post,x:t.clientX,y:t.clientY,id:t.identifier};
    },{passive:true});
    content.addEventListener('touchmove',e=>{if(e.touches.length!==1)swipe=null;},{passive:true});
    content.addEventListener('touchcancel',()=>{swipe=null;},{passive:true});
    content.addEventListener('touchend',e=>{
      const start=swipe;swipe=null;if(!start||!start.stage.isConnected||e.touches.length)return;
      const t=Array.from(e.changedTouches).find(t=>t.identifier===start.id);if(!t)return;
      stepFinal(start.post,swipeStep(t.clientX-start.x,t.clientY-start.y));
    },{passive:true});
  }
  content.addEventListener('click',async e=>{
    const present=e.target.closest('[data-presentation-open]');if(present){openPresentation(present);return;}
    const layout=e.target.closest('[data-reference-layout]');if(layout){setReferenceLayout(layout.closest('[data-media-fold-key]'),layout.getAttribute('aria-pressed')!=='true');return;}
    const arrow=e.target.closest('[data-final-step]');if(arrow){const post=arrow.closest('[data-final-post]'),rows=finalRows.get(post);if(!arrow.disabled&&rows)showFinal(post,rows,finalIndex(Number(post.dataset.finalActive)||0,Number(arrow.dataset.finalStep),rows.length));return;}
    const b=e.target.closest('[data-media-action]');if(!b||b.disabled)return;
    const action=b.dataset.mediaAction,id=b.dataset.mediaId;
    const upload=b.closest('.mk-media-upload'),card=b.closest('[data-media-row]'),host=b.closest('[data-media-gallery]');
    const status=upload?.querySelector('[data-media-status],[data-media-import-status]')||card?.querySelector('[data-media-row-status]');
    b.disabled=true;
    const controls=upload?Array.from(upload.querySelectorAll('input,select,button')):[];controls.forEach(el=>el.disabled=true);
    try{
      if(action==='refresh'){await mount({id});}
      else if(action==='upload'){
        ensureManager();const tenant=state.tenant.id,files=Array.from(upload.querySelector('[data-media-files]').files||[]),category=upload.querySelector('[data-media-category]').value;
        if(!files.length||files.length>50)throw Error('Selecione de 1 a 50 arquivos.');
        const current=await list(id);let order=Math.max(0,...current.map(x=>x.sort_order));
        const assets=[];
        for(const f of files){if(f.size>limit)throw Error(f.name+': acima de 50 MB.');const mime_type=inferType(f.name);if(!mime_type)throw Error(f.name+': formato não permitido.');assets.push({content_id:id,file_name:f.name,mime_type,file:f,category,sort_order:order+=10});}
        const result=await importAll(assets,tenant,status);await mount({id});flash(result.msg,result.errors.length?'danger':'');
      }else if(action==='inspect-package'){
        pendingPackage=null;const file=upload.querySelector('[data-media-package]').files?.[0];setStatus(status,'Conferindo manifesto e integridade dos arquivos…');
        const pack=await inspectPackage(file);pendingPackage=pack;
        const counts=new Map();pack.assets.forEach(a=>counts.set(a.title,(counts.get(a.title)||0)+1));
        upload.querySelector('[data-media-package-summary]').innerHTML=`<strong>${pack.assets.length} arquivos conferidos</strong><ul>${[...counts].map(([title,n])=>`<li>${esc(title)}: ${n}</li>`).join('')}</ul>`;
        setStatus(status,'Pacote validado. Clique em Importar para gravar os arquivos.');
      }else if(action==='import-package'){
        ensureManager();const file=upload.querySelector('[data-media-package]').files?.[0];
        if(!pendingPackage||pendingPackage.file!==file)throw Error('Confira o pacote primeiro.');
        const pack=pendingPackage;const result=await importAll(pack.assets,pack.tenant,status);
        if(!result.errors.length)pendingPackage=null;
      }else if(action==='preview'){
        setStatus(status,'Abrindo mídia…');
        await openMediaViewer(id,b);
        setStatus(status,'');
      }else if(action==='download'){
        const row=await getRow(id);
        const {data,error}=await supabase.storage.from(bucket).download(row.object_path);if(error)throw error;
        const url=URL.createObjectURL(data),a=document.createElement('a');a.href=url;a.download=row.file_name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
        setStatus(status,'');
      }else if(action==='save'){
        ensureManager();const row=await getRow(id),category=card.querySelector('[data-media-edit-category]').value,sort_order=Number(card.querySelector('[data-media-order]').value);
        if(!labels[category]||!Number.isInteger(sort_order)||sort_order<0||sort_order>2147483647)throw Error('Classificação ou ordem inválida.');
        const {error}=await supabase.from('marketing_media').update({category,sort_order}).eq('tenant_id',state.tenant.id).eq('id',id).select('id').single();if(error)throw error;
        await audit('update','marketing_media',id,{category,sort_order});await mount({id:row.content_id});
      }
    }catch(error){if(status?.isConnected)setStatus(status,error.message||'Falha na operação.',true);else flash(error.message||'Falha na operação.','danger');}
    finally{b.disabled=false;controls.forEach(el=>el.disabled=false);}
  });
  // Navigation/session changes call this exported cleanup, not the viewer's internal close.
  return {mount,importHTML,captureView,closeViewer:()=>{
    closePresentation(false);swipe=null;
    closeViewer();
    content.querySelectorAll('[data-media-gallery] [data-media-preview]').forEach(releasePreview);
    content.querySelectorAll('[data-media-gallery]').forEach(host=>mountRequests.delete(host));
  }};
}
