from playwright.sync_api import sync_playwright
from pathlib import Path
import os
import json
mock="""
export const TENANT_SLUG='luff',supabase={
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){},signOut(){},
 signInWithPassword(){window.calls.push('owner');return {data:{session:{user:{id:'owner'}}}}}},
 functions:{invoke:async(n,{body})=>{
  window.calls.push(body.action);
  if(n==='luff-admin-users')return {data:{users:[]}};
  if(body.action==='desk')return {data:{tasks:[{id:'t',title:'Foto',status:'submitted',checklist:[],checked:[],revision:2}],products:[],campaigns:[],items:[],materials:[]}};
  if(['assign','review'].includes(body.action))return {data:{ok:true}};
  if(body.action==='info')return {data:{email:'test@example.invalid',staff:'staff'}};
  return {error:{context:{status:403}}};
 }},
 from(t){
  const data=({tenants:{id:'tenant'},members:{role:'owner'}})[t]||[];
  const q=new Proxy({then(resolve){resolve({data,count:0})}},{get(o,k){return o[k]||(()=>q)}});return q;
 }
};
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844})
 errors=[]
 actions=[]
 mode=['offline']
 p.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  f=r.request.url.split('local.test/')[-1].split('?')[0].split('#')[0]
  if f=='js/luff-config.js':return r.fulfill(body="export const SUPABASE_URL='https://api.test';",content_type='application/javascript')
  if r.request.url.startswith('https://api.test/'):
   req=r.request
   assert req.method=='POST' and req.url.endswith('/functions/v1/luff-store-access')
   assert not {'authorization','apikey','cookie'} & req.headers.keys()
   if 'multipart/form-data' in req.headers['content-type']:
    assert b'image/jpeg' in req.post_data_buffer 
    action='submitPhoto' if b'submitPhoto' in req.post_data_buffer else 'reference'
   else:
    assert req.headers['content-type'].startswith('text/plain')
    body=json.loads(req.post_data)
    action=body['action']
    if action!='login':assert body['session']=='s'*64
   actions.append(action)
   status=200
   data={'ok':True}
   if action=='login':
    if mode[0]=='offline':return r.abort()
    status=mode[0]
    data={'session':'s'*64} if status==200 else {'error':'denied'}
   if action=='list':
    if mode[0]=='expired':status=401
    data={'products':[{'id':'p','name':'Camisa','price':99,'status':'draft'}],'variants':[{'product_id':'p','sku':'ABC','stock_status':'unknown','attrs':[{'code':'cor','label':'Azul'},{'code':'tamanho_roupa_letra','label':'P'}]}],
          'tasks':[{'id':'t','title':'Tarefa teste','status':'open','due_at':'2026-12-14T15:00:00Z','checklist':['Preparar'],'checked':[],'revision':0}],'campaigns':[],
          'items':[{'id':'a','title':'Blusa <img>','status':'ready','caption':'A','scheduled_at':None},{'id':'b','title':'Polo','status':'planned'}],'files':[]}
   return r.fulfill(status=status,json=data,headers={'Access-Control-Allow-Origin':'http://local.test'})
  if f=='js/luff-supabase.js':return r.fulfill(body=mock,content_type='application/javascript')
  if f in ('js/store-access.js','js/admin-v03.js','js/marketing-media.js','admin/index.html','css/admin-v03.css','css/admin.css'):return r.fulfill(path=f)
  r.fulfill(status=404)
 p.route('**/*',route)
 p.add_init_script('window.calls=[]')
 p.set_default_timeout(4000)
 p.goto('http://local.test/admin/index.html')
 p.fill('#email','test@example.invalid')
 p.fill('#password','Loja-'+'a'*18+'!A7')
 for code,phrase in [('offline','conectar'),(401,'Confira'),(429,'Aguarde'),(503,'indisponível')]:
  mode[0]=code
  p.click('#loginForm [type=submit]')
  p.wait_for_function('word=>document.querySelector("#loginError").textContent.includes(word)',arg=phrase)
 assert actions==['login']*4 and not p.evaluate('calls')
 mode[0]=200
 p.set_viewport_size({'width':1366,'height':768})
 p.fill('#password','Loja-'+'b'*18+'!A7')
 p.click('#loginForm [type=submit]')
 p.wait_for_selector('#storeConsole')
 assert not p.locator('#app').is_visible()
 p.click('[data-key=Produtos]')
 assert 'Rascunho' in p.inner_text('#storeConsole')
 p.set_viewport_size({'width':390,'height':844})
 p.select_option('[name=color]',label='Azul')
 p.fill('[data-filter=q]','ABC')
 p.click('article summary')
 assert 'Estoque a confirmar' in p.inner_text('#storeConsole')
 assert p.evaluate('document.documentElement.scrollWidth<=390')
 p.click('[data-op=upload]')
 image={'name':'photo.png','mimeType':'image/png','buffer':p.screenshot()}
 p.locator('dialog.ops input[type=file]').last.set_input_files([image,image])
 p.locator('[data-op=remove]').first.click()
 assert p.locator('[data-op=remove]').count()==1
 p.click('[data-op=reference]')
 p.wait_for_function("!document.querySelector('[data-op=reference]').disabled")
 assert 'submitPhoto' in actions
 p.click('dialog.ops [data-op=close]')
 p.click('[data-key=Planner]')
 p.click('[data-key=Mês]')
 assert 28<=p.locator('.calendar button').count()<=31
 p.click('[data-key=Lista]')
 p.check('[data-task=t] input')
 p.click('[data-op=finish]')
 p.wait_for_function("!document.querySelector('[data-op=finish]').disabled")
 assert 'progress' in actions
 p.click('[data-key=Marketing]')
 assert p.locator('[data-op=published]').count()==1
 assert not p.locator('#storeConsole img').count()
 p.click('[data-op=attach]')
 p.locator('dialog.ops input[type=file]').last.set_input_files({'name':'photo.png','mimeType':'image/png','buffer':p.screenshot()})
 p.on('dialog',lambda d:d.accept())
 p.locator('[data-op=reference]').first.click()
 p.wait_for_function("!document.querySelector('[data-op=reference]').disabled")
 assert 'reference' in actions
 p.click('dialog.ops [data-op=close]')
 p.click('[data-op=published]')
 p.wait_for_function("!document.querySelector('[data-op=published]').disabled")
 assert 'published' in actions
 p.reload()
 p.wait_for_selector('#storeConsole')
 p.click('[data-op=logout]')
 p.wait_for_selector('#loginView')
 assert 'logout' in actions
 mode[0]='expired'
 p.evaluate("sessionStorage.setItem('luff-store-access-v1','s'.repeat(64))")
 p.reload()
 p.wait_for_selector('#loginError:not(:empty)')
 assert 'expirada' in p.inner_text('#loginError')
 assert not p.evaluate("sessionStorage.getItem('luff-store-access-v1')")
 count=len(actions)
 p.fill('#email','test@example.invalid')
 p.fill('#password','owner-fixture')
 p.click('#loginForm [type=submit]')
 p.wait_for_selector('.hero-card')
 assert p.evaluate("calls.includes('owner')") and not p.locator('#storeConsole').count()
 p.evaluate("location.hash='team'")
 p.wait_for_selector('[data-op=issue]')
 p.click('[data-op=issue]')
 p.wait_for_selector('.store-panel [role=status]:not(:empty)')
 assert 'Entre novamente' in p.inner_text('.store-panel')
 p.evaluate("location.hash='marketing'")
 p.get_by_text('Loja · Tarefas e envios',exact=True).click()
 p.click('dialog.ops summary')
 p.fill('dialog.ops [name=title]','Teste')
 p.fill('dialog.ops [name=due_at]','2026-12-14T17:00')
 p.click('dialog.ops [type=submit]')
 p.wait_for_function("calls.includes('assign')")
 p.click('[data-op=approved]')
 p.wait_for_function("calls.includes('review')")
 assert len(actions)==count
 assert not errors,errors
 print('PASS')
