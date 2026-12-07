(() => {
  'use strict';

  function createElement(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  }

  function createLabeledInput({ id, labelText, type, value, placeholder, required }) {
    const wrapper = createElement('div', 'field');
    const label = createElement('label', 'field__label', labelText);
    label.setAttribute('for', id);
    const input = createElement('input', 'field__input');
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

  function formatDate(dateStr) {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const [year, month, day] = parts;
    return `${day}.${month}.${year}`;
  }

  // ---------- Static task (layout demo) ----------
  function createStaticTask({ title, date, completed, overdue }) {
    const li = createElement('li', 'task');
    if (completed) li.classList.add('task--completed');

    const handle = createElement('button', 'task__drag-handle', '⋮⋮');
    handle.type = 'button';
    handle.disabled = true;
    handle.setAttribute('aria-label', 'Перетащить задачу');

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'task__checkbox';
    checkbox.checked = completed;
    checkbox.disabled = true;
    checkbox.setAttribute('aria-label', 'Отметить задачу как выполненную');

    const content = createElement('div', 'task__content');
    const titleEl = createElement('p', 'task__title', title);
    const meta = createElement('div', 'task__meta');

    const dateSpan = createElement('span', 'task__date');
    if (date) {
      dateSpan.textContent = `Срок: ${formatDate(date)}`;
      if (overdue) {
        dateSpan.classList.add('task__date--overdue');
        dateSpan.textContent += ' (просрочено)';
      }
    } else {
      dateSpan.textContent = 'Без даты';
      dateSpan.classList.add('task__date--empty');
    }
    meta.append(dateSpan);

    if (completed) {
      meta.append(createElement('span', 'task__badge', 'Выполнено'));
    }

    content.append(titleEl, meta);

    const actions = createElement('div', 'task__actions');
    const editBtn = createElement('button', 'btn btn--secondary btn--small', 'Редактировать');
    editBtn.type = 'button';
    editBtn.disabled = true;
    const deleteBtn = createElement('button', 'btn btn--danger btn--small', 'Удалить');
    deleteBtn.type = 'button';
    deleteBtn.disabled = true;
    actions.append(editBtn, deleteBtn);

    li.append(handle, checkbox, content, actions);
    return li;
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
    header.append(
      createElement('h1', 'header__title', 'To-Do List'),
      createElement('p', 'header__subtitle', 'Планируйте задачи, отслеживайте прогресс и держите всё под контролем.')
    );

    const main = createElement('main', 'main');

    // Add form section (disabled on layout stage)
    const formSection = createElement('section', 'card');
    formSection.setAttribute('aria-labelledby', 'add-task-title');
    const formTitle = createElement('h2', 'section-title', 'Новая задача');
    formTitle.id = 'add-task-title';

    const form = createElement('form', 'todo-form');
    form.addEventListener('submit', (e) => e.preventDefault());

    const titleField = createLabeledInput({
      id: 'task-title',
      labelText: 'Название задачи',
      type: 'text',
      value: '',
      placeholder: 'Например: Подготовить отчёт',
      required: true,
    });
    titleField.input.disabled = true;

    const dateField = createLabeledInput({
      id: 'task-date',
      labelText: 'Дата',
      type: 'date',
      value: '',
    });
    dateField.input.disabled = true;

    const submitBtn = createElement('button', 'btn btn--primary todo-form__submit', 'Добавить задачу');
    submitBtn.type = 'submit';
    submitBtn.disabled = true;

    form.append(titleField.wrapper, dateField.wrapper, submitBtn);
    formSection.append(formTitle, form);

    // Controls section (disabled on layout stage)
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
    searchField.input.disabled = true;

    const filterField = createLabeledSelect({
      id: 'filter-status',
      labelText: 'Статус',
      value: 'all',
      options: [
        { value: 'all', label: 'Все задачи' },
        { value: 'active', label: 'Невыполненные' },
        { value: 'completed', label: 'Выполненные' },
      ],
    });
    filterField.select.disabled = true;

    const sortField = createLabeledSelect({
      id: 'sort-by',
      labelText: 'Сортировка по дате',
      value: 'manual',
      options: [
        { value: 'manual', label: 'По порядку добавления' },
        { value: 'date-asc', label: 'Сначала ранние' },
        { value: 'date-desc', label: 'Сначала поздние' },
      ],
    });
    sortField.select.disabled = true;

    controls.append(searchField.wrapper, filterField.wrapper, sortField.wrapper);
    controlsSection.append(controlsTitle, controls);

    // List section with static sample tasks
    const listSection = createElement('section', 'card');
    listSection.setAttribute('aria-labelledby', 'list-title');

    const listHeader = createElement('div', 'list-header');
    const listTitle = createElement('h2', 'section-title', 'Список задач');
    listTitle.id = 'list-title';
    listTitle.style.marginBottom = '0';
    const counter = createElement('p', 'list-header__meta', 'Показано: 3 из 3 | Активных: 2 | Выполнено: 1');
    listHeader.append(listTitle, counter);

    const listEl = createElement('ul', 'task-list');
    listEl.id = 'task-list';
    listEl.setAttribute('aria-label', 'Список задач');

    const samples = [
      { title: 'Подготовить отчёт по лабораторной работе', date: '2026-12-10', completed: false, overdue: false },
      { title: 'Проверить домашнее задание', date: '2026-12-05', completed: true, overdue: false },
      { title: 'Сдать проект', date: '2026-12-01', completed: false, overdue: true },
    ];
    samples.forEach((sample) => listEl.append(createStaticTask(sample)));

    listSection.append(listHeader, listEl);

    const footer = createElement(
      'footer',
      'footer',
    );

    main.append(formSection, controlsSection, listSection);
    page.append(header, main, footer);
    document.body.append(page);
  }

  // ---------- Init ----------
  function init() {
    buildPage();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
