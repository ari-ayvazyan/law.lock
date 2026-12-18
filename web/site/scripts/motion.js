/* Progressive enhancement. The page uses native scrolling; nothing advances the demo. */
(()=>{
  const root=document.documentElement, site=$('#site'), mast=$('.mast'), road=$('.readRoad');
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>x*x*(3-2*x);
  const stage=(v,a,b)=>clamp((v-a)/(b-a));
  const smooth=(v,a,b)=>ease(stage(v,a,b));
  const fix=v=>Number(v.toFixed(3));
  const pct=v=>fix(v*100)+'%';
  const css=(el,prop,val)=>{if(el.style.getPropertyValue(prop)!==String(val))el.style.setProperty(prop,val)};
  const attr=(el,prop,val)=>{if(el.getAttribute(prop)!==String(val))el.setAttribute(prop,val)};
  const translate=(el,x,y)=>attr(el,'transform','translate('+fix(x)+' '+fix(y)+')');

  const optic=$('.optic'), light=$('.opticLight'), reflection=$('#reflection');
  const inWire=$('#inWire'),outWire=$('#outWire'),inSpark=$('#inSpark'),outSpark=$('#outSpark');
  const inside=inWire.getTotalLength(),outside=outWire.getTotalLength();
  const law=$('#dashboard .location');
  const circuit=$('#circuit'), cable=$('.cable'), path=$('#cablePath'), beam=$('#current'), spark=$('#spark');
  const chip=[$('#bottomPane'),$('#middlePane'),$('#topPane')];
  const patch=$('.patch'),photo=$('#team figure'), choices=$('#conditions');
  const links=$$('#links a').map(a=>[a,$(a.hash)]);
  let lastActive,frame=0,measure=true,wireLength=0,wireSize='',roadWidth=0;
  let lastPosition=-1,editing=false,reduce=false,enabled=false;
  const played=new WeakSet(),animations=new Set();
  const rows=[
    ['.panelCopy h2','.panelCopy p'],['.shopHead','.product'],
    ['.contrast .eyeline','.contrast h2','.compareLines article:first-child','.compareLines article:last-child'],
    ['.walkHead .eyeline','.walkHead h2','.walkHead p'],
    ['.fix-copy .eyeline','.fix-copy h2','.fix-copy .lead'],
    ['.people .eyeline','.people h2','.people .quote','.people .lead'],
    ['#progress h2','#updates'],['#faq h2','#questions']
  ].map(row=>row.map(selector=>$(selector)));
  function reveal(elements){
    if(played.has(elements[0])||!enabled)return;
    played.add(elements[0]);
    elements.forEach((element,i)=>{
      if(!element.animate)return;
      const anim=element.animate([
        {opacity:.2,transform:'translateY(20px)',clipPath:'inset(0 0 42% 0)'},
        {opacity:1,transform:'translateY(0)',clipPath:'inset(0 0 0% 0)'}
      ],{duration:540,easing:'cubic-bezier(.16,.76,.24,1)',delay:i*65,fill:'backwards'});
      animations.add(anim);
      anim.onfinish=anim.oncancel=()=>animations.delete(anim);
    });
  }
  // Draw three constant-width conductors with the same 45-degree bend at every size.
  function sizeCable(){
    const w=cable.clientWidth,h=cable.clientHeight;
    if(!w||!h){wireLength=0;wireSize='';return}
    if(wireSize===w+'x'+h)return;
    wireSize=w+'x'+h;
    const y=h/2, d=Math.min(w*.085,h*.17), bend=Math.min(6,d/3), k=w*.185, tx=w-k;
    const data=['M',0,y,'H',k-bend,'Q',k,y,k+bend,y-bend,'L',k+d-bend,y-d+bend,
      'Q',k+d,y-d,k+d+bend,y-d,'H',w*.5-d-bend,'Q',w*.5-d,y-d,w*.5-d+bend,y-d+bend,
      'L',w*.5+d-bend,y+d-bend,'Q',w*.5+d,y+d,w*.5+d+bend,y+d,'H',tx-d-bend,
      'Q',tx-d,y+d,tx-d+bend,y+d-bend,'L',tx-bend,y+bend,'Q',tx,y,tx+bend,y,'H',w];
    attr(path,'d',data.map(v=>typeof v==='number'?fix(v):v).join(' '));
    wireLength=path.getTotalLength();
  }
  function moveLight(element,line,length,t){
    if(!(length>0))return;
    const p=line.getPointAtLength(length*clamp(t));
    translate(element,p.x,p.y);
  }
  function pointHero(r){
    if(!enabled||r.top>=innerHeight||r.bottom<=0){light.style.opacity='0';return}
    const fraction=stage(-r.top+r.height*.12,0,r.height*.69);
    const input=stage(fraction,.01,.32),output=stage(fraction,.44,.74);
    const left=Math.sin(input*Math.PI),right=Math.sin(output*Math.PI);
    light.style.opacity=fraction>0&&fraction<1?'1':'0';
    inSpark.style.opacity=fix(left);outSpark.style.opacity=fix(right);
    moveLight(inSpark,inWire,inside,input);
    moveLight(outSpark,outWire,outside,output);
    translate(reflection,130+1040*smooth(fraction,.18,.77),0);
  }
  function runCable(r,instant){
    const start=innerHeight-r.top;
    const p=instant?1:stage(start,-10,Math.min(innerHeight*.63,r.height*2.35));
    const conductive=smooth(p,.03,.84);
    attr(beam,'stroke-dashoffset',fix(1-conductive));
    moveLight(spark,path,wireLength,conductive);
    spark.style.opacity=fix(Math.min(1,conductive*14,(1-conductive)*12));
    const lift=smooth(p,.15,.46)*(1-smooth(p,.5,.88));
    const approach=1-smooth(p,0,.36);
    translate(chip[0],0,18*lift-11*approach);
    translate(chip[1],0,-2*lift);
    translate(chip[2],0,-21*lift+11*approach);
    css(circuit,'--land',fix(.12+.88*smooth(p,.65,.89)));
    circuit.toggleAttribute('data-hit',p>.77);
  }
  function draw(){
    frame=0;
    const doc=document.scrollingElement, y=Math.max(0,doc.scrollTop),height=root.clientHeight;
    const total=Math.max(0,doc.scrollHeight-height);
    const progress=total<1?0:total-y<1?1:clamp(y/total);
    // Gather layout before mutating; media and editor states also apply on direct anchor loads.
    const wasEnabled=enabled;
    editing=document.body.classList.contains('editing');
    reduce=media.matches;enabled=!reduce&&!editing;
    const navY=Math.max(110,height*.35);
    const rects=links.map(([a,section])=>section.getBoundingClientRect());
    const [heroRect,lawRect,circuitRect,patchRect,photoRect]=[optic,law,circuit,patch,photo].map(el=>el.getBoundingClientRect());
    const recalc=measure;
    const targets=rows.filter(list=>!played.has(list[0])).map(list=>[list,list[0].getBoundingClientRect().top]);
    if(measure){roadWidth=road.clientWidth;sizeCable();measure=false}
    const onScreen=r=>r.bottom>=0&&r.top<height;
    if(progress!==lastPosition||recalc){
      css(road,'--read',pct(progress));css(road,'--run',fix(progress*roadWidth)+'px');
      mast.classList.toggle('travel',y>1&&total>0);
      mast.classList.toggle('arrived',progress===1);
      lastPosition=progress;
    }
    let active=-1;
    for(let i=rects.length-1;i>=0;i--){if(rects[i].top<=navY){active=i;break}}
    if(progress===1)active=links.length-1;
    if(active!==lastActive){
      links.forEach(([a],i)=>{if(i===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
      lastActive=active;
    }
    if(wasEnabled!==enabled||!site.hasAttribute('data-ready')){
      site.classList.toggle('travelling',enabled);site.setAttribute('data-ready','');
      if(!enabled){animations.forEach(a=>a.cancel());animations.clear()}
    }
    pointHero(heroRect);
    if(onScreen(lawRect)||!enabled){
      const p=enabled?smooth(height-lawRect.top,0,Math.min(176,height*.29)):1;
      css(law,'--scan',pct(p));css(law,'--bracket',fix(.25+.75*p));
    }
    if(onScreen(circuitRect)||!enabled)runCable(circuitRect,!enabled);
    if(onScreen(patchRect)||!enabled){
      const p=enabled?stage(height-patchRect.top,5,Math.min(patchRect.height*1.12,height*.61)):1;
      css(patch,'--cut',fix(smooth(p,.17,.48)));
      css(patch,'--type',pct(1-smooth(p,.36,.78)));
      css(patch,'--patch',pct(smooth(p,.27,.87)));
    }
    if(onScreen(photoRect)||!enabled){
      const p=enabled?smooth(height-photoRect.top,0,Math.min(photoRect.height*.93,height*.69)):1;
      css(photo,'--matte',pct((1-p)*.107));
      css(photo,'--tag',fix(.5+.5*p));
    }
    if(enabled)targets.forEach(([list,top])=>{
      if(top<=height*.95){if(top<height*.12||list[0].matches(':focus-within'))played.add(list[0]);else reveal(list)}
    });
  }
  function request(){if(!frame)frame=requestAnimationFrame(draw)}
  function reflow(){measure=true;request()}
  choices.addEventListener('change',()=>patch.classList.add('userSet'));
  window.addEventListener('scroll',request,{passive:true});
  window.addEventListener('resize',reflow,{passive:true});
  window.addEventListener('pageshow',reflow);
  document.addEventListener('focusin',request);
  document.addEventListener('toggle',reflow,true);
  if(media.addEventListener)media.addEventListener('change',reflow);else media.addListener(reflow);
  if('ResizeObserver' in window){
    const observer=new ResizeObserver(reflow);
    [site,cable,road,document.body,view].forEach(el=>observer.observe(el));
  }
  new MutationObserver(reflow).observe(document.body,{attributes:true,attributeFilter:['class']});
  if(document.fonts)document.fonts.ready.then(reflow);
  draw();
})();
