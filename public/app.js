const $ = (id) => document.getElementById(id);
const now = new Date();
let viewYear = now.getFullYear();
let viewMonth = now.getMonth();
let quotes = [];
let selectedDate = localDate(now);
let selectedQuoteId = null;
let isAdmin = false;

function localDate(d) {
  const y = d.getFullYear(), m = String(d.getMonth()+1).padStart(2,"0"), day = String(d.getDate()).padStart(2,"0");
  return `${y}-${m}-${day}`;
}
function escapeHtml(value="") {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function dateLabel(value) {
  const [y,m,d] = value.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
}
async function api(path, options={}) {
  const response = await fetch(path, { credentials:"same-origin", headers:{"content-type":"application/json",...(options.headers||{})}, ...options });
  const data = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(data.error || "요청을 처리하지 못했습니다.");
  return data;
}
async function loadQuotes() {
  try {
    const data = await api("/api/quotes");
    quotes = data.quotes || [];
    renderAll();
  } catch (error) {
    $("archiveList").innerHTML = `<div class="archive-empty">기록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</div>`;
  }
}
function renderAll() {
  renderCalendar();
  renderFeatured();
  renderSelected();
  renderArchive();
}
function renderFeatured() {
  $("todayLabel").textContent = dateLabel(localDate(now));
  const today = quotes.find(q=>q.quote_date===localDate(now));
  const featured = quotes.find(q=>q.is_featured) || today;
  if (!featured) {
    $("featuredContent").innerHTML = `<div class="empty-feature"><span>“</span><p>오늘의 문장을 기다리고 있어요.</p><small>첫 번째 기록을 남겨보세요.</small></div>`;
    return;
  }
  $("featuredContent").innerHTML = `<div class="quote-mark">“</div><p class="featured-quote">${escapeHtml(featured.content)}</p><div class="featured-author">${featured.author ? "— "+escapeHtml(featured.author) : ""}</div>`;
}
function renderCalendar() {
  const first = new Date(viewYear,viewMonth,1);
  const start = new Date(viewYear,viewMonth,1-first.getDay());
  $("monthTitle").textContent = `${viewYear}년 ${viewMonth+1}월`;
  const map = new Map(quotes.map(q=>[q.quote_date,q]));
  const today = localDate(now);
  let html = "";
  for(let i=0;i<42;i++){
    const d = new Date(start); d.setDate(start.getDate()+i);
    const key = localDate(d), inMonth = d.getMonth()===viewMonth, q = map.get(key);
    const cls = ["day",!inMonth?"muted":"",key===today?"today":"",q?"has-entry":"",key===selectedDate?"selected":""].filter(Boolean).join(" ");
    html += `<button class="${cls}" data-date="${key}" ${!inMonth?'disabled':''}><span class="day-number">${d.getDate()}</span>${q?'<i class="day-dot"></i>':''}</button>`;
  }
  $("calendarGrid").innerHTML = html;
  $("calendarGrid").querySelectorAll(".day:not(.muted)").forEach(btn=>btn.addEventListener("click",()=>{selectedDate=btn.dataset.date;renderCalendar();renderSelected();}));
  const count = quotes.filter(q=>q.quote_date.startsWith(`${viewYear}-${String(viewMonth+1).padStart(2,"0")}`)).length;
  $("monthCount").textContent = `이번 달 ${count}개의 기록`;
}
function renderSelected() {
  const q = quotes.find(item=>item.quote_date===selectedDate);
  if(!q){$("selectedEntry").innerHTML=`<div class="selected-placeholder">${dateLabel(selectedDate)}에는 아직 기록이 없습니다.</div>`;return;}
  selectedQuoteId=q.id;
  $("selectedEntry").innerHTML=`<div class="entry-detail"><div class="entry-date">${dateLabel(q.quote_date)}</div><div class="entry-text">“${escapeHtml(q.content)}”</div><div class="entry-by">${q.author?"— "+escapeHtml(q.author):""}</div>${q.reflection?`<div class="entry-reflection">${escapeHtml(q.reflection)}</div>`:""}${isAdmin?'<div style="text-align:right;margin-top:12px"><button class="text-button" id="editSelected">이 기록 수정하기 ↗</button></div>':""}</div>`;
  if(isAdmin) $("editSelected").addEventListener("click",()=>openEditor(q));
}
function renderArchive() {
  const term=$("searchInput").value.trim().toLowerCase();
  const sort=$("sortSelect").value;
  const list=quotes.filter(q=>(q.content+" "+q.author+" "+q.reflection).toLowerCase().includes(term)).sort((a,b)=>sort==="new"?b.quote_date.localeCompare(a.quote_date):a.quote_date.localeCompare(b.quote_date));
  $("totalCount").innerHTML=`${quotes.length} <small>개 기록</small>`;
  $("archiveList").innerHTML=list.length?list.map(q=>`<article class="archive-item"><div class="archive-date">${q.quote_date.replaceAll("-",".")}<br>${q.is_featured?"✳ 오늘의 문장":""}</div><div class="archive-quote">${escapeHtml(q.content)}</div><div class="archive-author">${q.author?"— "+escapeHtml(q.author):""}</div></article>`).join(""):`<div class="archive-empty">검색 결과가 없거나 아직 기록된 문장이 없습니다.</div>`;
}
$("prevMonth").addEventListener("click",()=>{viewMonth--;if(viewMonth<0){viewMonth=11;viewYear--;}renderCalendar();});
$("nextMonth").addEventListener("click",()=>{viewMonth++;if(viewMonth>11){viewMonth=0;viewYear++;}renderCalendar();});
$("searchInput").addEventListener("input",renderArchive);
$("sortSelect").addEventListener("change",renderArchive);

const dialog=$("adminDialog");
$("adminOpen").addEventListener("click",async()=>{dialog.showModal();await checkAdmin();});
async function checkAdmin(){
  try{const data=await api("/api/me");isAdmin=data.authenticated;showAdminState();}catch{isAdmin=false;showAdminState();}
}
function showAdminState(){
  $("loginPanel").hidden=isAdmin;
  $("editorPanel").hidden=!isAdmin;
  renderSelected();
}
function openEditor(q=null){
  $("entryDate").value=q?q.quote_date:selectedDate;
  $("entryContent").value=q?q.content:"";
  $("entryAuthor").value=q?q.author:"";
  $("entryReflection").value=q?q.reflection:"";
  $("entryFeatured").checked=!!(q&&q.is_featured);
  $("deleteButton").hidden=!q;
  $("deleteButton").dataset.id=q?q.id:"";
  $("formMessage").textContent="";
  dialog.showModal();
}
$("loginButton").addEventListener("click",async()=>{
  try{await api("/api/login",{method:"POST",body:JSON.stringify({password:$("adminPassword").value})});isAdmin=true;$("adminPassword").value="";showAdminState();$("formMessage").textContent="로그인되었습니다.";openEditor(null);}
  catch(e){$("formMessage").textContent=e.message;$("formMessage").classList.add("error");}
});
$("logoutButton").addEventListener("click",async()=>{await api("/api/logout",{method:"POST"});isAdmin=false;showAdminState();});
$("saveButton").addEventListener("click",async()=>{
  const body={quote_date:$("entryDate").value,content:$("entryContent").value,author:$("entryAuthor").value,reflection:$("entryReflection").value,is_featured:$("entryFeatured").checked};
  try{await api("/api/quotes",{method:"POST",body:JSON.stringify(body)});selectedDate=body.quote_date;viewYear=Number(body.quote_date.slice(0,4));viewMonth=Number(body.quote_date.slice(5,7))-1;await loadQuotes();$("formMessage").textContent="기록이 안전하게 저장되었습니다."; $("deleteButton").hidden=false;}
  catch(e){$("formMessage").textContent=e.message;$("formMessage").classList.add("error");}
});
$("deleteButton").addEventListener("click",async()=>{
  const id=$("deleteButton").dataset.id;if(!id||!confirm("이 기록을 삭제할까요?"))return;
  try{await api(`/api/quotes/${id}`,{method:"DELETE"});selectedQuoteId=null;await loadQuotes();openEditor(null);$("formMessage").textContent="기록을 삭제했습니다.";}
  catch(e){$("formMessage").textContent=e.message;}
});
$("entryDate").addEventListener("change",()=>{const q=quotes.find(x=>x.quote_date===$("entryDate").value);if(q){$("entryContent").value=q.content;$("entryAuthor").value=q.author;$("entryReflection").value=q.reflection;$("entryFeatured").checked=!!q.is_featured;$("deleteButton").hidden=false;$("deleteButton").dataset.id=q.id;}else{$("deleteButton").hidden=true;$("deleteButton").dataset.id="";}});
$("todayLabel").textContent=dateLabel(localDate(now));
loadQuotes();
