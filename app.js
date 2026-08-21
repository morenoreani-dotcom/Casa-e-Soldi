
const STORAGE_KEY = "bilancioFamiglia_v1";

const defaultState = {
  members: ["Persona 1", "Persona 2", "Persona 3", "Persona 4"],
  categories: {
    income: ["Stipendio", "Pensione", "Rimborsi", "Vendite", "Altro"],
    expense: ["Spesa alimentare", "Casa", "Bollette", "Auto", "Salute", "Scuola", "Tempo libero", "Abbigliamento", "Vacanze", "Altro"]
  },
  transactions: [],
  familyBudget: 0,
  memberBudgets: {}
};

let state = loadState();


const $ = (id) => document.getElementById(id);
const typeEl = $("type");
const categoryEl = $("category");
const memberEl = $("member");
const dateEl = $("date");
const monthFilterEl = $("monthFilter");

function clone(obj){ return JSON.parse(JSON.stringify(obj)); }

function loadState(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return clone(defaultState);
    const parsed = JSON.parse(raw);
    return {
      members: Array.isArray(parsed.members) && parsed.members.length ? parsed.members : clone(defaultState.members),
      categories: {
        income: parsed.categories?.income?.length ? parsed.categories.income : clone(defaultState.categories.income),
        expense: parsed.categories?.expense?.length ? parsed.categories.expense : clone(defaultState.categories.expense)
      },
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      familyBudget: Number(parsed.familyBudget) || 0,
      memberBudgets: parsed.memberBudgets && typeof parsed.memberBudgets === "object" ? parsed.memberBudgets : {}
    };
  }catch(e){
    return clone(defaultState);
  }
}

function saveState(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}



function euro(n){
  return new Intl.NumberFormat("it-IT",{style:"currency",currency:"EUR"}).format(Number(n)||0);
}

function todayISO(){
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset()*60000);
  return local.toISOString().slice(0,10);
}

function currentMonth(){
  return todayISO().slice(0,7);
}

function esc(s){
  return String(s ?? "").replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
}

function populateMembers(){
  if(!state.members || !state.members.length) state.members=["Io"];
  const name=state.members[0] || "Io";
  if($("welcomeName")) $("welcomeName").textContent="Ciao, "+name+"!";
  if($("personalName")) $("personalName").value=name==="Io" ? "" : name;
}

function populateCategories(){
  categoryEl.innerHTML = "";
  state.categories[typeEl.value].forEach(c=>{
    const o=document.createElement("option"); o.value=c; o.textContent=c; categoryEl.appendChild(o);
  });
}

function filteredTransactions(){
  const month = monthFilterEl.value || currentMonth();
  return state.transactions.filter(t => t.date?.startsWith(month));
}


function renderBudget(){
  const rows = filteredTransactions().filter(t=>t.type==="expense");
  const spent = rows.reduce((s,t)=>s+Number(t.amount),0);
  const budget = Number(state.familyBudget)||0;
  $("familyBudget").value = budget || "";
  const remaining = budget - spent;
  $("budgetRemaining").textContent = budget ? euro(remaining) : euro(0);
  $("budgetStatus").textContent = budget
    ? `${euro(spent)} spesi su ${euro(budget)}`
    : "Imposta il tuo budget mensile";
  $("budgetRemaining").style.color = budget && remaining < 0 ? "var(--expense)" : "var(--income)";
  if($("donutRemaining")) $("donutRemaining").textContent = budget ? euro(remaining) : euro(0);
  if($("budgetDonut")){
    const pct = budget ? Math.min(100, Math.max(0, (spent / budget) * 100)) : 0;
    const over = budget && spent > budget;
    $("budgetDonut").style.setProperty("--spent-angle", `${pct * 3.6}deg`);
    $("budgetDonut").classList.toggle("over-budget", !!over);
  }
}
function renderSummary(){
  const rows = filteredTransactions();
  const income = rows.filter(t=>t.type==="income").reduce((s,t)=>s+Number(t.amount),0);
  const expense = rows.filter(t=>t.type==="expense").reduce((s,t)=>s+Number(t.amount),0);
  $("incomeTotal").textContent = euro(income);
  $("expenseTotal").textContent = euro(expense);
  $("balanceTotal").textContent = euro(income-expense);
}

