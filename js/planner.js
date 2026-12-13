// LUFF Labs 4.3. No implicit edits. URL state belongs to the current history entry.
const views={agenda:'Agenda',day:'Dia',week:'Semana',month:'Mês',board:'Produção'};
const stages={idea:'Ideias',planned:'Planejados',production:'Em produção',ready:'Prontos',scheduled:'Agendados',published:'Publicados'};
const formats={post:'Post',story:'Story',reel:'Reel',email:'E-mail',whatsapp:'WhatsApp',other:'Outro'};
const fields=['q','brand','camp','channel','format','status','period','from','to','media','issue'];
const selectFields=o=>Object.fromEntries(fields.filter(k=>typeof o?.[k]==='string'&&o[k]).map(k=>[k,o[k].slice(0,180)]));
const unique=a=>[...new Set(a.filter(Boolean))].sort();
const pretty=d=>d?d.split('-').reverse().join('/'):'Sem data';

async function readAll(ctx,table,columns){
  const result=[];
  let expected;
  do{
    if(!ctx.current())throw Error('Rota alterada');
    const start=result.length;
    const {data,count,error}=await ctx.supabase.from(table).select(columns,{count:'exact'})
      .eq('tenant_id',ctx.tenant).order('id').range(start,start+499);
    if(error||!Array.isArray(data)||!Number.isInteger(count)||count!==(expected??count)||
      (!data.length&&count>start))throw Error('Leitura incompleta');
    expected=count;
    result.push(...data);
  }while(result.length<expected);
  if(result.length!==expected||new Set(result.map(i=>i.id)).size!==expected)throw Error('Dados inconsistentes');
  return result;
}

