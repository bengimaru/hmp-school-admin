(() => {
  const $ = (id) => document.getElementById(id);
  let state = null;
  const send = (payload) => window.callEvent?.("school:request", JSON.stringify(payload));
  const showNotice = (message,kind="success") => {
    const el=$("notice");el.textContent=message;el.className="notice"+(kind==="error"?" error":"");
    setTimeout(()=>el.classList.add("hidden"),4500);
  };
  function render(data) {
    state=data;
    $("welcome-name").textContent=data.name||"Administrator";
    $("identity").textContent=data.role ? data.role.toUpperCase().replace("DEPUTY","DEPUTY HEADMASTER") : (data.owner?"SERVER OWNER":"TEST ACCESS");
    $("online-count").textContent=String(data.online?.length??0);
    const staff=(data.online||[]).filter(p=>p.role).length;
    $("staff-count").textContent=String(staff);
    $("online-list").innerHTML=(data.online||[]).map(p=>`<tr><td>${escapeHtml(p.name)}</td><td>#${p.accountId}</td><td class="role">${p.role?escapeHtml(p.role.toUpperCase()):"—"}</td><td class="online">● ONLINE</td></tr>`).join("")||'<tr><td colspan="4" class="empty">No online players found.</td></tr>';
    const target=$("target");const selected=target.value;
    target.innerHTML='<option value="">Select a connected player…</option>'+(data.online||[]).map(p=>`<option value="${p.accountId}">${escapeHtml(p.name)} · Player #${p.playerId} · Account #${p.accountId}${p.characterId? ` · Character #${p.characterId}`:""}</option>`).join("");
    if(selected)target.value=selected;
    $("appoint").disabled=!data.canManageStaff||!target.value;
    $("owner-tag").textContent=data.owner?"SERVER OWNER":data.role==="headmaster"?"HEADMASTER":data.role==="deputy"?"DEPUTY HEADMASTER":"NO STAFF ACCESS";
    const roleSelect=$("role");
    const allowedRoles=data.owner||data.temporaryAccess?["headmaster","deputy","professor","remove"]:data.role==="headmaster"?["deputy","professor","remove"]:data.role==="deputy"?["headmaster","professor","remove"]:[];
    const labels={headmaster:"Appoint an additional Headmaster",deputy:"Deputy Headmaster",professor:"Professor",remove:"Remove appointment"};
    roleSelect.innerHTML=allowedRoles.map(r=>`<option value="${r}">${labels[r]}</option>`).join("");
  }
  function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  window.addEventListener("school:state",e=>render(e.detail||{}));
  window.addEventListener("school:notice",e=>{
    showNotice(e.detail?.message||"Request completed.",e.detail?.kind);
    $("appoint").disabled=!state?.canManageStaff||!$("target").value;
  });
  document.querySelectorAll(".nav").forEach(btn=>btn.addEventListener("click",()=>{
    document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b===btn));
    ["overview","staff","houses"].forEach(id=>$(id).classList.toggle("hidden",id!==btn.dataset.tab));
    $("page-title").textContent=btn.dataset.tab==="overview"?"School overview":btn.dataset.tab==="staff"?"Staff management":"House access";
  }));
  $("target").addEventListener("change",()=>{$("appoint").disabled=!state?.canManageStaff||!$("target").value;});
  $("appoint").addEventListener("click",()=>{
    const accountId=$("target").value,role=$("role").value;
    if(!accountId||!state?.canManageStaff||!role)return;
    $("appoint").disabled=true;
    send({action:"appoint",accountId,role:role==="remove"?null:role});
  });
  $("close").addEventListener("click",()=>window.callEvent?.("school:close"));
  window.callEvent?.("school:ready", null);
})();