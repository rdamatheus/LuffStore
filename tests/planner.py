from playwright.sync_api import sync_playwright
from pathlib import Path
import datetime, os
mock="""
export const TENANT_SLUG='luff',supabase={storage:{from:()=>({createSignedUrl:async path=>{window.calls.push(['signed',path]);return {data:{signedUrl:'https://local.test/test.png'}}}})},auth:{getSession:async()=>({data:{session:{user:{id:'user'}}}}),onAuthStateChange(){},signOut(){}},from(t){
 const dates=[-1,0,0,0,0,1,7,8,null];
 const items=dates.map((d,id)=>({id:String(id),channel:id===3?'facebook':'instagram',caption:'Promoção',title:(id===3?'Chão de Giz ':'LUFF ')+'Peça '+id+'<img src=x>',campaign_id:id===3?'b':'c',status:['production','planned','scheduled','ready','idea','ready','production','published','ready'][id],content_type:'post',scheduled_at:d===null?null:new Date(Date.UTC(2026,11,13+d,15)).toISOString()}));
 let data=({tenants:{id:'tenant'},members:{role:location.search.includes('staff')?'staff':'owner'},marketing_content:items,marketing_media:[{id:'m',content_id:'1',category:'final',mime_type:'image/png',object_path:'tenant/1/a.png'}],marketing_campaigns:[{id:'c',name:'Natal'},{id:'b',name:'Festas'}]})[t]||[];
 const q=new Proxy({then(resolve){resolve({data,count:t==='marketing_media'&&window.fail?null:data.length||0})}},{get(o,k){return o[k]||((...args)=>{window.calls.push([t,k,...args]);return q})}});return q;
}};
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  file=r.request.url.split('local.test/')[-1].split('?')[0].split('#')[0]
  if file=='js/luff-supabase.js':return r.fulfill(body=mock,content_type='application/javascript')
  if file=='test.png':return r.fulfill(status=200,body='',content_type='image/png')
  if file in ['js/admin-v03.js','js/marketing-media.js','js/planner.js','admin/index.html','css/admin-v03.css','css/admin.css']:return r.fulfill(path=file)
  r.fulfill(status=404)
 p.route('**/*',route)
 p.clock.set_fixed_time(datetime.datetime(2026,12,13,16,tzinfo=datetime.timezone.utc))
 p.add_init_script('window.calls=[]')
 p.set_default_timeout(5000)
 url='http://local.test/admin/index.html'
 p.goto(url)
 p.wait_for_selector('.hero-card')
 def labs():
  p.evaluate("document.querySelector('#adminLabsOpen').click()")
 labs()
 p.check('#adminLabsMaster')
 p.check('[data-lab-feature=planner]')
 p.click('#adminLabsApply')
 p.wait_for_selector('.hero-card')
 assert not p.locator('.work-hub').count()
 p.locator('#adminBottom [data-ux-action=planner]').click()
 hub=p.locator('.pa')
 def loaded():
  p.wait_for_selector('#content:not([aria-busy]) .pa')
 def click(k,v=None):
  hub.locator('[data-pa='+k+']'+('' if v is None else '[data-v="'+v+'"]')+':visible').first.click()
  loaded()
 loaded()
 assert hub.locator('article').count()==9 and not hub.locator('article h4 img').count()
 for w in (320,390,768,1360):
  p.set_viewport_size({'width':w,'height':844})
  assert hub.evaluate('(e)=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1'),w
 p.set_viewport_size({'width':390,'height':844})
 p.evaluate("document.querySelector('#adminThemeChoice').value='dark';document.querySelector('#adminThemeChoice').dispatchEvent(new Event('change'))")
 assert p.locator('html').get_attribute('data-admin-theme')=='dark'
 hub.locator('.pa-filter summary').click()
 hub.locator('[name=period]').select_option('custom')
 hub.locator('[name=from]').fill('2026-12-14')
 hub.locator('[name=to]').fill('2026-12-20')
 hub.locator('form [type=submit]').click()
 loaded()
 assert hub.locator('article').count()==2
 click('clear')
 click('mode','day')
 assert hub.locator('article').count()==4
 assert p.evaluate("calls.some(c=>c[0]==='signed')")

 click('new')
 p.wait_for_selector('#entityDialog[open]')
 assert p.input_value('[name=scheduled_at]')=='2026-12-13T00:00'
 p.keyboard.press('Escape')
 click('mode','week')
 assert hub.locator('.pa-cal button').count()==7
 click('mode','month')
 assert hub.locator('.pa-cal button').count()==31
 click('at','2027-01-01')
 assert not hub.locator('article').count()
 click('today')
 click('pick','2026-12-13')
 assert hub.locator('article').count()==4
 click('open','1')
 assert 'LUFF' in hub.locator('h2').first.inner_text()
 click('open','3')
 assert 'Chão de Giz' in hub.locator('h2').first.inner_text()
 click('back')
 assert hub.locator('article').count()==4
 click('mode','board')
 click('lane','ready')
 assert hub.locator('article').count()==3
 click('mode','agenda')
 click('density')
 assert not hub.locator('img').count()
 hub.locator('.pa-filter summary').click()
 hub.locator('[name=q]').fill('promocao')
 hub.locator('[name=brand]').select_option('giz')
 hub.locator('[name=channel]').select_option('facebook')
 p.once('dialog',lambda d:d.accept('Teste'))
 click('save')
 p.once('dialog',lambda d:d.accept('Giz'))
 click('rename')
 click('load')
 assert hub.locator('article').count()==1
 click('media','3')
 assert hub.locator('#mk-detail-media').is_visible()
 p.go_back()
 loaded()
 assert hub.locator('article').count()==1
 hub.locator('.pa-filter summary').click()
 p.once('dialog',lambda d:d.accept())
 click('remove')
 assert not hub.locator('[data-pa=load]').count()
 click('clear')
 hub.locator('.pa-stats summary').click()
 click('metric','late')
 assert hub.locator('article').count()==1
 click('clear')
 p.evaluate('window.fail=true')
 click('mode','day')
 assert 'Mídias indisponíveis' in hub.inner_text() and 'Sem arte final ou link' not in hub.inner_text()
 assert not p.evaluate("calls.some(c=>['insert','update','delete'].includes(c[1]))")
 p.goto(url+'?staff#marketing?plan=agenda')
 loaded()
 assert not hub.locator('[data-pa=new]').count()
 p.goto(url+'?labs=off#marketing?plan=agenda')
 p.wait_for_selector('.mk-section')
 assert not hub.count()
 p.goto(url+'#dashboard')
 p.wait_for_selector('.hero-card')
 labs()
 p.check('[data-lab-feature=workspace]')
 p.click('#adminLabsApply')
 p.wait_for_selector('.work-hub')
 p.locator('.work-hub h3 a').first.click()
 loaded()
 assert hub.locator('article').count()==4
 for n,count in [(1,6),(2,3),(3,2)]:
  p.go_back()
  p.wait_for_selector('.work-hub')
  p.locator('.work-hub h3 a').nth(n).click()
  loaded()
  assert hub.locator('article').count()==count,(n,hub.inner_text())
 labs()
 p.click('#adminLabsReset')
 p.wait_for_selector('.mk-section')
 assert not hub.count()
 assert not errors,errors
 print('PASS')
