// Pure, deterministic state machine shared by the walkthrough, exports and offline tests.
const LawLockEngine = (() => {
  const root='https://ris.bka.gv.at/Dokumente/';
  const provision=id=>root+'Bundesnormen/'+id+'/'+id+'.html';
  const urls={buttonStart:'https://www.ris.bka.gv.at/Dokumente/Bundesnormen/NOR40162334/NOR40162334.pdf',rule:provision('NOR40279256'), effective:provision('NOR40279262'), button:provision('NOR40279254'),
    gazette:root+'BgblAuth/BGBLA_2026_I_59/BGBLA_2026_I_59.html'};
  const repo='linde/keramik-shop', web='https://lindekeramik.example', code='src/account/orders.tsx:86';
  const section='§ 13a FAGG', date='2026-10-01', replay='BGBl. I No. 59/2026';
  const expected='Keep online withdrawal clearly visible and accessible throughout the withdrawal period. Let customers enter or confirm their details, submit their decision and promptly receive a dated receipt they can keep.';
  const locationWeb={page:'/hilfe',element:'Help & returns',control:'Online withdrawal'};
  const options={
    license:{yes:'Yes, on file',no:'No',later:'I’m not sure'},
    eligibility:{yes:'Yes, this order qualifies',no:'No, this order is exempt',unknown:'I’m not sure'},
    withdrawal:{account:'In the customer account',elsewhere:'Elsewhere in the shop',absent:'Nowhere in the shop',unknown:'I’m not sure'}
  };
  const labels={yes:'vorhanden',no:'nicht vorhanden',later:'unklar',account:'Kundenkonto',elsewhere:'andere Stelle',absent:'nirgends',unknown:'unklar'};
  const check=s=>s.site?'withdrawal':'eligibility';
  const initial=(site=false)=>({page:0,site,license:null,answer:null,linked:false,played:false,
    revision:0,stale:null,issueState:null});
  const valid=(type,value)=>typeof value==='string'&&Object.hasOwn(options[type],value);
  const outcome=s=>s.page!==3?'pending':(!s.site&&s.answer==='no')?'excluded':
    (s.site?s.answer==='absent':s.answer==='yes')?'confirmed':'uncertain';
  const hasIssue=s=>outcome(s)==='confirmed'&&(!s.site||s.linked);
  function step(s,a){
    // No action accepts arbitrary page indices for forward navigation.
    if(!a||typeof a!=='object')throw Error('Missing action');
    const v=a.value;
    switch(a.type){
      case 'reset':return initial();
      case 'source':
        if(s.page===0&&['repo','web'].includes(v))return (v==='web')===s.site?s:initial(v==='web');
        break;
      case 'scan':if(s.page===0)return {...s,page:1};break;
      case 'feedback':
        if(s.page===1&&valid('license',v))return {...s,page:2,license:v};
        break;
      case 'replay':
        if(s.page===2&&s.license&&valid(check(s),v)){
          const next={...s,page:3,answer:v,played:true,stale:null};
          return {...next,issueState:hasIssue(next)?'open':s.issueState?'review_required':null};
        }
        break;
      case 'link':
        if(s.page===3&&s.site&&typeof v==='boolean'){
          const next={...s,linked:v};
          return {...next,issueState:hasIssue(next)?'open':s.issueState?'review_required':null};
        }
        break;
      case 'recheck':
        if(s.page===3)return {...s,page:2,revision:s.revision+1,stale:s.answer,answer:null,issueState:s.issueState?'review_required':null};
        break;
      case 'back':
        if(Number.isInteger(v)&&v>=0&&v<s.page)return {...s,page:v};
        break;
    }
    throw Error('Action unavailable at this step or missing answer');
  }
  function lock(s){
    if(!s.page&&!s.played&&!s.license)return null;
    const target=s.site?{seite:'/checkout',element:'Order button'}:{code:'src/checkout.tsx'};
    const gesetze=[{norm:'§ 8 FAGG',fassung:'2026-09-27',...target,quelle:'rismax'},{norm:'Art. 13 DSGVO',quelle:'rismax'}];
    const feedback=[];
    if(s.license)feedback.push({thema:'Gewerbeberechtigung',antwort:labels[s.license]});
    if(s.played){
      gesetze.push({norm:section,fassung:date,...(s.site?{seite:locationWeb.page,element:locationWeb.element}:{code}),quelle:'rismax'});
      if(s.answer)feedback.push({thema:s.site?'Widerrufsfunktion':'Rücktrittsrecht',antwort:s.site?labels[s.answer]:
        ({yes:'ja',no:'nein',unknown:'unklar'})[s.answer],fassung:date});
    }
    return {profil:['webshop','verbraucher','oesterreich'],gesetze,feedback};
  }
  function yaml(s){
    const f=lock(s);
    if(!f)return null;
    const rows=['# law.lock · sample only'+(s.revision?' · hypothetical recheck '+s.revision+' (original law shown)':''),
      'profil: ['+f.profil.join(', ')+']'];
    for(const key of ['gesetze','feedback']){
      rows.push(key+':'+(f[key].length?'':' []'));
      for(const row of f[key])Object.entries(row).forEach(([k,v],i)=>rows.push((i?'    ':'  - ')+k+': '+(k==='fassung'?JSON.stringify(v):v)));
    }
    return rows.join('\n')+'\n';
  }
  function envelope(){
    return {schema:'law.lock/brief/v1',mode:'simulation',project:'Linde Keramik',jurisdiction:'AT',
      permissions:{autoMerge:false,write:false,legalAdvice:false},sourceProvider:'RISmax'};
  }
  function snapshot(s){
    const status=outcome(s), done=s.page===3, confirmed=status==='confirmed';
    const rule={provision:section,effectiveFrom:date,source:urls.rule,applicabilitySource:urls.effective};
    const issue=hasIssue(s)?{number:23,title:'Online withdrawal is missing',...rule,repository:repo,location:code,locationVerified:true,expected,labels:['law.lock']}:null;
    const report=done&&s.site?{status,...rule,url:web+locationWeb.page,...locationWeb,expected:confirmed?expected:null}:null;
    const result={...envelope(),step:s.page+1,origin:s.site?'web':'repo',input:s.site?web:repo,
      repository:s.site&&!s.linked?null:repo,profileStore:s.site?'hosted':'repository',profile:lock(s),file:yaml(s),
      feedback:{license:s.license,topic:check(s),answer:s.answer,staleAnswer:s.stale},
      replay:s.played?{gazette:replay,url:urls.gazette,...rule,hypotheticalRechecks:s.revision}:null,
      status,report,issue,previousIssue:s.issueState&&!issue?{number:23,status:s.issueState}:null,pullRequest:null,
      next:!done?'Finish the walkthrough.':status==='excluded'?'No action for this order.':
        status==='uncertain'?'Ask a human to confirm the missing facts before proposing a change.':
        issue?'Review the implementation and outline tests. A human must approve changes.':'Review the website report with the shop owner.'};
    if(result.previousIssue?.status==='review_required')result.next='Review existing issue #23. '+(status==='excluded'?'This order is exempt. Do not propose a new issue.':result.next);
    return JSON.parse(JSON.stringify(result));
  }
  function checkout(flags){
    if(!Array.isArray(flags)||flags.length!==3||![...flags].every(v=>typeof v==='boolean'))throw Error('Expected three checks');
    const [exact,located,passed]=flags;
    const issue={number:24,title:'The order button does not make payment clear',provision:'§ 8(2) FAGG',
      effectiveFrom:'2014-06-13',sectionVersion:'2026-09-27',source:urls.button,applicabilitySource:urls.buttonStart,
      repository:repo,location:'src/checkout.tsx:121',locationVerified:located,
      expected:'Make the obligation to pay explicit on the final order button.',labels:['law.lock']};
    return {...envelope(),origin:'repo',input:repo,issue,checks:{exact,located,passed},
      next:!located?'Verify the candidate location before editing.':!exact?'Ask a reviewer to choose clear wording.':!passed?'Resolve failing tests before proposing a change.':'Review the sample pull request. Never merge automatically.',
      pullRequest:exact&&located&&passed?{number:25,from:'Weiter',to:'zahlungspflichtig bestellen',state:'awaiting_review',merged:false}:null};
  }
  return Object.freeze({initial,step,lock,yaml,snapshot,checkout,check,options,urls,repo,web,locationWeb,expected});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=LawLockEngine;
