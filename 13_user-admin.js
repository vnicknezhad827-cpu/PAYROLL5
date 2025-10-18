// 13_user-admin.js
(function(w){
  'use strict';
  const App = w.App = w.App || {};

  function getUsers(){ return (App.state && App.state.get && App.state.get('users')) || []; }
  function setUsers(list){ if(App.state && App.state.set) App.state.set('users', list); }
  function getCurrent(){ return (App.state && App.state.get && App.state.get('currentUserData')) || null; }
  function setCurrent(user){ if(App.state && App.state.set) App.state.set('currentUserData', user); }

  function syncUsersToSession(){
    try{
      const s = sessionStorage.getItem('payrollAppSessionData');
      const data = s ? JSON.parse(s) : {};
      data.users = getUsers();
      sessionStorage.setItem('payrollAppSessionData', JSON.stringify(data));
    }catch(e){ /* ignore */ }
  }

  function ensureDefaults(){
    const users = getUsers();
    if(users && users.length){ return; }
    const admin = {
      username: 'admin',
      role: 'manager',
      roles: ['manager'],
      password: '1234',
      displayName: 'مدیر سیستم',
      email: 'admin@example.com',
      active: true,
      userId: (App.utils && App.utils.uuidv4) ? App.utils.uuidv4() : 'admin-1'
    };
    setUsers([admin]);
    setCurrent(admin);
  }

  function renderRoleOptions(){
    const sel = document.getElementById('uaRole');
    if(!sel) return;
    const rolesMap = (App.rbac && App.rbac.roles) || { admin:{label:'مدیر'}, manager:{label:'مدیر بخش'}, auditor:{label:'ناظر'}, hr:{label:'منابع انسانی'}, payroll:{label:'کارشناس حقوق'}, guest:{label:'کاربر مهمان'} };
    sel.innerHTML = Object.keys(rolesMap).map(r => `<option value="${r}">${rolesMap[r].label}</option>`).join('');
  }

  function renderTable(){
    const table = document.getElementById('userAdminTable');
    if(!table) return;
    const users = getUsers();
    const toLabel = (rr) => {
      if(Array.isArray(rr)) return rr.map(r => (App.rbac && App.rbac.labelFor) ? App.rbac.labelFor(r) : r).join('، ');
      return (App.rbac && App.rbac.labelFor) ? App.rbac.labelFor(rr) : rr;
    };
    const header = `<thead><tr><th>نام کاربری</th><th>نام کامل</th><th>نقش(ها)</th></tr></thead>`;
    const rows = users.map(u => `<tr data-username="${u.username}"><td>${u.username}</td><td>${u.displayName||u.fullname||'-'}</td><td>${toLabel(u.roles||u.role||'guest')}</td></tr>`).join('');
    table.innerHTML = `${header}<tbody>${rows}</tbody>`;
  
    table.querySelectorAll('tbody tr').forEach(tr => {
      tr.addEventListener('click', () => selectRow(tr.dataset.username));
    });
  }

  function selectRow(username){
    const u = getUsers().find(x => x.username === username);
    if(!u) return;
    document.getElementById('uaUsername').value = u.username;
    document.getElementById('uaFullname').value = u.displayName || u.fullname || '';
    const roleSel = document.getElementById('uaRole');
    if(roleSel){
      // clear selection
      Array.from(roleSel.options).forEach(opt => { opt.selected = false; });
      const rr = Array.isArray(u.roles) ? u.roles : (u.role ? [u.role] : ['guest']);
      rr.forEach(r => {
        const opt = Array.from(roleSel.options).find(o => o.value === r);
        if(opt) opt.selected = true;
      });
    }
    const f4 = document.getElementById('uaEmail'); if(f4) f4.value = u.email||'';
    const f5 = document.getElementById('uaActive'); if(f5) f5.checked = !!u.active;
    const f6 = document.getElementById('uaPassword'); if(f6) f6.value = u.password||'';
    document.getElementById('userAdminTable')?.setAttribute('data-selected-index', String(getUsers().findIndex(x=>x.username===username)));
  }

  function resetForm(){
    const u = { username:'', displayName:'', role:'guest', roles:['guest'], email:'', active:true, password:'' };
    const f1 = document.getElementById('uaUsername'); if(f1) f1.value = u.username;
    const f2 = document.getElementById('uaFullname'); if(f2) f2.value = u.displayName;
    const f3 = document.getElementById('uaRole'); if(f3){ Array.from(f3.options).forEach(o => o.selected=false); const g = Array.from(f3.options).find(o=>o.value==='guest'); if(g) g.selected = true; }
    const f4 = document.getElementById('uaEmail'); if(f4) f4.value = u.email;
    const f5 = document.getElementById('uaActive'); if(f5) f5.checked = !!u.active;
    const f6 = document.getElementById('uaPassword'); if(f6) f6.value = '';
  }

  function openModal(){
    ensureDefaults();
    renderRoleOptions();
    renderTable();
    const modal = document.getElementById('userAdminModal');
    if(modal){ modal.classList.add('is-open'); }
    bindControls();
  }

  function closeModal(){
    const modal = document.getElementById('userAdminModal');
    if(modal){ modal.classList.remove('is-open'); }
  }

  function onSave(){
    const users = getUsers().slice();
    const idxAttr = document.getElementById('userAdminTable')?.getAttribute('data-selected-index');
    const idx = idxAttr!=null ? Number(idxAttr) : -1;
    const username = (document.getElementById('uaUsername')||{}).value || '';
    const displayName = (document.getElementById('uaFullname')||{}).value || '';
    const roleSel = document.getElementById('uaRole');
    const roles = roleSel ? Array.from(roleSel.selectedOptions).map(o => o.value) : [];
    const email = (document.getElementById('uaEmail')||{}).value || '';
    const password = (document.getElementById('uaPassword')||{}).value || '';
    const active = !!(document.getElementById('uaActive')||{}).checked;
    if(!username.trim()){ alert('نام کاربری الزامی است'); return; }
    const base = { username, displayName, role: roles[0]||'guest', roles: roles.length?roles:['guest'], email, password, active };
    if(idx>=0){
      const prev = users[idx] || {};
      users[idx] = { ...prev, ...base };
    } else {
      users.push({ ...base, userId: (App.utils && App.utils.uuidv4) ? App.utils.uuidv4() : String(Date.now()) });
    }
    setUsers(users);
    syncUsersToSession();
    renderTable();
    resetForm();
  }

  function onDelete(){
    const username = (document.getElementById('uaUsername').value || '').trim();
    if(!username){ alert('ابتدا یک کاربر را انتخاب کنید'); return; }
    const users = getUsers().slice().filter(u => u.username !== username);
    setUsers(users);
    App.state.setDirty(true);
    syncUsersToSession();
    resetForm();
    renderTable();
    alert('کاربر حذف شد');
  }

  function onSetCurrent(){
    const idxAttr = document.getElementById('userAdminTable')?.getAttribute('data-selected-index');
    const idx = idxAttr!=null ? Number(idxAttr) : -1;
    const users = getUsers();
    const u = users[idx];
    if(!u){ alert('ابتدا یک کاربر را انتخاب کنید'); return; }
    if(!u.active){ alert('این کاربر غیر‌فعال است و نمی‌تواند وارد شود'); return; }

    // دریافت و سنجش رمز ورود
    const entered = window.prompt(`برای ورود به‌عنوان «${u.displayName||u.username}» رمز ورود را وارد کنید:`,'');
    if(entered == null){ return; } // لغو
    const expected = (u.password||'').trim();
    if(!expected){ alert('برای این کاربر هیچ رمزی ثبت نشده است. ابتدا رمز را تعریف کنید.'); return; }
    if(String(entered).trim() !== expected){ alert('رمز ورود نادرست است.'); return; }

    const cur = { username: u.username, displayName: u.displayName, role: u.role, roles: Array.isArray(u.roles)?u.roles:(u.role?[u.role]:['guest']), email: u.email, active: !!u.active, userId: u.userId };
    setCurrent(cur);
    try{ sessionStorage.setItem('currentUser', u.username); sessionStorage.setItem('isAuthenticated','true'); }catch(e){ /*ignore*/ }
    alert(`اکنون به‌عنوان ${u.displayName||u.username} وارد شدید.`);
  }

  function bindControls(){
    document.getElementById('closeUserAdminModal')?.addEventListener('click', closeModal);
    document.getElementById('userAdminModal')?.addEventListener('click', (e) => { if(e.target.id === 'userAdminModal') closeModal(); });
    document.getElementById('uaSaveBtn')?.addEventListener('click', onSave);
    document.getElementById('uaDeleteBtn')?.addEventListener('click', onDelete);
    document.getElementById('uaSetCurrentBtn')?.addEventListener('click', onSetCurrent);
  }

  App.userAdmin = { openModal, closeModal };
})(window);