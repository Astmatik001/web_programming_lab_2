(() => {
  'use strict';

  // ---------- Utilities ----------
  const STORAGE_KEY = 'todo_tasks_v1';

  function generateId() {
    return 'task_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
  }

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && typeof item === 'object')
        .map((item, index) => ({
          id: typeof item.id === 'string' ? item.id : generateId(),
          title: typeof item.title === 'string' ? item.title : '',
          date: typeof item.date === 'string' ? item.date : '',
          completed: Boolean(item.completed),
          order: typeof item.order === 'number' ? item.order : index,
        }))
        .sort((a, b) => a.order - b.order)
        .map((item, index) => ({ ...item, order: index }));
    } catch (e) {
      return [];
    }
  }

  function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }

  function normalizeOrders() {
    tasks.sort((a, b) => a.order - b.order);
    tasks.forEach((task, index) => {
      task.order = index;
    });
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const [year, month, day] = parts;
    return `${day}.${month}.${year}`;
  }

  function isOverdue(dateStr, completed) {
    if (!dateStr || completed) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dateStr + 'T00:00:00');
    return due < today;
  }

  function createElement(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  }

  function createLabeledInput({ id, labelText, type, value, placeholder, required, className }) {
    const wrapper = createElement('div', 'field');
    const label = createElement('label', 'field__label', labelText);
    label.setAttribute('for', id);
    const input = createElement('input', 'field__input' + (className ? ' ' + className : ''));
    input.type = type;
    input.id = id;
    input.value = value || '';
    if (placeholder) input.placeholder = placeholder;
    if (required) input.required = true;
    wrapper.append(label, input);
    return { wrapper, input, label };
  }

  function createLabeledSelect({ id, labelText, options, value }) {
    const wrapper = createElement('div', 'field');
    const label = createElement('label', 'field__label', labelText);
    label.setAttribute('for', id);
    const select = createElement('select', 'field__select');
    select.id = id;
    options.forEach((opt) => {
      const option = document.createElement('option');
      option.value = opt.value;
      option.textContent = opt.label;
      select.append(option);
    });
    select.value = value;
    wrapper.append(label, select);
    return { wrapper, select, label };
  }

  // ---------- State ----------
  let tasks = loadTasks();
  let filterStatus = 'all'; // all | active | completed
  let sortBy = 'manual'; // manual | date-asc | date-desc
  let searchQuery = '';
  let editingId = null;
  let dragTaskId = null;

  // ---------- DOM references ----------
  let listEl;
  let counterEl;
  let searchInput;
  let filterSelect;
  let sortSelect;
  let titleInput;
  let dateInput;

  // ---------- Core logic ----------
  function getVisibleTasks() {
    const query = searchQuery.trim().toLowerCase();
    let result = tasks.slice();

    if (filterStatus === 'active') {
      result = result.filter((t) => !t.completed);
    } else if (filterStatus === 'completed') {
      result = result.filter((t) => t.completed);
    }

    if (query) {
      result = result.filter((t) => t.title.toLowerCase().includes(query));
    }

    if (sortBy === 'date-asc') {
      result.sort((a, b) => compareDates(a.date, b.date, true));
    } else if (sortBy === 'date-desc') {
      result.sort((a, b) => compareDates(a.date, b.date, false));
    } else {
      result.sort((a, b) => a.order - b.order);
    }

    return result;
  }

  function compareDates(aDate, bDate, ascending) {
    // Empty dates go to the end in both modes.
    if (!aDate && !bDate) return 0;
    if (!aDate) return 1;
    if (!bDate) return -1;
    if (aDate === bDate) return 0;
    if (ascending) return aDate < bDate ? -1 : 1;
    return aDate > bDate ? -1 : 1;
  }

  function addTask(title, date) {
    const trimmed = title.trim();
    if (!trimmed) return false;
    const maxOrder = tasks.reduce((max, t) => Math.max(max, t.order), -1);
    const task = {
      id: generateId(),
      title: trimmed,
      date: date || '',
      completed: false,
      order: maxOrder + 1,
    };
    tasks.push(task);
    saveTasks();
    render();
    return true;
  }

  function deleteTask(id) {
    tasks = tasks.filter((t) => t.id !== id);
    if (editingId === id) editingId = null;
    normalizeOrders();
    saveTasks();
    render();
  }

  function toggleTask(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    saveTasks();
    render();
  }

  function startEdit(id) {
    editingId = id;
    render();
  }

  function cancelEdit() {
    editingId = null;
    render();
  }

  function saveEdit(id, newTitle, newDate) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return false;
    const trimmed = newTitle.trim();
    if (!trimmed) return false;
    task.title = trimmed;
    task.date = newDate || '';
    editingId = null;
    saveTasks();
    render();
    return true;
  }

  function syncManualOrderToVisible() {
    // Rebuild the full manual order so that currently visible tasks appear
    // in the order they are shown, while hidden tasks keep their relative positions.
    const visible = getVisibleTasks();
    normalizeOrders();
    const allManual = tasks.slice().sort((a, b) => a.order - b.order);
    const visibleIds = new Set(visible.map((t) => t.id));
    let vIndex = 0;
    const merged = allManual.map((t) => {
      if (visibleIds.has(t.id)) {
        const next = visible[vIndex];
        vIndex += 1;
        return next;
      }
      return t;
    });
    tasks = merged;
    tasks.forEach((t, i) => { t.order = i; });
  }

  function reorderTasks(draggedId, targetId) {
    if (!draggedId || !targetId || draggedId === targetId) return;

    // If the user drags while viewing a sorted/filtered list, lock in the
    // currently visible order as the new manual order first.
    if (sortBy !== 'manual' || filterStatus !== 'all' || searchQuery.trim()) {
      syncManualOrderToVisible();
    }

    normalizeOrders();
    const ordered = tasks.slice().sort((a, b) => a.order - b.order);
    const fromIndex = ordered.findIndex((t) => t.id === draggedId);
    const toIndex = ordered.findIndex((t) => t.id === targetId);
    if (fromIndex === -1 || toIndex === -1) return;

    const [moved] = ordered.splice(fromIndex, 1);
    ordered.splice(toIndex, 0, moved);
    ordered.forEach((task, index) => {
      task.order = index;
    });
    tasks = ordered;

    sortBy = 'manual';
    if (sortSelect) sortSelect.value = 'manual';
    saveTasks();
    render();
  }

  function moveTaskToEnd(draggedId) {
    if (!draggedId) return;
    if (sortBy !== 'manual' || filterStatus !== 'all' || searchQuery.trim()) {
      syncManualOrderToVisible();
    }
    normalizeOrders();
    const ordered = tasks.slice().sort((a, b) => a.order - b.order);
    const fromIndex = ordered.findIndex((t) => t.id === draggedId);
    if (fromIndex === -1) return;
    const [moved] = ordered.splice(fromIndex, 1);
    ordered.push(moved);
    ordered.forEach((task, index) => { task.order = index; });
    tasks = ordered;
    sortBy = 'manual';
    if (sortSelect) sortSelect.value = 'manual';
    saveTasks();
    render();
  }

  // ---------- Rendering ----------
  function render() {
    renderList();
    renderCounter();
  }

  function renderCounter() {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const active = total - completed;
    const visible = getVisibleTasks().length;
    counterEl.textContent = `Показано: ${visible} из ${total} | Активных: ${active} | Выполнено: ${completed}`;
  }

  function renderList() {
    listEl.innerHTML = '';
    const visibleTasks = getVisibleTasks();

    if (visibleTasks.length === 0) {
      const empty = createElement('li', 'task-list__empty');
      empty.textContent = tasks.length === 0
        ? 'Список задач пуст. Добавьте первую задачу.'
        : 'По выбранным условиям задач не найдено.';
      listEl.append(empty);
      return;
    }

    visibleTasks.forEach((task) => {
      listEl.append(createTaskItem(task));
    });
  }

  function createTaskItem(task) {
    const li = createElement('li', 'task');
    li.dataset.id = task.id;
    li.draggable = editingId !== task.id;

    if (task.completed) li.classList.add('task--completed');
    if (dragTaskId === task.id) li.classList.add('task--dragging');

    const handle = createElement('button', 'task__drag-handle', '⋮⋮');
    handle.type = 'button';
    handle.title = 'Перетащите для изменения порядка';
    handle.setAttribute('aria-label', 'Перетащить задачу');
    handle.addEventListener('mousedown', () => {
      li.draggable = editingId !== task.id;
    });

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'task__checkbox';
    checkbox.checked = task.completed;
    checkbox.id = `check-${task.id}`;
    checkbox.setAttribute('aria-label', `Отметить задачу "${task.title}" как выполненную`);
    checkbox.addEventListener('change', () => toggleTask(task.id));

    const content = createElement('div', 'task__content');

    if (editingId === task.id) {
      content.append(createEditForm(task));
    } else {
      const title = createElement('p', 'task__title', task.title);
      const meta = createElement('div', 'task__meta');

      const dateSpan = createElement('span', 'task__date');
      if (task.date) {
        dateSpan.textContent = `Срок: ${formatDate(task.date)}`;
        if (isOverdue(task.date, task.completed)) {
          dateSpan.classList.add('task__date--overdue');
          dateSpan.textContent += ' (просрочено)';
        }
      } else {
        dateSpan.textContent = 'Без даты';
        dateSpan.classList.add('task__date--empty');
      }
      meta.append(dateSpan);

      if (task.completed) {
        const badge = createElement('span', 'task__badge', 'Выполнено');
        meta.append(badge);
      }

      content.append(title, meta);
    }

    const actions = createElement('div', 'task__actions');
    if (editingId !== task.id) {
      const editBtn = createElement('button', 'btn btn--secondary btn--small', 'Редактировать');
      editBtn.type = 'button';
      editBtn.addEventListener('click', () => startEdit(task.id));

      const deleteBtn = createElement('button', 'btn btn--danger btn--small', 'Удалить');
      deleteBtn.type = 'button';
      deleteBtn.addEventListener('click', () => deleteTask(task.id));

      actions.append(editBtn, deleteBtn);
    }

    li.append(handle, checkbox, content, actions);

    li.addEventListener('dragstart', (e) => {
      if (editingId === task.id) {
        e.preventDefault();
        return;
      }
      dragTaskId = task.id;
      li.classList.add('task--dragging');
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData('text/plain', task.id);
      } catch (err) {
        // Ignore browser-specific errors.
      }
    });

    li.addEventListener('dragend', () => {
      dragTaskId = null;
      li.classList.remove('task--dragging');
      listEl.querySelectorAll('.task--dragging').forEach((el) => el.classList.remove('task--dragging'));
      listEl.querySelectorAll('.task--drag-over').forEach((el) => el.classList.remove('task--drag-over'));
    });

    li.addEventListener('dragover', (e) => {
      if (!dragTaskId || dragTaskId === task.id) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      li.classList.add('task--drag-over');
    });

    li.addEventListener('dragleave', (e) => {
      if (!li.contains(e.relatedTarget)) {
        li.classList.remove('task--drag-over');
      }
    });

    li.addEventListener('drop', (e) => {
      e.preventDefault();
      li.classList.remove('task--drag-over');
      const sourceId = dragTaskId || (() => {
        try { return e.dataTransfer.getData('text/plain'); } catch (err) { return ''; }
      })();
      dragTaskId = null;
      if (sourceId && sourceId !== task.id) {
        reorderTasks(sourceId, task.id);
      }
    });

    return li;
  }

  function createEditForm(task) {
    const form = createElement('form', 'task__edit-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const ok = saveEdit(task.id, titleField.input.value, dateField.input.value);
      if (!ok) {
        titleField.input.focus();
        titleField.input.setCustomValidity('Введите название задачи');
        titleField.input.reportValidity();
        titleField.input.addEventListener('input', () => titleField.input.setCustomValidity(''), { once: true });
      }
    });

    const titleField = createLabeledInput({
      id: `edit-title-${task.id}`,
      labelText: 'Название',
      type: 'text',
      value: task.title,
      placeholder: 'Название задачи',
      required: true,
    });
    titleField.input.setAttribute('maxlength', '120');

    const dateField = createLabeledInput({
      id: `edit-date-${task.id}`,
      labelText: 'Дата',
      type: 'date',
      value: task.date,
    });

    const saveBtn = createElement('button', 'btn btn--primary btn--small', 'Сохранить');
    saveBtn.type = 'submit';

    const cancelBtn = createElement('button', 'btn btn--secondary btn--small', 'Отмена');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => cancelEdit());

    form.append(titleField.wrapper, dateField.wrapper, saveBtn, cancelBtn);
    return form;
  }

  // ---------- Page building ----------
  function buildPage() {
    // Inject stylesheet (HTML keeps only base skeleton + script connection).
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'style.css';
    document.head.append(link);

    const page = createElement('div', 'page');

    const header = createElement('header', 'header');
    const title = createElement('h1', 'header__title', 'To-Do List');
    const subtitle = createElement('p', 'header__subtitle', 'Планируйте задачи, отслеживайте прогресс и держите всё под контролем.');
    header.append(title, subtitle);

    const main = createElement('main', 'main');

    // Add form section
    const formSection = createElement('section', 'card');
    formSection.setAttribute('aria-labelledby', 'add-task-title');
    const formTitle = createElement('h2', 'section-title', 'Новая задача');
    formTitle.id = 'add-task-title';

    const form = createElement('form', 'todo-form');
    const titleField = createLabeledInput({
      id: 'task-title',
      labelText: 'Название задачи',
      type: 'text',
      value: '',
      placeholder: 'Например: Подготовить отчёт',
      required: true,
    });
    titleInput = titleField.input;
    titleInput.setAttribute('maxlength', '120');

    const dateField = createLabeledInput({
      id: 'task-date',
      labelText: 'Дата',
      type: 'date',
      value: '',
    });
    dateInput = dateField.input;

    const submitBtn = createElement('button', 'btn btn--primary todo-form__submit', 'Добавить задачу');
    submitBtn.type = 'submit';

    form.append(titleField.wrapper, dateField.wrapper, submitBtn);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const ok = addTask(titleInput.value, dateInput.value);
      if (!ok) {
        titleInput.focus();
        return;
      }
      titleInput.value = '';
      dateInput.value = '';
      titleInput.focus();
    });

    formSection.append(formTitle, form);

    // Controls section
    const controlsSection = createElement('section', 'card');
    controlsSection.setAttribute('aria-labelledby', 'controls-title');
    const controlsTitle = createElement('h2', 'section-title', 'Поиск и фильтры');
    controlsTitle.id = 'controls-title';

    const controls = createElement('div', 'controls');

    const searchField = createLabeledInput({
      id: 'search-input',
      labelText: 'Поиск по названию',
      type: 'search',
      value: '',
      placeholder: 'Введите часть названия...',
    });
    searchField.wrapper.classList.add('controls__search');
    searchInput = searchField.input;
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      render();
    });

    const filterField = createLabeledSelect({
      id: 'filter-status',
      labelText: 'Статус',
      value: filterStatus,
      options: [
        { value: 'all', label: 'Все задачи' },
        { value: 'active', label: 'Невыполненные' },
        { value: 'completed', label: 'Выполненные' },
      ],
    });
    filterSelect = filterField.select;
    filterSelect.addEventListener('change', (e) => {
      filterStatus = e.target.value;
      render();
    });

    const sortField = createLabeledSelect({
      id: 'sort-by',
      labelText: 'Сортировка по дате',
      value: sortBy,
      options: [
        { value: 'manual', label: 'Вручную (drag-and-drop)' },
        { value: 'date-asc', label: 'Сначала ранние' },
        { value: 'date-desc', label: 'Сначала поздние' },
      ],
    });
    sortSelect = sortField.select;
    sortSelect.addEventListener('change', (e) => {
      sortBy = e.target.value;
      render();
    });

    controls.append(searchField.wrapper, filterField.wrapper, sortField.wrapper);
    controlsSection.append(controlsTitle, controls);

    // List section
    const listSection = createElement('section', 'card');
    listSection.setAttribute('aria-labelledby', 'list-title');

    const listHeader = createElement('div', 'list-header');
    const listTitle = createElement('h2', 'section-title', 'Список задач');
    listTitle.id = 'list-title';
    listTitle.style.marginBottom = '0';

    counterEl = createElement('p', 'list-header__meta', '');
    listHeader.append(listTitle, counterEl);

    listEl = createElement('ul', 'task-list');
    listEl.id = 'task-list';
    listEl.setAttribute('aria-label', 'Список задач');

    listEl.addEventListener('dragover', (e) => {
      if (!dragTaskId) return;
      if (e.target === listEl) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      }
    });
    listEl.addEventListener('drop', (e) => {
      if (e.target !== listEl) return;
      e.preventDefault();
      if (!dragTaskId) return;
      const sourceId = dragTaskId;
      dragTaskId = null;
      moveTaskToEnd(sourceId);
    });

    listSection.append(listHeader, listEl);

    const footer = createElement('footer', 'footer');
    footer.textContent = 'Данные сохраняются автоматически в localStorage вашего браузера.';

    main.append(formSection, controlsSection, listSection);
    page.append(header, main, footer);
    document.body.append(page);
  }

  // ---------- Init ----------
  function init() {
    buildPage();
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
