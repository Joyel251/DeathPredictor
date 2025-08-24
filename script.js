const el = (id)=>document.getElementById(id);
const nowY = new Date().getFullYear(); el('year').textContent = nowY;
let timer=null, objUrl=null;
let lastCategory=null; // force first update
let strikePlayed=false;
let isAnimating=false;
function pad(n){return n<10?('0'+n):''+n}
function hash(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function rng(seed){let t=seed>>>0;return ()=>{t+=0x6D2B79F5;let r=Math.imul(t^(t>>>15),1|t);r^=r+Math.imul(r^(r>>>7),61|r);return ((r^(r>>>14))>>>0)/4294967296}}
function predict(v){
  const seed=hash([v.name,v.age,v.gender,v.loc,v.food,v.sleep ?? '', v.diet ?? ''].join('|'));
  const R=rng(seed);
  const n=new Date();
  const ageNum = Number(v.age) || 0;
  const sleepH = Number(v.sleep);
  const unhealthy = new Set(['junk','fast-food','high-sugar']);

  // Diet multipliers for the calmer track
  const dietMap = {
    'balanced': 1.1,
    'homemade': 1.05,
    'vegetarian': 1.08,
    'vegan': 1.1,
    'mixed': 1.0,
    'fast-food': 0.7,
    'high-sugar': 0.75,
    'junk': 0.65
  };
  const dietFactor = dietMap[v.diet] ?? 1.0;

  // Severity buckets: extreme/high/normal
  const extreme = (sleepH <= 3) || (sleepH <= 4 && unhealthy.has(v.diet));
  const high = !extreme && (sleepH <= 5 || unhealthy.has(v.diet));

  let daysOffset;
  if (extreme) {
    // If sleep is strictly less than 3 hours, force immediate (within a day)
    if (sleepH < 3) {
      daysOffset = 0; // same day
    } else {
      // 3..45 days for other extreme
      daysOffset = 3 + Math.floor(R() * 43);
    }
  } else if (high) {
    // 30..240 days
    daysOffset = 30 + Math.floor(R() * 211);
  } else {
    // Normal: age-aware baseline with multipliers
    const baselineYears = Math.max(1, 85 - Math.min(85, ageNum));
    // Sleep normalized [0..1.5], map to ~0.8..1.2 multiplier
    const sleepNorm = Number.isFinite(sleepH) ? Math.min(1.5, Math.max(0, sleepH/8)) : 1;
    let factor = (0.8 + 0.4 * sleepNorm) * dietFactor;
    const years = baselineYears * factor * (0.7 + 0.6 * R());
    daysOffset = Math.floor(years * 365);
    // Ensure not too near in normal track
    daysOffset = Math.max(180, daysOffset);
  }

  // Additional age scaling for seniors (brings it closer)
  if (ageNum >= 90) daysOffset = Math.floor(daysOffset * 0.2);
  else if (ageNum >= 80) daysOffset = Math.floor(daysOffset * 0.4);
  else if (ageNum >= 70) daysOffset = Math.floor(daysOffset * 0.6);

  const t=new Date(n);
  // Add the computed days plus some flavor hours/minutes
  t.setDate(t.getDate() + daysOffset);
  t.setHours(t.getHours() + Math.floor(R()*24));
  t.setMinutes(t.getMinutes() + Math.floor(R()*60));
  t.setSeconds(t.getSeconds() + Math.floor(R()*60));
  // If forced same-day, keep it within the day; otherwise, ensure at least +1 day for non-immediate cases
  if (extreme && sleepH < 3) {
    // Within next few hours
    t.setHours(n.getHours() + 1 + Math.floor(R()*6));
  } else if(t-n<86400000){
    t.setDate(t.getDate()+1);
  }
  return t
}
function tick(target){
  clearInterval(timer);
  function u(){
    const d=target-new Date();
    if(d<=0){el('d').textContent='0';el('h').textContent='00';el('m').textContent='00';el('s').textContent='00';clearInterval(timer);return}
    const D=Math.floor(d/86400000);
    const H=Math.floor(d%86400000/3600000);
    const M=Math.floor(d%3600000/60000);
    const S=Math.floor(d%60000/1000);
    el('d').textContent=D;el('h').textContent=pad(H);el('m').textContent=pad(M);el('s').textContent=pad(S)
  // Proximity category and effects (skip while strike animation runs)
    const reaper=el('reaper');
    const avatar=el('avatar');
    const speech=el('speech');
  if (isAnimating) { return; }
    const daysLeft=D;
    let cat='far';
    if(daysLeft<=7) cat='near'; else if(daysLeft<=90) cat='mid'; else cat='far';
    if(cat!==lastCategory || reaper?.classList.contains('hidden')){
      // Reset classes then apply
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
    // Anchor speech near the reaper image position
    const wrap = document.querySelector('.avatar-wrap.spooky');
    if (reaper && speech && wrap) {
      const wr = wrap.getBoundingClientRect();
      const rr = reaper.getBoundingClientRect();
      const left = rr.left - wr.left + rr.width + 8; // to the right of reaper
      const top = rr.top - wr.top - 6; // slightly above
      speech.style.left = left + 'px';
      speech.style.top = top + 'px';
      speech.style.bottom = 'auto';
    }
    // Strike condition independent of category change
    if(daysLeft<=1 && !strikePlayed){
      strikePlayed = true;
      isAnimating = true;
      // Freeze countdown during animation
      if (timer){ clearInterval(timer); }
      // Fly reaper to avatar center then strike
      try{
        const wrap = document.querySelector('.avatar-wrap.spooky');
        const rr = reaper.getBoundingClientRect();
        const ar = avatar.getBoundingClientRect();
        const wr = wrap.getBoundingClientRect();
        const reaperCenter = { x: rr.left - wr.left + rr.width/2, y: rr.top - wr.top + rr.height/2 };
        const avatarCenter = { x: ar.left - wr.left + ar.width/2, y: ar.top - wr.top + ar.height/2 };
        const dx = avatarCenter.x - reaperCenter.x;
        const dy = avatarCenter.y - reaperCenter.y;
        reaper.style.setProperty('--from-x','0px');
        reaper.style.setProperty('--from-y','0px');
        reaper.style.setProperty('--to-x', dx+'px');
        reaper.style.setProperty('--to-y', dy+'px');
  // Force reflow to restart CSS animations reliably
  void reaper.offsetWidth;
  reaper.classList.add('fly');
        // After fly completes, perform a "grab" (avatar pulled to reaper) before vanish
        setTimeout(()=>{
          // Old killing animation: end fly then strike
          reaper.classList.remove('fly');
          reaper.classList.add('strike');

          // Compute grab vector (reverse: move avatar slightly toward reaper)
          const rr2 = reaper.getBoundingClientRect();
          const ar2 = avatar.getBoundingClientRect();
          const wr2 = wrap.getBoundingClientRect();
          const reaperCenter2 = { x: rr2.left - wr2.left + rr2.width/2, y: rr2.top - wr2.top + rr2.height/2 };
          const avatarCenter2 = { x: ar2.left - wr2.left + ar2.width/2, y: ar2.top - wr2.top + ar2.height/2 };
          const gdx = reaperCenter2.x - avatarCenter2.x;
          const gdy = reaperCenter2.y - avatarCenter2.y;
          avatar.style.setProperty('--grab-x', gdx+'px');
          avatar.style.setProperty('--grab-y', gdy+'px');
          // Force reflow for avatar grab
          void avatar.offsetWidth;
          avatar.classList.add('grab');

          // Keep screen clear during grab/strike so reaper stays visible

          // After grab completes, vanish the avatar
          setTimeout(()=>{
            avatar.classList.remove('grab');
            // Force reflow then vanish
            void avatar.offsetWidth;
            avatar.classList.add('vanish');

      // Reveal NEXT?? 3s after death animation starts; fade screen at that moment
            const text = document.getElementById('end-text');
      const REVEAL_DELAY = 1000; // ms
            setTimeout(()=>{
              const fade = document.getElementById('screen-fade');
              if (fade){
                fade.classList.remove('hidden');
        // Force reflow so the background transition animates
        void fade.offsetWidth;
                fade.classList.add('show');
              }
              text?.classList.remove('hidden');
              text?.classList.add('show');
            }, REVEAL_DELAY);
          }, 900); // match grab duration
        }, 2000); // match fly duration
      }catch(e){
        // Fallback: ensure strike plays
        reaper?.classList.add('near','strike');
        avatar?.classList.add('vanish');
        const textEl = document.getElementById('end-text');
        setTimeout(()=>{
          const fade = document.getElementById('screen-fade');
          if (fade){
            fade.classList.remove('hidden');
            // Force reflow so the background transition animates
            void fade.offsetWidth;
            fade.classList.add('show');
          }
          textEl?.classList.remove('hidden');
          textEl?.classList.add('show');
	}, 3000);
      }
    }
  }
  u();
  timer=setInterval(u,1000)
}

el('go').onclick=()=>{
  const v={
    name:el('name').value.trim(),
    age:el('age').value.trim(),
    gender:el('gender').value,
    loc:el('loc').value.trim(),
    food:el('food').value.trim(),
  sleep: Number(el('sleep')?.value),
  diet: (document.getElementById('diet')?.value) || 'mixed',
    file:el('photo').files[0]
  };
  if(!v.name||!v.food||!(v.age&&v.age>=0&&v.age<=120)){
    alert('Enter name, age (0-120), and favorite food.');
    return;
  }
  if(!Number.isFinite(v.sleep) || v.sleep<0 || v.sleep>24){
    alert('Enter average sleep hours between 0 and 24.');
    return;
  }
  if(!v.file){
    alert('Please upload a photo (required).');
    return;
  }
  const t=predict(v);
  el('who').textContent=v.name;
  el('meta').textContent=(v.loc||'Unknown')+' • Food: '+(v.food||'—')+' • Sleep: '+v.sleep+'h • Diet: '+v.diet;
  el('eta').textContent=t.toLocaleString();
  if(objUrl){URL.revokeObjectURL(objUrl);objUrl=null}
  if(v.file){
    objUrl=URL.createObjectURL(v.file);
    const img=el('avatar');
  img.src=objUrl;img.style.display='inline-block';
  // Reset effects
  el('reaper')?.classList.remove('near','mid','far','strike','hidden','enter');
  el('speech')?.classList.add('hidden');
  img.classList.remove('vanish','grab');
  // Clear previous inline transforms/vars to avoid jumps
  const repEl = el('reaper');
  if (repEl){
    repEl.style.transform = '';
    repEl.style.removeProperty('--from-x');
    repEl.style.removeProperty('--from-y');
    repEl.style.removeProperty('--to-x');
    repEl.style.removeProperty('--to-y');
  }
  img.style.removeProperty('--grab-x');
  img.style.removeProperty('--grab-y');
  lastCategory=null;
  strikePlayed=false;
  isAnimating=false;
  const fade = document.getElementById('screen-fade');
  const text = document.getElementById('end-text');
  if (fade){ fade.classList.remove('show','horror'); fade.classList.add('hidden'); }
  if (text){ text.classList.remove('show'); text.classList.add('hidden'); }
  // Ensure reaper starts visible at far position for the new run
  const rep = el('reaper');
  if (rep){ rep.classList.remove('hidden'); rep.classList.add('far','enter'); setTimeout(()=>rep.classList.remove('enter'), 1200); }
  }
  el('form').classList.add('hidden');
  el('result').classList.remove('hidden');
  tick(t)
};

el('clr').onclick=()=>{
  el('name').value='';
  el('age').value='';
  el('gender').selectedIndex=0;
  el('loc').value='';
  el('food').value='';
  el('photo').value=''
};

el('back').onclick=()=>{
  el('result').classList.add('hidden');
  el('form').classList.remove('hidden');
  clearInterval(timer)
  isAnimating=false; strikePlayed=false; lastCategory=null;
  const fade = document.getElementById('screen-fade');
  const text = document.getElementById('end-text');
  if (fade){ fade.classList.remove('show','horror'); fade.classList.add('hidden'); }
  if (text){ text.classList.remove('show'); text.classList.add('hidden'); }
  // Reset visuals
  const rep3 = el('reaper');
  const av3 = el('avatar');
  rep3?.classList.remove('fly');
  if (rep3){
    rep3.style.transform='';
    rep3.style.removeProperty('--from-x');
    rep3.style.removeProperty('--from-y');
    rep3.style.removeProperty('--to-x');
    rep3.style.removeProperty('--to-y');
  }
  av3?.classList.remove('grab','vanish');
  if (av3){
    av3.style.removeProperty('--grab-x');
    av3.style.removeProperty('--grab-y');
  }
};

el('reset').onclick=()=>{
  clearInterval(timer);
  if(objUrl){URL.revokeObjectURL(objUrl);objUrl=null}
  el('name').value='';
  el('age').value='';
  el('gender').selectedIndex=0;
  el('loc').value='';
  el('food').value='';
  el('photo').value='';
  el('result').classList.add('hidden');
  el('form').classList.remove('hidden')
  isAnimating=false; strikePlayed=false; lastCategory=null;
  const fade2 = document.getElementById('screen-fade');
  const text2 = document.getElementById('end-text');
  if (fade2){ fade2.classList.remove('show','horror'); fade2.classList.add('hidden'); }
  if (text2){ text2.classList.remove('show'); text2.classList.add('hidden'); }
  // Reset visuals
  const rep4 = el('reaper');
  const av4 = el('avatar');
  rep4?.classList.remove('fly');
  if (rep4){
    rep4.style.transform='';
    rep4.style.removeProperty('--from-x');
    rep4.style.removeProperty('--from-y');
    rep4.style.removeProperty('--to-x');
    rep4.style.removeProperty('--to-y');
  }
  av4?.classList.remove('grab','vanish');
  if (av4){
    av4.style.removeProperty('--grab-x');
    av4.style.removeProperty('--grab-y');
  }
};
