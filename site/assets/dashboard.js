/* Derived from the selected child's verified snapshot. No storage or network access here. */
globalThis.CVPDashboard=(()=>{
  'use strict';
  const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'});
  function dhakaDay(instant=new Date()){
    const parts=Object.fromEntries(clock.formatToParts(instant).map(p=>[p.type,p.value]));
    return parts.year+'-'+parts.month+'-'+parts.day;
  }
  function valid(day){
    if(typeof day!=='string' || !/^\d{4}-\d\d-\d\d$/.test(day))return false;
    const d=new Date(day+'T00:00:00Z');
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===day;
  }
  // Only the existing engine chooses rows, products, effective dates or restrictions.
  function engineRows(childId,record,programme,asOf){
    const birth=pd(record.dob), now=pd(asOf), order=G.concat(V);
    return sched(record,programme).map(row=>{
      const id=row.v.id,date=iso(row.d),warnings=warningDetails(row,birth,record,now);
      if(record.done?.[id]!==true && record.actual?.[id])
        warnings.push({kind:'review',en:'An actual date is recorded without a completion flag.',bn:'প্রকৃত তারিখ আছে, তবে সম্পন্ন হিসেবে চিহ্নিত নেই।'});
      if(date<record.dob)
        warnings.push({kind:'review',en:'The planned date precedes the recorded birth date.',bn:'পরিকল্পিত তারিখটি সংরক্ষিত জন্মতারিখের আগে।'});
      return {childId,id,date,programme:G.includes(row.v)?'g':'p',order:order.indexOf(row.v),
        unit:K[id]?.length>1?'visit':'item',title:{en:row.v.en[0],bn:row.v.bn[0]},warnings,source:row.source};
    });
  }
  function derive({childId,recordSnapshot,engineRows:rows,programme,asOfDhakaDate:day}){
    const unavailableState='engine';
    if(!childId || !recordSnapshot || !Array.isArray(rows) || !valid(day) || !['a','g','p'].includes(programme))return {unavailableState};
    const limit=new Date(day+'T00:00:00Z');limit.setUTCDate(limit.getUTCDate()+30);
    const end=limit.toISOString().slice(0,10);
    const metrics={completed:0,needs_review:0,past_due:0,due_today:0,upcoming:0,later:0,total:0,flagged:0,next:null};
    const seen=new Set(), dated=[],attention=[];
    for(const row of rows){
      if(row.childId!==childId)return {unavailableState};
      if(row.visible===false || (programme!=='a' && programme!==row.programme) || seen.has(row.id))continue;
      seen.add(row.id);
      const reliable=valid(row.date) && !row.warnings.some(w=>w.kind==='review');
      let status;
      if(recordSnapshot.done?.[row.id]===true)status='completed';
      else if(!reliable)status='needs_review';
      else if(row.date<day)status='past_due';
      else if(row.date===day)status='due_today';
      else status=row.date<=end?'upcoming':'later';
      const item={...row,status,reliable};
      metrics.total++;metrics[status]++;
      const significant=row.warnings.some(w=>w.kind!=='note');
      if(status==='needs_review' || significant)attention.push(item);
      if(status!=='needs_review' && significant && valid(row.date))metrics.flagged++;
      if(reliable && status!=='completed')dated.push(item);
    }
    if(!metrics.total)return {unavailableState};
    // Civil-date order is also past due → today → upcoming → later.
    dated.sort((a,b)=>a.date.localeCompare(b.date)||a.order-b.order||a.id.localeCompare(b.id));
    metrics.next=dated.find(r=>r.date>=day) || null;
    return {metrics,timeline:dated.slice(0,5),attention,unavailableState:null};
  }
  return {dhakaDay,engineRows,derive};
})();

