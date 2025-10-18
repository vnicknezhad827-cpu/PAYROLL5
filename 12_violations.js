// 12_violations.js
// Violation & Tracking Center module
(function(){
  if(!window.App){ window.App = {}; }
  const state = App.state;

  function getTickets(){
    const stored = state && state.get ? state.get('violationTickets') : null;
    if(Array.isArray(stored) && stored.length){
      return stored;
    }
    // derive from salary data if not available in state
    const derived = deriveTicketsFromSalaryData();
    // Persist initial derived tickets so we can edit them
    if(state && state.set){ try { state.set('violationTickets', derived, { silent: true }); } catch(e){} }
    return derived;
  }

  function deriveTicketsFromSalaryData(){
    // داده حقوق ماهانه را از state به‌صورت درست می‌خوانیم
    const data = (state && state.get && state.get('globalMonthlyData')) || [];
    const tickets = [];
    data.forEach(emp => {
      const comp = emp && emp.compliance || {};
      Object.keys(comp).forEach(type => {
        const c = comp[type];
        if(c && c.isViolated){
          const id = makeTicketId(emp, type);
          tickets.push({
            id,
            employeeKey: emp.key || emp.uniqueRecordId || emp._id || `${emp.month||''}-${emp.year||''}-${emp.emp_id||emp.id||''}`,
            employeeName: `${emp.fname||''} ${emp.lname||''}`.trim(),
            type,
            status: 'open',
            severity: estimateSeverity(c),
            assignee: (state && state.get && state.get('currentUser')) || 'unassigned',
            assignedTo: (state && state.get && state.get('currentUser')) || 'unassigned',
            company: emp.company || emp.department || '-',
            createdAt: Date.now(),
            updatedAt: Date.now(),
            year: emp.year || '-',
            month: emp.month || '-',
            value: (c && c.value)!=null ? Number(c.value) : null,
            limit: (c && c.limit)!=null ? Number(c.limit) : null,
            diff: (c && c.value)!=null && (c && c.limit)!=null ? Number(c.value) - Number(c.limit) : null,
            title: `تخطی ${mapTypeLabel(type)} برای ${emp.fname||''} ${emp.lname||''}`.trim(),
            description: `مقدار ${mapTypeLabel(type)} از حد مجاز عبور کرده است. مقدار: ${c.value??'-'}, حد: ${c.limit??'-'}`,
            ticketUid: (App.utils && App.utils.uuidv4) ? App.utils.uuidv4() : String(Date.now()),
            history: []
          });
        }
      })
    })
    return tickets;
  }

  function mapTypeLabel(type){
    const labels = {
      base: 'حقوق پایه',
      base_pay: 'حقوق پایه',
      allowance: 'مزایا',
      bonus: 'کارانه',
      overtime: 'اضافه‌کاری',
      net: 'خالص',
      net_no_mission: 'خالص (بدون مأموریت)',
      net_with_mission: 'خالص (با مأموریت)'
    };
    return labels[type] || type;
  }

  function mapSeverityLabel(s){
    const labels = { low: 'کم', medium: 'متوسط', high: 'زیاد', critical: 'بحرانی' };
    return labels[s] || s;
  }

  function mapStatusLabel(s){
    const labels = {
      open: 'باز',
      referred: 'ارجاع شده',
      re_referred: 'ارجاع مجدد',
      in_progress: 'در حال پیگیری',
      result_recorded: 'نتیجه ثبت شد',
      approved: 'تأیید شد',
      rejected: 'رد شد',
      resolved: 'حل‌شده',
      closed: 'بسته',
      assigned: 'تخصیص داده شد',
      reopened: 'بازگشایی'
    };
    return labels[s] || s;
  }

  // نقش فعلی به کلید ارجاع/مسئول در داده‌ها نگاشت می‌شود
  function getRoleAssigneeKey(){
    const role = (App.rbac && typeof App.rbac.getRole === 'function') ? App.rbac.getRole() : 'guest';
    if(role === 'manager') return 'manager';
    if(role === 'resolver') return 'inspection_expert';
    if(role === 'entry') return 'salary_expert';
    return null;
  }

  // کلاس نقش را به تب مرکز پیگیری اضافه/به‌روزرسانی می‌کند (برای استایل نقش‌محور)
  function updateTrackingRoleClass(){
    const role = (App.rbac && typeof App.rbac.getRole === 'function') ? App.rbac.getRole() : 'guest';
    const tab = document.getElementById('tab-tracking');
    if(!tab) return;
    ['tracking-role-manager','tracking-role-resolver','tracking-role-entry','tracking-role-guest'].forEach(c => tab.classList.remove(c));
    tab.classList.add('tracking-role-'+role);
  }

  function estimateSeverity(c){
    const v = Number(c.value||0), l = Number(c.limit||0);
    if(!l){ return 'medium'; }
    const r = (v-l)/l;
    const th = (state && state.get && state.get('severityThresholds')) || { critical: 0.30, high: 0.20, medium: 0.10 };
    if(r >= th.critical) return 'critical';
    if(r >= th.high) return 'high';
    if(r >= th.medium) return 'medium';
    return 'low';
  }

  function makeTicketId(emp, type){
    const base = emp.uniqueRecordId || emp._id || `${emp.month||''}-${emp.year||''}-${emp.emp_id||emp.id||''}`;
    return `VT-${base}-${type}`;
  }

  function renderStats(tickets){
    const el = document.getElementById('tracking-stats');
    if(!el) return;
    const counts = tickets.reduce((acc,t)=>{ acc[t.status] = (acc[t.status]||0)+1; return acc; }, {});
    const order = ['open','referred','re_referred','assigned','in_progress','result_recorded','approved','rejected','resolved','closed'];
    const chips = order.map(s => `<span class="stat-chip status-${s}">${mapStatusLabel(s)}: ${(counts[s]||0).toLocaleString('fa-IR')}</span>`).join('');
    el.innerHTML = `<div class="stats-row">${chips}</div>`;
    el.style.display = 'grid';
  }

  // Update a ticket and persist it
  function updateTicket(id, changes){
    try {
      const list = getTickets().slice();
      const idx = list.findIndex(t => t.id === id);
      if(idx < 0) return;
      list[idx] = { ...list[idx], ...changes, updatedAt: Date.now() };
      state && state.set && state.set('violationTickets', list);
      App.state && App.state.setDirty && App.state.setDirty(true);
    } catch(e) { console.warn('Failed to update ticket', e); }
  }

  // Log ticket history (status changes, assignments, etc.) to localStorage
  function logTicketEvent(id, type, payload){
    try {
      const list = getTickets().slice();
      const idx = list.findIndex(t => t.id === id);
      if(idx < 0) return;
      const by = (App.state && App.state.get && (App.state.get('currentUserData') && App.state.get('currentUserData').username)) || sessionStorage.getItem('currentUser') || '-';
      const evt = { type, payload, by, at: Date.now() };
      const t = { ...list[idx] };
      t.history = Array.isArray(t.history) ? t.history.slice() : [];
      t.history.push(evt);
      list[idx] = { ...t, updatedAt: Date.now() };
      state && state.set && state.set('violationTickets', list);
      App.state && App.state.setDirty && App.state.setDirty(true);
    } catch(e) { /* ignore */ }
  }

  function renderTicketsList(tickets){
    const container = document.getElementById('tracking-list');
    if(!container){ return; }
    if(!tickets.length){ container.innerHTML = '<div class="empty">هیچ تیکتی یافت نشد</div>'; return; }

    const groupBy = (document.getElementById('groupTicketBy')||{}).value || 'none';
    const groups = {};
    const groupLabel = (t)=>{
      switch(groupBy){
        case 'type': return mapTypeLabel(t.type);
        case 'company': return t.company || '-';
        case 'severity': return mapSeverityLabel(t.severity);
        case 'status': return mapStatusLabel(t.status);
        default: return 'همه';
      }
    };
    tickets.forEach(t => {
      const g = groupLabel(t);
      if(!groups[g]) groups[g] = [];
      groups[g].push(t);
    });

    // Helpers
    const can = App.rbac && App.rbac.can ? (a)=>App.rbac.can(a) : ()=>true;
    const allAssignees = Array.from(new Set(tickets.map(x=>x.assignee).filter(Boolean)));
    const ticketIndex = new Map(tickets.map(t => [String(t.id), t]));
    const sanitizeId = (s)=> String(s||'none').replace(/[^a-zA-Z0-9_-]/g, '_');

    const buildHistoryHTML = (t)=>{
      const history = Array.isArray(t.history) ? t.history : JSON.parse(localStorage.getItem(`ticket:${t.id}:history`)||'[]');
      if(!history.length){
        return `<div class="timeline-item"><span class="timeline-time">—</span><span>اقدامی ثبت نشده است</span></div>`;
      }
      return history.map(h => {
        const at = h.at || h.time || Date.now();
        const by = h.by || h.user || 'سیستم';
        const details = h.payload || h.details || {};
        const to = details.to || details.note || '';
        const ts = new Date(at).toLocaleString('fa-IR');
        return `<div class="timeline-item"><span class="timeline-type">${h.type}</span><span class="timeline-time">${ts}</span><span>${by}</span><span>${to?`→ ${to}`:''}</span></div>`;
      }).join('');
    };

    const buildDetailsHTML = (t)=>{
      const v = t.value!=null ? t.value.toLocaleString('fa-IR', { maximumFractionDigits: 0 }) : '-';
      const l = t.limit!=null ? t.limit.toLocaleString('fa-IR', { maximumFractionDigits: 0 }) : '-';
      const d = t.diff!=null ? t.diff.toLocaleString('fa-IR', { maximumFractionDigits: 0 }) : '-';
      const ym = `${t.year||'-'}/${t.month||'-'}`;
      const instrKey = `ticket:${t.id}:instruction`;
      const resultKey = `ticket:${t.id}:result`;
      const hasInstr = !!localStorage.getItem(instrKey);
      const hasResult = !!localStorage.getItem(resultKey);
      const statusOpts = [
        {val:'open', label: mapStatusLabel('open'), enabled: true},
        {val:'referred', label: mapStatusLabel('referred'), enabled: !!can('ticket.refer')},
        {val:'re_referred', label: mapStatusLabel('re_referred'), enabled: !!can('ticket.refer_again')},
        {val:'in_progress', label: mapStatusLabel('in_progress'), enabled: !!can('ticket.progress')},
        {val:'result_recorded', label: mapStatusLabel('result_recorded'), enabled: !!can('ticket.record_result')},
        {val:'approved', label: mapStatusLabel('approved'), enabled: !!can('ticket.approve')},
        {val:'rejected', label: mapStatusLabel('rejected'), enabled: !!can('ticket.reject')},
        {val:'resolved', label: mapStatusLabel('resolved'), enabled: !!can('ticket.resolve')},
        {val:'closed', label: mapStatusLabel('closed'), enabled: !!can('ticket.close')}
      ];
      const statusOptions = statusOpts
        .filter(opt => opt.enabled || opt.val === 'open')
        .map(opt => `<option value="${opt.val}" ${t.status===opt.val?'selected':''}>${opt.label}</option>`)
        .join('');
      // Assignee list: combine from tickets and state.users
      const users = (App.state && App.state.get && App.state.get('users')) || [];
      const userNames = users.map(u => u.username).filter(Boolean);
      const allAssignCandidates = Array.from(new Set(['unassigned', ...userNames, ...allAssignees])).filter(Boolean);
      const assigneeOptions = allAssignCandidates.map(a => `<option value="${a}" ${t.assignee===a?'selected':''}>${a==='unassigned'?'بدون مسئول':a}</option>`).join('');
      const historyItems = buildHistoryHTML(t);
    
      return `<div class="ticket-details" id="ticket-details-${t.id}">
        <div class="ticket-meta">
          <span class="ticket-company">شرکت: ${t.company||'-'}</span>
          <span class="ticket-date">ماه/سال: ${ym}</span>
        </div>
        <div class="ticket-values">
          <span class="tag">مقدار: ${v}</span>
          <span class="tag">سقف: ${l}</span>
          <span class="tag">اختلاف: ${d}</span>
        </div>
        <div class="ticket-actions">
          <div class="ticket-actions-left">
            <label class="action-label">وضعیت</label>
            <select class="action-select status-select" data-status="${t.id}">${statusOptions}</select>
            ${can('ticket.refer') ? `<label class="action-label">مسئول پیگیری</label><select class="action-select assign-select" data-assign="${t.id}">${assigneeOptions}<option value="ME">خودم</option></select>` : ''}
            <div class="action-help">مسئول پیگیری فردی است که این تخطی را پیگیری می‌کند و نتیجه اقدامات خود را با دکمه «نتیجه» ثبت می‌نماید تا مدیر در «تاریخچه اقدامات انجام شده» مشاهده کند.</div>
            <button class="btn-secondary ${hasInstr?'active':''}" data-note-instr="${t.id}">دستور</button>
            <button class="btn-secondary ${hasResult?'active':''}" data-note-result="${t.id}">نتیجه</button>
            ${can('ticket.approve') ? `<button class="btn" data-approve="${t.id}">تأیید</button>` : ''}
            ${can('ticket.reject') ? `<button class="btn" data-reject="${t.id}">رد</button>` : ''}
          </div>
        </div>
        <div class="timeline-header">تاریخچه اقدامات انجام شده</div>
        <div class="ticket-timeline" id="ticket-actions-${t.id}">
          ${historyItems}
        </div>
      </div>`;
    };

    const wireDetailsEvents = (scopeEl)=>{
      if(!scopeEl) return;
      scopeEl.querySelectorAll('select[data-status]').forEach(sel => {
        sel.addEventListener('change', e => {
          const id = e.currentTarget.getAttribute('data-status');
          const newStatus = e.currentTarget.value;
          if(newStatus === 'in_progress' && !(can('ticket.progress'))){ alert('مجوز شروع پیگیری ندارید'); e.currentTarget.value = 'open'; return; }
          if(newStatus === 'approved' && !(can('ticket.approve'))){ alert('مجوز تأیید ندارید'); e.currentTarget.value = 'open'; return; }
          if(newStatus === 'rejected' && !(can('ticket.reject'))){ alert('مجوز رد ندارید'); e.currentTarget.value = 'open'; return; }
          if(newStatus === 'resolved' && !(can('ticket.resolve'))){ alert('مجوز تغییر به حل‌شده ندارید'); e.currentTarget.value = 'open'; return; }
          if(newStatus === 'closed' && !(can('ticket.close'))){ alert('مجوز بستن تیکت ندارید'); e.currentTarget.value = 'open'; return; }
          updateTicket(id, { status: newStatus });
          logTicketEvent(id, 'status', { to: newStatus });
          App.violations.initViolationsTab();
        });
      });
      scopeEl.querySelectorAll('select[data-assign]').forEach(sel => {
        sel.addEventListener('change', e => {
          const id = e.currentTarget.getAttribute('data-assign');
          let val = e.currentTarget.value;
          if(val === 'ME'){
            const u = (App.state && App.state.get && App.state.get('currentUserData')) || null;
            val = (u && u.username) || sessionStorage.getItem('currentUser') || 'me';
          }
          if(!(can('ticket.refer'))){ alert('مجوز ارجاع تیکت ندارید'); return; }
          const by = (App.state && App.state.get && App.state.get('currentUserData')?.username) || sessionStorage.getItem('currentUser') || '-';
          updateTicket(id, { assignee: val, assignedTo: val, status: 'referred', referrer: by });
          logTicketEvent(id, 'refer', { to: val });
          App.violations.initViolationsTab();
        });
      });
      // Approve/Reject buttons
      scopeEl.querySelectorAll('button[data-approve]').forEach(btn => {
        btn.addEventListener('click', e => {
          const id = e.currentTarget.getAttribute('data-approve');
          if(!(can('ticket.approve'))){ alert('مجوز تأیید ندارید'); return; }
          updateTicket(id, { status: 'approved' });
          logTicketEvent(id, 'approve', { to: 'approved' });
          App.violations.initViolationsTab();
        });
      });
      scopeEl.querySelectorAll('button[data-reject]').forEach(btn => {
        btn.addEventListener('click', e => {
          const id = e.currentTarget.getAttribute('data-reject');
          if(!(can('ticket.reject'))){ alert('مجوز رد ندارید'); return; }
          updateTicket(id, { status: 'rejected' });
          logTicketEvent(id, 'reject', { to: 'rejected' });
          App.violations.initViolationsTab();
        });
      });
      scopeEl.querySelectorAll('button[data-note-instr]').forEach(btn => {
        btn.addEventListener('click', e => {
          const id = e.currentTarget.getAttribute('data-note-instr');
          const key = `ticket:${id}:instruction`;
          if(App.ui && typeof App.ui.openNoteModal === 'function') App.ui.openNoteModal(key);
        });
      });
      scopeEl.querySelectorAll('button[data-note-result]').forEach(btn => {
        btn.addEventListener('click', e => {
          const id = e.currentTarget.getAttribute('data-note-result');
          const key = `ticket:${id}:result`;
          if(App.ui && typeof App.ui.openNoteModal === 'function') App.ui.openNoteModal(key);
        });
      });
      scopeEl.querySelectorAll('[data-actions-toggle]').forEach(btn => {
        btn.addEventListener('click', e => {
          const id = e.currentTarget.getAttribute('data-actions-toggle');
          const panel = document.getElementById('ticket-actions-'+id);
          if(panel){ panel.classList.toggle('show'); }
        });
      });
    };

    const html = Object.entries(groups).map(([gName, gTickets]) => {
      const perPerson = {};
      gTickets.forEach(t => {
        const key = t.employeeKey || t.employeeName || 'unknown';
        const san = sanitizeId(key);
        if(!perPerson[key]) perPerson[key] = { key, san, name: t.employeeName || '-', company: t.company || '-', tickets: [] };
        perPerson[key].tickets.push(t);
      });

      const cardsHtml = Object.values(perPerson).map(p => {
        const last = p.tickets[p.tickets.length - 1] || p.tickets[0];
        const ym = `${(last&&last.year)||'-'}/${(last&&last.month)||'-'}`;
        const chipsHtml = p.tickets.map(t =>
          `<button class="violation-chip glass status-${t.status} severity-${t.severity}" id="ticket-chip-${t.id}" data-ticket-chip="${t.id}">
            <span class="chip-type">${mapTypeLabel(t.type)}</span>
            <span class="chip-status">وضعیت: ${mapStatusLabel(t.status)}</span>
          </button>`
        ).join('');

        return `<div class="person-card" id="person-card-${p.san}">
          <div class="person-header" data-person-toggle="${p.san}">
            <div class="person-header-title">${p.name} / ${p.company} / ${ym}</div>
            <div class="person-actions">
              <button class="btn" data-open-dossier="${p.key}">پرونده</button>
            </div>
          </div>
          <div class="violations-grid">${chipsHtml}</div>
        </div>`;
      }).join('');

      return `<section class="group-section">
        <div class="group-header"><h4>${gName}</h4><span class="group-count">${gTickets.length} مورد</span></div>
        <div class="group-grid">${cardsHtml}</div>
      </section>`;
    }).join('');

    container.innerHTML = html;

    // Wire chip clicks to open the glass-styled modal
    container.querySelectorAll('button[data-ticket-chip]').forEach(btn => {
      btn.addEventListener('click', e => {
        const id = e.currentTarget ? e.currentTarget.getAttribute('data-ticket-chip') : (e.target && e.target.closest('button[data-ticket-chip]') ? e.target.closest('button[data-ticket-chip]').getAttribute('data-ticket-chip') : null);
        const t = ticketIndex.get(String(id));
        if(!t) return;
        // اضافه کردن پالس اکتیو به‌صورت ایمن تا خطای classList رخ ندهد
        if (e.currentTarget && e.currentTarget.classList) {
          e.currentTarget.classList.add('active');
          setTimeout(()=> { try { e.currentTarget.classList.remove('active'); } catch(_){} }, 1200);
        }
        App.violations.openViolationModal(t);
      });
    });

    // Wire dossier open per person
    container.querySelectorAll('button[data-open-dossier]').forEach(btn => {
      btn.addEventListener('click', e => {
        const key = e.currentTarget.getAttribute('data-open-dossier');
        if(App.dossier && typeof App.dossier.open === 'function'){
          App.dossier.open(key);
        }
      });
    });

    // Collapse behavior disabled per feedback; keep cards content visible
    // container.querySelectorAll('[data-person-toggle]').forEach(hdr => {
    //   hdr.addEventListener('click', e => {
    //     const san = e.currentTarget.getAttribute('data-person-toggle');
    //     const card = document.getElementById('person-card-'+san);
    //     if(card){ card.classList.toggle('collapsed'); }
    //   });
    // });
  }

  function buildFilters(tickets){
    const statusSet = new Set(tickets.map(t=>t.status));
    const severitySet = new Set(tickets.map(t=>t.severity));
    const companySet = new Set(tickets.map(t=>t.company).filter(Boolean));
    const assigneeSet = new Set(tickets.map(t=>t.assignee).filter(Boolean));
    fillSelectWithLabel('filterTicketStatus', ['all', ...Array.from(statusSet)], (v)=> v==='all'?'همه':mapStatusLabel(v));
    fillSelectWithLabel('filterTicketSeverity', ['all', ...Array.from(severitySet)], (v)=> v==='all'?'همه':mapSeverityLabel(v));
    fillSelectWithLabel('filterTicketCompany', ['all', ...Array.from(companySet)], (v)=> v==='all'?'همه':v);
    fillSelectWithLabel('filterTicketAssignee', ['all', ...Array.from(assigneeSet)], (v)=> v==='all'?'همه':v);
  }

  function fillSelect(id, options){
    const el = document.getElementById(id);
    if(!el) return;
    el.innerHTML = options.map(o=>`<option value="${o}">${o}</option>`).join('');
  }

  function fillSelectWithLabel(id, options, labelMap){
    const el = document.getElementById(id);
    if(!el) return;
    el.innerHTML = options.map(o=>`<option value="${o}">${labelMap(o)}</option>`).join('');
  }

  function applyFilters(allTickets){
    const st = (document.getElementById('filterTicketStatus')||{}).value || 'all';
    const sv = (document.getElementById('filterTicketSeverity')||{}).value || 'all';
    const co = (document.getElementById('filterTicketCompany')||{}).value || 'all';
    const as = (document.getElementById('filterTicketAssignee')||{}).value || 'all';
    const q = (document.getElementById('filterTicketSearch')||{}).value || '';
    const ql = q.trim().toLowerCase();
    const role = (App.rbac && typeof App.rbac.getRole === 'function') ? App.rbac.getRole() : 'guest';
    const roleKey = getRoleAssigneeKey();
    const referredStatuses = new Set(['referred','re_referred','assigned','in_progress','result_recorded','resolved']);
    return allTickets.filter(t => {
      if(st!=='all' && t.status!==st) return false;
      if(sv!=='all' && t.severity!==sv) return false;
      if(co!=='all' && (t.company||'')!==co) return false;
      if(as!=='all' && (t.assignee||'')!==as) return false;
      if(ql && !(`${t.id} ${t.title} ${t.employeeName||''} ${t.company||''} ${t.type}`.toLowerCase().includes(ql))) return false;
      // فیلتر نقش‌محور مرکز پیگیری
      if(roleKey){
        const assignee = t.assignee || t.assignedTo || '';
        if(role !== 'manager'){
          // سایر نقش‌ها: فقط آیتم‌های ارجاع‌شده به همان نقش در وضعیت‌های پیگیری (شامل حل‌شده)
          if(!referredStatuses.has(t.status)) return false;
          if(assignee !== roleKey) return false;
        }
        // مدیر: همه آیتم‌ها را می‌بیند؛ محدودیت نقش‌محور اعمال نمی‌شود
      }
      return true;
    });
  }

  function openTicketDetails(ticketId){
    App.ui && App.ui.showTab && App.ui.showTab('tracking');
    setTimeout(()=>{
      // Try to highlight the chip inside person card first
      const chip = document.getElementById('ticket-chip-'+ticketId);
      if(chip){
        chip.classList.add('pulse');
        // Ensure details are shown
        chip.click();
        const card = chip.closest('.person-card');
        if(card){ card.scrollIntoView({behavior:'smooth', block:'center'}); }
        setTimeout(()=>chip.classList.remove('pulse'), 3000);
        return;
      }
      // Fallback to older ticket card if present
      const el = document.getElementById('ticket-card-'+ticketId);
      if(el){
        el.classList.add('pulse');
        el.scrollIntoView({behavior:'smooth', block:'center'});
        setTimeout(()=>el.classList.remove('pulse'), 3000);
      } else {
        alert('این تیکت هنوز در فهرست نیست یا پیدا نشد.');
      }
    }, 60);
  }

  function initViolationsTab(){
    // ابتدا فهرست فیلترها را بر اساس تیکت‌های فعلی می‌سازیم
    buildFilters(getTickets());
    updateTrackingRoleClass();
    // اصلاح برچسب فارسی گروه‌بندی در صورت وجود کاراکتر نامعتبر
    const groupLbl = document.querySelector('label[for="groupTicketBy"]');
    if(groupLbl){ groupLbl.textContent = 'گروه‌بندی'; }
    // در هر به‌روزرسانی، تیکت‌ها را مجدداً از وضعیت فعلی محاسبه می‌کنیم
    const update = ()=>{
      const tickets = getTickets();
      const filtered = applyFilters(tickets);
      renderStats(filtered);
      renderTicketsList(filtered);
      // نشان نقش‌محور: تعداد آیتم‌های قابل پیگیری برای نقش فعلی
      const role = (App.rbac && typeof App.rbac.getRole === 'function') ? App.rbac.getRole() : 'guest';
      const header = document.querySelector('#tab-tracking .filter-title-group');
      if(header){
        let rb = document.getElementById('roleReferredBadge');
        if(!rb){
          rb = document.createElement('span');
          rb.id = 'roleReferredBadge';
          rb.className = 'unclosed-badge';
          header.appendChild(rb);
        }
        rb.textContent = filtered.length.toLocaleString('fa-IR', { maximumFractionDigits: 0 });
        rb.title = `موارد قابل‌پیگیری برای نقش ${App.rbac && App.rbac.labelFor ? App.rbac.labelFor(role) : role}`;
      }
      // Update unclosed badge (not closed)
      const badge = document.getElementById('unclosedBadge');
      if(badge){
        const unclosed = filtered.reduce((acc,t)=> acc + (t.status==='closed'?0:1), 0);
        badge.textContent = unclosed.toLocaleString('fa-IR', { maximumFractionDigits: 0 });
      }
    };
    ['filterTicketStatus','filterTicketSeverity','filterTicketCompany','filterTicketAssignee','filterTicketSearch','groupTicketBy'].forEach(id => {
      const el = document.getElementById(id);
      if(el){ el.addEventListener('input', update); }
    });
    const reset = document.getElementById('resetTicketFilters');
    if(reset){
      reset.addEventListener('click', ()=>{
        ['filterTicketStatus','filterTicketSeverity','filterTicketCompany','filterTicketAssignee','filterTicketSearch','groupTicketBy'].forEach(id => {
          const el = document.getElementById(id);
          if(!el) return;
          if(el.id==='groupTicketBy'){ el.value='none'; }
          else if(el.tagName==='SELECT') el.value='all'; else el.value='';
        });
        update();
      });
    }
    update();
  }

  function openViolationModal(t){
    try {
      const existing = document.getElementById('violationModal');
      if(existing) existing.remove();
      const modal = document.createElement('div');
      modal.id = 'violationModal';
      modal.className = 'modal-backdrop is-open';
      // Build details locally to avoid scope issues
      const can = (App.rbac && App.rbac.can) ? (a)=>App.rbac.can(a) : ()=>true;
      const v = t.value!=null ? t.value.toLocaleString('fa-IR', { maximumFractionDigits: 0 }) : '-';
      const l = t.limit!=null ? t.limit.toLocaleString('fa-IR', { maximumFractionDigits: 0 }) : '-';
      const d = t.diff!=null ? t.diff.toLocaleString('fa-IR', { maximumFractionDigits: 0 }) : '-';
      const ym = `${t.year||'-'}/${t.month||'-'}`;
      const statusOpts = [
        {val:'open', label: mapStatusLabel('open'), enabled: true},
        {val:'referred', label: mapStatusLabel('referred'), enabled: !!can('ticket.refer')},
        {val:'re_referred', label: mapStatusLabel('re_referred'), enabled: !!can('ticket.refer_again')},
        {val:'in_progress', label: mapStatusLabel('in_progress'), enabled: !!can('ticket.progress')},
        {val:'result_recorded', label: mapStatusLabel('result_recorded'), enabled: !!can('ticket.record_result')},
        {val:'approved', label: mapStatusLabel('approved'), enabled: !!can('ticket.approve')},
        {val:'rejected', label: mapStatusLabel('rejected'), enabled: !!can('ticket.reject')},
        {val:'resolved', label: mapStatusLabel('resolved'), enabled: !!can('ticket.resolve')},
        {val:'closed', label: mapStatusLabel('closed'), enabled: !!can('ticket.close')}
      ];
      const statusOptions = statusOpts
        .filter(opt => opt.enabled || opt.val === 'open')
        .map(opt => `<option value="${opt.val}" ${t.status===opt.val?'selected':''}>${opt.label}</option>`)
        .join('');
      const users = (App.state && App.state.get && App.state.get('users')) || [];
      const userNames = users.map(u => u.username).filter(Boolean);
      const allAssignees = Array.from(new Set(getTickets().map(x=>x.assignee).filter(Boolean)));
      const allAssignCandidates = Array.from(new Set(['unassigned', ...userNames, ...allAssignees])).filter(Boolean);
      const fixedAssignees = [
        {value: 'salary_expert', label: 'کارشناس حقوق'},
        {value: 'inspection_expert', label: 'کارشناس بازرسی'},
        {value: 'manager', label: 'مدیر'}
      ];
      const assigneeOptions = fixedAssignees.map(a => `<option value="${a.value}" ${t.assignee===a.value?'selected':''}>${a.label}</option>`).join('');
      const history = Array.isArray(t.history) ? t.history : JSON.parse(localStorage.getItem(`ticket:${t.id}:history`)||'[]');
      const historyItems = (!history.length)
        ? `<div class="timeline-item"><span class="timeline-time">—</span><span>اقدامی ثبت نشده است</span></div>`
        : history.map(h => {
            const at = h.at || h.time || Date.now();
            const by = h.by || h.user || 'سیستم';
            const details = h.payload || h.details || {};
            const note = details.note || '';
            const assignee = details.assignee || details.to || '';
            const stat = details.status || details.to_status || '';
            const ts = new Date(at).toLocaleString('fa-IR');
            const assigneeLabel = (assignee && fixedAssignees.find(a => a.value === assignee)?.label) || (assignee || '');
            const extras = [
              stat ? `وضعیت: ${mapStatusLabel(stat)}` : '',
              assigneeLabel ? `ارجاع: ${assigneeLabel}` : '',
              note ? `یادداشت: ${note}` : ''
            ].filter(Boolean).join(' — ');
            return `<div class="timeline-item"><span class="timeline-type">${h.type}</span><span class="timeline-time">${ts}</span><span>${by}</span><span>${extras}</span></div>`;
          }).join('');
      const title = `${mapTypeLabel(t.type)} — وضعیت: ${mapStatusLabel(t.status)}`;

      // Fixed labels as requested
      const valueLabel = 'مبلغ حقوق پایه پرداخت شده';
      const limitLabel = 'سقف مجاز فرد';
      const diffLabel = 'اختلاف با سقف';
      // Role-based permissions
      const isManager = !!(can('ticket.assign') || (App.rbac && App.rbac.hasRole && App.rbac.hasRole('manager')));
      const canRecordResult = !!(can('ticket.record_result'));

      // Build status events (each change) to scope instructions/actions per event
      const statusEvents = [];
      (Array.isArray(history) ? history : []).forEach(h => {
        const at = h.at || h.time || Date.now();
        const by = h.by || h.user || '';
        const details = h.payload || h.details || {};
        if(h.type === 'status'){
          const s = details.to || details.status || t.status;
          const evAssignee = details.assignee || t.assignee || t.assignedTo || '';
          statusEvents.push({ status: s, at, by, assignee: evAssignee });
        }
      });
      if(!statusEvents.length){
        statusEvents.push({ status: t.status || 'open', at: Date.now(), by: (App.state && App.state.get && App.state.get('currentUserData')?.username) || sessionStorage.getItem('currentUser') || 'سیستم', assignee: t.assignee || t.assignedTo || '' });
      }
      const statusSectionsHTML = statusEvents.map((ev, idx) => {
        const instKey = `ticket:${t.id}:instruction:${ev.status}:${ev.at}`;
        const resKey = `ticket:${t.id}:result:${ev.status}:${ev.at}`;
        const instVal = localStorage.getItem(instKey) || '';
        const resVal = localStorage.getItem(resKey) || '';
        const statusTitle = `${mapStatusLabel(ev.status)} — ${new Date(ev.at).toLocaleString('fa-IR')}${ev.by? ' — '+ev.by : ''}`;
        const assLabel = ev.assignee ? ([{value:'salary_expert',label:'کارشناس حقوق'},{value:'inspection_expert',label:'کارشناس بازرسی'},{value:'manager',label:'مدیر'}].find(a => a.value === ev.assignee)?.label || ev.assignee) : '';
        return `
          <div class="status-block">
            <div class="status-block-header"><b>وضعیت:</b> ${statusTitle}${assLabel? ' — ارجاع: '+assLabel : ''}</div>
            <div class="ticket-instructions">
              <label>دستورات مدیر برای این وضعیت</label>
              <textarea ${isManager ? '' : 'readonly'} id="inst-${t.id}-${idx}">${instVal}</textarea>
              ${isManager ? `<button class="btn-secondary save-instructions" data-id="${t.id}" data-status="${ev.status}" data-at="${ev.at}" data-target="inst-${t.id}-${idx}">ذخیره دستورات</button>` : ''}
            </div>
            <div class="ticket-results">
              <label>اقدامات انجام‌شده در این وضعیت</label>
              <textarea ${canRecordResult ? '' : 'readonly'} id="res-${t.id}-${idx}">${resVal}</textarea>
              ${canRecordResult ? `<button class="btn-secondary save-results" data-id="${t.id}" data-status="${ev.status}" data-at="${ev.at}" data-target="res-${t.id}-${idx}">ذخیره اقدامات</button>` : ''}
            </div>
          </div>
        `;
      }).join('');

      modal.innerHTML = `
        <div id="violationModalContent" class="modal-content violation-modal-content">
          <div class="modal-header">
            <h3 id="violTitle">${title}</h3>
            <button class="modal-close-btn-top-left" id="closeViolationModalBtn">&times;</button>
          </div>
          <div class="modal-body violation-modal-body" id="violationModalBody">
            <div class="ticket-details" id="ticket-details-${t.id}">
              <div class="ticket-values">
                <span class="tag"><b>${valueLabel}:</b> ${v}</span>
                <span class="tag"><b>${limitLabel}:</b> ${l}</span>
                <span class="tag"><b>${diffLabel}:</b> ${d}</span>
              </div>
              <div class="ticket-actions">
                <div class="ticket-actions-left">
                  <label class="action-label">وضعیت</label>
                  <select class="action-select status-select" data-status="${t.id}">${statusOptions}</select>
                  <label class="action-label">مسئول پیگیری</label>
                  <select class="action-select assign-select" data-assign="${t.id}">${assigneeOptions}</select>
                </div>
              </div>
              <div class="status-sections" id="status-sections-${t.id}">
                ${statusSectionsHTML}
              </div>

              <div class="ticket-timeline" id="ticket-actions-${t.id}">
                <div class="timeline-header">تاریخچه اقدامات</div>
                ${historyItems}
              </div>
            </div>
          </div>
        </div>`;
      document.body.appendChild(modal);
      // رفتار بستن با بک‌دراپ و ESC برای سازگاری کامل
      modal.addEventListener('click', (e) => { if (e.target === modal) closeViolationModal(); });
      const escHandler = (ev) => { if (ev.key === 'Escape') closeViolationModal(); };
      try { document.addEventListener('keydown', escHandler, { once: true }); } catch(_) {}

      const scopeEl = document.getElementById('violationModalBody');
      if(scopeEl){
        scopeEl.querySelectorAll('select[data-status]').forEach(sel => {
          sel.addEventListener('change', e => {
            const id = e.currentTarget.getAttribute('data-status');
            const newStatus = e.currentTarget.value;
            if(newStatus === 'in_progress' && !(can('ticket.progress'))){ alert('مجوز شروع پیگیری ندارید'); e.currentTarget.value = 'open'; return; }
            if(newStatus === 'approved' && !(can('ticket.approve'))){ alert('مجوز تأیید ندارید'); e.currentTarget.value = 'open'; return; }
            if(newStatus === 'rejected' && !(can('ticket.reject'))){ alert('مجوز رد ندارید'); e.currentTarget.value = 'open'; return; }
            if(newStatus === 'resolved' && !(can('ticket.resolve'))){ alert('مجوز تغییر به حل‌شده ندارید'); e.currentTarget.value = 'open'; return; }
            if(newStatus === 'closed' && !(can('ticket.close'))){ alert('مجوز بستن تیکت ندارید'); e.currentTarget.value = 'open'; return; }
            updateTicket(id, { status: newStatus });
            logTicketEvent(id, 'status', { to: newStatus });
            App.violations.initViolationsTab();
          });
        });
        scopeEl.querySelectorAll('select[data-assign]').forEach(sel => {
          sel.addEventListener('change', e => {
            const id = e.currentTarget.getAttribute('data-assign');
            let val = e.currentTarget.value;
            if(val === 'ME'){
              const u = (App.state && App.state.get && App.state.get('currentUserData')) || null;
              val = (u && u.username) || sessionStorage.getItem('currentUser') || 'me';
            }
            if(!(can('ticket.refer'))){ alert('مجوز ارجاع تیکت ندارید'); return; }
            const by = (App.state && App.state.get && App.state.get('currentUserData')?.username) || sessionStorage.getItem('currentUser') || '-';
            updateTicket(id, { assignee: val, assignedTo: val, status: 'referred', referrer: by });
            logTicketEvent(id, 'refer', { to: val });
            App.violations.initViolationsTab();
          });
        });
        scopeEl.querySelectorAll('.save-instructions').forEach(btn => {
          btn.addEventListener('click', e => {
            const id = e.currentTarget.getAttribute('data-id');
            if(!(can('ticket.assign') || (App.rbac && App.rbac.hasRole && App.rbac.hasRole('manager')))){
              alert('فقط مدیر مجاز به ثبت/ویرایش دستورات است');
              return;
            }
            const status = e.currentTarget.getAttribute('data-status');
            const at = e.currentTarget.getAttribute('data-at');
            const targetId = e.currentTarget.getAttribute('data-target');
            const area = document.getElementById(targetId);
            const key = `ticket:${id}:instruction:${status}:${at}`;
            localStorage.setItem(key, area.value);
            const ticket = (typeof getTickets==='function' ? getTickets().find(x => String(x.id)===String(id)) : null) || t;
            logTicketEvent(id, 'instruction', { note: area.value, status, assignee: ticket?.assignee || ticket?.assignedTo || t.assignee, forAt: at });
            App.violations.initViolationsTab();
            alert('دستورات با موفقیت ذخیره شد');
          });
        });
        scopeEl.querySelectorAll('.save-results').forEach(btn => {
          btn.addEventListener('click', e => {
            const id = e.currentTarget.getAttribute('data-id');
            if(!(can('ticket.record_result'))){
              alert('مجوز ثبت اقدامات ندارید');
              return;
            }
            const status = e.currentTarget.getAttribute('data-status');
            const at = e.currentTarget.getAttribute('data-at');
            const targetId = e.currentTarget.getAttribute('data-target');
            const area = document.getElementById(targetId);
            const key = `ticket:${id}:result:${status}:${at}`;
            localStorage.setItem(key, area.value);
            logTicketEvent(id, 'result', { note: area.value, status, forAt: at });
            // پس از ثبت نتیجه، تیکت برای مدیر ارجاع و وضعیت به "ثبت نتیجه" تغییر داده می‌شود
            updateTicket(id, { status: 'result_recorded', assignee: 'manager', assignedTo: 'manager' });
            logTicketEvent(id, 'status', { to: 'result_recorded' });
            logTicketEvent(id, 'refer', { to: 'manager' });
            App.violations.initViolationsTab();
            alert('اقدامات با موفقیت ذخیره شد');
          });
        });
      }
      const closeBtn = document.getElementById('closeViolationModalBtn');
      if(closeBtn) closeBtn.addEventListener('click', closeViolationModal);
    } catch(e) { console.warn('Failed to open violation modal', e); }
  }

  function closeViolationModal(){
    try {
      const host = document.getElementById('violationModal');
      if(!host) return;
      try { host.remove(); } catch(e){}
    } catch(e) { console.warn('Failed to close violation modal', e); }
  }

  App.violations = {
    getTickets,
    initViolationsTab,
    openTicketDetails,
    makeTicketId,
    updateTicket,
    logTicketEvent,
    openViolationModal,
    closeViolationModal
  };
})();