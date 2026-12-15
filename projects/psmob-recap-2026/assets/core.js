/* =========================================================
   PSMob Recap · motor compartido de historias
   - Solo anima transform y opacity (GPU) para que sea fluido.
   - Precarga y decodifica las imágenes antes de abrir.
   - Autoplay + tap izq/der + mantener = pausa + deslizar abajo = cerrar.
   ========================================================= */
(function(){
  const PROFILES = {
    alto:  { forms:{quiebres:412, precios:380, exhibicion:290, otros:166}, muro:{n:534,p:95}, pdv:{n:210,p:85}, pop:{n:98,p:75}, chat:{n:623,p:93}, objetivos:86 },
    medio: { forms:{quiebres:148, precios:131, exhibicion:96,  otros:57 }, muro:{n:162,p:52}, pdv:{n:74, p:48}, pop:{n:21,p:28}, chat:{n:140,p:74}, objetivos:71 },
    bajo:  { forms:{quiebres:61,  precios:44,  exhibicion:23,  otros:12 }, muro:{n:38, p:15}, pdv:{n:9,  p:6 }, pop:{n:7, p:45}, chat:{n:26, p:25}, objetivos:54 },
  };
  const fmt = n => Math.round(n).toLocaleString('es-AR');

  // Percentil: etiqueta corta + texto completo de la definición (para lector de pantalla)
  function tier(p, verb){
    const up = n => ({label:`Top ${n}% del equipo`, high:true, full:`Estás dentro del ${n}% de usuarios que más ${verb}. ¡Felicitaciones! ¡Continúa así el año próximo!`});
    const dn = n => ({label:`En el ${n}% que menos ${verb.split(' ').pop()}`, high:false, full:`Estás dentro del ${n}% de usuarios que menos ${verb}. ¡Esfuérzate más el año próximo!`});
    if (p >= 90) return up(10); if (p >= 80) return up(20); if (p >= 70) return up(30);
    if (p > 30)  return {label:'En el promedio del equipo', high:true, avg:true, full:'Estás dentro del promedio. ¡Un pequeño esfuerzo adicional el año próximo te hará resaltar!'};
    if (p > 20)  return dn(30); if (p > 10) return dn(20); return dn(10);
  }
  function goal(v){
    if (v > 80)  return {head:'Cosecha récord', txt:'Continúa así el próximo año.', party:true};
    if (v >= 60) return {head:'Vas bien', txt:'Un empujón más y llegas arriba.'};
    return             {head:'Año desafiante', txt:'El próximo año es tuyo.'};
  }
  const CHARACTERS = {
    muro:{name:'Paparazzi de góndola', img:'phone'},
    pdv:{name:'Street viewer de PDV', img:'basket'},
    pop:{name:'Coleccionista de POP', img:'pouch'},
    chat:{name:'La voz del canal', img:'people'},
    none:{name:'Talento en ascenso', img:'orb'},
  };
  function character(D){
    const r = ['muro','pdv','pop','chat'].map(k=>({k,p:D[k].p})).sort((a,b)=>b.p-a.p)[0];
    return r.p >= 30 ? CHARACTERS[r.k] : CHARACTERS.none;
  }
  function data(profile, year){
    const d = structuredClone(PROFILES[profile]);
    if (year !== 2026){ const k=.72;
      for (const f in d.forms) d.forms[f]=Math.round(d.forms[f]*k);
      for (const m of ['muro','pdv','pop','chat']) d[m].n=Math.round(d[m].n*k);
      d.objetivos=Math.max(40,d.objetivos-9); }
    d.total = d.forms.quiebres+d.forms.precios+d.forms.exhibicion+d.forms.otros;
    d.photos = d.muro.n+d.pdv.n+d.pop.n;
    return d;
  }
  const count = (to, at=.2, dur=1.3, extra='') => `<span data-to="${to}" data-at="${at}" data-dur="${dur}" ${extra}>${fmt(to)}</span>`;

  function preload(srcs){
    return Promise.all(srcs.map(src=>new Promise(res=>{
      const im=new Image(); im.src=src;
      (im.decode ? im.decode() : Promise.resolve()).then(res,res);
    })));
  }

  function create(o){
    const {story, stage, bars, build, onChange=()=>{}, onClose=()=>{}, leaveMs=650} = o;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let slides=[], idx=0, elapsed=0, paused=false, last=0, raf=0, year=2026;

    function open(y, profile){
      year=y; slides = build(data(profile,y), y);
      bars.innerHTML = slides.map(()=>'<i><b></b></i>').join('');
      story.hidden=false; story.classList.remove('closing');
      stage.innerHTML='';
      show(0, 0); setPaused(false);
      last=performance.now(); cancelAnimationFrame(raf); raf=requestAnimationFrame(tick);
    }
    function close(){
      story.classList.add('closing');
      setTimeout(()=>{ story.hidden=true; cancelAnimationFrame(raf); stage.innerHTML=''; onClose(year); }, 300);
    }
    function show(i, dir){
      i=Math.max(0,Math.min(slides.length-1,i));
      const prev=idx; idx=i; elapsed=0;
      const s=slides[i];
      const old=stage.querySelector('.slide.cur');
      const el=document.createElement('section');
      el.className='slide cur '+(dir>0?'in-fwd':dir<0?'in-back':'in-none')+' '+(s.cls||'');
      el.setAttribute('aria-live','polite');
      el.innerHTML=s.html;
      stage.appendChild(el);
      if (old){
        old.classList.remove('cur','in-fwd','in-back','in-none');
        old.classList.add(dir>0?'out-fwd':'out-back');
        setTimeout(()=>old.remove(), reduced?0:leaveMs);
      }
      story.style.setProperty('--fg', s.fg||'#fff');
      [...bars.children].forEach((b,j)=> b.firstChild.style.transform = `scaleX(${j<idx?1:0})`);
      updateCounters();
      onChange(i, s, dir, prev);
    }
    function next(){ if (idx<slides.length-1) show(idx+1, 1); else elapsed=slides[idx].dur; }
    function prev(){ if (elapsed>1200 || idx===0) show(idx, 0); else show(idx-1, -1); }
    function setPaused(v){ paused=v; story.classList.toggle('is-paused', v); }

    function updateCounters(){
      const root=stage.querySelector('.slide.cur'); if(!root) return;
      const t=elapsed/1000;
      root.querySelectorAll('[data-to]').forEach(el=>{
        const k=Math.max(0,Math.min(1,(t-(+el.dataset.at))/(+el.dataset.dur))), e=1-Math.pow(1-k,3);
        el.textContent = fmt((+el.dataset.to)*e) + (el.dataset.suffix||'');
      });
      root.querySelectorAll('[data-ring]').forEach(el=>{
        const k=Math.max(0,Math.min(1,(t-(+el.dataset.at))/(+el.dataset.dur))), e=1-Math.pow(1-k,3);
        el.style.strokeDashoffset = (+el.dataset.circ)*(1-(+el.dataset.ring/100)*e);
      });
    }
    function tick(now){
      const dt=Math.min(64,now-last); last=now;
      if (!paused && !story.hidden){
        elapsed+=dt;
        const s=slides[idx], b=bars.children[idx];
        if (b) b.firstChild.style.transform=`scaleX(${Math.min(1,elapsed/s.dur)})`;
        updateCounters();
        if (elapsed>=s.dur && !s.final) next();
      }
      raf=requestAnimationFrame(tick);
    }

    // gestos
    let down=null, holdT=0, held=false;
    story.addEventListener('pointerdown', e=>{
      if (e.target.closest('button,a')) return;
      down={x:e.clientX,y:e.clientY}; held=false;
      holdT=setTimeout(()=>{held=true;setPaused(true);},220);
    });
    story.addEventListener('pointerup', e=>{
      if (!down) return; clearTimeout(holdT);
      const dy=e.clientY-down.y, dx=e.clientX-down.x; down=null;
      if (dy>90 && Math.abs(dx)<80){ close(); return; }
      if (held){ setPaused(false); return; }
      const r=story.getBoundingClientRect(); (e.clientX-r.left < r.width*.3) ? prev() : next();
    });
    story.addEventListener('pointercancel', ()=>{ clearTimeout(holdT); if(held) setPaused(false); down=null; });
    story.addEventListener('click', e=>{
      const b=e.target.closest('[data-action]'); if(!b) return;
      const a=b.dataset.action;
      if (a==='close') close();
      if (a==='replay') show(0, 1);
      if (a==='share') share(b.dataset.text);
    });
    document.addEventListener('keydown', e=>{
      if (story.hidden) return;
      if (e.key==='ArrowRight') next(); else if (e.key==='ArrowLeft') prev();
      else if (e.key===' '){ e.preventDefault(); setPaused(!paused); } else if (e.key==='Escape') close();
    });
    document.addEventListener('visibilitychange', ()=>{ if(document.hidden && !story.hidden) setPaused(true); });

    async function share(text){
      setPaused(true);
      try{ if (navigator.share) await navigator.share({title:`PSMob · Recap ${year}`, text});
           else { await navigator.clipboard.writeText(text); toast('Texto copiado para compartir'); } }catch(_){}
      setPaused(false);
    }
    function toast(msg){
      const t=document.createElement('div'); t.className='toast'; t.textContent=msg;
      story.appendChild(t); setTimeout(()=>t.remove(),2200);
    }
    return {open, close, next, prev, setPaused, get index(){return idx;}};
  }

  /* Launcher: simula la "destacada" al entrar a la app + selector de perfil de demo */
  function launcher({onOpen}){
    const KEY='psmob.recap.seen.'+location.pathname;
    let profile='alto';
    document.querySelectorAll('[data-profile]').forEach(b=>b.addEventListener('click',()=>{
      profile=b.dataset.profile;
      document.querySelectorAll('[data-profile]').forEach(x=>x.setAttribute('aria-pressed', x===b));
    }));
    const open=()=>onOpen(2026, profile);
    document.querySelectorAll('[data-open]').forEach(b=>b.addEventListener('click',open));
    let seen=false; try{ seen=localStorage.getItem(KEY)==='1'; }catch(_){}
    return {
      autoOpen(){ if(!seen) setTimeout(open,600); },
      markSeen(){ try{ localStorage.setItem(KEY,'1'); }catch(_){} },
    };
  }

  window.Recap = { create, preload, data, tier, goal, character, count, fmt, launcher };
})();
