const el = (id)=>document.getElementById(id);
const nowY = new Date().getFullYear();
let timer=null, objUrl=null, lastCategory=null, strikePlayed=false, isAnimating=false;

function pad(n){return n<10?('0'+n):''+n}
function hash(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function rng(seed){let t=seed>>>0;return ()=>{t+=0x6D2B79F5;let r=Math.imul(t^(t>>>15),1|t);r^=r+Math.imul(r^(r>>>7),61|r);return ((r^(r>>>14))>>>0)/4294967296}}

function predict(v){
  const seed=hash([v.name,v.age,v.gender,v.loc,v.food,v.sleep ?? '', v.diet ?? ''].join('|'));
  const R=rng(seed), n=new Date(), ageNum = Number(v.age) || 0, sleepH = Number(v.sleep);
  const unhealthy = new Set(['junk','fast-food','high-sugar']);
  const dietMap = {'balanced': 1.1,'homemade': 1.05,'vegetarian': 1.08,'vegan': 1.1,'mixed': 1.0,'fast-food': 0.7,'high-sugar': 0.75,'junk': 0.65};
  const dietFactor = dietMap[v.diet] ?? 1.0;
  const extreme = (sleepH <= 3) || (sleepH <= 4 && unhealthy.has(v.diet));
  const high = !extreme && (sleepH <= 5 || unhealthy.has(v.diet));
  
  let daysOffset;
  if (extreme) {
    daysOffset = sleepH < 3 ? 0 : 3 + Math.floor(R() * 43);
  } else if (high) {
    daysOffset = 30 + Math.floor(R() * 211);
  } else {
    const baselineYears = Math.max(1, 85 - Math.min(85, ageNum));
    const sleepNorm = Number.isFinite(sleepH) ? Math.min(1.5, Math.max(0, sleepH/8)) : 1;
    let factor = (0.8 + 0.4 * sleepNorm) * dietFactor;
    const years = baselineYears * factor * (0.7 + 0.6 * R());
    daysOffset = Math.max(180, Math.floor(years * 365));
  }
  
  if (ageNum >= 90) daysOffset = Math.floor(daysOffset * 0.2);
  else if (ageNum >= 80) daysOffset = Math.floor(daysOffset * 0.4);
  else if (ageNum >= 70) daysOffset = Math.floor(daysOffset * 0.6);
  
  const t=new Date(n);
  t.setDate(t.getDate() + daysOffset);
  t.setHours(t.getHours() + Math.floor(R()*24));
  t.setMinutes(t.getMinutes() + Math.floor(R()*60));
  t.setSeconds(t.getSeconds() + Math.floor(R()*60));
  
  if (extreme && sleepH < 3) {
    t.setHours(n.getHours() + 1 + Math.floor(R()*6));
  } else if(t-n<86400000){
    t.setDate(t.getDate()+1);
  }
  return t;
}

function createSound(freq1, freq2, duration, volume = 0.3) {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.frequency.setValueAtTime(freq1, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq2, audioCtx.currentTime + duration);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
    osc.start(); osc.stop(audioCtx.currentTime + duration);
  } catch(e) {}
}