function renderTransactions(){
  const list = $("transactionList");
  const rows = filteredTransactions().sort((a,b)=> (b.date||"").localeCompare(a.date||"") || (b.createdAt||0)-(a.createdAt||0));
  if(!rows.length){
    list.innerHTML = '<div class="empty">Nessun movimento nel mese selezionato.</div>';
    return;
  }
  list.innerHTML = rows.map(t=>`
    <div class="transaction">
      <div class="transaction-main">
        <div class="transaction-title">${categoryIcon(t.category)} ${esc(t.description || t.category)}</div>
        <div class="transaction-meta">${esc(t.date)} · ${esc(t.member)} · ${esc(t.category)}</div>
      </div>
      <div>
        <div class="transaction-amount ${t.type}">${t.type==="income"?"+":"−"} ${euro(t.amount)}</div>
        <button class="delete-btn" data-id="${esc(t.id)}" type="button">Elimina</button>
      </div>
    </div>
  `).join("");
  list.querySelectorAll(".delete-btn").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      state.transactions = state.transactions.filter(t=>t.id!==btn.dataset.id);
      saveState(); renderAll();
    });
  });
}


function categoryIcon(name){
  const n=String(name||"").toLowerCase();
  if(n.includes("aliment") || n.includes("spesa")) return "🛒";
  if(n.includes("casa") || n.includes("affitto")) return "🏠";
  if(n.includes("bollett") || n.includes("uten")) return "💡";
  if(n.includes("auto") || n.includes("benz") || n.includes("carbur")) return "🚗";
  if(n.includes("salute") || n.includes("farmac")) return "❤️";
  if(n.includes("scuola") || n.includes("studio")) return "📚";
  if(n.includes("tempo libero") || n.includes("svago")) return "🎉";
  if(n.includes("abbigli")) return "👕";
  if(n.includes("vacanz") || n.includes("viagg")) return "✈️";
  if(n.includes("stipend")) return "💼";
  if(n.includes("pension")) return "🏦";
  if(n.includes("rimbors")) return "↩️";
  if(n.includes("vendit")) return "💶";
  return "📌";
}

function renderBreakdown(){
  const box = $("categoryBreakdown");
  const rows = filteredTransactions().filter(t=>t.type==="expense");
  if(!rows.length){
    box.innerHTML = '<div class="empty">Aggiungi delle uscite per vedere la ripartizione per categoria.</div>';
    return;
  }
  const totals = {};
  rows.forEach(t => totals[t.category]=(totals[t.category]||0)+Number(t.amount));
  const entries = Object.entries(totals).sort((a,b)=>b[1]-a[1]);
  const max = Math.max(...entries.map(e=>e[1]),1);
  box.innerHTML = entries.map(([cat,val])=>`
    <div class="break-card">
      <strong>${categoryIcon(cat)} ${esc(cat)}</strong>
      <div class="break-row">
        <span>${euro(val)}</span><span>${Math.round((val/max)*100)}%</span>
        <div class="bar-wrap"><div class="bar" style="width:${Math.max(5,(val/max)*100)}%"></div></div>
      </div>
    </div>
  `).join("");
}

function renderSettings(){
  populateMembers();
  renderChipList("incomeCategoriesList", state.categories.income, (name)=>removeCategory("income", name));
  renderChipList("expenseCategoriesList", state.categories.expense, (name)=>removeCategory("expense", name));
}
function renderChipList(id, values, onRemove){
  $(id).innerHTML = values.map(v=>`<span class="chip">${esc(v)} <button type="button" data-value="${encodeURIComponent(v)}">×</button></span>`).join("");
  $(id).querySelectorAll("button").forEach(b=>{
    b.addEventListener("click",()=>onRemove(decodeURIComponent(b.dataset.value)));
  });
}

function removeCategory(type, name){
  if(state.categories[type].length<=1) return alert("Deve rimanere almeno una categoria.");
  if(state.transactions.some(t=>t.type===type && t.category===name) && !confirm(`Esistono movimenti nella categoria "${name}". Vuoi comunque rimuoverla? I movimenti resteranno nello storico.`)) return;
  state.categories[type]=state.categories[type].filter(x=>x!==name);
  saveState(); renderAll(); renderSettings();
}

function addUnique(inputId, target, label){
  const input=$(inputId);
  const value=input.value.trim();
  if(!value) return;
  if(target.includes(value)) return alert(`${label} già presente.`);
  target.push(value);
  input.value="";
  saveState(); renderAll(); renderSettings();
}