function startDashboard(context,programme,language){
  'use strict';
  const api=CVPDashboard, content=document.getElementById('dashboard-content'), status=document.getElementById('dashboard-status');
  let timer=null, key='',lastDay='';
  const words={
    a:['Combined','সব একসঙ্গে'],g:['Government EPI','সরকারি ইপিআই'],p:['Optional private','ঐচ্ছিক বেসরকারি'],
    upcoming:['Upcoming · next 30 days','আসন্ন · পরবর্তী ৩০ দিন'],past_due:['Past due','পরিকল্পিত দিন পেরিয়েছে'],
    completed:['Completed','সম্পন্ন'],due_today:['Due today','পরিকল্পিত দিন আজ'],later:['Later','পরবর্তী সময়ে'],
    needs_review:['Needs review','যাচাই প্রয়োজন'],next:['Next planned','পরবর্তী পরিকল্পিত তারিখ'],
    none:['No reliable date ahead','সামনে নির্ভরযোগ্য তারিখ নেই'],timeline:['Upcoming vaccination timeline','আসন্ন টিকার সময়রেখা'],
    attention:['Items to review','যেসব রেকর্ড যাচাই করবেন'],flagged:['Other dated items with warnings','সতর্কতাসহ অন্য তারিখযুক্ত রেকর্ড'],
    visit:['Grouped visit','একসঙ্গে কয়েকটি টিকার ভিজিট'],item:['Schedule item','সময়সূচির রেকর্ড'],
    chart:['View full vaccination chart','সম্পূর্ণ টিকার চার্ট দেখুন'],children:['My Children','আমার শিশুরা'],backup:['Backup & restore','ব্যাকআপ ও পুনরুদ্ধার'],
    empty:['Select or add a child to see their plan.','পরিকল্পনা দেখতে শিশু নির্বাচন বা যোগ করুন।'],
    migration:['Legacy records need review. Preview and confirm migration in My Children.','পুরোনো রেকর্ড যাচাই প্রয়োজন। আমার শিশুরা থেকে প্রিভিউ দেখে স্থানান্তর নিশ্চিত করুন।'],
    damaged:['The saved family could not be validated. Review recovery options.','সংরক্ষিত পরিবার যাচাই করা যায়নি। পুনরুদ্ধারের বিকল্প দেখুন।'],
    damagedLegacy:['The legacy records could not be validated. Review the original copies in My Children.','পুরোনো রেকর্ড যাচাই করা যায়নি। আমার শিশুরা থেকে মূল কপিগুলো দেখুন।'],
    unreadable:['Browser storage cannot be read. Check access to your saved records.','ব্রাউজার স্টোরেজ পড়া যাচ্ছে না। সংরক্ষিত রেকর্ডে প্রবেশাধিকার যাচাই করুন।'],
    stale:['Saved records have changed. Reload the saved family before reviewing this plan.','সংরক্ষিত রেকর্ড বদলেছে। পরিকল্পনা দেখতে সংরক্ষিত পরিবার আবার লোড করুন।'],
    deleted:['The previously selected child is no longer in the saved family. Reload the family to select a child.','আগের নির্বাচিত শিশু সংরক্ষিত পরিবারে নেই। পরিবার পুনরায় লোড করে শিশু বেছে নিন।'],
    engine:['The schedule is unavailable. Open the chart to review the record.','সময়সূচি পাওয়া যাচ্ছে না। রেকর্ড যাচাই করতে চার্ট খুলুন।'],
    draft:['Finish or cancel the pending edit or preview before viewing the saved plan.','সংরক্ষিত পরিকল্পনা দেখতে অসম্পূর্ণ সম্পাদনা বা প্রিভিউ শেষ করুন অথবা বাতিল করুন।'],
    loading:['Verifying the saved plan…','সংরক্ষিত পরিকল্পনা যাচাই চলছে…'],
    all:['All items visible in this plan are marked completed.','এই পরিকল্পনার দৃশ্যমান সব রেকর্ড সম্পন্ন হিসেবে চিহ্নিত।'],
    noDates:['No reliable outstanding dates to show. See the review list.','দেখানোর মতো নির্ভরযোগ্য বাকি তারিখ নেই। যাচাইয়ের তালিকা দেখুন।'],
    noUpcoming:['No items planned from tomorrow through day 30.','আগামীকাল থেকে ৩০ দিনের মধ্যে কোনো রেকর্ড পরিকল্পিত নেই।'],
    onlyLater:['The next planned item is beyond 30 days.','পরবর্তী পরিকল্পিত রেকর্ড ৩০ দিনের পরে।'],
    missing:['The effective planned date needs verification.','কার্যকর পরিকল্পিত তারিখ যাচাই প্রয়োজন।'],
    guide:['Counts refer to visible schedule items. A grouped EPI visit counts once. Dates are plans, not booked appointments.','গণনায় দৃশ্যমান সময়সূচির রেকর্ড ধরা হয়। একসঙ্গে কয়েকটি ইপিআই টিকার ভিজিট একবার গণনা হয়। এগুলো পরিকল্পিত তারিখ, বুক করা অ্যাপয়েন্টমেন্ট নয়।'],
    safety:['Past due means the recorded plan date has passed. Check product choices, warnings and timing with the EPI card and vaccination provider.','পরিকল্পিত দিন পেরোনো মানে রেকর্ডের তারিখ অতিক্রান্ত। ইপিআই কার্ড ও টিকাদানকারীর সঙ্গে পণ্য, সতর্কতা ও সময় মিলিয়ে নিন।'],
    asOf:['Device date in Bangladesh','ডিভাইস অনুযায়ী বাংলাদেশের তারিখ']
  };
  const word=k=>words[k][language()==='en'?0:1];
  const formats={en:new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeZone:'UTC'}),bn:new Intl.DateTimeFormat('bn-BD',{dateStyle:'medium',timeZone:'UTC'})};
  const date=d=>formats[language()].format(new Date(d+'T00:00:00Z'));
  function node(parent,tag,value,cls){
    const n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;parent.append(n);return n;
  }
  const symbols={upcoming:'↗',past_due:'◷',completed:'✓',next:'→',due_today:'●',needs_review:'!',later:'→'};
  function statusIcon(label,field){const icon=document.createElement('span');icon.ariaHidden='true';icon.textContent=symbols[field]+' ';label.prepend(icon)}
  function link(parent,text,hash){const a=node(parent,'a',word(text));a.href=hash;return a}
  function links(parent,state){
    const n=node(parent,'nav',undefined,'dash-links');n.setAttribute('aria-label',language()==='en'?'Dashboard actions':'ড্যাশবোর্ডের কাজ');
    link(n,'chart','#chart');link(n,'children','#profiles');
    if(['damaged','unreadable','deleted','stale','draft'].includes(state))link(n,'backup','#backup-panel');
  }
  function paint(c,model,day,prog){
    const output=document.createDocumentFragment(),state=model?.unavailableState || (c.state!=='ready'?c.state:null);
    if(state){status.textContent=word(state);links(output,state)}
    else{
      const {metrics:m,timeline,attention}=model;
      const number=n=>n.toLocaleString(language()==='en'?'en-GB':'bn-BD');
      status.textContent=c.label+' · '+word(prog);
      node(output,'p',word('asOf')+' · '+date(day),'dash-asof');
      const cards=node(output,'dl',undefined,'dash-metrics');
      for(const field of ['upcoming','past_due','completed','next','due_today','needs_review']){
        const card=node(cards,'div');statusIcon(node(card,'dt',word(field)),field);
        node(card,'dd',field==='next'?(m.next?(m.next.status==='due_today'?word('due_today')+' · ':'')+date(m.next.date):word('none')):number(m[field]));
      }
      node(output,'p',word('guide'));
      node(output,'h2',word('timeline'));
      if(!timeline.length)node(output,'p',word(m.completed===m.total?'all':'noDates'));
      else if(!m.upcoming)node(output,'p',word(m.later && !m.past_due && !m.due_today?'onlyLater':'noUpcoming'));
      if(timeline.length){
        const ol=node(output,'ol',undefined,'dash-timeline');
        for(const r of timeline){
          const li=node(ol,'li');node(li,'h3',r.title[language()]);node(li,'p',date(r.date)+' · '+word(r.status),'dash-date');
          node(li,'p',word(r.programme)+' · '+word(r.unit));
          for(const w of r.warnings)node(li,'p',w[language()],'dash-note');
          const chart=link(li,'chart','#chart');
          chart.setAttribute('aria-label',word('chart')+' · '+r.title[language()]);
          chart.addEventListener('click',e=>{
            if(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)return;
            requestAnimationFrame(()=>{
              if(location.hash!=='#chart' || context().childId!==c.childId || programme()!==prog)return;
              const input=Array.from(document.querySelectorAll('#rows input[type=checkbox]')).find(n=>n.dataset.id===r.id);
              const row=input?.closest('tr');
              const target=[row?.querySelector('.cvp-card-toggle'),row?.querySelector('.dbtn')].find(n=>n?.getClientRects().length);
              target?.focus();
            });
          });
        }
      }
      node(output,'h2',word('attention'));node(output,'p',word('needs_review')+' · '+number(m.needs_review)+'   |   '+word('flagged')+' · '+number(m.flagged));
      if(attention.length){
        const ul=node(output,'ul',undefined,'dash-review');
        for(const r of attention){
          const li=node(ul,'li');node(li,'strong',r.title[language()]+' · '+word(r.status));
          if(!r.warnings.length)node(li,'p',word('missing'));
          for(const w of r.warnings)node(li,'p',w[language()]);
        }
      }
      node(output,'p',word('safety'));links(output);
    }
    content.replaceChildren(output);
  }
  function refresh(){
    if(location.hash!=='#dashboard'){
      clearInterval(timer);timer=null;key='';content.replaceChildren();status.textContent='';return;
    }
    if(!document.hidden && !timer)timer=setInterval(()=>{if(api.dhakaDay()!==lastDay)refresh()},60000);
    if(document.hidden){clearInterval(timer);timer=null}
    const day=api.dhakaDay(), prog=programme();lastDay=day;
    let c,model;
    try{
      c=context();
      if(c.state==='ready')model=api.derive({...c,engineRows:api.engineRows(c.childId,c.recordSnapshot,prog,day),programme:prog,asOfDhakaDate:day});
    }catch{c={state:'engine'}}
    const signature=JSON.stringify([language(),day,prog,c.state,c.childId,c.label,model]);
    if(key===signature)return;
    content.replaceChildren();status.textContent='';paint(c,model,day,prog);key=signature;
  }
  window.addEventListener('focus',refresh);window.addEventListener('pageshow',refresh);
  document.addEventListener('visibilitychange',refresh);
  return {refresh};
}
