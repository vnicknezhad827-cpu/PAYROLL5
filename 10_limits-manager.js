// js/10_limits-manager.js (V5 - Corrected and Unified)
(function(w) {
    'use strict';
    const App = w.App = w.App || {};

    let currentEditing = { year: null, level: null };
    const DOM = {};

    function cacheDOM() {
        DOM.modal = document.getElementById('limitsManagementModal');
        DOM.closeBtn = document.getElementById('closeLimitsModalBtn');
        DOM.yearSelect = document.getElementById('limitsYearSelect');
        DOM.tableHeaderTitle = document.getElementById('limitsTableHeader');
        DOM.tableThead = document.querySelector('#limitsManagementTable thead');
        DOM.tableTbody = document.querySelector('#limitsManagementTable tbody');
        DOM.addNewLevelBtn = document.getElementById('addNewLevelBtn');
        DOM.addNewLimitsYearBtn = document.getElementById('addNewLimitsYearBtn');

        DOM.levelFormModal = document.getElementById('levelFormModal');
        DOM.levelForm = document.getElementById('levelForm');
        DOM.levelFormTitle = document.getElementById('levelFormTitle');
        DOM.levelFormBody = document.querySelector('#levelFormModal .modal-body');
        DOM.closeLevelFormBtn = document.getElementById('closeLevelFormModal');
        DOM.cancelLevelFormBtn = document.getElementById('cancelLevelFormBtn');
    }

    function openModalEl(el) { if (el) el.classList.add('is-open'); }
    function closeModalEl(el) { if (el) el.classList.remove('is-open'); }

    function openLimitsModal() {
        if (!DOM.modal) cacheDOM();
        if (!DOM.modal) { console.error('limitsManagementModal not found'); return; }
        populateYearFilter();
        openModalEl(DOM.modal);
    }

    function closeLimitsModal() {
        closeModalEl(DOM.modal);
    }

    function populateYearFilter() {
        const limitsByYear = App.state.get('limitsByYear');
        const years = Object.keys(limitsByYear).sort((a, b) => b - a);
        DOM.yearSelect.innerHTML = '';
        if (years.length === 0) {
            DOM.yearSelect.innerHTML = '<option value="">سقفی تعریف نشده</option>';
            DOM.yearSelect.disabled = true;
            renderTableForYear(null);
            return;
        }
        DOM.yearSelect.disabled = false;
        years.forEach(year => DOM.yearSelect.innerHTML += `<option value="${year}">${year}</option>`);
        renderTableForYear(DOM.yearSelect.value);
    }

    function renderTableForYear(year) {
        if (!year || !DOM.tableThead || !DOM.tableTbody) {
            DOM.tableHeaderTitle.textContent = 'هیچ سقفی تعریف نشده است';
            if (DOM.tableThead) DOM.tableThead.innerHTML = '';
            if (DOM.tableTbody) DOM.tableTbody.innerHTML = `<tr><td colspan="7" class="empty-state">برای شروع، یک ساختار سقف برای سال جدید اضافه کنید.</td></tr>`;
            return;
        }
        DOM.tableHeaderTitle.textContent = `سقف‌های تعریف شده برای سال ${year}`;
        const limitsByYear = App.state.get('limitsByYear');
        const yearData = limitsByYear[year] || {};
        const customSortOrder = [
            "مدیرعامل هلدینگ درجه ۱", "معاون هلدینگ درجه ۱", "مدیر مستقل هلدینگ درجه ۱", "مدیر تابعه هلدینگ درجه ۱", "روسا و سایر کارکنان هلدینگ درجه ۱",
            "مدیرعامل شرکت درجه ۱", "مدیر مستقل شرکت درجه ۱", "روسا و سایر کارکنان شرکت درجه ۱",
            "مدیرعامل هلدینگ درجه ۲", "معاون هلدینگ درجه ۲", "مدیر مستقل هلدینگ درجه ۲", "مدیر تابعه هلدینگ درجه ۲", "روسا و سایر کارکنان هلدینگ درجه ۲",
            "مدیرعامل شرکت درجه ۲", "مدیر مستقل شرکت درجه ۲", "روسا و سایر کارکنان شرکت درجه ۲",
            "مدیرعامل شرکت درجه ۳", "عضو موظف", "مدیر مستقل شرکت درجه ۳", "روسا و سایر کارکنان شرکت درجه ۳",
            "سرحفار", "حفار"
        ];

        // نرمال‌سازی برای تطبیق بهتر نام سطوح (حذف فاصله‌های داخلی، ZWNJ و یکسان‌سازی حروف عربی/فارسی)
        const toCanonical = (s) => App.utils.normalizeText(s || '').replace(/\s+/g, '');
        const customSortOrderCanonical = customSortOrder.map(toCanonical);
        const yearKeys = Object.keys(yearData);
        const canonicalToReal = new Map();
        yearKeys.forEach(k => { canonicalToReal.set(toCanonical(k), k); });

        // ساخت لیست مرتب‌شده بر اساس نام‌های ثابت، تضمین ۲۲ ردیف
        const ordered = customSortOrder.map(name => {
            const canon = toCanonical(name);
            const real = canonicalToReal.get(canon) || null;
            return { display: name, real };
        });

        // اضافه کردن سطوح خارج از لیست ثابت (در صورت وجود)
        const extras = yearKeys
            .filter(k => customSortOrderCanonical.indexOf(toCanonical(k)) === -1)
            .map(k => ({ display: k, real: k }));
        const headerLabels = ["سطح", "سقف حقوق پایه", "سقف حقوق و مزایا", "سقف کارانه", "خالص بدون ماموریت", "خالص با ماموریت"];
        DOM.tableThead.innerHTML = `<tr>${headerLabels.map(label => `<th>${label}</th>`).join('')}<th>عملیات</th></tr>`;
        let tbodyHtml = '';
        const renderRow = (displayName, keyForData, dataObj) => {
            const data = dataObj || {};
            return `<tr data-level-name="${keyForData}">
                <td><strong>${displayName}</strong></td>
                <td>${App.utils.formatPersianNumber(data.limit_base_30)}</td>
                <td>${App.utils.formatPersianNumber(data.limit_allowance)}</td>
                <td>${App.utils.formatPersianNumber(data.limit_bonus)}</td>
                <td>${App.utils.formatPersianNumber(data.limit_net_no_mission)}</td>
                <td>${App.utils.formatPersianNumber(data.limit_net_with_mission)}</td>
                <td class="actions-cell">
                    <button class="c-btn--icon edit" title="ویرایش سطح">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                    </button>
                    <button class="c-btn--icon delete" title="حذف سطح">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18">
                            <path d="M3 6h18"></path>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path>
                            <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            <line x1="10" y1="11" x2="10" y2="17"></line>
                            <line x1="14" y1="11" x2="14" y2="17"></line>
                        </svg>
                    </button>
                </td>
            </tr>`;
        };
        ordered.forEach(item => {
            const displayName = item.display;
            const keyForData = item.real || item.display;
            const dataObj = yearData[item.real || item.display];
            tbodyHtml += renderRow(displayName, keyForData, dataObj);
        });
        extras.forEach(item => {
            const dataObj = yearData[item.real];
            tbodyHtml += renderRow(item.display, item.real, dataObj);
        });
        DOM.tableTbody.innerHTML = tbodyHtml;
    }

    function openLevelForm(year, levelName = null) {
        if (!DOM.levelFormModal) cacheDOM();
        if (!DOM.levelFormModal) { console.error('levelFormModal not found'); return; }
        currentEditing = { year, level: levelName };
        const isEditing = levelName !== null;
        DOM.levelFormTitle.textContent = isEditing ? `ویرایش سطح: ${levelName}` : `افزودن سطح جدید برای سال ${year}`;
        const limitsByYear = App.state.get('limitsByYear');
        const levelData = isEditing ? (limitsByYear[year][levelName] || {}) : {};
        const fields = [
            { key: 'level', label: 'نام سطح', required: true, type: 'text' }, 
            { key: 'limit_base_30', label: 'سقف حقوق پایه (۳۰ روزه)', required: true, type: 'text' }, 
            { key: 'limit_allowance', label: 'سقف حقوق و مزایا', required: true, type: 'text' }, 
            { key: 'limit_bonus', label: 'سقف کارانه', required: true, type: 'text' }, 
            { key: 'limit_net_no_mission', label: 'سقف خالص بدون ماموریت', required: true, type: 'text' }, 
            { key: 'limit_net_with_mission', label: 'سقف خالص با ماموریت', required: true, type: 'text' }
        ];
        let formHtml = '';
        fields.forEach(field => {
            const value = isEditing ? (field.key === 'level' ? levelName : levelData[field.key]) : '';
            const valueFormatted = (field.key !== 'level' && value) ? App.utils.formatNumberWithComma(value) : value;
            formHtml += `<div class="form-group"><label for="field-${field.key}">${field.label} ${field.required ? '*' : ''}</label><input type="${field.type}" id="field-${field.key}" name="${field.key}" value="${valueFormatted}" ${field.key === 'level' && isEditing ? 'readonly' : ''} required></div>`;
        });
        DOM.levelFormBody.innerHTML = formHtml;
        // اعمال فرمت‌دهی اعداد با سپراتور هزارگان به تمام فیلدهای عددی
        fields.filter(f => f.type === 'text' && f.key !== 'level').forEach(f => {
            const inputField = document.getElementById(`field-${f.key}`);
            App.ui.applyNumberFormatting(inputField);
            // تنظیم کلاس برای فونت فارسی
            inputField.classList.add('persian-number');
        });
        openModalEl(DOM.levelFormModal);
    }

    function closeLevelForm() {
        if (DOM.levelForm) DOM.levelForm.reset();
        closeModalEl(DOM.levelFormModal);
    }

    function handleFormSubmit(event) {
        event.preventDefault();
        const formData = new FormData(DOM.levelForm);
        const newLevelData = {};
        let newLevelName = '';
        for (let [key, value] of formData.entries()) {
            if (key === 'level') newLevelName = value.trim();
            else newLevelData[key] = App.utils.parseNumberWithComma(value);
        }
        if (!newLevelName) { alert('نام سطح نمی‌تواند خالی باشد.'); return; }
        const limitsByYear = App.state.get('limitsByYear');
        const isEditing = currentEditing.level !== null;
        if (!isEditing && limitsByYear[currentEditing.year] && limitsByYear[currentEditing.year][newLevelName]) { alert(`سطح "${newLevelName}" از قبل برای سال ${currentEditing.year} وجود دارد.`); return; }
        if (isEditing && newLevelName !== currentEditing.level) delete limitsByYear[currentEditing.year][currentEditing.level];
        if (!limitsByYear[currentEditing.year]) limitsByYear[currentEditing.year] = {};
        limitsByYear[currentEditing.year][newLevelName] = newLevelData;
        App.state.set('limitsByYear', limitsByYear);
        App.ui.showLoading('در حال به‌روزرسانی وضعیت تخطی‌ها...');
        setTimeout(() => {
            const updatedData = App.importEngine.processAllCompliance(App.state.get('globalMonthlyData'), limitsByYear);
            App.state.set('globalMonthlyData', updatedData, { silent: true });
            App.ui.hideLoading();
            closeLevelForm(); // Corrected call
            renderTableForYear(currentEditing.year);
            // پس از به‌روزرسانی کامپلاینس، تب پیگیری را بازسازی می‌کنیم تا تیکت‌ها تازه شوند
            if (w.App && w.App.violations && typeof w.App.violations.initViolationsTab === 'function') {
                try { w.App.violations.initViolationsTab(); } catch (e) { console.warn('Failed to refresh Tracking Center:', e); }
            }
            alert('تغییرات با موفقیت ذخیره شد.');
        }, 50);
    }

    function handleTableClicks(event) {
        const target = event.target.closest('button.c-btn--icon');
        if (!target) return;
        const row = target.closest('tr');
        if (!row) return;
        const levelName = row.dataset.levelName;
        const currentYear = DOM.yearSelect.value;
        if (target.classList.contains('edit')) {
            openLevelForm(currentYear, levelName);
        }
        if (target.classList.contains('delete')) {
            if (confirm(`آیا از حذف سطح "${levelName}" برای سال ${currentYear} اطمینان دارید؟`)) {
                // TODO: Implement delete logic
                alert(`سطح "${levelName}" حذف خواهد شد.`);
            }
        }
    }

    function handleAddNewYear() {
        const newYear = prompt("لطفاً سال جدید را وارد کنید (مثال: 1405):");
        if (newYear && /^\d{4}$/.test(newYear)) {
            const limitsByYear = App.state.get('limitsByYear');
            
            // بررسی اینکه آیا سال جدید قبلاً وجود دارد یا خیر
            if (limitsByYear[newYear]) {
                alert(`سقف‌های سال ${newYear} قبلاً تعریف شده است.`);
                return;
            }
            
            // ایجاد ساختار سال جدید
            limitsByYear[newYear] = {};
            
            // ذخیره تغییرات در state
            App.state.set('limitsByYear', limitsByYear);
            
            // به‌روزرسانی فیلتر سال‌ها و انتخاب سال جدید
            populateYearFilter();
            DOM.yearSelect.value = newYear;
            renderTableForYear(newYear);
            
            alert(`سقف‌های سال ${newYear} با موفقیت ایجاد شد. اکنون می‌توانید سطوح مورد نظر را اضافه کنید.`);
        } else if (newYear) {
            alert("فرمت سال وارد شده صحیح نیست.");
        }
    }

    App.limitsManager = {
        init: function() {
            cacheDOM();
            console.log('✅ Limits Manager Initialized! modal exists:', !!DOM.modal);

            if (!DOM.modal) return;

            DOM.closeBtn?.addEventListener('click', closeLimitsModal);
            DOM.yearSelect?.addEventListener('change', (e) => renderTableForYear(e.target.value));
            DOM.addNewLevelBtn?.addEventListener('click', () => {
                const y = DOM.yearSelect?.value;
                if (y) openLevelForm(y); else alert('لطفاً ابتدا یک سال انتخاب کنید.');
            });
            DOM.addNewLimitsYearBtn?.addEventListener('click', handleAddNewYear);

            DOM.tableTbody?.addEventListener('click', handleTableClicks);

            DOM.levelForm?.addEventListener('submit', handleFormSubmit);
            DOM.closeLevelFormBtn?.addEventListener('click', closeLevelForm);
            DOM.cancelLevelFormBtn?.addEventListener('click', closeLevelForm);
        },
        openModal: openLimitsModal,
        closeModal: closeLimitsModal
    };

})(window);