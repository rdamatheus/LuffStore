from playwright.sync_api import sync_playwright
from pathlib import Path
import os
mock="""
export const TENANT_SLUG='luff',supabase={auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){},signInWithPassword(){window.calls.push('owner');throw Error()}},
functions:{invoke:async(n,{body})=>{
 const action=body instanceof FormData?body.get('action'):body.action;
 window.calls.push(action);
 if(action==='login'&&body.password.includes('aaa'))return {error:{context:{status:401}}};
 if(action==='login')return {data:{session:'mock'}};
 if(action==='list')return {data:{products:[{id:'p',name:'Camisa',price:99,status:'draft'}],variants:[],campaigns:[],
 items:[{id:'a',title:'Blusa <img>',status:'ready',caption:'A',scheduled_at:null},{id:'b',title:'Polo',status:'planned'}],files:[]}};
 if(action==='reference'&&body.get('photo').type!=='image/jpeg') throw Error();
 return {data:{ok:true}};
}}};
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  f=r.request.url.split('local.test/')[-1].split('?')[0].split('#')[0]
  if f=='js/luff-supabase.js':return r.fulfill(body=mock,content_type='application/javascript')
  if f in ('js/store-access.js','js/admin-v03.js','js/marketing-media.js','admin/index.html','css/admin-v03.css','css/admin.css'):return r.fulfill(path=f)
  r.fulfill(status=404)
 p.route('**/*',route)
 p.add_init_script('window.calls=[]')
 p.set_default_timeout(4000)
 p.goto('http://local.test/admin/index.html')
 p.fill('#email','test@example.invalid')
 p.fill('#password','Loja-'+'a'*18+'!A7')
 p.click('#loginForm [type=submit]')
 p.wait_for_selector('#loginError:not(:empty)')
 assert p.evaluate('calls')==['login']
 p.fill('#password','Loja-'+'b'*18+'!A7')
 p.click('#loginForm [type=submit]')
 p.wait_for_selector('#storeConsole')
 assert not p.locator('#app').is_visible()
 p.click('[data-key=Produtos]')
 assert 'Rascunho' in p.inner_text('#storeConsole')
 p.click('[data-key=Marketing]')
 assert p.locator('[data-op=published]').count()==1
 assert not p.locator('#storeConsole img').count()
 p.locator('#storeConsole input').first.set_input_files({'name':'photo.png','mimeType':'image/png','buffer':p.screenshot()})
 p.on('dialog',lambda d:d.accept())
 p.locator('[data-op=reference]').first.click()
 p.wait_for_function("calls.includes('reference')")
 p.click('[data-op=published]')
 p.wait_for_function("calls.includes('published')")
 p.reload()
 p.wait_for_selector('#storeConsole')
 p.click('[data-op=logout]')
 p.wait_for_selector('#loginView')
 assert not errors,errors
 print('PASS')
