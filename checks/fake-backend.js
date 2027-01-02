// A pretend Supabase with three made-up people, so the browser checks never touch the real database.
module.exports = signedIn => `window.twemoji=window.twemoji||{parse(){}};window.supabase={createClient(){
const now=new Date().toISOString();
const P=(id,handle,extra)=>({id,handle,display_name:handle,color:'#6366f1',bio:'',verified:false,verify_type:null,badge:'',avatar_url:'',banner_url:'',is_admin:false,is_bug_tester:false,is_banned:false,is_hidden:false,is_plus:false,under_review:false,dm_privacy:'everyone',pinned_post_id:null,created_at:now,...extra});
const post=(id,user_id,body)=>({id,user_id,body,parent_id:null,image_url:'',more_images:[],more_alts:[],created_at:now,repost_of_id:null,quote_of_id:null,edited_at:null});
const DB={profiles:[P('u1','sam',{is_admin:true}),P('u2','alex'),P('u3','mia')],posts:[post('p1','u2','weekend trip was unreal #trip'),post('p2','u3','movie night on friday?'),{...post('p3','u2','the ending is a secret'),blurred:true}],site_state:[{id:1,maintenance:false}],scheduled_posts:[],dm_pins:[],dm_conversations:[{id:'c1',is_group:false,name:null,last_message_at:now,last_preview:'hi'},{id:'c2',is_group:true,name:'movie night',last_message_at:'2000-01-01T00:00:00Z',last_preview:'old'}],dm_members:[{conversation_id:'c1',user_id:'u1'},{conversation_id:'c1',user_id:'u2'},{conversation_id:'c2',user_id:'u1',role:'owner'}],dm_messages:[],plus_requests:[{user_id:'u2',status:'pending',note:'please',created_at:now}]};
const q=t=>{let rows=(DB[t]||[]).slice(),one=false,gone=false;const api=new Proxy({},{get(_,k){
 if(k==='then')return(ok,no)=>{const d=t==='posts'?rows.map(r=>({...r,profiles:DB.profiles.find(p=>p.id===r.user_id)})):rows;return Promise.resolve({data:one?d[0]||null:d,error:null,count:d.length}).then(ok,no)};
 if(k==='eq')return(c,v)=>{rows=rows.filter(r=>String(r[c])===String(v));if(gone)DB[t]=DB[t].filter(r=>!rows.includes(r));return api};
 if(k==='insert')return o=>{const r={id:'n'+Math.random().toString(36).slice(2),created_at:now,...o};(DB[t]=DB[t]||[]).push(r);rows=[r];return api};
 if(k==='delete')return()=>{gone=true;return api};
 if(k==='neq')return(c,v)=>{rows=rows.filter(r=>String(r[c])!==String(v));return api};
 if(k==='in')return(c,v)=>{rows=rows.filter(r=>v.map(String).includes(String(r[c])));return api};
 if(k==='single'||k==='maybeSingle')return()=>{one=true;return api};
 return()=>api}});return api};
const session=${signedIn}?{user:{id:'u1',email:'sam@example.invalid'},access_token:'x'}:null;
const ch={on(){return ch},subscribe(){return ch},track(){},send(){},unsubscribe(){},presenceState:()=>({})};
const ok=data=>Promise.resolve({data,error:null});
return{from:q,rpc:n=>ok(n==='dm_unread'?0:null),channel:()=>ch,removeChannel(){},
 auth:{getSession:()=>ok({session}),getUser:()=>ok({user:session&&session.user}),onAuthStateChange(cb){setTimeout(()=>cb('INITIAL_SESSION',session),50);return{data:{subscription:{unsubscribe(){}}}}},signOut:()=>ok(null),stopAutoRefresh(){},
  mfa:{listFactors:()=>ok({totp:[],all:[]}),getAuthenticatorAssuranceLevel:()=>ok({currentLevel:'aal1',nextLevel:'aal1'})}},
 storage:{from:()=>({getPublicUrl:()=>({data:{publicUrl:''}}),upload:()=>ok(null)})}}}};`;
