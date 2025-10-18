// 11_rbac.js
(function(w) {
  'use strict';
  const App = w.App = w.App || {};

  const roles = {
    entry: { label: 'ثبت‌کننده' },
    manager: { label: 'مدیر' },
    resolver: { label: 'رسیدگی‌کننده' },
    guest: { label: 'کاربر مهمان' }
  };

  const permissions = {
    // مشاهده مرکز پیگیری
    'ticket.view': ['entry','manager','resolver'],
    // ارجاع و تعیین مسئول
    'ticket.assign': ['manager'],
    'ticket.refer': ['manager'],
    'ticket.refer_again': ['manager'],
    // شروع پیگیری و ثبت نتیجه توسط مسئول
    'ticket.progress': ['resolver','manager'],
    'ticket.record_result': ['resolver','manager'],
    // تأیید یا رد توسط مدیر
    'ticket.approve': ['manager'],
    'ticket.reject': ['manager'],
    // حل و بستن توسط نقش‌های مجاز
    'ticket.resolve': ['resolver','manager'],
    'ticket.close': ['manager'],
    // مدیریت کاربران
    'user.manage': ['manager'],
    // سایر
    'salary.viewBadges': ['entry','manager','resolver'],
    'notifications.view': ['entry','manager','resolver'],
    'analytics.view': ['manager']
  };

  function getUserRoles() {
    const user = App.state?.get('currentUserData');
    let rolesArr = [];
    if (user?.roles && Array.isArray(user.roles)) {
      rolesArr = user.roles.filter(Boolean);
    } else if (user?.role) {
      rolesArr = [user.role];
    } else {
      const username = sessionStorage.getItem('currentUser');
      if (username === 'admin') rolesArr = ['manager'];
    }
    if (rolesArr.length === 0) rolesArr = ['guest'];
    return rolesArr.filter(r => roles[r]);
  }

  function getUserRole() {
    // Backward-compat for callers expecting single role
    return getUserRoles()[0] || 'guest';
  }

  function can(action, roleOrRoles) {
    const allowed = permissions[action] || [];
    const r = roleOrRoles != null ? roleOrRoles : getUserRoles();
    const list = Array.isArray(r) ? r : [r];
    return list.some(rr => allowed.includes(rr));
  }

  function labelFor(roleOrRoles) {
    const list = Array.isArray(roleOrRoles) ? roleOrRoles : [roleOrRoles];
    const labels = list.map(r => roles[r]?.label || roles.guest.label);
    return labels.length > 1 ? labels.join('، ') : labels[0];
  }

  App.rbac = {
    roles,
    permissions,
    getRoles: getUserRoles,
    getRole: getUserRole,
    can: can,
    hasRole: (role) => getUserRoles().includes(role),
    labelFor: labelFor
  };
})(window);