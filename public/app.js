const $ = (id) => document.getElementById(id);
const now = new Date();
let viewYear = now.getFullYear(), viewMonth = now.getMonth(), quotes = [], selectedDate = localDate(now), isAdmin = false;
function localDate(d){const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,"0"),day=String(d.getDate()).padStart(2,"0");return `${y}-${m}-${day}`;}
function escapeHtml(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function dateLabel(v){const [y,m,d]=v.split("-").map(Number);return `${y}년 ${m}월 ${d}일`;}
async function api(path,options={}){const r=await fetch(path,{cache:"no-store",credentials:"same-origin",headers:{"content-type":"application/json",...(options.headers||{})},...options});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"요청을 처리하지 못했습니다.");return d;}
async function loadQuotes(){try{const d=await api("/api/quotes");quotes=d.quotes||[];renderAll();}catch(e){$("archiveList").innerHTML='<div class="archive-empty">기록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</div>';}}
function renderAll(){renderCalendar();renderFeatured();renderSelected();renderArchive();}
function renderFeatured(){
  $("todayLabel").textContent=dateLabel(localDate(now));
  const today=quotes.filter(q=>q.quote_date===localDate(now));
  const q=today.find(x=>x.is_featured)||today[0]||quotes.find(x=>x.is_featured);
  $("featuredContent").innerHTML=q?`<div class="quote-mark">“</div><p class="featured-quote">${escapeHtml(q.content)}</p><div class="featured-author">${q.author?"— "+escapeHtml(q.author):""}</div>`:'<div class="empty-feature"><span>“</span><p>오늘의 문장을 기다리고 있어요.</p><small>첫 번째 기록을 남겨보세요.</small></div>';
}
function renderCalendar(){
  const first=new Date(viewYear,viewMonth,1),start=new Date(viewYear,viewMonth,1-first.getDay()),dates=new Set(quotes.map(q=>q.quote_date)),today=localDate(now);
  $("monthTitle").textContent=`${viewYear}년 ${viewMonth+1}월`;let h="";
  for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);const k=localDate(d),inside=d.getMonth()===viewMonth,has=dates.has(k),cls=["day",!inside?"muted":"",k===today?"today":"",has?"has-entry":"",k===selectedDate?"selected":""].filter(Boolean).join(" ");h+=`<button class="${cls}" data-date="${k}" ${!inside?"disabled":""}><span class="day-number">${d.getDate()}</span>${has?'<i class="day-dot"></i>':""}</button>`;}
  $("calendarGrid").innerHTML=h;
  $("calendarGrid").querySelectorAll(".day:not(.muted)").forEach(b=>b.addEventListener("click",()=>{selectedDate=b.dataset.date;renderCalendar();renderSelected();}));
  $("monthCount").textContent=`이번 달 ${quotes.filter(q=>q.quote_date.startsWith(`${viewYear}-${String(viewMonth+1).padStart(2,"0")}`)).length}개의 기록`;
}
function renderSelected(){
  const entries=quotes.filter(q=>q.quote_date===selectedDate);
  if(!entries.length){$("selectedEntry").innerHTML=`<div class="selected-placeholder">${dateLabel(selectedDate)}에는 아직 기록이 없습니다.</div>`;return;}
  $("selectedEntry").innerHTML=entries.map(q=>`<div class="entry-detail"><div class="entry-date">${dateLabel(q.quote_date)}</div><div class="entry-text">“${escapeHtml(q.content)}”</div><div class="entry-by">${q.author?"— "+escapeHtml(q.author):""}</div>${q.reflection?`<div class="entry-reflection">${escapeHtml(q.reflection)}</div>`:""}${isAdmin?`<div class="entry-admin-action"><button class="text-button delete-entry" data-id="${q.id}">이 기록 삭제</button></div>`:""}</div>`).join("");
  if(isAdmin)$("selectedEntry").querySelectorAll(".delete-entry").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("이 기록을 삭제할까요?"))return;try{await api(`/api/quotes/${b.dataset.id}`,{method:"DELETE"});await loadQuotes();}catch(e){alert(e.message);}}));
}
function renderArchive(){
  const term=$("searchInput").value.trim().toLowerCase(),sort=$("sortSelect").value;
  const list=quotes.filter(q=>(q.content+" "+q.author+" "+q.reflection).toLowerCase().includes(term)).sort((a,b)=>sort==="new"?(b.quote_date.localeCompare(a.quote_date)||b.id-a.id):(a.quote_date.localeCompare(b.quote_date)||a.id-b.id));
  $("totalCount").innerHTML=`${quotes.length} <small>개 기록</small>`;
  $("archiveList").innerHTML=list.length?list.map(q=>`<article class="archive-item"><div class="archive-date">${q.quote_date.replaceAll("-",".")}<br>${q.is_featured?"✳ 오늘의 문장":""}</div><div class="archive-quote">${escapeHtml(q.content)}</div><div class="archive-author">${q.author?"— "+escapeHtml(q.author):""}</div></article>`).join(""):'<div class="archive-empty">검색 결과가 없거나 아직 기록된 문장이 없습니다.</div>';
}
$("prevMonth").addEventListener("click",()=>{viewMonth--;if(viewMonth<0){viewMonth=11;viewYear--;}renderCalendar();});
$("nextMonth").addEventListener("click",()=>{viewMonth++;if(viewMonth>11){viewMonth=0;viewYear++;}renderCalendar();});
$("searchInput").addEventListener("input",renderArchive);$("sortSelect").addEventListener("change",renderArchive);
$("publicDate").value=localDate(now);
$("publicQuoteForm").addEventListener("submit",async e=>{
  e.preventDefault();const btn=$("publicSaveButton"),msg=$("publicFormMessage");
  const body={quote_date:$("publicDate").value,content:$("publicContent").value,author:$("publicAuthor").value,reflection:$("publicReflection").value,website:$("publicWebsite").value};
  btn.disabled=true;msg.textContent="저장하고 있어요...";msg.classList.remove("error");
  try{await api("/api/quotes",{method:"POST",body:JSON.stringify(body)});$("publicContent").value="";$("publicAuthor").value="";$("publicReflection").value="";$("publicWebsite").value="";selectedDate=body.quote_date;viewYear=+body.quote_date.slice(0,4);viewMonth=+body.quote_date.slice(5,7)-1;await loadQuotes();msg.textContent="소중한 문장이 기록되었습니다. 고맙습니다.";$("calendar").scrollIntoView({behavior:"smooth",block:"start"});}
  catch(err){msg.textContent=err.message;msg.classList.add("error");}finally{btn.disabled=false;}
});
const dialog=$("adminDialog");
$("adminOpen").addEventListener("click",async()=>{dialog.showModal();await checkAdmin();});
async function checkAdmin(){try{const d=await api("/api/me");isAdmin=d.authenticated;showAdminState();}catch{isAdmin=false;showAdminState();}}
function showAdminState(){$("loginPanel").hidden=isAdmin;$("editorPanel").hidden=!isAdmin;renderSelected();}
function openEditor(){$("entryDate").value=selectedDate;$("entryContent").value="";$("entryAuthor").value="";$("entryReflection").value="";$("entryFeatured").checked=false;$("deleteButton").hidden=true;$("formMessage").textContent="";}
$("loginButton").addEventListener("click",async()=>{try{await api("/api/login",{method:"POST",body:JSON.stringify({password:$("adminPassword").value})});isAdmin=true;$("adminPassword").value="";showAdminState();$("formMessage").textContent="로그인되었습니다.";openEditor();}catch(e){$("formMessage").textContent=e.message;$("formMessage").classList.add("error");}});
$("logoutButton").addEventListener("click",async()=>{await api("/api/logout",{method:"POST"});isAdmin=false;showAdminState();});
$("saveButton").addEventListener("click",async()=>{const body={quote_date:$("entryDate").value,content:$("entryContent").value,author:$("entryAuthor").value,reflection:$("entryReflection").value};try{await api("/api/quotes",{method:"POST",body:JSON.stringify(body)});selectedDate=body.quote_date;viewYear=+body.quote_date.slice(0,4);viewMonth=+body.quote_date.slice(5,7)-1;await loadQuotes();$("formMessage").textContent="기록이 저장되었습니다.";}catch(e){$("formMessage").textContent=e.message;$("formMessage").classList.add("error");}});
$("deleteButton").addEventListener("click",async()=>{const id=$("deleteButton").dataset.id;if(!id||!confirm("이 기록을 삭제할까요?"))return;try{await api(`/api/quotes/${id}`,{method:"DELETE"});await loadQuotes();$("formMessage").textContent="기록을 삭제했습니다.";}catch(e){$("formMessage").textContent=e.message;}});
$("todayLabel").textContent=dateLabel(localDate(now));loadQuotes();
