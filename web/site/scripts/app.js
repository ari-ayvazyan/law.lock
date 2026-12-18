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
    if(cinema.open&&err.name!=='AbortError'){msg.classList.add('playError');msg.textContent=movie.error?'The video could not be played in this browser.':'Press play to start the film.';}
  });
}
$$('.film-open').forEach(el=>el.onclick=watch);
$('#closeFilm').onclick=()=>cinema.close();
cinema.addEventListener('click',e=>{if(e.target===cinema)cinema.close()});
cinema.addEventListener('close',()=>movie.pause());
movie.onended=()=>{msg.textContent='Check your own shop in the dashboard.'};
movie.onplaying=()=>{msg.textContent=defaultMessage;msg.classList.remove('playError')};
$('#enlarge').onclick=()=>{
  const img=new Image();
  img.src=pic.src;img.alt=pic.alt;
  $('#fullPhoto').replaceChildren(img);detail.showModal();
};
detail.addEventListener('click',e=>{if(e.target===detail)detail.close()});
detail.addEventListener('close',()=>$('#fullPhoto').replaceChildren());
// Für motion.js: der Info-Kasten im Abschnitt „How it works“.
const view=$('#view');