function createLightning() {
  const lightning = document.createElement('div');
  lightning.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:linear-gradient(45deg,#fff,#ff0000,#fff);opacity:0;pointer-events:none;z-index:9999;';
  document.body.appendChild(lightning);
  const flashPattern = [0.8,0,0.6,0,0.9,0,0.4,0,1,0];
  let flashIndex = 0;
  const flashInterval = setInterval(()=>{
    lightning.style.opacity = flashPattern[flashIndex] || 0;
    flashIndex++; if(flashIndex >= flashPattern.length) { clearInterval(flashInterval); lightning.remove(); }
  }, 100);
}

function tick(target){
  clearInterval(timer);
  function u(){
    const d=target-new Date();
    if(d<=0){
      el('d').textContent='0';el('h').textContent='00';el('m').textContent='00';el('s').textContent='00';
      clearInterval(timer);return;
    }
    const D=Math.floor(d/86400000), H=Math.floor(d%86400000/3600000), M=Math.floor(d%3600000/60000), S=Math.floor(d%60000/1000);
    el('d').textContent=D;el('h').textContent=pad(H);el('m').textContent=pad(M);el('s').textContent=pad(S);
    
    if (isAnimating) return;
    const reaper=el('reaper'), avatar=el('avatar'), speech=el('speech'), daysLeft=D;
    let cat = daysLeft<=7 ? 'near' : daysLeft<=90 ? 'mid' : 'far';
    
    if(cat!==lastCategory || reaper?.classList.contains('hidden')){
      reaper?.classList.remove('near','mid','far','strike','hidden');
      speech?.classList.remove('cartoon','hidden');
      if(cat==='near'){
        reaper?.classList.add('near');
        if (speech) speech.textContent='It is the time…';
      }else if(cat==='mid'){
        reaper?.classList.add('mid');
        if (speech) speech.textContent='Soon…';
      }else{
        reaper?.classList.add('far');
        if (speech) speech.textContent='Haha, escaped!';
        speech?.classList.add('cartoon');
      }
      lastCategory=cat;
    }
    
    const wrap = document.querySelector('.avatar-wrap.spooky');
    if (reaper && speech && wrap) {
      const wr = wrap.getBoundingClientRect(), rr = reaper.getBoundingClientRect();
      speech.style.left = (rr.left - wr.left + rr.width + 8) + 'px';
      speech.style.top = (rr.top - wr.top - 6) + 'px';
      speech.style.bottom = 'auto';
    }
    
    if(daysLeft<=1 && !strikePlayed){
      strikePlayed = true; isAnimating = true;
      if (timer) clearInterval(timer);
      
      createSound(200, 50, 1); // Death approach sound
      createLightning();
      
      try{
        const wr = wrap.getBoundingClientRect(), rr = reaper.getBoundingClientRect(), ar = avatar.getBoundingClientRect();
        const dx = (ar.left - wr.left + ar.width/2) - (rr.left - wr.left + rr.width/2);
        const dy = (ar.top - wr.top + ar.height/2) - (rr.top - wr.top + rr.height/2);
        reaper.style.setProperty('--from-x','0px'); reaper.style.setProperty('--from-y','0px');
        reaper.style.setProperty('--to-x', dx+'px'); reaper.style.setProperty('--to-y', dy+'px');
        void reaper.offsetWidth; reaper.classList.add('fly');
        
        setTimeout(()=>{
          reaper.classList.remove('fly'); reaper.classList.add('strike');
          createSound(800, 100, 0.5, 0.4); // Strike sound
          
          const rr2 = reaper.getBoundingClientRect(), ar2 = avatar.getBoundingClientRect(), wr2 = wrap.getBoundingClientRect();
          const gdx = (rr2.left - wr2.left + rr2.width/2) - (ar2.left - wr2.left + ar2.width/2);
          const gdy = (rr2.top - wr2.top + rr2.height/2) - (ar2.top - wr2.top + ar2.height/2);
          avatar.style.setProperty('--grab-x', gdx+'px'); avatar.style.setProperty('--grab-y', gdy+'px');
          void avatar.offsetWidth; avatar.classList.add('grab');
          
          setTimeout(()=>{
            avatar.classList.remove('grab'); void avatar.offsetWidth; avatar.classList.add('vanish');
            setTimeout(()=>{
              const fade = document.getElementById('screen-fade');
              if (fade){ fade.classList.remove('hidden'); void fade.offsetWidth; fade.classList.add('show'); }
              const text = document.getElementById('end-text');
              text?.classList.remove('hidden'); text?.classList.add('show');
            }, 1000);
          }, 900);
        }, 2000);
      }catch(e){
        reaper?.classList.add('near','strike'); avatar?.classList.add('vanish');
        setTimeout(()=>{
          const fade = document.getElementById('screen-fade');
          if (fade){ fade.classList.remove('hidden'); void fade.offsetWidth; fade.classList.add('show'); }
          document.getElementById('end-text')?.classList.remove('hidden')?.classList.add('show');
        }, 3000);
      }
    }
  }
  u(); timer=setInterval(u,1000);
}

function resetVisuals(){
  const fade = document.getElementById('screen-fade'), text = document.getElementById('end-text');
  const rep = el('reaper'), av = el('avatar');
  if (fade){ fade.classList.remove('show','horror'); fade.classList.add('hidden'); }
  if (text){ text.classList.remove('show'); text.classList.add('hidden'); }
  rep?.classList.remove('fly'); av?.classList.remove('grab','vanish');
  if (rep){ rep.style.transform=''; ['--from-x','--from-y','--to-x','--to-y'].forEach(p=>rep.style.removeProperty(p)); }
  if (av){ ['--grab-x','--grab-y'].forEach(p=>av.style.removeProperty(p)); }
  isAnimating=false; strikePlayed=false; lastCategory=null;
}

el('go').onclick=()=>{
  const v={name:el('name').value.trim(),age:el('age').value.trim(),gender:el('gender').value,
    loc:el('loc').value.trim(),food:el('food').value.trim(),sleep: Number(el('sleep')?.value),
    diet: (document.getElementById('diet')?.value) || 'mixed',file:el('photo').files[0]};
  
  if(!v.name||!v.food||!(v.age&&v.age>=0&&v.age<=120)){ alert('Enter name, age (0-120), and favorite food.'); return; }
  if(!Number.isFinite(v.sleep) || v.sleep<0 || v.sleep>24){ alert('Enter average sleep hours between 0 and 24.'); return; }
  if(!v.file){ alert('Please upload a photo (required).'); return; }
  
  const t=predict(v);
  el('who').textContent=v.name;
  el('meta').textContent=(v.loc||'Unknown')+' • Food: '+(v.food||'—')+' • Sleep: '+v.sleep+'h • Diet: '+v.diet;
  el('eta').textContent=t.toLocaleString();
  
  if(objUrl){URL.revokeObjectURL(objUrl);objUrl=null}
  objUrl=URL.createObjectURL(v.file); const img=el('avatar');
  img.src=objUrl;img.style.display='inline-block';
  
  el('reaper')?.classList.remove('near','mid','far','strike','hidden','enter');
  el('speech')?.classList.add('hidden');
  resetVisuals();
  const rep = el('reaper');
  if (rep){ rep.classList.remove('hidden'); rep.classList.add('far','enter'); setTimeout(()=>rep.classList.remove('enter'), 1200); }
  
  el('form').classList.add('hidden'); el('result').classList.remove('hidden');
  tick(t);
};

el('clr').onclick=()=>{
  el('name').value='';el('age').value='';el('gender').selectedIndex=0;
  el('loc').value='';el('food').value='';el('photo').value='';
};

el('back').onclick=()=>{
  el('result').classList.add('hidden'); el('form').classList.remove('hidden');
  clearInterval(timer); resetVisuals();
};

el('reset').onclick=()=>{
  clearInterval(timer);
  if(objUrl){URL.revokeObjectURL(objUrl);objUrl=null}
  el('name').value='';el('age').value='';el('gender').selectedIndex=0;
  el('loc').value='';el('food').value='';el('photo').value='';
  el('result').classList.add('hidden'); el('form').classList.remove('hidden');
  resetVisuals();
};
