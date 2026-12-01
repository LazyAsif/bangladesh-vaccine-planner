/* Local HTTPS / isolated Chromium. Only synthetic profiles and fault injection. */
import assert from 'node:assert/strict';
export async function exerciseDashboard({page,rpc,until,upgrade,disconnect,rollback}){
  const upgrading=process.argv.includes('--dashboard-upgrade');
  if(!upgrading)upgrade();
  const a=await page(),run=a.run;
  const keys=['cvp-profiles-v1','vax-combined-blank-v4','vax-combined-blank-v3'];
  const source=`window.clinicalWrites=[];const interval=window.setInterval;window.setInterval=function(fn,ms,...args){if(ms===60000)window.dashboardTick=fn;return interval.call(this,fn,ms,...args)};for(const m of ['setItem','removeItem','clear']){
    const original=Storage.prototype[m];Storage.prototype[m]=function(...args){
      if(this===localStorage && (m==='clear'||${JSON.stringify(keys)}.includes(args[0])))clinicalWrites.push([m,args[0]]);
      return original.apply(this,args)
    }}`;
  await rpc('Page.enable',{},a.sessionId);await rpc('Page.addScriptToEvaluateOnNewDocument',{source},a.sessionId);
  const read=()=>run('('+JSON.stringify(keys)+').map(k=>localStorage.getItem(k))');
  const state=()=>run('document.querySelector("#dashboard-status").textContent');
  async function go(hash){
    await run('location.hash='+JSON.stringify(hash));
    const view={'#dashboard':'dashboard','#chart':'chart','#profiles':'children','#backup-panel':'backup'}[hash];
    await until(()=>run('document.body.dataset.plannerView==='+JSON.stringify(view)),hash);
  }
  const ready=()=>until(()=>run('!!document.querySelector(".dash-metrics")'),'Dashboard metrics');
  const completed=()=>run('Number(document.querySelectorAll(".dash-metrics dd")[2].textContent)');
  if(upgrading){
    await a.visit('/index.html');await until(()=>run('!!navigator.serviceWorker.controller'),'released worker');
    assert.ok((await run('caches.keys()')).includes('bd-child-vax-public-phase2-r3'));
    assert.equal(await run('!!document.getElementById("dashboard")'),false);
    await run('document.querySelector("#dob").value="2024-01-01";document.querySelector("#go").click()');
    await until(()=>run('!!JSON.parse(localStorage.getItem(CVPProfiles.key))?.activeChildId'),'released family');
    const prior=await read();upgrade();
    await run('(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()})()');
    await until(()=>run('caches.keys().then(k=>k.includes("bd-child-vax-public-phase3-r1")&&!k.includes("bd-child-vax-public-phase2-r3"))'),'upgraded worker');
    disconnect();await a.visit('/index.html');await go('#dashboard');await ready();
    assert.deepEqual(await read(),prior);assert.deepEqual(await run('clinicalWrites'),[]);
    assert.ok(await run('caches.open("bd-child-vax-public-phase3-r1").then(async c=>{const paths=(await c.keys()).map(r=>new URL(r.url).pathname);return ["/assets/dashboard.js","/assets/dashboard.css"].every(p=>paths.includes(p))})'));
    rollback();await run('(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()})()');
    await until(()=>run('caches.keys().then(k=>k.includes("bd-child-vax-public-phase2-r3")&&!k.includes("bd-child-vax-public-phase3-r1"))'),'rolled-back worker');
    await a.visit('/index.html');assert.equal(await run('!!document.getElementById("dashboard")'),false);
    assert.equal(await run('document.getElementById("profile-select").value'),JSON.parse(prior[0]).activeChildId);
    assert.deepEqual(await read(),prior);console.log('PASS direct code rollback to Phase 2 r3 with the same selected profile and all three clinical values');
    console.log('PASS released Phase 2 r3 → Phase 3 r1, first offline Dashboard launch with both assets, all clinical keys unchanged');return;
  }
  await a.visit('/index.html');await run('cvpLanguage.set("en")');
  await go('#dashboard');assert.match(await state(),/Select or add/);assert.deepEqual(await run('clinicalWrites'),[]);
  const one={name:'Demo A',dob:'2024-01-31',done:{g0:true},ov:{g1:'2026-12-05'},rotaBrand:'rotarix',actual:{},products:{fluHistory:'one'}};
  await run('localStorage.setItem(CVPBackup.keys[1],'+JSON.stringify(JSON.stringify(one))+')');
  await a.visit('/index.html');await go('#dashboard');assert.match(await state(),/migration/);assert.deepEqual(await run('clinicalWrites'),[]);
  await go('#profiles');await run('document.querySelector("#migrate-v3").click();document.querySelector("#confirm-profile").click()');
  await until(()=>run('!!localStorage.getItem(CVPProfiles.key)'),'migration');
  const A=await run('JSON.parse(localStorage.getItem(CVPProfiles.key)).activeChildId');
  await go('#dashboard');await ready();assert.equal(await completed(),1);
  const label=await state();assert.ok(label.includes('Demo A') && !label.includes(A.slice(-8)));
  await go('#chart');await run('document.querySelector("#s-g").click()');
  const before=await read();await run('clinicalWrites=[];document.querySelector("#dashboard-shortcut").focus()');
  const press=async(key,code,keyCode)=>{for(const type of ['keyDown','keyUp'])await rpc('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:keyCode},a.sessionId)};
  await press('Enter','Enter',13);
  await ready();assert.match(await state(),/Government/);assert.equal(await run('document.activeElement.id'),'dashboard-title');
  const tree=(await rpc('Accessibility.getFullAXTree',{},a.sessionId)).nodes.filter(n=>!n.ignored);
  assert.ok(tree.some(n=>n.role?.value==='heading' && n.name?.value==='Dashboard'));
  assert.ok(tree.some(n=>n.role?.value==='status'));
  assert.ok(tree.some(n=>n.role?.value==='link' && n.name?.value.startsWith('View full vaccination chart')));
  await press('Tab','Tab',9);assert.equal(await run('document.activeElement.getAttribute("href")'),'#chart');
  await run('window.realDay=CVPDashboard.dhakaDay;CVPDashboard.dhakaDay=()=>"2026-12-05";window.dashboardTick()');
  assert.equal(await run('document.querySelectorAll(".dash-metrics dd")[4].textContent'),'1');
  await run('CVPDashboard.dhakaDay=()=>"2026-12-06";window.dashboardTick()');
  assert.equal(await run('document.querySelectorAll(".dash-metrics dd")[4].textContent'),'0');
  await run('CVPDashboard.dhakaDay=window.realDay;window.dashboardTick()');
  for(const width of [320,360,390,393,412,600,767,768,1280]){
    await rpc('Emulation.setDeviceMetricsOverride',{width,height:700,mobile:width<=767,deviceScaleFactor:1},a.sessionId);
    for(const lang of ['bn','en'])for(const theme of ['dark','light']){
      await run('cvpLanguage.set('+JSON.stringify(lang)+');if(document.documentElement.dataset.theme!=='+JSON.stringify(theme)+')document.querySelector("#site-theme-button").click();document.documentElement.style.fontSize=innerWidth===320?"150%":""');
      const visual=await run(`(()=>{
        const d=document.getElementById('dashboard'), links=[...d.querySelectorAll('a')];
        return {ok:d.getBoundingClientRect().width>0 && document.documentElement.scrollWidth<=innerWidth && links.every(a=>a.getBoundingClientRect().height>=44)
          && [...d.querySelectorAll('dt,dd,h3')].every(n=>n.scrollWidth<=n.clientWidth+1),
          cap:d.querySelectorAll('.dash-timeline li').length,lang:document.documentElement.lang,theme:document.documentElement.dataset.theme}
      })()`);assert.ok(visual.ok && visual.cap===5 && visual.lang===lang && visual.theme===theme,JSON.stringify({width,visual}));
    }
  }
  await run('window.scrollTo(0,document.body.scrollHeight);window.dispatchEvent(new Event("focus"));document.dispatchEvent(new Event("visibilitychange"));document.querySelector(".dash-timeline a").click()');
  await until(()=>run('document.body.dataset.plannerView==="chart"'),'chart link');assert.deepEqual(await read(),before);assert.deepEqual(await run('clinicalWrites'),[]);
  await run('document.querySelector("#s-p").click()');await go('#dashboard');await ready();assert.match(await state(),/Optional private/);
  assert.ok(await run('document.querySelector(".dash-review").innerText.length>20'));
  await a.visit('/index.html');await go('#dashboard');assert.deepEqual(await read(),before);assert.deepEqual(await run('clinicalWrites'),[]);
  console.log('PASS no child, migration, programme selection, five-item cap and attention, zero clinical writes across navigation/reload/scroll/focus, 36 viewport/language/theme combinations and enlarged text');
  await go('#profiles');await run('document.getElementById("add-child").click();const d=document.getElementById("add-dob");d.value="2024-02-29";d.dispatchEvent(new Event("input"));document.getElementById("confirm-profile").click()');
  await until(()=>run('Object.keys(JSON.parse(localStorage.getItem(CVPProfiles.key)).profilesById).length===2'),'second child');
  const B=await run('JSON.parse(localStorage.getItem(CVPProfiles.key)).activeChildId');await go('#dashboard');await ready();assert.equal(await completed(),0);assert.ok(!(await state()).includes('Demo A'));
  for(const id of [A,B,A]){
    await go('#chart');await run('constSelect('+JSON.stringify(id)+');function constSelect(id){const s=document.getElementById("profile-select");s.value=id;s.dispatchEvent(new Event("change"))}');
    await go('#dashboard');await until(()=>run('recordPanel.dashboardContext().childId==='+JSON.stringify(id)),'selected ID');await ready();
    assert.equal(await completed(),id===A?1:0);
  }
  await go('#chart');await run('document.querySelector("#rows input[type=checkbox][data-id=g2]").click()');await go('#dashboard');await ready();assert.equal(await completed(),2);
  await go('#profiles');await run('document.querySelector("#edit-child").click();const n=document.querySelector("#nm");n.value="Unverified";n.dispatchEvent(new Event("input"))');await go('#dashboard');assert.match(await state(),/pending edit/);
  await go('#profiles');await run('document.querySelector("#cancel-edit").click()');await go('#dashboard');await ready();assert.match(await state(),/Demo A/);
  const stored=await read();
  await run('window.oldEngine=window.sched;window.sched=undefined;window.dispatchEvent(new Event("focus"))');assert.match(await state(),/schedule is unavailable/);
  await run('window.sched=window.oldEngine;window.dispatchEvent(new Event("focus"))');await ready();
  await run('window.realGet=Storage.prototype.getItem;Storage.prototype.getItem=()=>{throw Error("test")};window.dispatchEvent(new Event("focus"))');assert.match(await state(),/storage cannot be read/);
  await run('Storage.prototype.getItem=window.realGet;window.dispatchEvent(new Event("focus"))');await ready();
  const other=await page();await other.visit('/seed');
  await other.run('const k="cvp-profiles-v1",f=JSON.parse(localStorage.getItem(k));f.revision=crypto.randomUUID();localStorage.setItem(k,JSON.stringify(f))');
  await until(async()=>/have changed/.test(await state()),'stale');assert.equal(await run('!!document.querySelector(".dash-metrics")'),false);
  await other.run('delete f.profilesById[f.activeChildId];f.activeChildId=Object.keys(f.profilesById)[0];f.revision=crypto.randomUUID();localStorage.setItem(k,JSON.stringify(f))');
  await until(async()=>/no longer/.test(await state()),'deleted');
  await other.run('localStorage.setItem(k,"damaged")');await until(async()=>/validated/.test(await state()),'damaged');
  await other.run('localStorage.setItem(k,'+JSON.stringify(stored[0])+')');await a.visit('/index.html');await go('#dashboard');await ready();
  await until(()=>run('!!navigator.serviceWorker.controller'),'worker');disconnect();await a.visit('/index.html');await go('#dashboard');await ready();
  assert.equal(await completed(),2);assert.deepEqual(await read(),stored);assert.deepEqual(await run('clinicalWrites'),[]);
  assert.ok(await run('caches.open("bd-child-vax-public-phase3-r1").then(async c=>(await c.keys()).some(r=>new URL(r.url).pathname==="/assets/dashboard.js"))'));
  console.log('PASS repeated child switching and isolation, completion edit, draft, stale/deleted/damaged/unreadable/engine unavailable, offline Dashboard reopen with exact stored bytes');
}
