window.__audit=function(){
  function parse(c){
    if(!c||c==="transparent") return [0,0,0,0];
    var m=c.match(/^rgba?\(([^)]+)\)/);
    if(m){var p=m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat); return [p[0],p[1],p[2],p.length>3?p[3]:1]}
    m=c.match(/^color\(srgb\s+([^)]+)\)/);
    if(m){var q=m[1].split(/[\s\/]+/).filter(Boolean).map(parseFloat); return [q[0]*255,q[1]*255,q[2]*255,q.length>3?q[3]:1]}
    return null;
  }
  function over(top,bot){var a=top[3]+bot[3]*(1-top[3]); if(!a) return [0,0,0,0]; return [0,1,2].map(function(i){return (top[i]*top[3]+bot[i]*bot[3]*(1-top[3]))/a}).concat([a])}
  function lum(c){return [c[0],c[1],c[2]].map(function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)}).reduce(function(s,v,i){return s+v*[.2126,.7152,.0722][i]},0)}
  function ratio(a,b){var x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
  var pageBg=parse(getComputedStyle(document.body).backgroundColor);
  var res=[], seen=new Set(), skipped=0;
  var w=document.createTreeWalker(document.getElementById("app"),NodeFilter.SHOW_TEXT);
  var n;
  while((n=w.nextNode())){
    if(!n.nodeValue.trim()) continue;
    var el=n.parentElement; if(!el||seen.has(el)) continue; seen.add(el);
    if(el.closest("[hidden],[aria-hidden=true],script,style,.sr,option,select,.pill-tab[aria-current]")) continue;
    if(el.closest("button[disabled]")) continue;
    var cs=getComputedStyle(el);
    if(cs.visibility==="hidden"||cs.display==="none") continue;
    var r=el.getBoundingClientRect(); if(r.width<2||r.height<2) continue;
    if(r.right<0||r.left>innerWidth) continue;
    if(parseFloat(cs.fontSize)<1) continue;
    var fg=parse(cs.color); if(!fg) continue;
    // walk up for background + opacity
    var layers=[], op=1, e=el, img=false;
    while(e&&e.nodeType===1){
      var s=getComputedStyle(e);
      op*=parseFloat(s.opacity);
      if(s.backgroundImage&&s.backgroundImage!=="none"&&!/url\(/.test(s.backgroundImage)){img=true}
      var bg=parse(s.backgroundColor);
      if(bg&&bg[3]>0){layers.push(bg); if(bg[3]>=.999) break}
      e=e.parentElement;
    }
    if(op<0.05){skipped++;continue}
    var base=pageBg; for(var i=layers.length-1;i>=0;i--) base=over(layers[i],base);
    var f=[fg[0],fg[1],fg[2],fg[3]*op];
    var fc=over(f,base);
    var cr=ratio(fc,base);
    var fs=parseFloat(cs.fontSize), fw=parseInt(cs.fontWeight,10)||400;
    var large=fs>=24||(fs>=18.66&&fw>=700);
    var need=large?3:4.5;
    if(cr<need-0.005) res.push({t:n.nodeValue.trim().slice(0,28),cr:+cr.toFixed(2),need:need,fs:fs,fg:cs.color,op:+op.toFixed(2),bg:"rgb("+base.slice(0,3).map(Math.round).join(",")+")",img:img,cls:(el.className&&el.className.baseVal===undefined?el.className:"")+" < "+(el.parentElement&&typeof el.parentElement.className==="string"?el.parentElement.className:"")});
  }
  return res;
};
window.__act=function(a,arg,p){var b=document.createElement('button');b.setAttribute('data-act',a);if(arg!=null)b.setAttribute('data-arg',arg);if(p)b.setAttribute('data-p',p);b.style.display='none';document.getElementById('app').appendChild(b);b.click();b.remove()};
window.__noanim=function(){if(document.getElementById('noanim'))return;var st=document.createElement('style');st.id='noanim';st.textContent='*,*::before,*::after{animation:none!important;transition:none!important}';document.head.appendChild(st)};
window.__sweep=async function(theme){
  __noanim(); document.startViewTransition=undefined;
  document.documentElement.setAttribute('data-theme',theme);
  var wait=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
  var plan={teacher:[["dash"],["courses"],["course","org"],["course","eq"],["students"],["live"],["exams"],["examNew"],["examRes","e1"],["money"],["codes"],["inbox"],["attend"],["settings"]],
    student:[["shome"],["scourses"],["scourse","ana"],["checkout","ana"],["sexams"],["shw"],["rank"],["wallet"],["smsg"],["player"]],
    parent:[["phome"],["ppay"],["pmsg"],["pnotif"]]};
  var out={};
  __act('logout'); await wait(300);
  var lg=__audit(); if(lg.length) out["login"]=lg;
  for(var role in plan){
    __act('login',role); await wait(400);
    for(var i=0;i<plan[role].length;i++){
      var r=plan[role][i]; __act('go',r[0],r[1]); await wait(650);
      var f=__audit(); if(f.length) out[role+":"+r.join("/")]=f;
    }
    __act('logout'); await wait(300);
  }
  return out;
};

window.AUDIT=async(role)=>{const W=ms=>new Promise(r=>setTimeout(r,ms));const R={errs:[],pages:[]};window.addEventListener('error',e=>R.errs.push(e.message));
const check=name=>{const w=document.documentElement.clientWidth;if(document.documentElement.scrollWidth>w+1)R.pages.push({name,ovf:true})};
check('login');const b=document.querySelector(`[data-act=login][data-arg=${role}],[data-role=${role}],[data-login=${role}]`)||[...document.querySelectorAll('button')].find(x=>x.textContent.includes(role==='teacher'?'مدرس':role==='student'?'طالب':'ولي'));if(!b)return 'no login';b.click();await W(2000);check('home');
const navs=[...document.querySelectorAll('nav button, nav a, #bottom button, .tabbar button, .bottom-nav button, aside button, [data-nav]')].filter(b=>b.getBoundingClientRect().width&&b.textContent.trim());
const seen=new Set();for(const n of navs){const t=n.textContent.trim().slice(0,14);if(seen.has(t)||/\+|خروج/.test(t))continue;seen.add(t);try{n.click();await W(1000);check(t)}catch(e){R.errs.push(t+':'+e.message)}}
R.visited=[...seen];return JSON.stringify(R)};
