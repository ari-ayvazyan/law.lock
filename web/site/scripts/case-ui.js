(()=>{
 const data=PublicCase.read(),items=data.report,buttons=$$('.caseSwitch button');
 const link=(url,title)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+title+' '+icon('out')+'</a>';
 const lines='<svg class="caseTrace" viewBox="0 0 120 48" aria-hidden="true" fill="none">'+[-5,0,5].map(y=>'<path transform="translate(0 '+y+')" pathLength="1" d="M0 35H43Q47 35 50 32L66 16Q69 13 73 13H120"/>').join('')+'</svg>';
 function display(i){
   buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
   const f=items[i],quote=q=>'<q lang="de">'+q+'</q>';
   const extra=f.guide?link(f.guide,'Consumer guidance'):i===1?'<div class="caseRuleLinks">'+link(f.noticeSource,f.notice)+link(f.dateSource,'Effective date')+'</div>':'';
   const source=i===1?'<button class="minor" id="caseScopeLink">See the four pages '+icon('arrow')+'</button>':
     '<div class="verbatim">'+quote(f.quote)+(f.quote2?' · '+quote(f.quote2):'')+'</div>';
   const focus=f.quote||'Widerrufs- und Rücktrittsrecht im Fernabsatz';
   const sectionLink=data.pages.Terms+'#:~:text='+encodeURIComponent(focus).replaceAll('-','%2D');
   $('#comparison').innerHTML='<div class="faceOff"><div class="shopSide">'+link(sectionLink,i===1?'Terms · clause 8':f.where)+
     '<h3>'+f.title+'</h3><p>'+f.text+'</p>'+source+'</div>'+lines+
     '<div class="legalSide">'+link(f.source,f.norm)+'<h3>'+f.benchmark+'</h3><p>'+f.rule+'</p>'+extra+'</div></div>'+
     '<div class="caseAction"><strong><span aria-hidden="true">'+(i===1?'?':'!')+'</span>'+f.status+'</strong><p>'+f.next+'</p></div>';
   if(i===1)$('#caseScopeLink').onclick=()=>{const scope=$('.scopeCheck');scope.open=true;scope.querySelector('summary').focus();scope.scrollIntoView({block:'center'})};
 }
 $('#checkedPages').innerHTML=Object.entries(data.pages).map(([k,v])=>link(v,k)).join('');
 buttons.forEach((b,i)=>b.onclick=()=>display(i));display(0);
 $('#exportCase').onclick=()=>downloadData('law.lock-public-review-2026-12-18.json',JSON.stringify(PublicCase.read(),null,2)+'\n','application/json');
 const toggle=$('#toggleCheck'),lab=$('#textLab'),box=$('#textEvidence'),out=$('#textResult'),run=$('#runText');
 function invalidate(){
   run.disabled=!box.value.trim();out.hidden=true;out.replaceChildren();
 }
 box.oninput=invalidate;
 function clear(){box.value='';invalidate()}
 toggle.onclick=()=>{
   lab.hidden=!lab.hidden;toggle.setAttribute('aria-expanded',String(!lab.hidden));
   toggle.innerHTML=lab.hidden?'Check shop text '+icon('file'):'Close text check '+icon('x');
   if(lab.hidden){clear();toggle.focus({preventScroll:true})}
   else{box.focus({preventScroll:true});lab.scrollIntoView({block:'center'})}
 };
 $('#clearText').onclick=()=>{clear();box.focus()};
 $('#loadText').onclick=()=>{box.value=items.flatMap(f=>[f.quote,f.quote2]).filter(Boolean).join('\n');invalidate();box.focus()};
 run.onclick=()=>{
   if(!box.value.trim())return;
   const results=PublicCase.check(box.value);out.hidden=false;
   out.innerHTML='<strong>Local wording check</strong>'+
    results.map((msg,i)=>'<div><b>'+items[i].name+'</b><span>'+(msg||'No matching phrase. Check the original context.')+'</span></div>').join('')+
    '<p>This checks wording only. The dated case study stays unchanged.</p>';
   out.scrollIntoView({block:'nearest'});
 };
 window.LawLockPublicReview=PublicCase;
})();
