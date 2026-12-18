'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const icon=k=>'<svg class="ico" aria-hidden="true"><use href="#'+k+'"></use></svg>';
const detail=$('#detail'),navToggle=$('#navButton');
function menu(on){
  $('#links').classList.toggle('open',on);
  navToggle.setAttribute('aria-expanded',String(on));
  navToggle.setAttribute('aria-label',on?'Close menu':'Open menu');
  navToggle.innerHTML=icon(on?'x':'menu');
  if(on)$('#links a').focus({preventScroll:true});
}
navToggle.onclick=()=>menu(!$('#links').classList.contains('open'));
document.addEventListener('click',event=>{if(!event.composedPath().includes(navToggle)&&$('#links').classList.contains('open'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#links').classList.contains('open')){menu(false);navToggle.focus()}});
document.addEventListener('focusin',e=>{
  if($('#links').classList.contains('open')&&!$('#links').contains(e.target)&&e.target!==navToggle)menu(false);
});
$('#links').addEventListener('keydown',e=>{
  if(e.key==='Tab'&&e.shiftKey&&e.target===$('#links a')){e.preventDefault();menu(false);navToggle.focus()}
});
const pic=$('#photo');
const cinema=$('#cinema'),movie=$('#movie'),msg=$('#movieMessage');
const defaultMessage=msg.textContent;
const displayTime=sec=>Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
movie.onloadedmetadata=()=>{
  if(Number.isFinite(movie.duration))$('.duration').textContent=displayTime(Math.round(movie.duration));
};
function watch(){
  menu(false);
  if(!cinema.open)cinema.showModal();
  msg.textContent=defaultMessage;msg.classList.remove('playError');
  if(movie.ended)movie.currentTime=0;
  movie.play().catch(err=>{
    if(cinema.open&&err.name!=='AbortError'){msg.classList.add('playError');msg.textContent=movie.error?'The video could not be played in this browser. Try the interactive demo.':'Press play to start the film.';}
  });
}
$$('.film-open').forEach(el=>el.onclick=watch);
$('#closeFilm').onclick=()=>cinema.close();
cinema.addEventListener('click',e=>{if(e.target===cinema)cinema.close()});
cinema.addEventListener('close',()=>movie.pause());
movie.onended=()=>{msg.textContent='Try both paths with the same sample shop.'};
movie.onplaying=()=>{msg.textContent=defaultMessage;msg.classList.remove('playError')};
const variations=$$('.switch button');
variations.forEach((b,i)=>b.onclick=()=>{
  variations.forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
  $('#example').hidden=i===0;
  $('#demoState').textContent=i===0?'Area under review':'Illustration only';
});
function pathToTarget(){
  const target=flow.site?'Help &amp; returns':'<code>orders.tsx:86</code>';
  const curves=[-5,0,5].map(y=>'<path pathLength="1" transform="translate(0 '+y+')" vector-effect="non-scaling-stroke" d="M0 30H52Q56 30 59 27L73 13Q76 10 80 10H160"/>').join('');
  return '<div class="trace traceOn"><span class="origin">§ 13a FAGG</span><svg aria-hidden="true" viewBox="0 0 160 40" preserveAspectRatio="none" fill="none" stroke-width="1.25"><g stroke="#DDDDEA">'+curves+'</g><g stroke="currentColor" class="beam">'+curves+'</g></svg><span class="marked">'+target+'</span></div>';
}
$('#enlarge').onclick=()=>{
  const img=new Image();
  img.src=pic.src;img.alt=pic.alt;
  $('#fullPhoto').replaceChildren(img);detail.showModal();
};
detail.addEventListener('click',e=>{if(e.target===detail)detail.close()});
detail.addEventListener('close',()=>$('#fullPhoto').replaceChildren());
const steps=$$('[data-step]');
steps.forEach((b,i)=>{b.lastElementChild.dataset.short=['Scan','Profile','Replay','Finding'][i];b.setAttribute('aria-label',b.querySelector('strong').textContent);});
steps[0].setAttribute('aria-current','step');

// Illustrative replay. These constants contain no customer data or credentials.
const Engine=LawLockEngine, hrefs=Engine.urls;
const external=(url,title)=>'<a target="_blank" rel="noopener" href="'+url+'">'+title+' '+icon('out')+'</a>';
const refs='<div class="refs">'+external(hrefs.rule,'§ 13a FAGG')+external(hrefs.effective,'Effective date')+external(hrefs.gazette,'BGBl. I No. 59/2026')+'</div>';
const line=(symbol,txt)=>'<span class="flex">'+icon(symbol)+txt+'</span>';
const view=$('#view');
let flow=Engine.initial();
const current=()=>Engine.snapshot(flow);
const safeText=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const row=(key,value)=>'<div><dt>'+key+'</dt><dd>'+value+'</dd></div>';
function first(){
  const site=flow.site;
  const tab=(action,graphic,title,active)=>'<button class="flex" data-do="'+action+'" aria-pressed="'+active+'">'+icon(graphic)+title+'</button>';
  const switcher='<div class="choice" role="group" aria-label="Sample source">'+tab('repo','git','GitHub repo',!site)+tab('site','web','Website URL',site)+'</div>';
  const sample=site?'lindekeramik.example':'linde/keramik-shop';
  const desc=site?'Check the pages shoppers see. The report points to a page and element.':'Check the code. A finding points to a file and line in a GitHub issue.';
  const tree=site?line('web','/checkout · Order button')+line('web','/hilfe · Help &amp; returns'):line('file','src/checkout.tsx')+line('file','src/account/orders.tsx');
  return '<h3>Choose a sample source</h3>'+switcher+'<div class="sample"><div class="sampleHead flex">'+icon(site?'web':'repo')+sample+'<small>Linde Keramik</small></div><div class="tree">'+tree+'</div></div><p>'+desc+'</p>';
}
function selectField(kind,id,caption,selected){
  const choices=Object.entries(Engine.options[kind]).map(([value,label])=>'<option value="'+value+'"'+(value===selected?' selected':'')+'>'+label+'</option>').join('');
  return '<label class="input">'+caption+'<select id="'+id+'" required><option value="" disabled'+(!selected?' selected':'')+'>Choose an answer</option>'+choices+'</select></label>';
}
function profile(){
  const data=Engine.lock(flow);
  const laws=data.gesetze.map((n,i)=>'<li'+(i===2?' class="matched"':'')+'><span>'+n.norm.replace('DSGVO','GDPR')+'</span><span>'+['Order button','Privacy notice','Online withdrawal'][i]+'</span></li>').join('');
  const place=flow.site?'Hosted by law.lock':'Versioned in GitHub';
  const note=flow.license?'<div class="savedAnswer">Trade licence · '+Engine.options.license[flow.license]+'</div>':'';
  return '<div class="filebox sample"><div class="fileHead flex">'+icon('file')+'<code>law.lock</code><small>'+place+'</small></div>'+
    '<div class="scope">Webshop · Consumers · Austria</div><ul class="laws">'+laws+'</ul>'+note+
    '<details class="artifact"><summary>View law.lock file</summary><pre>'+safeText(Engine.yaml(flow))+'</pre>'+
    '<button data-do="file" class="minor">'+icon('export')+' Download law.lock</button></details></div>';
}
function second(){
  return '<h3>'+(flow.played?'Review the saved profile':'Your shop profile is ready')+'</h3>'+profile()+
    selectField('license','feedback','Does the shop hold a trade licence?',flow.license)+
    '<p class="tip">This answer stays on file until its rule changes. It does not decide the withdrawal check.</p>';
}
function third(){
  const question=flow.site?'Where can customers withdraw from this order?':'Does the customer have a right of withdrawal for this order?';
  const desc=flow.site?'This order qualifies. The public Help &amp; returns page has no withdrawal option. The scan can’t see private accounts.':'The sample code has no online withdrawal flow. The order was placed after the new rule took effect.';
  const banner=flow.revision?'<p class="needs">Hypothetical revision · Reconfirm the withdrawal answer. The trade licence answer stays on file. The original rule is shown for context.</p>':
    (flow.license==='later'?'<p class="needs">Trade licence unknown. We can still check withdrawal separately.</p>':
    '<span class="confirmed">'+icon('tick')+' Trade licence answer saved</span>');
  return '<h3>'+(flow.revision?'Check the answer again':'A new rule matches this shop')+'</h3>'+banner+
    '<div class="legal"><strong>§ 13a FAGG</strong><p>For covered online contracts from 1 October 2026, consumers with a right of withdrawal must be able to exercise it online.</p>'+refs+'</div>'+
    '<p>'+desc+'</p>'+selectField(Engine.check(flow),'right',question,flow.answer)+
    '<p class="tip">Replay of BGBl. I No. 59/2026 · The shop code stays the same.</p>';
}
function evidence(){
  const shop='<div class="shopClip"><span>Linde Keramik</span><strong class="marked">Help &amp; returns</strong><small>Shipping &nbsp; · &nbsp; Returns policy &nbsp; · &nbsp; Contact</small></div>';
  const source='<div class="codeClip"><code>85 &nbsp; &lt;OrderSummary /&gt;</code><code class="marked">86 &nbsp; &lt;OrderActions /&gt;</code><code>87 &nbsp; &lt;ReceiptLink /&gt;</code></div>';
  return '<details class="evidence"><summary>'+ (flow.site?'Inspect the public page':'Inspect line 86')+'</summary>'+
    (flow.site?shop:source)+'<p class="tip">'+(flow.site?'Sample page · Only the public area was checked.':'Sample code · The order actions do not offer a way to withdraw.')+'</p></details>';
}
function fourth(){
  const d=current();
  const issue=d.issue;
  const old=d.previousIssue?'<p class="warning">Review previous sample issue #23. No new issue was created.</p>':'';
  const link=flow.site?'<label class="linkrepo flex"><input type="checkbox" id="linked" '+(flow.linked?'checked':'')+'>Link sample GitHub repo · linde/keramik-shop</label>':'';
  const memory='<details class="memory"><summary>View updated law.lock · 2 → 3 rules</summary>'+profile()+'<p class="tip">RISmax supplies dated versions daily. The new rule stays in the profile. Only feedback tied to a changed rule needs a fresh answer.</p>'+
    '<button class="minor" data-do="recheck">'+icon('restart')+' Simulate another revision</button></details>';
  const web=flow.site?row('Website','<code>/hilfe</code> · Help &amp; returns · Withdrawal option missing here'):'';
  let result='';
  if(d.status==='confirmed'){
    result='<h3>Online withdrawal is missing</h3>'+pathToTarget()+
      '<dl class="finding">'+row('Rule','§ 13a FAGG · Applies from 1 October 2026')+web+
      (issue?row('Issue #23','<span class="pill">law.lock</span> <code>'+issue.location+'</code>'):'')+
      row('Expected',Engine.expected)+'</dl>'+
      '<p class="tip">'+(issue?'This change needs a full flow. Your team or coding agent decides how to implement it. No pull request.':'Website report only. Link the sample repo to add a GitHub issue.')+'</p>';
  }else if(d.status==='excluded'){
    result='<h3>Outside the scope of this check</h3><p>You confirmed that this order has no right of withdrawal. The shop keeps monitoring the rule for other orders. No new issue or pull request.</p>';
  }else{
    const why=flow.site?({account:'The public scan cannot verify a private customer account. Review the signed-in flow.',elsewhere:'Check the other location with the shop owner. A missing control on this page alone is inconclusive.',unknown:'Ask the shop owner whether withdrawal is available elsewhere.'})[flow.answer]:'Confirm the right of withdrawal for this order before reporting a missing feature.';
    result='<h3 class="needs">Cannot determine</h3><p>'+why+'</p><dl class="finding">'+web+row('Next step','Human review. No new issue or pull request.')+'</dl>';
  }
  return '<div class="replayStamp">'+(flow.revision?'Hypothetical recheck · ':'Replay · ')+'BGBl. I No. 59/2026</div>'+result+
    refs+link+old+(flow.site||issue?evidence():'')+memory+
    '<div class="briefActions"><button class="minor" data-do="brief">'+icon('export')+' Download agent brief</button><button class="minor" data-do="review" hidden>Ask connected agent '+icon('arrow')+'</button></div>'+
    '<div id="agentNote" role="status" hidden></div>';
}
function syncStepText(){
  const active=steps[flow.page];
  $('.mobileSummary strong').textContent=active.querySelector('strong').textContent;
  $('.mobileSummary p').textContent=active.querySelector('strong + span').textContent;
  steps.forEach(b=>b.setAttribute('aria-label',b.querySelector('strong').textContent));
}
function render(){
  const {page,site,linked}=flow, data=current();
  const resultLabel=site?'Website report'+(data.issue?' + GitHub issue':''):data.issue?'GitHub issue':data.status==='excluded'?'Scope check':'Manual review';
  const stage=['Linde Keramik',site?'Website profile':'Repository profile',flow.revision?'Hypothetical revision':'Historical replay',resultLabel][page];
  const next=[site?'Scan website':'Connect repository','Save feedback',flow.revision?'Recheck answer':'Replay the change','Start again'][page];
  steps.forEach((b,i)=>{
    if(i===page)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
    b.disabled=i>page;
  });
  syncStepText();
  $('#hitLabel').textContent=site?'Page element':'Code location';
  $('#hitValue').textContent=site?'Help & returns':'orders.tsx:86';
  $('#circuit').setAttribute('aria-label','Example replay. Section 13a FAGG points to '+(site?'the Help and returns section.':'line 86 of orders.tsx.'));
  $('#journey').dataset.stage=String(page);
  view.innerHTML='<div class="stepTag">0'+(page+1)+' / 04 &nbsp; '+stage+'</div>'+[first,second,third,fourth][page]()+
    '<div class="nextline">'+(page?'<button class="minor" data-do="back">'+icon('arrow')+' '+(page===3?'Edit answer':'Back')+'</button>':'')+
    '<button class="btn primary" data-do="next">'+next+icon(page===3?'restart':page===2?'play':'arrow')+'</button></div>';
  updateNext();
  $('#activity').textContent='Step '+(page+1)+' of 4. '+stage+'. '+view.querySelector('h3').textContent;
}
function updateNext(){
  const field=view.querySelector('select');
  if(field)view.querySelector('[data-do="next"]').disabled=!field.value;
}
function toEntry(){
  const target=$('#demoEntry');
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'start'});
}
function move(a,focus){
  const next=Engine.step(flow,a);
  if(flow===next)return current();
  flow=next;
  render();
  notifyAgent(a.type);
  if(focus){
    $(focus)?.focus({preventScroll:true});
  }else if(flow.page===0)toEntry();
  else{
    view.focus({preventScroll:true});
    const desk=$('#desk'),rect=desk.getBoundingClientRect();
    const available=innerHeight-$('.mast').offsetHeight-38;
    if(rect.top<$('.mast').offsetHeight+10||rect.bottom>innerHeight-10)desk.scrollIntoView({block:rect.height>available?'start':'center'});
  }
  return current();
}
steps.forEach((b,i)=>b.onclick=()=>{if(i<flow.page)move({type:'back',value:i})});
view.onclick=e=>{
  const button=e.target.closest('button[data-do]');
  if(!button||button.disabled)return;
  const action=button.dataset.do;
  if(action==='repo'||action==='site')move({type:'source',value:action==='repo'?'repo':'web'},'[data-do="'+action+'"]');
  else if(action==='back')move({type:'back',value:flow.page-1});
  else if(action==='file')downloadData('law.lock',Engine.yaml(flow),'text/plain');
  else if(action==='brief')exportBrief(current());
  else if(action==='review')reviewBrief();
  else if(action==='recheck')move({type:'recheck'});
  else if(action==='next')move({type:['scan','feedback','replay','reset'][flow.page],value:view.querySelector('select')?.value});
};
view.onchange=e=>{
  if(e.target.matches('select'))updateNext();
  if(e.target.id==='linked')move({type:'link',value:e.target.checked},'#linked');
};
$('#reset').onclick=()=>move({type:'reset'});
function beginWalk(e){
  e.preventDefault();if(cinema.open)cinema.close();
  menu(false);
  if(location.hash!=='#walk'){try{history.pushState(null,'','#walk')}catch{}}
  if(e.currentTarget.id==='start')move({type:'reset'});
  else if(flow.page===0)toEntry();
  else{view.focus({preventScroll:true});$('#desk').scrollIntoView({block:'start'})}
}
$$('#start,#toDemo,.landscape,.skip,#links a[href="#walk"]').forEach(el=>el.onclick=beginWalk);
render();

// Independent checkout example. No network request or GitHub mutation.
const switches=$$('#conditions input');
function checkoutData(){return Engine.checkout(switches.map(el=>el.checked))}
function showPatch(){
  const data=checkoutData(), {exact,located,passed}=data.checks;
  const reasons=[];
  if(!exact)reasons.push('A reviewer needs to choose the wording.');
  if(!located)reasons.push('Confirm the exact location of the order button.');
  if(!passed)reasons.push('Resolve the failing tests.');
  $('.patchHead code').textContent=data.issue.location+(located?'':' · unverified');
  $('#patchBody').innerHTML=(data.pullRequest?
    '<h3>'+icon('pr')+' Pull request #25 proposed</h3><div class="diff"><span>− <span lang="de">Weiter</span></span><span class="added">+ <span lang="de">zahlungspflichtig bestellen</span></span></div><p>All three checks pass in this example. Issue #24 stays open for human review.</p>':
    '<h3 class="hold">'+icon('issue')+' Issue only</h3><p>'+reasons.join(' ')+' No pull request is proposed.</p>')+
    '<div class="patchMeta"><b>Issue #24</b> <span class="pill">law.lock</span><p>'+external(hrefs.button,'§ 8(2) FAGG')+' · '+external(hrefs.buttonStart,'Effective 13 June 2014')+'</p>'+
    '<p>Make payment explicit on the final order button.</p><button class="minor" id="patchBrief">'+icon('export')+' Download agent brief</button></div>';
  $('#patchBrief').onclick=()=>exportBrief(data);
}
switches.forEach(s=>s.onchange=()=>{showPatch();notifyAgent('checkout')});
showPatch();
