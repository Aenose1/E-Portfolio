const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const state = {
  assignments: JSON.parse(localStorage.getItem("aenoseAssignments") || "[]"),
  pendingFiles: []
};

function save(){ localStorage.setItem("aenoseAssignments", JSON.stringify(state.assignments)); }

function fileType(name){
  const ext = name.split(".").pop().toUpperCase();
  return ext === "JPEG" ? "JPG" : ext;
}

function formatDate(d){
  return new Date(d).toLocaleDateString(undefined,{day:"2-digit",month:"short",year:"numeric"});
}

function refreshSubjects(){
  const select = $("#subjectFilter");
  const current = select.value;
  const subjects = [...new Set(state.assignments.map(a=>a.subject).filter(Boolean))].sort();
  select.innerHTML = '<option value="all">All subjects</option>' + subjects.map(s=>`<option>${escapeHtml(s)}</option>`).join("");
  select.value = subjects.includes(current) ? current : "all";
}

function escapeHtml(str){
  return String(str).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
}

function renderAssignments(){
  refreshSubjects();
  const q = $("#assignmentSearch").value.trim().toLowerCase();
  const subject = $("#subjectFilter").value;
  const sort = $("#sortAssignments").value;
  let list = state.assignments.filter(a =>
    (!q || `${a.title} ${a.subject} ${a.tags} ${a.description}`.toLowerCase().includes(q)) &&
    (subject === "all" || a.subject === subject)
  );
  list.sort((a,b)=> sort==="new" ? b.created-a.created : a.created-b.created);

  const el = $("#assignmentList");
  if(!list.length){
    el.innerHTML = `<div class="empty-state">No assignments found. Upload your first assignment above.</div>`;
    return;
  }
  el.innerHTML = list.map(a=>`
    <div class="assignment-row">
      <div class="file-icon">${escapeHtml(fileType(a.name).slice(0,4))}</div>
      <div><strong>${escapeHtml(a.title)}</strong><span>${escapeHtml(a.subject)}${a.number?` · Assignment ${escapeHtml(a.number)}`:""}${a.tags?` · ${escapeHtml(a.tags)}`:""}</span></div>
      <div class="assignment-meta"><span>${escapeHtml(fileType(a.name))}</span><br><span>${formatDate(a.created)}</span></div>
      <div class="assignment-meta"><span>${escapeHtml(a.name.length>22?a.name.slice(0,22)+"…":a.name)}</span></div>
      <div class="row-actions">
        <button onclick="viewAssignment('${a.id}')">View</button>
        <button onclick="downloadAssignment('${a.id}')">↓</button>
        <button onclick="deleteAssignment('${a.id}')">×</button>
      </div>
    </div>
  `).join("");
}

function openModal(files){
  state.pendingFiles = files;
  $("#aTitle").value = files.length===1 ? files[0].name.replace(/\.[^.]+$/,"") : `${files.length} Assignments`;
  $("#aSubject").value = "";
  $("#aNumber").value = "";
  $("#aDescription").value = "";
  $("#aTags").value = "";
  $("#assignmentModal").classList.add("open");
  $("#assignmentModal").setAttribute("aria-hidden","false");
}

function closeModal(){
  $("#assignmentModal").classList.remove("open");
  $("#assignmentModal").setAttribute("aria-hidden","true");
  state.pendingFiles=[];
}

$("#uploadBtn").onclick=()=>$("#fileInput").click();
$("#dropZone").onclick=e=>{ if(e.target.id!=="fileInput") $("#fileInput").click(); };
$("#fileInput").onchange=e=>handleFiles([...e.target.files]);

function handleFiles(files){
  const allowed=["pdf","doc","docx","ppt","pptx","zip","rar","jpg","jpeg","png"];
  const valid=files.filter(f=>{
    const ext=f.name.split(".").pop().toLowerCase();
    if(!allowed.includes(ext)){alert(`${f.name}: unsupported file type.`);return false}
    if(f.size>20*1024*1024){alert(`${f.name}: file is larger than 20 MB.`);return false}
    return true;
  });
  if(valid.length) openModal(valid);
}

["dragenter","dragover"].forEach(evt=>$("#dropZone").addEventListener(evt,e=>{e.preventDefault();$("#dropZone").classList.add("dragover")}));
["dragleave","drop"].forEach(evt=>$("#dropZone").addEventListener(evt,e=>{e.preventDefault();$("#dropZone").classList.remove("dragover")}));
$("#dropZone").addEventListener("drop",e=>handleFiles([...e.dataTransfer.files]));

$("#assignmentForm").onsubmit=async e=>{
  e.preventDefault();
  const files=state.pendingFiles;
  if(!files.length)return;
  const title=$("#aTitle").value.trim(), subject=$("#aSubject").value.trim();
  for(const file of files){
    const dataUrl=await fileToDataURL(file);
    state.assignments.push({
      id:crypto.randomUUID(), title: files.length===1?title:`${title} - ${file.name}`,
      subject, number:$("#aNumber").value.trim(), description:$("#aDescription").value.trim(),
      tags:$("#aTags").value.trim(), name:file.name, type:file.type, size:file.size, dataUrl, created:Date.now()
    });
  }
  try{save();renderAssignments();closeModal();}
  catch(err){alert("Browser storage is full. For large files, connect Supabase/Firebase storage.");}
};

function fileToDataURL(file){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(file)})}

window.downloadAssignment=id=>{
  const a=state.assignments.find(x=>x.id===id); if(!a)return;
  const link=document.createElement("a");link.href=a.dataUrl;link.download=a.name;link.click();
};

window.viewAssignment=id=>{
  const a=state.assignments.find(x=>x.id===id);if(!a)return;
  const w=window.open(); if(!w)return;
  if(a.type.startsWith("image/")) w.document.write(`<title>${escapeHtml(a.title)}</title><img style="max-width:100%" src="${a.dataUrl}">`);
  else if(a.type==="application/pdf") w.location.href=a.dataUrl;
  else w.document.write(`<h2>${escapeHtml(a.title)}</h2><p>File: ${escapeHtml(a.name)}</p><p>This file type can be downloaded from the assignment list.</p>`);
};

window.deleteAssignment=id=>{
  if(confirm("Delete this assignment?")){
    state.assignments=state.assignments.filter(a=>a.id!==id);save();renderAssignments();
  }
};

$("#assignmentSearch").oninput=renderAssignments;
$("#subjectFilter").onchange=renderAssignments;
$("#sortAssignments").onchange=renderAssignments;
$("#modalClose").onclick=closeModal;
$("#cancelModal").onclick=closeModal;
$("#assignmentModal").onclick=e=>{if(e.target.id==="assignmentModal")closeModal()};

$("#themeToggle").onclick=()=>{
  document.body.classList.toggle("dark");
  localStorage.setItem("aenoseTheme",document.body.classList.contains("dark")?"dark":"light");
};
if(localStorage.getItem("aenoseTheme")==="dark")document.body.classList.add("dark");

$("#shareBtn").onclick=async()=>{
  try{await navigator.clipboard.writeText(location.href);alert("Portfolio link copied.");}
  catch{alert("Copy the page URL from your browser to share the portfolio.");}
};

$("#mobileMenu").onclick=()=>$("#sidebar").classList.toggle("open");
$$(".nav-link").forEach(a=>a.onclick=()=>$("#sidebar").classList.remove("open"));

$("#addCertificateBtn").onclick=()=>alert("Certificate upload can be added here when you have your certificate files.");

renderAssignments();
