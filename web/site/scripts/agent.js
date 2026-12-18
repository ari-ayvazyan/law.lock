// Public browser contract v1. Trusted host code supplies the optional review provider.
// No URL parameters, remote dependencies, tokens, automatic submissions or HTML responses.
const agentListeners=new Set();
let agentProvider=null, pendingReview=null;
function downloadData(filename,value,type){
  const url=URL.createObjectURL(new Blob([value],{type:type+';charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download=filename;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),40000);
}
function exportBrief(data){
  downloadData('law.lock-'+(data.checks?'checkout':data.origin)+'-brief.json',JSON.stringify(data,null,2)+'\n','application/json');
}
function notifyAgent(action){
  if(action!=='checkout'){
    const pending=pendingReview;
    pendingReview=null;pending?.abort();
    const button=$('[data-do="review"]');
    if(button){button.hidden=!agentProvider;button.disabled=false}
    const note=$('#agentNote');
    if(note){note.hidden=true;note.replaceChildren()}
  }
  for(const listener of agentListeners){
    try{listener({action,walkthrough:current(),checkout:checkoutData()})}
    catch(err){console.error('law.lock observer failed',err)}
  }
}
async function reviewBrief(){
  if(!agentProvider||pendingReview||flow.page!==3)return;
  const controller=new AbortController(),button=$('[data-do="review"]'),note=$('#agentNote');
  pendingReview=controller;button.disabled=true;
  note.hidden=false;note.textContent='Reviewing sample data…';note.className='';
  let timer;
  try{
    const reply=await Promise.race([
      Promise.resolve(agentProvider.review(current(),{signal:controller.signal})),
      new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error('Timeout'));controller.abort()},30000)})
    ]);
    if(controller!==pendingReview)return;
    if(typeof reply?.summary!=='string'||!reply.summary.trim()||reply.summary.length>4000)throw Error('Invalid response');
    note.textContent='Agent review · '+reply.summary.trim();
  }catch{
    if(controller===pendingReview){
      note.textContent='⚠ Agent unavailable. Your example is unchanged. Retry or download the brief.';
      note.className='agentError';
    }
  }finally{
    clearTimeout(timer);
    if(controller===pendingReview){pendingReview=null;button.disabled=false}
  }
}
window.LawLockDemo=Object.freeze({
  version:1,
  read:current,
  checkout:checkoutData,
  dispatch(action){return move(action)},
  subscribe(listener){
    if(typeof listener!=='function')throw TypeError('Expected a function');
    agentListeners.add(listener);return ()=>agentListeners.delete(listener);
  },
  attach(provider){
    if(typeof provider?.review!=='function')throw TypeError('Expected review(brief, options)');
    agentProvider=provider;notifyAgent('attached');
    return ()=>{if(agentProvider===provider){agentProvider=null;notifyAgent('detached')}};
  }
});