function renderAll(){
  populateMembers();
  populateCategories();
  renderSummary();
  renderBudget();
  renderTransactions();
  renderBreakdown();
}

typeEl.addEventListener("change", populateCategories);
monthFilterEl.addEventListener("change", renderAll);


function setTypeChoice(type){
  typeEl.value=type;
  populateCategories();
  $("expenseToggle").classList.toggle("active",type==="expense");
  $("incomeToggle").classList.toggle("active",type==="income");
}
$("expenseToggle").addEventListener("click",()=>setTypeChoice("expense"));
$("incomeToggle").addEventListener("click",()=>setTypeChoice("income"));

$("quickExpenseBtn").addEventListener("click",()=>{
  setTypeChoice("expense");
  $("movementPanel").scrollIntoView({behavior:"smooth",block:"start"});
  setTimeout(()=>$("amount").focus(),450);
});
$("quickIncomeBtn").addEventListener("click",()=>{
  setTypeChoice("income");
  $("movementPanel").scrollIntoView({behavior:"smooth",block:"start"});
  setTimeout(()=>$("amount").focus(),450);
});
$("quickBudgetBtn").addEventListener("click",()=>{
  $("budgetPanel").scrollIntoView({behavior:"smooth",block:"start"});
  setTimeout(()=>$("familyBudget").focus(),450);
});
$("quickHistoryBtn").addEventListener("click",()=>{
  $("historyPanel").scrollIntoView({behavior:"smooth",block:"start"});
});


$("transactionForm").addEventListener("submit",(e)=>{
  e.preventDefault();
  const amount = Number($("amount").value);
  if(!amount || amount<=0) return;
  state.transactions.push({
    id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())+Math.random()),
    type: typeEl.value,
    amount,
    date: dateEl.value,
    member: (state.members && state.members[0]) || "Io",
    category: categoryEl.value,
    description: $("description").value.trim(),
    createdAt: Date.now()
  });
  saveState();
  $("amount").value="";
  $("description").value="";
  renderAll();
});

$("settingsBtn").addEventListener("click",()=>{
  renderSettings();
  $("settingsDialog").showModal();
});

$("saveNameBtn").addEventListener("click",()=>{
  const name=$("personalName").value.trim();
  if(!name) return alert("Inserisci il tuo nome.");
  const old=state.members?.[0] || "Io";
  state.members=[name];
  state.transactions.forEach(t=>{ if(!t.member || t.member===old) t.member=name; });
  saveState(); renderAll(); renderSettings();
});

$("addIncomeCategoryBtn").addEventListener("click",()=>addUnique("newIncomeCategory",state.categories.income,"Categoria"));
$("addExpenseCategoryBtn").addEventListener("click",()=>addUnique("newExpenseCategory",state.categories.expense,"Categoria"));

["newIncomeCategory","newExpenseCategory"].forEach(id=>{
  $(id).addEventListener("keydown",e=>{
    if(e.key==="Enter"){ e.preventDefault(); const map={
      newIncomeCategory:"addIncomeCategoryBtn",newExpenseCategory:"addExpenseCategoryBtn"
    }; $(map[id]).click(); }
  });
});

$("saveFamilyBudget").addEventListener("click",()=>{
  state.familyBudget=Math.max(0,Number($("familyBudget").value)||0);
  saveState(); renderBudget();
});

$("resetBtn").addEventListener("click",()=>{
  if(confirm("Vuoi davvero cancellare tutti i dati e ripristinare l'app?")){
    state=clone(defaultState); saveState(); renderAll(); renderSettings();
  }
});

$("exportBtn").addEventListener("click",()=>{
  const blob = new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url; a.download=`bilancio-famiglia-${todayISO()}.json`; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});

$("importInput").addEventListener("change",async(e)=>{
  const file=e.target.files?.[0];
  if(!file) return;
  try{
    const imported=JSON.parse(await file.text());
    if(!Array.isArray(imported.members) || !imported.categories || !Array.isArray(imported.transactions)) throw new Error();
    state=imported; saveState(); renderAll(); alert("Dati importati correttamente.");
  }catch(err){
    alert("File non valido.");
  }
  e.target.value="";
});

dateEl.value=todayISO();
monthFilterEl.value=currentMonth();
renderAll();
setTypeChoice("expense");
if($("currentMonthLabel")){
  $("currentMonthLabel").textContent=new Intl.DateTimeFormat("it-IT",{month:"long",year:"numeric"}).format(new Date());
}


if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(()=>{}));
}
