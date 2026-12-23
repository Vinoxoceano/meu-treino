import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL='https://moltssnwfnekeykqfraq.supabase.co';
const SUPABASE_KEY='sb_publishable_u-_PnjF-rPiS5j68GsoZSA_0xjhACuf';
const sb=createClient(SUPABASE_URL,SUPABASE_KEY);

const root=document.getElementById('app');
const timerBox=document.getElementById('timer');
const state={
  user:null, days:[], day:null, session:null,
  settings:{auto_rest:true,sound_enabled:true,vibration_enabled:true},
  timer:null,left:0,paused:false,restEndAt:null,restPausedRemainingMs:null,restNotificationId:null,pushEnabled:false,restContext:null,workoutClock:null,wakeLock:null,tab:'treino',variants:{},activeExercise:null,
  cardio:{modality:'Esteira',minutes:'',intensity:'moderado'}
};

const esc=s=>(s??'').toString().replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]));
const num=v=>v===''||v==null?null:Number(String(v).replace(',','.'));
const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const duration=(a,b)=>{if(!a)return '—';const end=b?new Date(b):new Date();const total=Math.max(0,Math.floor((end-new Date(a))/1000));const h=Math.floor(total/3600);const m=Math.floor((total%3600)/60);const sec=total%60;return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`};
const workoutLetter=d=>String.fromCharCode(64+Math.max(1,Number(d?.sort_order||1)));
const workoutDisplayTitle=d=>{if(!d)return 'Treino';const parts=(d.title||'').split('—');const focus=parts.length>1?parts.slice(1).join('—').trim():(d.focus||'').split(';')[0].trim();return `Treino ${workoutLetter(d)}${focus?` — ${focus}`:''}`};
const variantKey=exId=>`treino-jojo:variant:${exId}`;
const dataCacheKey=userId=>`treino-jojo:data:${userId}`;
const lastCacheKey=(exId,variantId)=>`treino-jojo:last:${exId}:${variantId||'base'}`;

function normalizeDays(days=[]){
  const sorted=[...days].sort((a,b)=>a.sort_order-b.sort_order);
  sorted.forEach(d=>d.workout_exercises=(d.workout_exercises||[]).sort((a,b)=>a.sort_order-b.sort_order));
  return sorted;
}
function restoreDataCache(){
  if(!state.user)return false;
  try{
    const cached=JSON.parse(localStorage.getItem(dataCacheKey(state.user.id))||'null');
    if(!cached?.days?.length)return false;
    state.days=normalizeDays(cached.days);
    state.settings=cached.settings||state.settings;
    state.day=state.days.find(d=>d.weekday===new Date().getDay())||state.days[0]||null;
    return true;
  }catch{return false}
}
function saveDataCache(){
  if(!state.user||!state.days.length)return;
  try{localStorage.setItem(dataCacheKey(state.user.id),JSON.stringify({days:state.days,settings:state.settings}))}catch{}
}
function getCachedLast(exId,variantId){
  try{return JSON.parse(localStorage.getItem(lastCacheKey(exId,variantId))||'null')}catch{return null}
}
function setCachedLast(exId,variantId,value){
  try{localStorage.setItem(lastCacheKey(exId,variantId),JSON.stringify(value))}catch{}
}

const draftKey=(dayId,exId,setNo)=>`treino-jojo:draft:${state.user?.id||'anon'}:${dayId}:${exId}:${setNo}`;
function saveDraft(card){if(!state.day)return;const ex=card.closest('.exercise');const p={variantId:ex.querySelector('.variant')?.value||null,weight:card.querySelector('.kg')?.value||'',reps:card.querySelector('.reps')?.value||'',poor:!!card.querySelector('.poor')?.checked};try{localStorage.setItem(draftKey(state.day.id,ex.dataset.ex,Number(card.dataset.set)),JSON.stringify(p))}catch{}}
function restoreDraft(card){if(!state.day)return;const ex=card.closest('.exercise');try{const d=JSON.parse(localStorage.getItem(draftKey(state.day.id,ex.dataset.ex,Number(card.dataset.set)))||'null');if(!d)return;const v=ex.querySelector('.variant')?.value||null;if(d.variantId!==v)return;if(d.weight!==undefined)card.querySelector('.kg').value=d.weight;if(d.reps!==undefined)card.querySelector('.reps').value=d.reps;const poor=card.querySelector('.poor');if(poor)poor.checked=!!d.poor}catch{}}
function clearDraft(card){const ex=card.closest('.exercise');try{localStorage.removeItem(draftKey(state.day.id,ex.dataset.ex,Number(card.dataset.set)))}catch{}}
function markSetDone(card){card.classList.add('done');card.classList.remove('editing');card.querySelectorAll('input,select').forEach(x=>x.disabled=true);const btn=card.querySelector('.saveSet');if(btn){btn.disabled=true;btn.hidden=true;btn.textContent='Concluída ✓'}const edit=card.querySelector('.editSet');if(edit)edit.hidden=false;clearDraft(card)}
function editSet(card){card.classList.add('editing');card.querySelectorAll('input,select').forEach(x=>x.disabled=false);const btn=card.querySelector('.saveSet');if(btn){btn.hidden=false;btn.disabled=false;btn.textContent='Salvar correção'}const edit=card.querySelector('.editSet');if(edit)edit.hidden=true;card.querySelector('.reps')?.focus()}
function syncActiveExercise(){
  document.querySelectorAll('.exercise[data-ex]').forEach(el=>{
    const active=state.activeExercise===el.dataset.ex&&!el.classList.contains('complete');
    el.style.background=active?'rgba(230,147,194,.16)':'';
    el.style.outline=active?'2px solid #e693c2':'';
    const pick=el.querySelector('.activateExercise');
    if(pick){pick.textContent=active?'● Em execução':el.classList.contains('complete')?'✓ Concluído':'▷ Selecionar exercício';pick.disabled=active||el.classList.contains('complete');}
    const variant=el.querySelector('.variant');if(variant)variant.disabled=!active||!!el.querySelector('.setcard.done');
    el.querySelectorAll('.setcard').forEach(card=>{
      const editing=card.classList.contains('editing');
      const enabled=active&&!card.classList.contains('done')||editing;
      card.querySelectorAll('input,select,.saveSet').forEach(x=>x.disabled=!enabled);
    });
  });
}
function selectExercise(el){
  if(el.classList.contains('complete'))return;
  if(document.querySelector('.setcard.editing'))return alert('Salve a correção antes de trocar de exercício.');
  state.activeExercise=el.dataset.ex;
  el.classList.remove('collapsed');el.querySelector('.collapseExercise').textContent='−';
  syncActiveExercise();
}
function updateExerciseProgress(el,ex){const done=el.querySelectorAll('.setcard.done').length;const count=el.querySelector('.exercise-count');if(count)count.textContent=`${done}/${ex.working_sets}`;if(done>=ex.working_sets){el.classList.add('complete','collapsed');const btn=el.querySelector('.collapseExercise');if(btn)btn.textContent='+';if(state.activeExercise===el.dataset.ex)state.activeExercise=null}syncActiveExercise()}

const offlineQueueKey=()=>`treino-jojo:offline:${state.user?.id||'anon'}`;
const activeSessionKey=()=>`treino-jojo:active:${state.user?.id||'anon'}`;
function readOfflineQueue(){try{return JSON.parse(localStorage.getItem(offlineQueueKey())||'[]')}catch{return []}}
function writeOfflineQueue(q){try{localStorage.setItem(offlineQueueKey(),JSON.stringify(q))}catch{}}
function queueOffline(type,payload){const q=readOfflineQueue();q.push({type,payload});writeOfflineQueue(q)}
function saveActiveSession(){try{state.session?localStorage.setItem(activeSessionKey(),JSON.stringify(state.session)):localStorage.removeItem(activeSessionKey())}catch{}}
function restoreActiveSession(){try{return JSON.parse(localStorage.getItem(activeSessionKey())||'null')}catch{return null}}
async function flushOfflineQueue(){
  if(!state.user||!navigator.onLine)return;
  let q=readOfflineQueue();
  while(q.length){
    const item=q[0];let error=null;
    if(item.type==='session')({error}=await sb.from('workout_sessions').upsert(item.payload,{onConflict:'id'}));
    if(item.type==='set')({error}=await sb.from('workout_set_logs').upsert(item.payload,{onConflict:'session_id,exercise_id,set_number'}));
    if(item.type==='finish')({error}=await sb.from('workout_sessions').update({ended_at:item.payload.ended_at}).eq('id',item.payload.id).eq('user_id',state.user.id));
    if(item.type==='cardio')({error}=await sb.from('workout_cardio_logs').upsert(item.payload,{onConflict:'id'}));
    if(error){console.warn('Sincronização pendente',error);break}
    q.shift();writeOfflineQueue(q);
  }
}


function urlBase64ToUint8Array(base64String){
  const padding='='.repeat((4-base64String.length%4)%4);
  const base64=(base64String+padding).replace(/-/g,'+').replace(/_/g,'/');
  const raw=atob(base64);
  return Uint8Array.from([...raw].map(c=>c.charCodeAt(0)));
}

async function getServiceWorkerRegistration(){
  if(!('serviceWorker' in navigator))return null;
  let reg=await navigator.serviceWorker.getRegistration();
  if(!reg)reg=await navigator.serviceWorker.ready;
  return reg;
}

async function refreshPushCapability(){
  try{
    if(!('Notification' in window)||!('PushManager' in window)){state.pushEnabled=false;return false}
    const reg=await getServiceWorkerRegistration();
    const sub=await reg?.pushManager?.getSubscription();
    state.pushEnabled=!!sub && Notification.permission==='granted';
    return state.pushEnabled;
  }catch{
    state.pushEnabled=false;
    return false;
  }
}

async function enablePushNotifications(){
  if(!('Notification' in window)||!('PushManager' in window))throw new Error('Este aparelho não oferece notificações web compatíveis.');
  const permission=await Notification.requestPermission();
  if(permission!=='granted')throw new Error('Permissão de notificações não concedida.');

  const {data:{session}}=await sb.auth.getSession();
  if(!session)throw new Error('Sessão expirada. Entre novamente no app.');

  const {data,error}=await sb.functions.invoke('workout-push-setup',{body:{action:'public-key'}});
  if(error)throw error;
  const publicKey=data?.publicKey;
  if(!publicKey)throw new Error('Não foi possível configurar a chave de notificações.');

  const reg=await getServiceWorkerRegistration();
  let sub=await reg.pushManager.getSubscription();
  if(!sub){
    sub=await reg.pushManager.subscribe({
      userVisibleOnly:true,
      applicationServerKey:urlBase64ToUint8Array(publicKey)
    });
  }

  const json=sub.toJSON();
  const {error:saveError}=await sb.from('workout_push_subscriptions').upsert({
    user_id:state.user.id,
    endpoint:json.endpoint,
    subscription:json,
    user_agent:navigator.userAgent,
    updated_at:new Date().toISOString()
  },{onConflict:'endpoint'});
  if(saveError)throw saveError;

  state.pushEnabled=true;
  return true;
}

async function scheduleRestPush(dueAt){
  if(!state.pushEnabled||!state.user||!state.session||!dueAt)return;
  try{
    if(state.restNotificationId){
      await sb.from('workout_rest_notifications')
        .update({due_at:new Date(dueAt).toISOString(),canceled_at:null,processing_at:null})
        .eq('id',state.restNotificationId)
        .eq('user_id',state.user.id);
      return;
    }
    const {data,error}=await sb.from('workout_rest_notifications').insert({
      user_id:state.user.id,
      session_id:state.session.id,
      due_at:new Date(dueAt).toISOString(),
      title:'Descanso concluído',
      body:state.restContext ? (state.restContext.exercise+': '+(state.restContext.nextSet<=state.restContext.total ? ('hora da '+state.restContext.nextSet+'ª série.') : 'exercício concluído.')) : 'Hora da próxima série.'
    }).select('id').single();
    if(!error&&data)state.restNotificationId=data.id;
  }catch{}
}

async function cancelRestPush(){
  const id=state.restNotificationId;
  state.restNotificationId=null;
  if(!id||!state.user)return;
  try{
    await sb.from('workout_rest_notifications')
      .update({canceled_at:new Date().toISOString(),processing_at:null})
      .eq('id',id)
      .eq('user_id',state.user.id)
      .is('sent_at',null);
  }catch{}
}

async function boot(){
  const {data:{session}}=await sb.auth.getSession();
  if(session){
    state.user=session.user;
    state.session=restoreActiveSession();
    if(restoreDataCache())render();
    await loadData();
    await refreshPushCapability();
    await flushOfflineQueue();
  }
  render();

  sb.auth.onAuthStateChange(async(event,s)=>{
    const nextUser=s?.user||null;
    if(event==='SIGNED_OUT'||!nextUser){
      if(state.user){
        stopTimer();releaseWorkoutWakeLock();state.activeExercise=null;
        state.user=null;state.days=[];state.day=null;state.session=null;
        render();
      }
      return;
    }

    const changedUser=state.user?.id!==nextUser.id;
    state.user=nextUser;

    // Supabase pode emitir SIGNED_IN novamente ao voltar ao app.
    // Não recarregamos tudo se o mesmo usuário já está em memória.
    if(event==='SIGNED_IN'&&(changedUser||!state.days.length)){
      state.session=restoreActiveSession();
      restoreDataCache();
      render();
      await loadData();
      await flushOfflineQueue();
      render();
    }
  });
}

async function loadData(){
  if(!state.user)return;
  const programQuery=sb.from('workout_programs')
    .select('id,name,workout_days(id,weekday,title,focus,sort_order,workout_exercises(id,name,variant_note,category,is_secondary,sort_order,working_sets,rep_min,rep_max,rest_seconds,workout_exercise_variants(id,name,is_default,sort_order,weight_increment_kg)))')
    .eq('user_id',state.user.id).eq('name','Treino da Jojo').eq('active',true).order('created_at',{ascending:false}).limit(1).maybeSingle();
  const settingsQuery=sb.from('workout_user_settings').select('*').eq('user_id',state.user.id).maybeSingle();
  const sessionQuery=sb.from('workout_sessions').select('*')
    .eq('user_id',state.user.id).is('ended_at',null)
    .order('started_at',{ascending:false}).limit(1).maybeSingle();

  const [{data,error},{data:settings},{data:openSession}]=await Promise.all([programQuery,settingsQuery,sessionQuery]);
  if(error)console.error(error);

  const previousDayId=state.day?.id;
  state.days=normalizeDays(error?state.days:(data?.workout_days||[]));
  if(settings)state.settings=settings;

  const localOpen=restoreActiveSession();
  state.session=openSession||localOpen||null;
  if(state.session){
    state.day=state.days.find(x=>x.id===state.session.workout_day_id)
      ||state.days.find(d=>d.weekday===new Date().getDay())||state.days[0]||null;
  }else{
    state.day=state.days.find(d=>d.id===previousDayId)
      ||state.days.find(d=>d.weekday===new Date().getDay())||state.days[0]||null;
  }
  saveActiveSession();
  saveDataCache();
}

function nav(){return `<div class="tabs">${['treino','historico','ajustes'].map(x=>`<button data-tab="${x}" class="${state.tab===x?'active':''}">${x[0].toUpperCase()+x.slice(1)}</button>`).join('')}</div>`}

function render(){
  if(!state.user){
    root.innerHTML=`<div class="login"><div class="brand">Treino da Jojo</div><p class="muted">Seu treino e histórico em um só lugar.</p><div class="card"><div class="field"><label>Email</label><input id="email" type="email" autocomplete="email"></div><div class="field" style="margin-top:10px"><label>Senha</label><input id="pass" type="password" autocomplete="current-password"></div><button id="login" class="btn" style="width:100%;margin-top:14px">Entrar</button><div id="msg" class="small" style="color:#fecaca;margin-top:8px"></div></div></div>`;
    document.getElementById('login').onclick=login;return;
  }
  root.innerHTML=`<div class="shell"><div class="row between"><div><div class="brand">Treino da Jojo</div><div class="small muted">${esc(state.user.email)}</div></div><button id="logout" class="btn secondary">Sair</button></div><div id="content"></div></div>${nav()}`;
  document.getElementById('logout').onclick=()=>sb.auth.signOut();
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{state.tab=b.dataset.tab;render()});
  renderTab();
}

async function login(){
  const email=document.getElementById('email').value.trim();
  const password=document.getElementById('pass').value;
  const {error}=await sb.auth.signInWithPassword({email,password});
  if(error)document.getElementById('msg').textContent=error.message;
}

function renderTab(){
  stopWorkoutClock();
  const c=document.getElementById('content');
  if(state.tab==='treino')return renderWorkout(c);
  if(state.tab==='historico')return renderHistory(c);
  return renderSettings(c);
}

function selectedVariant(ex){
  const vars=(ex.workout_exercise_variants||[]).sort((a,b)=>a.sort_order-b.sort_order);
  if(!vars.length)return null;
  const remembered=state.variants[ex.id]||localStorage.getItem(variantKey(ex.id));
  const chosen=vars.find(v=>v.id===remembered)||vars.find(v=>v.is_default)||vars[0];
  state.variants[ex.id]=chosen.id;
  return chosen;
}

async function lastFor(ex,variant){
  let q=sb.from('workout_set_logs')
    .select('session_id,set_number,weight_kg,reps,technique_status,completed_at,workout_sessions!inner(started_at,ended_at)')
    .eq('exercise_id',ex.id).order('completed_at',{ascending:false}).limit(60);
  q=variant?q.eq('variant_id',variant):q.is('variant_id',null);
  if(state.session?.id)q=q.neq('session_id',state.session.id);
  const {data,error}=await q;
  if(error)return getCachedLast(ex.id,variant)||{text:'Histórico indisponível no momento.',weight:null};
  if(!data?.length){const empty={text:'Sem histórico nesta variação.',weight:null,sessionId:null,sets:[],top:false,below:false,suggestion:''};setCachedLast(ex.id,variant,empty);return empty;}
  const latestSession=data[0].session_id;
  const sets=data.filter(x=>x.session_id===latestSession).sort((a,b)=>a.set_number-b.set_number);
  const work=sets.slice(0,ex.working_sets);
  const weight=work[0]?.weight_kg??null;
  const weights=work.map(x=>x.weight_kg??'—');
  const sameWeight=weight!=null&&work.every(x=>x.weight_kg!=null&&Number(x.weight_kg)===Number(weight));
  const complete=work.length>=ex.working_sets;
  const valid=complete&&work.every(x=>x.technique_status==='normal');
  const top=valid&&sameWeight&&work.every(x=>x.reps>=ex.rep_max);
  const below=complete&&work.filter(x=>x.reps<ex.rep_min).length>=2;
  const selected=(ex.workout_exercise_variants||[]).find(v=>v.id===variant);
  const inc=Number(selected?.weight_increment_kg??state.settings.default_weight_increment_kg??2);
  let signal='',suggestion='';
  if(top){
    const next=Number(weight)+(Number.isFinite(inc)&&inc>0?inc:2);
    signal=' <span class="progress">· progressão disponível</span>';
    suggestion='Próxima sessão: tente '+String(Number(next.toFixed(2))).replace('.',',')+' kg e volte para '+ex.rep_min+'–'+ex.rep_max+' repetições.';
  }else if(below){
    signal=' <span class="warning">· carga talvez alta</span>';
    suggestion='Mantenha ou reduza a carga até voltar à faixa prescrita com boa execução.';
  }
  const result={text:`Último: ${sameWeight?weights[0]:weights.join(' / ')} kg · ${work.map(x=>x.reps).join(' / ')} reps${signal}`,weight,sessionId:latestSession,sets:work,top,below,suggestion};
  setCachedLast(ex.id,variant,result);
  return result;
}

async function renderWorkout(c){
  c.innerHTML=`<div class="card"><div class="daybar">${state.days.map(d=>`<button class="btn secondary day ${state.day?.id===d.id?'active':''}" data-day="${d.id}">${workoutLetter(d)}</button>`).join('')}</div></div><div id="w"></div>`;
  document.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{const next=state.days.find(d=>d.id===b.dataset.day);if(state.session&&next?.id!==state.session.workout_day_id)return alert('Finalize o treino em andamento antes de trocar de dia.');if(state.day?.id!==next?.id)state.activeExercise=null;state.day=next;renderWorkout(c)});
  const w=document.getElementById('w');
  if(!state.day){w.innerHTML='<div class="card">Nenhum treino configurado.</div>';return}
  const pendingHistory=[];
  const renderedDayId=state.day.id;
  let h=`<div class="card"><div class="small muted">${esc(state.day.focus||'')}</div><h2>${esc(workoutDisplayTitle(state.day))}</h2>${state.session?`<div class="status">Treino em andamento · <span id="workoutElapsed">${duration(state.session.started_at,null)}</span></div>`:''}<button id="start" class="btn" style="width:100%">${state.session?'Treino iniciado':'Iniciar treino'}</button>`;
  for(const ex of state.day.workout_exercises){
    const vars=(ex.workout_exercise_variants||[]).sort((a,b)=>a.sort_order-b.sort_order);
    const chosen=selectedVariant(ex);
    const variantId=chosen?.id||null;
    const last=getCachedLast(ex.id,variantId)||{text:'Carregando histórico…',weight:null,top:false,below:false};
    pendingHistory.push({ex,variantId});
    h+=`<div class="exercise" data-ex="${ex.id}"><div class="exercise-head row between"><div><h3>${esc(ex.name)}</h3><div class="small muted">${ex.working_sets} × ${ex.rep_min===ex.rep_max?ex.rep_min:`${ex.rep_min}–${ex.rep_max}`} · descanso ${fmt(ex.rest_seconds)}${ex.variant_note?` · ${esc(ex.variant_note)}`:''}</div></div><div class="row"><span class="exercise-count tiny muted">0/${ex.working_sets}</span>${ex.is_secondary?'<span class="tag">secundário</span>':''}<button class="collapseExercise btn ghost" type="button">−</button></div></div><div style="margin:6px 0"><button type="button" class="btn ghost activateExercise" style="font-size:13px;padding:6px 10px">▷ Selecionar exercício</button></div><div class="exercise-body">`;
    if(vars.length)h+=`<div class="field"><label class="small muted">Variação</label><select class="variant">${vars.map(v=>`<option value="${v.id}" ${v.id===chosen?.id?'selected':''}>${esc(v.name)}</option>`).join('')}</select></div>`;
    h+=`<div class="small muted last">${last.text}</div><div class="progress nextProgress${last.below?' warning':''}">${esc(last.suggestion||'')}</div>`;
    for(let i=1;i<=ex.working_sets;i++){
      h+=`<div class="setcard" data-set="${i}"><div class="setrow"><b>${i}ª</b><div class="field"><label class="small muted">kg</label><input class="kg" inputmode="decimal" value="${last.weight??''}"></div><div class="field"><label class="small muted">reps</label><input class="reps" inputmode="numeric"></div></div><div class="setactions row between"><label class="row small muted"><input class="poor" type="checkbox"> Execução comprometida</label><div class="row" style="gap:8px"><button class="btn secondary saveSet" type="button">Concluir série</button><button class="editSet" type="button" hidden aria-label="Editar série" title="Corrigir série" style="border:1px solid var(--border,#555);border-radius:8px;background:transparent;color:inherit;font-size:13px;padding:5px 9px;cursor:pointer">✎ Editar</button></div></div></div>`;
    }
    h+=`</div></div>`;
  }
  h+=`<div class="section-title"><h3>Cardio pós-treino</h3><div class="cardio-grid"><div class="field wide"><label class="small muted">Modalidade</label><select id="cardioMod"><option>Esteira</option><option>Bicicleta</option><option>Elíptico</option><option>Escada</option><option>Outro</option></select></div><div class="field"><label class="small muted">Minutos</label><input id="cardioMin" inputmode="numeric" placeholder="0"></div><div class="field"><label class="small muted">Intensidade</label><select id="cardioInt"><option value="leve">Leve</option><option value="moderado" selected>Moderado</option><option value="intenso">Intenso</option></select></div></div></div><button id="finish" class="btn" style="width:100%;margin-top:16px">Finalizar treino</button></div>`;
  w.innerHTML=h;
  document.getElementById('start').onclick=startSession;
  document.getElementById('finish').onclick=finishSession;
  if(state.session){startWorkoutClock();requestWorkoutWakeLock();}
  document.querySelectorAll('.setcard').forEach(card=>{
    restoreDraft(card);
    card.querySelectorAll('input,select').forEach(input=>{input.addEventListener('input',()=>saveDraft(card));input.addEventListener('change',()=>saveDraft(card))});
    const kg=card.querySelector('.kg');
    if(kg)kg.addEventListener('input',()=>{
      if(Number(card.dataset.set)!==1||card.classList.contains('done'))return;
      const exEl=card.closest('.exercise');
      exEl.querySelectorAll('.setcard').forEach(other=>{
        if(other===card||other.classList.contains('done'))return;
        const otherKg=other.querySelector('.kg');
        if(!otherKg)return;
        otherKg.value=kg.value;
        saveDraft(other);
      });
    });
    card.querySelector('.saveSet').onclick=()=>saveSet(card);
    card.querySelector('.editSet').onclick=()=>editSet(card);
  });
  document.querySelectorAll('.variant').forEach(sel=>sel.onchange=()=>updateVariant(sel.closest('.exercise')));
  document.querySelectorAll('.collapseExercise').forEach(btn=>btn.onclick=()=>{const exEl=btn.closest('.exercise');exEl.classList.toggle('collapsed');btn.textContent=exEl.classList.contains('collapsed')?'+':'−'});
  document.querySelectorAll('.activateExercise').forEach(btn=>btn.onclick=()=>selectExercise(btn.closest('.exercise')));
  syncActiveExercise();
  if(state.session)loadCurrentSessionSets(renderedDayId);

  Promise.all(pendingHistory.map(async ({ex,variantId})=>({ex,variantId,last:await lastFor(ex,variantId)}))).then(items=>{
    if(state.day?.id!==renderedDayId)return;
    for(const {ex,variantId,last} of items){
      const el=document.querySelector(`.exercise[data-ex="${ex.id}"]`);
      if(!el)continue;
      const selected=el.querySelector('.variant')?.value||null;
      if(selected!==variantId)continue;
      const lastEl=el.querySelector('.last');if(lastEl)lastEl.innerHTML=last.text;
      const progressEl=el.querySelector('.nextProgress');if(progressEl){progressEl.textContent=last.suggestion||'';progressEl.classList.toggle('warning',!!last.below);}
      if(last.weight!=null)el.querySelectorAll('.setcard:not(.done) .kg').forEach(input=>{if(!input.value)input.value=last.weight});
    }
  }).catch(console.error);
}

async function loadCurrentSessionSets(renderedDayId){
  if(!state.session)return;
  let data=[];
  if(navigator.onLine){
    const res=await sb.from('workout_set_logs').select('*').eq('session_id',state.session.id);
    data=res.data||[];
  }
  const queued=readOfflineQueue().filter(x=>x.type==='set'&&x.payload?.session_id===state.session.id).map(x=>x.payload);
  const merged=new Map();
  [...data,...queued].forEach(x=>merged.set(x.exercise_id+':'+x.set_number,x));
  data=[...merged.values()];
  if(state.day?.id!==renderedDayId)return;
  for(const ex of state.day.workout_exercises){
    const el=document.querySelector(`.exercise[data-ex="${ex.id}"]`);
    if(!el)continue;
    const logs=data.filter(x=>x.exercise_id===ex.id);
    const loggedVariant=logs.find(x=>x.variant_id)?.variant_id;
    const sel=el.querySelector('.variant');if(sel&&loggedVariant&&[...sel.options].some(o=>o.value===loggedVariant)){sel.value=loggedVariant;state.variants[ex.id]=loggedVariant;localStorage.setItem(variantKey(ex.id),loggedVariant);}
    for(const log of logs){
      const card=el.querySelector(`.setcard[data-set="${log.set_number}"]`);
      if(!card)continue;
      card.querySelector('.kg').value=log.weight_kg??'';
      card.querySelector('.reps').value=log.reps??'';
      card.querySelector('.poor').checked=log.technique_status==='poor';
      card.dataset.completedAt=log.completed_at||'';
      markSetDone(card);
    }
    updateExerciseProgress(el,ex);
  }
}

async function startSession(rerender=true){
  prepareAlertAudio();
  if(!state.day||!state.user)return null;
  if(state.session){requestWorkoutWakeLock();return state.session;}

  if(navigator.onLine){
    const {data:open}=await sb.from('workout_sessions').select('*')
      .eq('user_id',state.user.id).is('ended_at',null)
      .order('started_at',{ascending:false}).limit(1).maybeSingle();
    if(open){
      state.session=open;
      saveActiveSession();
      const d=state.days.find(x=>x.id===open.workout_day_id);if(d)state.day=d;
      if(rerender)render();
      return open;
    }
    const {data,error}=await sb.from('workout_sessions').insert({user_id:state.user.id,workout_day_id:state.day.id}).select().single();
    if(!error&&data){
      state.session=data;
      saveActiveSession();
      requestWorkoutWakeLock();
      if(rerender)render();
      return data;
    }
  }

  const local={id:crypto.randomUUID(),user_id:state.user.id,workout_day_id:state.day.id,started_at:new Date().toISOString(),ended_at:null};
  state.session=local;
  saveActiveSession();
  requestWorkoutWakeLock();
  queueOffline('session',local);
  if(rerender)render();
  return local;
}

async function saveSet(card){
  if(!card.classList.contains('editing')&&state.activeExercise!==card.closest('.exercise').dataset.ex)return;
  prepareAlertAudio();
  if(!state.session)await startSession(false);
  if(!state.session)return;
  const el=card.closest('.exercise');
  const ex=state.day.workout_exercises.find(x=>x.id===el.dataset.ex);
  const reps=num(card.querySelector('.reps').value);
  if(reps==null||!Number.isInteger(reps)||reps<0||reps>100)return alert('Informe as repetições válidas (0 a 100).');
  const weight=num(card.querySelector('.kg').value);if(weight!=null&&(!Number.isFinite(weight)||weight<0))return alert('Informe uma carga válida.');
  const correcting=card.classList.contains('done');
  const payload={
    session_id:state.session.id,exercise_id:ex.id,set_number:Number(card.dataset.set),
    weight_kg:weight,reps,
    technique_status:card.querySelector('.poor').checked?'poor':'normal',
    variant_id:el.querySelector('.variant')?.value||null,
    completed_at:correcting&&card.dataset.completedAt?card.dataset.completedAt:new Date().toISOString()
  };
  let saved=false;
  if(navigator.onLine){
    const {error}=await sb.from('workout_set_logs').upsert(payload,{onConflict:'session_id,exercise_id,set_number'});
    saved=!error;
  }
  if(!saved)queueOffline('set',payload);
  card.dataset.completedAt=payload.completed_at;
  markSetDone(card);
  if(!correcting)updateExerciseProgress(el,ex);else syncActiveExercise();
  if(!correcting&&state.settings.auto_rest!==false)startTimer(ex.rest_seconds,{exercise:ex.name,setNumber:Number(card.dataset.set),nextSet:Number(card.dataset.set)+1,total:ex.working_sets});
}

async function updateVariant(el){
  const ex=state.day.workout_exercises.find(x=>x.id===el.dataset.ex);
  if(el.querySelectorAll('.setcard.done').length)return alert('A variação não pode ser alterada depois que uma série foi concluída.');
  const v=el.querySelector('.variant').value;
  state.variants[ex.id]=v;localStorage.setItem(variantKey(ex.id),v);
  const last=await lastFor(ex,v);
  if(!el.isConnected||el.querySelector('.variant')?.value!==v)return;
  el.querySelector('.last').innerHTML=last.text;
  const progressEl=el.querySelector('.nextProgress');if(progressEl){progressEl.textContent=last.suggestion||'';progressEl.classList.toggle('warning',!!last.below);}
  el.querySelectorAll('.kg').forEach(i=>i.value=last.weight??'');
}

function showWorkoutSummary(summary){
  const old=document.getElementById('summaryModal');if(old)old.remove();
  const modal=document.createElement('div');
  modal.id='summaryModal';modal.className='modal';
  modal.innerHTML=`<div class="modal-card"><div class="row between"><h2>Treino concluído</h2><button id="closeSummary" class="btn ghost">Fechar</button></div><div class="summary-grid"><div><div class="tiny muted">DURAÇÃO</div><div class="metric">${summary.duration}</div></div><div><div class="tiny muted">SÉRIES</div><div class="metric">${summary.sets}</div></div><div><div class="tiny muted">EXERCÍCIOS</div><div class="metric">${summary.exercises}</div></div></div>${summary.cardio?`<div class="status">Cardio: ${esc(summary.cardio)}</div>`:''}<div class="small muted">${summary.offline?'Salvo neste aparelho. Será sincronizado quando a internet voltar.':'Salvo no histórico.'}</div></div>`;
  document.body.appendChild(modal);
  document.getElementById('closeSummary').onclick=()=>modal.remove();
}

async function finishSession(){
  if(!state.session)return alert('Inicie o treino primeiro.');
  const finishing={...state.session};
  const finishingId=finishing.id;
  const endedAt=new Date().toISOString();
  const minutes=num(document.getElementById('cardioMin')?.value);
  const modality=document.getElementById('cardioMod')?.value||'Esteira';
  const intensity=document.getElementById('cardioInt')?.value||'moderado';
  const setsDone=document.querySelectorAll('.setcard.done').length;
  const exercisesDone=[...document.querySelectorAll('.exercise')].filter(el=>el.querySelectorAll('.setcard.done').length>0).length;
  let usedOffline=!navigator.onLine;

  if(minutes&&minutes>0){
    const cardio={id:crypto.randomUUID(),session_id:finishingId,modality,duration_minutes:Math.round(minutes),intensity};
    let saved=false;
    if(navigator.onLine){const {error}=await sb.from('workout_cardio_logs').upsert(cardio,{onConflict:'id'});saved=!error}
    if(!saved){queueOffline('cardio',cardio);usedOffline=true}
  }

  let closed=false;
  if(navigator.onLine){
    const {data,error}=await sb.from('workout_sessions').update({ended_at:endedAt}).eq('id',finishingId).eq('user_id',state.user.id).is('ended_at',null).select('id,ended_at').maybeSingle();
    closed=!error&&!!data?.ended_at;
  }
  if(!closed){queueOffline('finish',{id:finishingId,ended_at:endedAt});usedOffline=true}

  state.session=null;
  saveActiveSession();
  releaseWorkoutWakeLock();
  stopTimer();
  stopWorkoutClock();
  if(navigator.onLine)flushOfflineQueue();
  render();
  showWorkoutSummary({duration:duration(finishing.started_at,endedAt),sets:setsDone,exercises:exercisesDone,cardio:minutes&&minutes>0?modality+' · '+Math.round(minutes)+' min · '+intensity:'',offline:usedOffline});
}

function startWorkoutClock(){
  stopWorkoutClock();
  const tick=()=>{
    const el=document.getElementById('workoutElapsed');
    if(!el||!state.session){stopWorkoutClock();return}
    el.textContent=duration(state.session.started_at,null);
  };
  tick();
  state.workoutClock=setInterval(tick,1000);
}
function stopWorkoutClock(){
  if(state.workoutClock)clearInterval(state.workoutClock);
  state.workoutClock=null;
}

async function requestWorkoutWakeLock(){
  if(!state.session||document.visibilityState!=='visible'||!('wakeLock' in navigator))return;
  try{
    if(state.wakeLock&&!state.wakeLock.released)return;
    state.wakeLock=await navigator.wakeLock.request('screen');
    state.wakeLock.addEventListener('release',()=>{state.wakeLock=null},{once:true});
  }catch{}
}
async function releaseWorkoutWakeLock(){
  const lock=state.wakeLock;
  state.wakeLock=null;
  if(lock&&!lock.released){try{await lock.release()}catch{}}
}

function startTimer(sec,context=null){
  stopTimer();
  state.restContext=context;
  state.paused=false;
  state.restPausedRemainingMs=null;
  state.restEndAt=Date.now()+sec*1000;
  state.left=sec;
  timerBox.classList.remove('hidden');
  scheduleRestPush(state.restEndAt);
  drawTimer();
  tickRestTimer();
  state.timer=setInterval(tickRestTimer,500);
}
function tickRestTimer(){
  if(state.paused||!state.restEndAt)return;
  const remaining=state.restEndAt-Date.now();
  if(remaining<=0){
    finishRestTimer();
    return;
  }
  const left=Math.ceil(remaining/1000);
  if(left!==state.left){
    state.left=left;
    drawTimer();
  }
}
function finishRestTimer(){
  if(state.timer)clearInterval(state.timer);
  state.timer=null;
  state.left=0;
  state.restEndAt=null;
  state.restPausedRemainingMs=null;
  state.restNotificationId=null;
  state.paused=false;
  timerBox.classList.add('hidden');
  if(state.settings.vibration_enabled&&navigator.vibrate)navigator.vibrate([180,100,180,100,180]);
  beep();
}
function drawTimer(){
  const label=state.restContext ? (state.restContext.exercise+' · '+(state.restContext.nextSet<=state.restContext.total ? ('próxima: '+state.restContext.nextSet+'ª série') : 'exercício concluído')) : 'DESCANSO';
  timerBox.innerHTML=`<div class="row between"><div><div class="small muted">${esc(label)}</div><div class="time">${fmt(Math.max(0,state.left))}</div></div><button id="skip" class="btn secondary">Pular</button></div><div class="row" style="margin-top:8px"><button id="plus" class="btn secondary">+30 s</button><button id="pause" class="btn secondary">${state.paused?'Continuar':'Pausar'}</button></div>`;
  document.getElementById('skip').onclick=stopTimer;
  document.getElementById('plus').onclick=()=>{
    if(state.paused){
      state.restPausedRemainingMs=(state.restPausedRemainingMs??state.left*1000)+30000;
      state.left=Math.ceil(state.restPausedRemainingMs/1000);
    }else if(state.restEndAt){
      state.restEndAt+=30000;
      state.left=Math.ceil((state.restEndAt-Date.now())/1000);
      scheduleRestPush(state.restEndAt);
    }
    drawTimer();
  };
  document.getElementById('pause').onclick=()=>{
    if(!state.paused){
      state.restPausedRemainingMs=Math.max(0,(state.restEndAt??Date.now())-Date.now());
      state.restEndAt=null;
      state.paused=true;
      state.left=Math.ceil(state.restPausedRemainingMs/1000);
      cancelRestPush();
    }else{
      state.paused=false;
      state.restEndAt=Date.now()+(state.restPausedRemainingMs??state.left*1000);
      state.restPausedRemainingMs=null;
      scheduleRestPush(state.restEndAt);
    }
    drawTimer();
  };
}
function stopTimer(){
  cancelRestPush();
  if(state.timer)clearInterval(state.timer);
  state.timer=null;
  state.left=0;
  state.restEndAt=null;
  state.restPausedRemainingMs=null;
  state.paused=false;
  state.restContext=null;
  timerBox.classList.add('hidden');
}
function syncRestTimer(){
  if(state.timer&&!state.paused)tickRestTimer();
}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible'){
    syncRestTimer();
    if(state.session)requestWorkoutWakeLock();
  }
});
window.addEventListener('pageshow',syncRestTimer);
window.addEventListener('focus',syncRestTimer);
let alertAudio=null;
let alertAudioUrl=null;

function buildAlertAudio(){
  if(alertAudio)return alertAudio;
  try{
    const sampleRate=44100;
    const duration=1.05;
    const samples=Math.ceil(sampleRate*duration);
    const data=new Int16Array(samples);
    const starts=[0,.34,.68];
    for(const start of starts){
      const from=Math.floor(start*sampleRate);
      const len=Math.floor(.20*sampleRate);
      for(let i=0;i<len&&from+i<samples;i++){
        const t=i/sampleRate;
        const envelope=Math.min(1,i/(sampleRate*.012))*Math.min(1,(len-i)/(sampleRate*.025));
        data[from+i]=Math.round(Math.sin(2*Math.PI*1046.5*t)*envelope*0.55*32767);
      }
    }
    const buffer=new ArrayBuffer(44+data.byteLength);
    const view=new DataView(buffer);
    const write=(offset,text)=>{for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i))};
    write(0,'RIFF');view.setUint32(4,36+data.byteLength,true);write(8,'WAVE');
    write(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
    view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);
    write(36,'data');view.setUint32(40,data.byteLength,true);
    new Int16Array(buffer,44).set(data);
    alertAudioUrl=URL.createObjectURL(new Blob([buffer],{type:'audio/wav'}));
    alertAudio=new Audio(alertAudioUrl);
    alertAudio.preload='auto';
    return alertAudio;
  }catch{return null}
}

function prepareAlertAudio(){
  if(state.settings.sound_enabled===false)return;
  // Apenas pré-carrega o WAV: uma reprodução silenciosa pode capturar
  // o foco de áudio do Android e baixar a música durante todo o descanso.
  buildAlertAudio();
}

function releaseAlertAudio(audio){
  if(alertAudio!==audio)return;
  const url=alertAudioUrl;
  alertAudio=null;
  alertAudioUrl=null;
  try{audio.pause()}catch{}
  try{audio.removeAttribute('src');audio.load()}catch{}
  if(url){try{URL.revokeObjectURL(url)}catch{}}
}

function fallbackBeep(){
  try{
    const Ctx=window.AudioContext||window.webkitAudioContext;
    if(!Ctx)return;
    const a=new Ctx();
    [0,.32,.64].forEach(delay=>{
      const o=a.createOscillator();
      const g=a.createGain();
      o.connect(g);g.connect(a.destination);
      o.frequency.value=1046.5;
      g.gain.value=.12;
      const start=a.currentTime+delay;
      o.start(start);
      o.stop(start+.20);
    });
    setTimeout(()=>{try{a.close()}catch{}},1200);
  }catch{}
}

function beep(){
  if(!state.settings.sound_enabled)return;
  const audio=buildAlertAudio();
  if(!audio){fallbackBeep();return}
  const onFailure=()=>{
    if(alertAudio!==audio)return;
    releaseAlertAudio(audio);
    fallbackBeep();
  };
  try{
    // O foco de áudio só é solicitado no momento dos três bipes.
    audio.onended=()=>releaseAlertAudio(audio);
    audio.pause();
    audio.currentTime=0;
    audio.volume=1;
    const p=audio.play();
    if(p?.catch)p.catch(onFailure);
  }catch{onFailure()}
}

async function renderHistory(c){
  c.innerHTML='<div class="card"><h2>Histórico</h2><div id="hist" class="muted">Carregando…</div></div>';
  const {data=[]}=await sb.from('workout_sessions')
    .select('id,started_at,ended_at,workout_days(title,focus,sort_order),workout_set_logs(id),workout_cardio_logs(duration_minutes,modality,intensity)')
    .eq('user_id',state.user.id)
    .not('ended_at','is',null)
    .order('started_at',{ascending:false}).limit(30);

  document.getElementById('hist').innerHTML=data.length?data.map(x=>{
    const cardio=x.workout_cardio_logs?.[0];
    return `<div class="history-row"><div class="row between"><b>${esc(workoutDisplayTitle(x.workout_days))}</b><button class="btn secondary deleteSession" data-id="${x.id}">Excluir</button></div><div class="small muted">${new Date(x.started_at).toLocaleString('pt-BR')} · ${x.workout_set_logs?.length||0} séries · ${duration(x.started_at,x.ended_at)}</div>${cardio?`<div class="small muted">Cardio: ${esc(cardio.modality||'')} · ${cardio.duration_minutes} min · ${esc(cardio.intensity||'')}</div>`:''}</div>`
  }).join(''):'Nenhum treino registrado.';

  document.querySelectorAll('.deleteSession').forEach(btn=>btn.onclick=()=>deleteSession(btn.dataset.id));
}

async function deleteSession(id){
  if(!confirm('Excluir este treino do histórico? Séries e cardio desse treino também serão apagados.'))return;
  const {error}=await sb.from('workout_sessions').delete().eq('id',id).eq('user_id',state.user.id);
  if(error)return alert(error.message);
  if(state.session?.id===id)state.session=null;
  await renderHistory(document.getElementById('content'));
}

async function sendTestNotification(){
  if(!state.pushEnabled)throw new Error('Ative as notificações primeiro.');
  const dueAt=new Date(Date.now()+10000).toISOString();
  const {error}=await sb.from('workout_rest_notifications').insert({
    user_id:state.user.id,
    session_id:null,
    due_at:dueAt,
    title:'Teste do Treino da Jojo',
    body:'Notificação funcionando. Se o relógio espelha o celular, ela também deve aparecer nele.'
  });
  if(error)throw error;
}

function renderSettings(c){
  c.innerHTML=`<div class="card"><h2>Ajustes</h2>
    <label class="row between" style="padding:10px 0"><span>Descanso automático</span><input id="auto" type="checkbox" ${state.settings.auto_rest!==false?'checked':''}></label>
    <label class="row between" style="padding:10px 0"><span>Som ao finalizar</span><input id="sound" type="checkbox" ${state.settings.sound_enabled!==false?'checked':''}></label>
    <label class="row between" style="padding:10px 0"><span>Vibração</span><input id="vib" type="checkbox" ${state.settings.vibration_enabled!==false?'checked':''}></label>
    <button id="saveCfg" class="btn secondary" style="width:100%">Salvar</button>
  </div>
  <div class="card">
    <h3>Som do descanso</h3>
    <p class="small muted">Teste os mesmos três bipes do treino, sem registrar séries. Mantenha o app aberto; pode usar música e fones.</p>
    <button id="testSound" class="btn secondary" style="width:100%">Testar 3 bipes em 10 s</button>
    <div id="soundTestStatus" class="small muted" role="status" style="margin-top:8px"></div>
  </div>
  <div class="card">
    <h3>Notificação do descanso</h3>
    <p class="small muted">Este teste envia uma notificação do sistema para o celular e smartwatch. O som dessa notificação depende dos ajustes do aparelho; não são os três bipes do treino.</p>
    <div id="pushStatus" class="status">Verificando…</div>
    <button id="enablePush" class="btn" style="width:100%">Ativar notificações</button>
    <button id="testPush" class="btn ghost" style="width:100%;margin-top:8px">Testar notificação em 10 s</button>
  </div>`;

  document.getElementById('saveCfg').onclick=async()=>{
    const p={user_id:state.user.id,auto_rest:document.getElementById('auto').checked,sound_enabled:document.getElementById('sound').checked,vibration_enabled:document.getElementById('vib').checked};
    const {error}=await sb.from('workout_user_settings').upsert(p);
    if(error)alert(error.message);else{state.settings={...state.settings,...p};alert('Configurações salvas.')}
  };

  const testSound=document.getElementById('testSound');
  const soundTestStatus=document.getElementById('soundTestStatus');
  testSound.onclick=()=>{
    if(!state.settings.sound_enabled){
      soundTestStatus.textContent='Ative “Som ao finalizar” e salve os ajustes primeiro.';
      return;
    }
    if(state.timer){
      soundTestStatus.textContent='Aguarde terminar o descanso em andamento.';
      return;
    }
    prepareAlertAudio();
    testSound.disabled=true;
    const end=Date.now()+10000;
    const tick=()=>{
      if(!testSound.isConnected||!state.user){
        clearInterval(interval);
        return;
      }
      const left=Math.max(0,Math.ceil((end-Date.now())/1000));
      if(left>0){
        testSound.textContent='3 bipes em '+left+' s';
        return;
      }
      clearInterval(interval);
      testSound.disabled=false;
      testSound.textContent='Testar 3 bipes em 10 s';
      if(!state.settings.sound_enabled||state.timer){
        soundTestStatus.textContent='Teste cancelado: som desativado ou descanso em andamento.';
        return;
      }
      beep();
      soundTestStatus.textContent='Teste concluído. Se não ouviu os três bipes, confira o volume da mídia e a saída de áudio.';
    };
    soundTestStatus.textContent='Mantenha o aplicativo aberto até terminar a contagem.';
    const interval=setInterval(tick,200);
    tick();
  };

  const status=document.getElementById('pushStatus');
  const btn=document.getElementById('enablePush');
  const test=document.getElementById('testPush');

  (async()=>{
    await refreshPushCapability();
    if(state.pushEnabled){
      status.textContent='Ativadas neste aparelho';
      btn.textContent='Notificações ativas';
      btn.disabled=true;
      test.disabled=false;
    }else if('Notification' in window&&Notification.permission==='denied'){
      status.textContent='Bloqueadas pelo Android/Chrome. Libere a permissão de notificações para o Treino da Jojo.';
      btn.textContent='Notificações bloqueadas';
      btn.disabled=true;
      test.disabled=true;
    }else{
      status.textContent='Desativadas neste aparelho';
      test.disabled=true;
    }
  })();

  btn.onclick=async()=>{
    btn.disabled=true;btn.textContent='Ativando…';
    try{
      await enablePushNotifications();
      status.textContent='Ativadas neste aparelho';
      btn.textContent='Notificações ativas';
      test.disabled=false;
    }catch(e){
      status.textContent=e?.message||'Não foi possível ativar.';
      btn.textContent='Tentar novamente';
      btn.disabled=false;
    }
  };

  test.onclick=async()=>{
    test.disabled=true;test.textContent='Teste agendado…';
    try{
      await sendTestNotification();
      status.textContent='Notificação agendada para daqui a 10 segundos. Pode apagar a tela. O som depende das configurações do celular.';
      setTimeout(()=>{test.disabled=false;test.textContent='Testar notificação em 10 s'},12000);
    }catch(e){
      status.textContent=e?.message||'Não foi possível testar.';
      test.disabled=false;test.textContent='Testar notificação em 10 s';
    }
  };
}

window.addEventListener('online',flushOfflineQueue);
boot();