export async function showPlanner(ctx){
  const {tenant,supabase,params,request,content,esc:E,marketingLocal,mkShift:shift,mkValidDay,
    mkBrand,mkBrandLabel,mkNormalize:norm,marketingBadge,go,canManage}=ctx;
  const [items,campaigns,media]=await Promise.all([
    readAll(ctx,'marketing_content','*'),readAll(ctx,'marketing_campaigns','id,name'),
    readAll(ctx,'marketing_media','id,content_id,category,object_path,mime_type,sort_order').catch(()=>null)
  ]);
  if(!ctx.current())return;
  const names=new Map(campaigns.map(c=>[c.id,c.name])),assets=new Map();
  for(const m of media||[]){
    if(!assets.has(m.content_id))assets.set(m.content_id,[]);
    assets.get(m.content_id).push(m);
  }
  const p=Object.fromEntries(params),filters=selectFields(p);
  const activeLabels=[];
  const mode=Object.hasOwn(views,p.plan)?p.plan:'agenda';
  const today=marketingLocal(new Date()).slice(0,10);
  const valid=d=>mkValidDay(d)&&d>='1000-01-01'&&d<='9998-12-31';
  const anchor=valid(p.at)?p.at:today;
  const monday=d=>shift(d,-((new Date(d+'T12:00Z').getUTCDay()+6)%7));
  const week=monday(anchor),month=anchor.slice(0,7),tomorrow=shift(today,1),last=shift(today,7);
  const localKey='luff-planner-v1:'+ctx.key;
  const data=items.map(i=>{
    const time=marketingLocal(i.scheduled_at),day=time.slice(0,10);
    const files=assets.get(i.id)||[],final=files.some(m=>m.category==='final'),reference=files.some(m=>m.category==='reference');
    const visual=['post','reel','story'].includes(i.content_type);
    const active=!['published','archived'].includes(i.status);
    const late=active&&!!day&&day<today;
    const missing=!!media&&visual&&['production','ready','scheduled'].includes(i.status)&&!final&&!i.media_url?.trim();
    const alerts=[];
    if(late)alerts.push('Atrasado');
    if(missing)alerts.push('Sem arte final ou link');
    if(i.status==='ready'&&!i.caption?.trim())alerts.push('Revisar legenda');
    if(!day)alerts.push('Definir data');
    if(!i.campaign_id)alerts.push('Sem campanha');
    if(mkBrand(i)==='unknown')alerts.push('Revisar marca');
    if(i.status==='ready')alerts.push('Disponível para revisão');
    return {i,day,time,files,final,reference,active,late,missing,alerts,
      video:files.some(m=>m.mime_type?.startsWith('video/'))||i.content_type==='video'};
  }).sort((a,b)=>(a.time||'9999').localeCompare(b.time||'9999')||String(a.i.title).localeCompare(b.i.title,'pt-BR')||a.i.id.localeCompare(b.i.id));

  const matchPeriod=d=>{
    switch(p.period){
      case 'today':return d===today;
      case 'week':return d>=monday(today)&&d<=shift(monday(today),6);
      case 'month':return d.startsWith(today.slice(0,7));
      case 'next':return d>=tomorrow&&d<=last;
      case 'custom':return !!d&&(!p.from||d>=p.from)&&(!p.to||d<=p.to);
      default:return true;
    }
  };
  const matches=r=>{
    const {i,day}=r;
    if((p.status&&i.status!==p.status)||(p.only==='active'&&!r.active))return false;
    if(p.camp&&(i.campaign_id||'none')!==p.camp||p.brand&&mkBrand(i)!==p.brand||
      p.channel&&i.channel!==p.channel||!matchPeriod(day))return false;
    if(p.format&&(p.format==='video'?!r.video:i.content_type!==p.format))return false;
    if(p.q&&!norm([i.title,i.caption,names.get(i.campaign_id)].join(' ')).includes(norm(p.q)))return false;
    if(p.media&&(!media||!({final:r.final,without:!r.final,reference:r.reference})[p.media]))return false;
    return !p.issue||({pending:r.late||r.missing,late:r.late,missing:r.missing,undated:!day})[p.issue];
  };
  // Published items contribute to progress. Archived items require explicit selection.
  const periodRows=data.filter(r=>{
    if(r.i.status==='archived'&&p.status!=='archived')return false;
    if(!matches(r))return false;
    if(mode==='day')return r.day===anchor;
    if(mode==='week')return r.day>=week&&r.day<=shift(week,6);
    return mode!=='month'||r.day.startsWith(month);
  });
  const metrics={all:'Total',...stages,late:'Atrasados',missing:'Sem arte final ou link'};
  const metric=(r,k)=>k==='all'||(k==='late'||k==='missing'?r[k]:r.i.status===k);
  const pool=periodRows.filter(r=>metric(r,p.metric||'all'));
  const columns={...stages,...(p.status==='archived'?{archived:'Arquivados'}:{})};
  const lane=Object.hasOwn(columns,p.lane)?p.lane:Object.keys(columns).find(k=>pool.some(r=>r.i.status===k))||'idea';
  let selected=pool.filter(r=>mode==='board'?r.i.status===lane:
    !['month','week'].includes(mode)||!p.pick||r.day===p.pick);
  function group(r){
    if(!r.day)return 'Sem data';
    if(r.late)return 'Atrasados';
    if(r.day<today)return 'Anteriores publicados ou arquivados';
    if(r.day===today)return 'Hoje';
    if(r.day===tomorrow)return 'Amanhã';
    return r.day<=last?'Próximos 7 dias · após amanhã':'Datas posteriores';
  }
  const groups={'Atrasados':[],Hoje:[],Amanhã:[],'Próximos 7 dias · após amanhã':[],'Datas posteriores':[],'Sem data':[],'Anteriores publicados ou arquivados':[]};
  if(mode==='agenda'){
    for(const r of selected)groups[group(r)].push(r);
    selected=Object.values(groups).flat();
  }
  const base={plan:mode,...filters,only:p.only,at:p.at,pick:p.pick,lane:p.lane,metric:p.metric,compact:p.compact};
  const nav=patch=>go({...base,...patch});
  const root=document.createElement('div');
  root.className='pa';
  const btn=(k,v,label,on=false)=>`<button type="button" data-pa="${k}" data-v="${E(v)}" class="${on?'chosen':''}"${on?' aria-pressed="true"':''}>${E(label)}</button>`;
  const row=(html,label)=>`<div class="pa-row" role="group" aria-label="${E(label)}">${html}</div>`;
  const note=s=>`<p class="pa-note">${E(s)}</p>`;
  const session=()=>root.isConnected&&content.contains(root)&&!content.inert;
  const item=items.find(i=>i.id===p.item);
  if(p.item){
    content.replaceChildren(root);
    if(!item)root.innerHTML=note('Conteúdo indisponível.')+btn('back','','Voltar ao Planner');
    else{
      root.innerHTML=ctx.marketingDetail(item,campaigns.find(c=>c.id===item.campaign_id),[]);
      root.querySelector('.mk-breadcrumb').innerHTML=btn('back','','← Voltar ao Planner');
      const n=selected.findIndex(r=>r.i.id===item.id),target=root.querySelector('#mk-neighbor-anchor');
      if(target)target.innerHTML=n<0?note('Este conteúdo saiu do filtro atual.'):
        note((n+1)+' de '+selected.length+' · seleção atual')+row(
          (n?btn('open',selected[n-1].i.id,'‹ Anterior'):'')+
          (n+1<selected.length?btn('open',selected[n+1].i.id,'Próximo ›'):''),'Navegação');
      await ctx.marketingMediaUI.mount(item,request.saved.media);
      if(p.jump==='media')request.jump='mk-detail-media';
    }
    root.addEventListener('click',e=>{
      const b=e.target.closest('[data-pa]');
      if(b&&session())nav(b.dataset.pa==='back'?{}:{item:b.dataset.v});
    });
    return;
  }
  function select(k,label,opts){
    const options=Array.isArray(opts)?opts:Object.entries(opts);
    if(p[k]&&!options.some(([v])=>v===p[k]))options.push([p[k],'Indisponível']);
    if(p[k])activeLabels.push(label+' · '+(options.find(([v])=>v===p[k])?.[1]||'Indisponível'));
    return `<label>${label}<select name="${k}"><option value="">Todos</option>${options.map(([v,l])=>
      `<option value="${E(v)}"${p[k]===v?' selected':''}>${E(l)}</option>`).join('')}</select></label>`;
  }
  function favorites(){
    try{
      const list=JSON.parse(localStorage.getItem(localKey)||'[]');
      return Array.isArray(list)?list.filter(f=>typeof f?.name==='string').map(f=>({name:f.name,values:selectFields(f.values)})):[];
    }catch{return [];}
  }
  let saved=favorites();
  const favoriteButtons=()=>saved.map((f,j)=>row(btn('load',j,f.name)+btn('rename',j,'Renomear')+btn('remove',j,'Excluir'),f.name)).join('');
  function filterPanel(){
    const channels=unique(items.map(i=>i.channel)).map(c=>[c,c]);
    const list=campaigns.map(c=>[c.id,c.name]).sort((a,b)=>a[1].localeCompare(b[1],'pt-BR'));
    const periods={today:'Hoje',week:'Esta semana',month:'Este mês',next:'Próximos 7 dias',custom:'Intervalo personalizado'};
    const dateInput=(name,label)=>`<label>${label}<input type="date" name="${name}" min="1000-01-01" max="9998-12-31" value="${E(p[name]||'')}"></label>`;
    return `<details class="pa-filter"><summary>Filtros e favoritos · ${Object.keys(filters).length} ativos</summary>
      <form><div class="pa-fields">
      <label>Buscar<input name="q" type="search" maxlength="180" placeholder="Título, legenda ou campanha" value="${E(p.q||'')}"></label>
      ${select('brand','Marca',{luff:'LUFF STORE',giz:'Chão de Giz',joint:'Conjunto',unknown:'Não identificada'})}
      ${select('camp','Campanha',[['none','Sem campanha'],...list])}
      ${select('channel','Canal',channels)}
      ${select('format','Formato',{...formats,video:'Vídeo identificado'})}
      ${select('status','Status',{...stages,archived:'Arquivados'})}
      ${select('media','Mídia',{final:'Com arte final',without:'Sem arte final vinculada',reference:'Com referência'})}
      ${select('issue','Pendências',{pending:'Atraso ou falta de mídia',late:'Atrasados',missing:'Sem arte final ou link',undated:'Sem data'})}
      ${select('period','Período',periods)}
      <div class="pa-dates"${p.period==='custom'?'':' hidden'}>${dateInput('from','De')}${dateInput('to','Até')}</div>
      </div>${note('Marca pelo título. O período vale também no calendário. Arquivados só aparecem por seleção explícita.')}
      <div class="pa-row"><button type="submit" class="chosen">Aplicar filtros</button>${btn('clear','','Limpar')}${btn('save','','Salvar favorito')}</div></form>
      <h3>Favoritos deste navegador</h3><div data-favs>${favoriteButtons()}</div></details>`;
  }

  function calendar(){
    if(!['week','month','day'].includes(mode))return '';
    const monthly=mode==='month';
    const first=monthly?month+'-01':mode==='week'?week:anchor;
    const size=monthly?new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate():mode==='week'?7:1;
    const end=shift(first,size-1);
    const label=monthly?new Date(first+'T12:00Z').toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}):
      size===1?pretty(first):pretty(first)+' – '+pretty(end);
    const header=row(btn('at',shift(first,-1),'‹ Anterior')+'<strong>'+E(label)+'</strong>'+btn('at',shift(end,1),'Próximo ›'),'Período');
    if(size===1)return header;
    const byDay=new Map();
    for(const r of pool){if(!byDay.has(r.day))byDay.set(r.day,[]);byDay.get(r.day).push(r);}
    const offset=(new Date(first+'T12:00Z').getUTCDay()+6)%7;
    let cells=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(l=>'<small>'+l+'</small>').join('')+'<span></span>'.repeat(offset);
    for(let j=0;j<size;j++){
      const d=shift(first,j),entries=byDay.get(d)||[],late=entries.some(r=>r.late);
      const marks=unique(entries.map(r=>r.i.status));
      const description=pretty(d)+' · '+entries.length+' conteúdos '+marks.map(k=>ctx.statusLabels[k]).join(', ')+(late?' · Atrasado':'');
      cells+=`<button type="button" data-pa="pick" data-v="${d}" aria-label="${E(description)}" aria-pressed="${p.pick===d}" class="${p.pick===d?'chosen ':''}${d===today?'pa-now':''}">
        ${+d.slice(-2)}<small>${entries.length||'–'}${late?' !':''}</small><span>${marks.map(k=>'<i class="pa-dot '+E(k)+'"></i>').join('')}</span></button>`;
    }
    return header+'<div class="pa-cal">'+cells+'</div>'+note('! Atraso · Dourado em preparo · Azul pronto ou agendado · Verde publicado')+
      (p.pick?row(btn('pick','','Mostrar período')+btn('day',p.pick,'Dia '+pretty(p.pick)),'Seleção'):'');
  }
  function indicators(){
    const total=periodRows.length,published=periodRows.filter(r=>r.i.status==='published').length;
    const count=k=>periodRows.filter(r=>metric(r,k)).length;
    const pct=total?Math.round(published/total*100):0;
    return `<details class="pa-stats"><summary>Indicadores · ${total} no período</summary>
      <div class="pa-numbers">${Object.entries(metrics).map(([k,l])=>btn('metric',k,l+' · '+(k==='missing'&&!media?'?':count(k)),(p.metric||'all')===k)).join('')}</div></details>
      ${p.status==='archived'?'':`<label class="pa-progress">Publicados na seleção · ${published}/${total} (${pct}%)<progress max="100" value="${pct}"></progress></label>`}`;
  }
  const thumbs=new Map();
  function card(r){
    const {i,files,alerts}=r;
    const image=files.filter(m=>['image/png','image/jpeg','image/webp'].includes(m.mime_type))
      .sort((a,b)=>Number(b.category==='final')-Number(a.category==='final')||a.sort_order-b.sort_order)[0];
    if(image)thumbs.set(i.id,image);
    const meta=[mkBrandLabel(i),formats[i.content_type]||i.content_type,i.channel].filter(Boolean).join(' · ');
    const stamp=pretty(r.day)+(r.time?' · '+r.time.slice(11):'');
    const thumbnail=image?`<img alt="${image.category==='final'?'Arte final':'Prévia'}" referrerpolicy="no-referrer" data-thumb="${E(i.id)}">`:'';
    return `<article>${p.compact?'':thumbnail}<div class="pa-copy">
      <small>${E(meta)}</small><h4>${E(i.title)}</h4>
      <div>${E(stamp)} ${marketingBadge(i.status)}</div>
      ${p.compact?'':note((names.get(i.campaign_id)||'Sem campanha vinculada')+' · '+(media?files.length+(files.length===1?' mídia':' mídias'):'Mídias indisponíveis'))}
      ${alerts.map(a=>'<small class="'+(a==='Disponível para revisão'?'pa-ready':'pa-alert')+'">'+E(a)+'</small>').join('')}
      </div>${row(btn('open',i.id,'Abrir conteúdo')+btn('media',i.id,'Mídias')+(names.has(i.campaign_id)?btn('campaign',i.campaign_id,'Campanha'):''),'Abrir')}</article>`;
  }
  function cards(){
    const empty=note('Nenhum conteúdo nesta seleção.');
    if(mode==='board'){
      const tabs=Object.entries(columns).map(([k,l])=>btn('lane',k,l+' · '+pool.filter(r=>r.i.status===k).length,k===lane)).join('');
      return row(tabs,'Etapas de produção')+'<h3>'+columns[lane]+'</h3>'+(selected.map(card).join('')||empty);
    }
    if(mode!=='agenda')return selected.map(card).join('')||empty;
    return Object.entries(groups).filter(([,a])=>a.length).map(([k,a])=>
      `<details open data-fold="${E(k)}"><summary>${E(k)} · ${a.length}</summary>${a.map(card).join('')}</details>`).join('')||empty;
  }
  const day=mode==='day'?anchor:p.pick;
  root.innerHTML=row(Object.entries(views).map(([k,l])=>btn('mode',k,l,k===mode)).join(''),'Visualização')+
    row(btn('today','','Hoje')+btn('density','',p.compact?'Detalhado':'Compacto')+
      (canManage()?btn('new','',day?'Criar em '+pretty(day):'Novo conteúdo'):'')+btn('classic','','Campanhas'),'Atalhos')+
    note('Datas editoriais · Brasília. O horário não confirma agendamento nas redes.')+
    (media?'':'<p role="alert">Mídias indisponíveis. Filtros de arquivos e alertas de mídia podem estar incompletos.</p>')+
    filterPanel()+
    (Object.keys(filters).length||p.metric||p.only?row(btn('clear','','Limpar seleção')+
      E([p.only?'Em aberto':'',p.metric?metrics[p.metric]:'',p.q,...activeLabels,p.from&&pretty(p.from),p.to&&pretty(p.to)].filter(Boolean).join(' · ')),'Filtros ativos'):'')+
    indicators()+calendar()+'<div id="pa-results">'+cards()+'</div>';
  content.replaceChildren(root);
  if(p.pick&&!request.saved.offset)request.jump='pa-results';
  const form=root.querySelector('form');
  form.elements.period.onchange=()=>{form.querySelector('.pa-dates').hidden=form.elements.period.value!=='custom';};
  function values(){
    const f=selectFields(Object.fromEntries(new FormData(form)));
    if(f.period!=='custom'){delete f.from;delete f.to;}
    else if(!valid(f.from)||!valid(f.to)||f.to<f.from){alert('Informe uma data inicial e uma final em ordem.');return;}
    return f;
  }
  function apply(f){
    const at=f.period==='custom'?f.from:f.period==='next'?tomorrow:f.period?today:anchor;
    go({plan:f.issue==='undated'||(f.period&&mode!=='board')?'agenda':mode,...f,at,compact:p.compact});
  }
  form.onsubmit=e=>{e.preventDefault();const f=values();if(f&&session())apply(f);};
  function store(list){
    try{localStorage.setItem(localKey,JSON.stringify(list));}
    catch{alert('Não foi possível salvar neste navegador.');return;}
    saved=list;
    root.querySelector('[data-favs]').innerHTML=favoriteButtons();
  }
  root.addEventListener('click',async e=>{
    const b=e.target.closest('[data-pa]');
    if(!b||!session())return;
    const {pa:k,v}=b.dataset;
    const f=saved[+v];
    switch(k){
      case 'save':case 'rename':{
        const vals=k==='save'?values():f.values;
        if(!vals)return;
        const name=prompt('Nome do filtro',k==='save'?'':f.name)?.trim().slice(0,70);
        if(!name)return;
        if(saved.some((x,j)=>norm(x.name)===norm(name)&&(k==='save'||j!==+v)))return alert('Este nome já está em uso.');
        const copy=saved.slice();
        copy[k==='save'?copy.length:+v]={name,values:vals};
        store(copy);return;
      }
      case 'load':return apply(f.values);
      case 'remove':if(confirm('Excluir o filtro “'+f.name+'”?'))store(saved.filter((_,j)=>j!==+v));return;
      case 'new':
        if(!canManage())return;
        try{await ctx.openContent({campaign_id:names.has(p.camp)?p.camp:null,scheduled_at:valid(day)?ctx.marketingTimestamp(day+'T00:00',null):null},session);}
        catch{if(session())alert('Não foi possível abrir o formulário.');}
        return;
      case 'classic':return go({});
      case 'campaign':return go({campaign:v,tab:'overview'});
      case 'open':case 'media':return nav({item:v,jump:k==='media'?'media':null});
      case 'density':return nav({compact:p.compact?null:'1'});
      case 'clear':return go({plan:mode,compact:p.compact});
      case 'lane':return nav({lane:v});
      case 'day':return nav({plan:'day',at:v,pick:null});
      case 'pick':return nav({pick:p.pick===v?null:v,at:anchor});
      case 'mode':return nav({plan:v,at:p.pick||anchor,pick:null,lane:null});
      case 'metric':return nav({metric:v==='all'||v===p.metric?null:v,lane:null,pick:null});
      case 'today':return nav({plan:['board','agenda'].includes(mode)?'day':mode,at:today,pick:null,period:null,from:null,to:null});
      case 'at':if(valid(v))return nav({at:v,pick:null});return;
    }
  });
  if(!thumbs.size||!window.IntersectionObserver)return;
  // Signed URLs are requested only for visible images and never persisted.
  let stopped=false;
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(stopped||!entry.isIntersecting)continue;
      const img=entry.target,m=thumbs.get(img.dataset.thumb);
      observer.unobserve(img);
      if(!m?.object_path?.startsWith(tenant+'/'+m.content_id+'/')){img.remove();continue;}
      (async()=>{
        try{
          const {data,error}=await supabase.storage.from('luff-marketing-media').createSignedUrl(m.object_path,600);
          if(stopped||!img.isConnected)return;
          if(error||!data?.signedUrl||new URL(data.signedUrl).protocol!=='https:')throw Error();
          img.onerror=()=>img.remove();
          img.src=data.signedUrl;
        }catch{img.remove();}
      })();
    }
  });
  root.querySelectorAll('img[data-thumb]').forEach(img=>observer.observe(img));
  return ()=>{stopped=true;observer.disconnect();};
}
