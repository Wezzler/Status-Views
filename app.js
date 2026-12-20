// 1) Paste your Supabase project URL and anon/public key below.
const SUPABASE_URL = "https://tzgasonklyvskehrpckx.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Ptt5ZaFOIw1F7TIBUSBhVg_nISDwdvx";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let mode = "login", currentUser = null, profile = null;
const $ = id => document.getElementById(id);
const show = (id, yes=true) => $(id).classList.toggle("hidden", !yes);
function msg(id, text){ $(id).textContent = text; }
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function setMode(next){mode=next;$("loginTab").classList.toggle("active",mode==="login");$("signupTab").classList.toggle("active",mode==="signup");show("usernameWrap",mode==="signup");show("refWrap",mode==="signup");$("authSubmit").textContent=mode==="login"?"Login":"Create account";msg("authMsg","");}
$("loginTab").onclick=()=>setMode("login");$("signupTab").onclick=()=>setMode("signup");
$("authForm").onsubmit=async e=>{
 e.preventDefault();msg("authMsg","Please wait…");
 const email=$("email").value.trim(),password=$("password").value,username=$("username").value.trim();
 try{
  if(mode==="signup"){
   if(username.length<3) throw Error("Username must be at least 3 characters.");
   const {data,error}=await db.auth.signUp({email,password,options:{data:{username}}});if(error)throw error;
   if(data.session){if($("referral").value.trim()){const r=await db.rpc("claim_referral",{p_code:$("referral").value.trim().toUpperCase()});if(r.error)msg("authMsg","Account created. Referral: "+r.error.message);}await boot();}
   else msg("authMsg","Account created. Check your email to confirm, then log in.");
  }else{const {error}=await db.auth.signInWithPassword({email,password});if(error)throw error;await boot();}
 }catch(err){msg("authMsg",err.message||"Something went wrong.");}
};
$("logout").onclick=async()=>{await db.auth.signOut();location.reload();};
async function boot(){
 const {data:{user}}=await db.auth.getUser();if(!user)return;currentUser=user;
 const {data:p,error}=await db.from("profiles").select("*").eq("id",user.id).single();if(error)throw error;profile=p;
 show("auth",false);show("app");show("logout");$("helloName").textContent=p.username;$("coins").textContent=p.coins;$("myCode").textContent=p.referral_code;
 const {count}=await db.from("profiles").select("id",{count:"exact",head:true}).eq("referred_by",user.id);$("refCount").textContent=count||0;
 if(p.is_admin){show("admin");await loadAdmin();}
 await loadPosts();
}
$("copyCode").onclick=async()=>{await navigator.clipboard.writeText(profile.referral_code);$("copyCode").textContent="Copied!";setTimeout(()=>$("copyCode").textContent="Copy",1500);};
$("postForm").onsubmit=async e=>{e.preventDefault();msg("postMsg","Publishing…");const body=$("postBody").value.trim();if(!body)return;const {error}=await db.from("posts").insert({user_id:currentUser.id,body});if(error)msg("postMsg",error.message);else{$("postBody").value="";msg("postMsg","Status published.");await loadPosts();}};
$("refresh").onclick=loadPosts;
async function loadPosts(){
 const {data,error}=await db.from("posts").select("id,user_id,body,created_at,profiles(username),likes(user_id)").order("created_at",{ascending:false}).limit(50);
 if(error){$("posts").textContent=error.message;return;}
 $("posts").innerHTML=data.length?data.map(p=>{
  const liked=p.likes.some(l=>l.user_id===currentUser.id),count=p.likes.length;
  return `<article class="post"><div class="postTop"><span class="postName">${escapeHTML(p.profiles?.username||"Member")}</span><span class="postDate">${new Date(p.created_at).toLocaleString()}</span></div><div class="postBody">${escapeHTML(p.body)}</div><button class="like" data-id="${p.id}" ${liked||p.user_id===currentUser.id?"disabled":""}>♥ ${count} · ${liked?"Liked":p.user_id===currentUser.id?"Your status":"Like (+5 coins)"}</button></article>`;
 }).join(""):"<article class='post muted'>No statuses yet. Be the first to share one.</article>";
 document.querySelectorAll(".like:not(:disabled)").forEach(b=>b.onclick=async()=>{b.disabled=true;const {error}=await db.from("likes").insert({post_id:b.dataset.id,user_id:currentUser.id});if(error)alert(error.message);else{await refreshProfile();await loadPosts();}});
}
async function refreshProfile(){const {data}=await db.from("profiles").select("coins").eq("id",currentUser.id).single();if(data)$("coins").textContent=data.coins;}
async function loadAdmin(){
 const {data,error}=await db.from("profiles").select("username,created_at,coins").order("created_at",{ascending:false}).limit(50);
 $("adminData").innerHTML=error?escapeHTML(error.message):data.map(u=>`<div class="adminRow"><b>${escapeHTML(u.username)}</b> · ${u.coins} coins <span class="small">· ${new Date(u.created_at).toLocaleDateString()}</span></div>`).join("");
}
(async()=>{if(SUPABASE_URL.startsWith("PASTE_")){msg("authMsg","Setup needed: add your Supabase URL and anon key in app.js.");return;}const {data:{session}}=await db.auth.getSession();if(session){try{await boot();}catch(e){msg("authMsg",e.message);}}})();
