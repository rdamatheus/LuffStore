import { createClient } from 'npm:@supabase/supabase-js@2.115.0';

const allowedOrigins = new Set([
  'https://rdamatheus.github.io',
  'https://luffstore.com.br',
  'https://www.luffstore.com.br',
  'http://localhost:3000',
  'http://127.0.0.1:3000'
]);

function cors(req: Request) {
  const origin = req.headers.get('Origin') ?? '';
  return {
    'Access-Control-Allow-Origin': allowedOrigins.has(origin) ? origin : 'https://rdamatheus.github.io',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin'
  };
}

function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(req), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' }
  });
}

function getKeys() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const publishableRaw = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS');
  const secretRaw = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (!supabaseUrl || !publishableRaw || !secretRaw) throw new Error('Supabase environment unavailable');
  const publishableKey = JSON.parse(publishableRaw)?.default;
  const secretKey = JSON.parse(secretRaw)?.default;
  if (!publishableKey || !secretKey) throw new Error('Supabase API keys unavailable');
  return { supabaseUrl, publishableKey, secretKey };
}


const digest = async (input:Uint8Array) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',input)),x=>x.toString(16).padStart(2,'0')).join('');
const random = () => crypto.randomUUID().replaceAll('-','');
const hash = (s:string)=>digest(new TextEncoder().encode(s));
const bucket='luff-marketing-media';
const safe = (r:any)=>{if(r.error)throw Error('Database operation failed');return r.data;};
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors(req)});
 const fail=(status=403)=>json(req,{error:'Acesso ou operação indisponível.'},status);
 if(req.method!=='POST'||!allowedOrigins.has(req.headers.get('Origin')||''))return fail();
 try{
  const {supabaseUrl,publishableKey,secretKey}=getKeys();
  const options={db:{schema:'luff' as const},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
  const db=createClient(supabaseUrl,secretKey,options);
  const client=createClient(supabaseUrl,publishableKey,options);
  const form=req.headers.get('content-type')?.includes('multipart/form-data')?await req.formData():null;
  const body=form?Object.fromEntries(form):await req.json();
  const {action,id}=body;
  const tenant=safe(await db.from('tenants').select('id').eq('slug','luff-store').eq('status','active').single()).id;
  const binding=safe(await db.from('store_access').select('*').eq('tenant_id',tenant).single());
  const {owner_id,staff_id,revision}=binding;
  const member=async(uid:string,role:string)=>safe(await db.from('members').select('user_id,email,status').eq('tenant_id',tenant).eq('user_id',uid).eq('role',role).maybeSingle());
  const owner=await member(owner_id,'owner');
  if(owner?.status!=='active')return fail();
  const update=async(patch:object)=>safe(await db.from('store_access').update(patch).eq('tenant_id',tenant).eq('revision',revision).select('tenant_id').single());
  const audit=async(actor:string,verb:string,entity:string,entityId:string)=>{
   safe(await db.from('audit_logs').insert({tenant_id:tenant,actor_user_id:actor,action:verb,entity_type:entity,entity_id:entityId,metadata:{source:'store_access'}}));
  };
  if(['setup','rotate','info'].includes(action)){
    const token=req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
    if(!token)return fail();
    const caller=(await client.auth.getUser(token)).data.user;
    if(!caller|| (await member(caller.id,'owner'))?.status!=='active')return fail();
    if(action==='info')return json(req,{staff:staff_id,email:owner.email});
    if(Boolean(staff_id)!==(action==='rotate'))return fail(409);
    const password='Loja-'+random().slice(0,18)+'!A7';
    let uid=staff_id;
    if(action==='setup'){
      const created=await db.auth.admin.createUser({email:'luff-'+random()+'@access.invalid',email_confirm:true,password,
        app_metadata:{luff_store_only:true},user_metadata:{display_name:'Celular da loja'}});
      if(created.error||!created.data.user)return fail(409);
      uid=created.data.user.id;
      try{
        safe(await db.from('members').insert({tenant_id:tenant,user_id:uid,email:owner.email,display_name:'Celular da loja',role:'staff',status:'active'}));
        await update({staff_id:uid,revision:random()});
      }catch{
        // Clean up only this unlinked, newly provisioned identity.
        const link=await db.from('store_access').select('staff_id').eq('tenant_id',tenant).single();
        if(!link.error&&link.data?.staff_id!==uid)await db.auth.admin.deleteUser(uid);
        return fail(409);
      }
    }else{
      if(!(await member(uid,'staff')))return fail();
      await update({revision:random(),session_digest:null,expires_at:null});
      const changed=await db.auth.admin.updateUserById(uid,{password});
      if(changed.error)return fail();
    }
    await audit(caller.id,action==='setup'?'create_user':'set_password','members',uid);
    return json(req,{password,email:owner.email});
  }
  if(!staff_id||(await member(staff_id,'staff'))?.status!=='active')return fail(401);
  if(action==='login'){
    if(typeof body.email!=='string'||body.email.trim().toLowerCase()!==owner.email.toLowerCase()||
       !/^Loja-[a-f0-9]{18}!A7$/.test(body.password))return fail(401);
    if(!safe(await db.rpc('store_login_slot',{store_id:tenant})))return fail(429);
    const account=(await db.auth.admin.getUserById(staff_id)).data.user;
    if(!account?.app_metadata.luff_store_only||!account.email?.endsWith('@access.invalid'))return fail();
    const login=await client.auth.signInWithPassword({email:account.email,password:body.password});
    if(login.error||login.data.user?.id!==staff_id)return fail(login.error?.status===429?429:401);
    // Never send the shared project's JWT or refresh token to the store device.
    await client.auth.signOut({scope:'local'});
    const session=random()+random();
    await update({attempts:0,session_digest:await hash(session),expires_at:new Date(Date.now()+12*3600000).toISOString(),revision:random()});
    return json(req,{session});
  }
  if(typeof body.session!=='string'||body.session.length!==64||!binding.expires_at||
    Date.parse(binding.expires_at)<=Date.now()||await hash(body.session)!==binding.session_digest)return fail(401);
  if(action==='logout'){
    await update({session_digest:null,expires_at:null,revision:random()});
    return json(req,{ok:true});
  }
  const query=(table:string,fields:string)=>db.from(table).select(fields).eq('tenant_id',tenant);
  if(action==='list'){
    const [products,variants,campaigns,items,files]=await Promise.all([
      query('products','id,name,commercial_name,sku_base,price,status').in('status',['active','draft']).order('name'),
      query('product_variants','product_id,sku,price_override,stock_quantity,stock_status').eq('is_active',true),
      query('marketing_campaigns','id,name').neq('status','archived'),
      query('marketing_content','id,title,status,channel,content_type,scheduled_at,campaign_id,caption').in('status',['planned','production','ready','scheduled','published']).order('scheduled_at'),
      query('marketing_media','id,content_id,file_name,mime_type').eq('category','final').order('sort_order')
    ].map(async q=>safe(await q)));
    const allowed=new Set(items.map((i:any)=>i.id));
    return json(req,{products,variants,campaigns,items:items.map((i:any)=>({...i,caption:['ready','scheduled','published'].includes(i.status)?i.caption:null})),files:files.filter((m:any)=>allowed.has(m.content_id))});
  }
  if(typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id))return fail(400);
  if(action==='download'){
    const m=safe(await query('marketing_media','object_path,content_id').eq('id',id).eq('category','final').single());
    const link=safe(await query('marketing_content','id').eq('id',m.content_id).in('status',['planned','production','ready','scheduled','published']).single());
    if(!m.object_path.startsWith(tenant+'/'+link.id+'/'))return fail();
    const url=safe(await db.storage.from(bucket).createSignedUrl(m.object_path,120,{download:body.save===true}));
    return json(req,{url:url.signedUrl});
  }
  if(action==='published'){
    safe(await db.from('marketing_content').update({status:'published',published_at:new Date().toISOString()})
      .eq('tenant_id',tenant).eq('id',id).in('status',['ready','scheduled']).select('id').single());
    await audit(staff_id,'update','marketing_content',id);
    return json(req,{ok:true});
  }
  if(action==='reference'){
    const file=form?.get('photo');
    if(!(file instanceof File)||file.size<12||file.size>8*1024*1024)return fail(400);
    const bytes=new Uint8Array(await file.arrayBuffer());
    if(file.type!=='image/jpeg'||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217)return fail(400);
    safe(await query('marketing_content','id').eq('id',id).in('status',['planned','production','ready','scheduled']).single());
    const sha=await digest(bytes),path=tenant+'/'+id+'/'+sha+'.jpg';
    const existing=safe(await query('marketing_media','id').eq('content_id',id).eq('sha256',sha).maybeSingle());
    if(existing)return json(req,{duplicate:true});
    const uploaded=await db.storage.from(bucket).upload(path,bytes,{contentType:'image/jpeg',upsert:false});
    if(uploaded.error)return fail(409);
    const stored=safe(await db.from('marketing_media').insert({tenant_id:tenant,content_id:id,category:'reference',
      object_path:path,sha256:sha,file_name:'loja-'+sha.slice(0,10)+'.jpg',mime_type:'image/jpeg',byte_size:file.size,sort_order:0,created_by:staff_id}).select('id').single());
    await audit(staff_id,'create','marketing_media',stored.id);
    return json(req,{ok:true});
  }
  return fail();
 }catch{return fail(400);}
});
