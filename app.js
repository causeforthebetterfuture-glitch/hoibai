(() => {
  'use strict';

  const STORAGE_KEY = 'hoibai.v1';
  const THEME_KEY = 'hoibai.theme';
  const MAX_IMAGE_SIDE = 1400;
  const MAX_SENT_IMAGES = 2;
  const MAX_RETRIES = 4;
  const SLOW_AFTER_MS = 6000;
  const DIRECT_API_URL = 'https://text.pollinations.ai/openai';
  const DIRECT_MODEL = 'openai-fast';
  const DIRECT_HISTORY = 24;

  const SUBJECTS = [
    { id: 'auto', label: 'Mọi môn' },
    { id: 'toan', label: 'Toán' },
    { id: 'ly', label: 'Vật lí' },
    { id: 'hoa', label: 'Hóa học' },
    { id: 'sinh', label: 'Sinh học' },
    { id: 'van', label: 'Ngữ văn' },
    { id: 'anh', label: 'Tiếng Anh' },
    { id: 'su', label: 'Lịch sử' },
    { id: 'dia', label: 'Địa lí' },
    { id: 'tin', label: 'Tin học' },
  ];

  const GRADES = [
    { id: 'auto', label: 'Mọi lớp' },
    ...Array.from({ length: 12 }, (_, index) => ({ id: `l${index + 1}`, label: `Lớp ${index + 1}` })),
    { id: 'dh', label: 'Đại học' },
  ];

  const MODES = [
    {
      id: 'giai',
      label: 'Giải chi tiết',
      placeholder: 'Gõ đề bài của bạn vào đây…',
      placeholderVision: 'Gõ đề bài hoặc dán ảnh đề vào đây…',
      followups: ['Giải thích dễ hiểu hơn', 'Cho mình một bài tương tự để luyện', 'Tóm tắt kiến thức cần nhớ'],
    },
    {
      id: 'goiy',
      label: 'Chỉ gợi ý',
      placeholder: 'Gõ đề bài, mình gợi ý để bạn tự giải…',
      followups: ['Gợi ý thêm một chút nữa', 'Mình đã thử rồi, cho mình xem lời giải'],
    },
    {
      id: 'cham',
      label: 'Chấm bài làm',
      placeholder: 'Gõ đề và bài làm của bạn vào đây…',
      placeholderVision: 'Gõ đề và bài làm, hoặc dán ảnh bài làm…',
      followups: ['Giải thích lại chỗ mình sai', 'Cho mình một bài tương tự để luyện'],
    },
  ];

  const EXAMPLES = {
    auto: [
      { subject: 'toan', text: 'Giải phương trình x² − 5x + 6 = 0' },
      { subject: 'ly', text: 'Vì sao lên núi cao thì nước sôi ở nhiệt độ thấp hơn 100°C?' },
      { subject: 'anh', text: 'Phân biệt thì hiện tại hoàn thành và quá khứ đơn, kèm ví dụ' },
      { subject: 'van', text: 'Lập dàn ý phân tích hình tượng người lính trong bài thơ “Đồng chí”' },
    ],
    toan: [
      'Giải phương trình x² − 5x + 6 = 0',
      'Tìm giá trị nhỏ nhất của biểu thức y = x² − 4x + 7',
      'Chứng minh tổng ba góc trong một tam giác bằng 180°',
      'Lớp có 40 học sinh, 60% là nữ. Hỏi lớp có bao nhiêu bạn nam?',
    ],
    ly: [
      'Xe đi 120 km trong 2 giờ, rồi 60 km trong 1,5 giờ. Tính vận tốc trung bình.',
      'Vì sao lên núi cao thì nước sôi ở nhiệt độ thấp hơn 100°C?',
      'Phát biểu định luật Ôm và cho một ví dụ tính toán',
      'Vật 2 kg rơi tự do từ độ cao 20 m. Tính vận tốc khi chạm đất (g = 10 m/s²).',
    ],
    hoa: [
      'Cân bằng phương trình: Fe + O₂ → Fe₃O₄',
      'Tính khối lượng NaOH cần để trung hòa 200 ml dung dịch HCl 1M',
      'Phân biệt liên kết ion và liên kết cộng hóa trị',
      'Tính số mol có trong 11,2 lít khí CO₂ ở điều kiện tiêu chuẩn',
    ],
    sinh: [
      'So sánh nguyên phân và giảm phân',
      'Quang hợp diễn ra qua những giai đoạn nào?',
      'Lai Aa × Aa cho tỉ lệ kiểu gen và kiểu hình ở đời con thế nào?',
      'Vì sao nhóm máu O được gọi là nhóm máu chuyên cho?',
    ],
    van: [
      'Lập dàn ý phân tích hình tượng người lính trong bài thơ “Đồng chí”',
      'Câu “Mặt trời xuống biển như hòn lửa” dùng biện pháp tu từ gì, tác dụng ra sao?',
      'Cách viết mở bài cho bài văn nghị luận xã hội',
      'Phân biệt ẩn dụ và hoán dụ, kèm ví dụ',
    ],
    anh: [
      'Phân biệt thì hiện tại hoàn thành và quá khứ đơn, kèm ví dụ',
      'Sửa lỗi câu: “She don’t went to school yesterday.”',
      'Chuyển sang câu bị động: “They built this bridge in 1990.”',
      'Khi nào dùng “a”, “an”, “the”?',
    ],
    su: [
      'Nguyên nhân thắng lợi của Cách mạng tháng Tám năm 1945',
      'Ý nghĩa lịch sử của chiến thắng Điện Biên Phủ năm 1954',
      'Tóm tắt diễn biến ba lần kháng chiến chống quân Mông – Nguyên',
      'Vì sao Nguyễn Tất Thành ra đi tìm đường cứu nước năm 1911?',
    ],
    dia: [
      'Vì sao nước ta có khí hậu nhiệt đới ẩm gió mùa?',
      'Trình bày đặc điểm tự nhiên của Đồng bằng sông Cửu Long',
      'Giải thích hiện tượng ngày đêm dài ngắn theo mùa',
      'Cách nhận xét một biểu đồ cột về dân số',
    ],
    tin: [
      'Viết chương trình Python kiểm tra một số có phải số nguyên tố',
      'Giải thích thuật toán tìm kiếm nhị phân bằng ví dụ',
      'Vòng lặp for và while khác nhau thế nào?',
      'Đổi số 45 từ hệ thập phân sang hệ nhị phân',
    ],
  };

  const $ = (id) => document.getElementById(id);
  const els = {
    sidebar: $('sidebar'),
    scrim: $('scrim'),
    openSidebar: $('openSidebar'),
    closeSidebar: $('closeSidebar'),
    newChat: $('newChat'),
    historyList: $('historyList'),
    historyEmpty: $('historyEmpty'),
    themeToggle: $('themeToggle'),
    themeIcon: $('themeIcon'),
    themeLabel: $('themeLabel'),
    main: $('main'),
    chatTitle: $('chatTitle'),
    subjectSelect: $('subjectSelect'),
    gradeSelect: $('gradeSelect'),
    thread: $('thread'),
    messages: $('messages'),
    composer: $('composer'),
    modes: $('modes'),
    attachment: $('attachment'),
    attachmentImg: $('attachmentImg'),
    removeAttachment: $('removeAttachment'),
    input: $('input'),
    attachBtn: $('attachBtn'),
    fileInput: $('fileInput'),
    composerHint: $('composerHint'),
    sendBtn: $('sendBtn'),
    sendIcon: $('sendIcon'),
    dropzone: $('dropzone'),
    toast: $('toast'),
  };

  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const config = { vision: false, freeTier: false, direct: false };
  const state = loadState();
  let draft = createConversation();
  let activeId = draft.id;
  let stream = null;
  let attachment = null;
  let pinned = true;
  let frame = 0;
  let toastTimer = 0;
  let dragDepth = 0;

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function label(list, id) {
    return (list.find((item) => item.id === id) || list[0]).label;
  }

  function modeOf(id) {
    return MODES.find((mode) => mode.id === id) || MODES[0];
  }

  function loadState() {
    const fallback = { convs: [], prefs: { subject: 'auto', grade: 'auto', mode: 'giai' } };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved || !Array.isArray(saved.convs)) return fallback;
      const convs = saved.convs.filter((conv) => conv && conv.id && Array.isArray(conv.messages));
      for (const conv of convs) {
        for (const message of conv.messages) {
          if (message.role === 'assistant' && !message.content && !message.error) {
            message.error = 'Câu trả lời bị gián đoạn trước khi hoàn thành.';
          }
        }
      }
      return { convs, prefs: { ...fallback.prefs, ...(saved.prefs || {}) } };
    } catch {
      return fallback;
    }
  }

  function serialize() {
    return JSON.stringify({
      prefs: state.prefs,
      convs: state.convs.map((conv) => ({
        ...conv,
        messages: conv.messages.map(({ pending, wait, slow, ...message }) => message),
      })),
    });
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, serialize());
      return;
    } catch {}
    const oldestFirst = [...state.convs].sort((a, b) => a.updatedAt - b.updatedAt);
    for (const conv of oldestFirst) {
      let stripped = false;
      for (const message of conv.messages) {
        if (!message.image) continue;
        delete message.image;
        message.imageDropped = true;
        stripped = true;
      }
      if (!stripped) continue;
      try {
        localStorage.setItem(STORAGE_KEY, serialize());
        return;
      } catch {}
    }
  }

  function createConversation() {
    return {
      id: uid(),
      title: '',
      subject: state.prefs.subject,
      grade: state.prefs.grade,
      mode: state.prefs.mode,
      messages: [],
      updatedAt: Date.now(),
    };
  }

  function activeConv() {
    return state.convs.find((conv) => conv.id === activeId) || draft;
  }

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'html') node.innerHTML = value;
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else node.setAttribute(key, value === true ? '' : value);
    }
    for (const child of children.flat()) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child);
    }
    return node;
  }

  function icon(name) {
    const namespace = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(namespace, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(namespace, 'use');
    use.setAttribute('href', `#i-${name}`);
    svg.append(use);
    return svg;
  }

  function relativeTime(timestamp) {
    const minutes = Math.floor((Date.now() - timestamp) / 60000);
    if (minutes < 1) return 'Vừa xong';
    if (minutes < 60) return `${minutes} phút trước`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} giờ trước`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'Hôm qua';
    if (days < 7) return `${days} ngày trước`;
    return new Date(timestamp).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
  }

  if (window.DOMPurify) {
    DOMPurify.addHook('afterSanitizeAttributes', (node) => {
      if (node.tagName !== 'A') return;
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
    });
  }

  function looksLikeMath(tex) {
    if (!tex.trim()) return false;
    const padStart = /^\s/.test(tex);
    const padEnd = /\s$/.test(tex);
    if (!padStart && !padEnd) return true;
    if (/[\\^_={}]/.test(tex)) return true;
    return padStart && padEnd && tex.length <= 40 && /^[A-Za-z0-9\s+\-*/().,<>|!':%]+$/.test(tex);
  }

  function renderMarkdown(source) {
    const formulas = [];
    const stash = (tex, display) => `\uE000${formulas.push({ tex, display }) - 1}\uE001`;
    const text = source
      .split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/g)
      .map((part, index) => {
        if (index % 2 === 1) return part;
        return part
          .replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => stash(tex, true))
          .replace(/\\\[([\s\S]+?)\\\]/g, (_, tex) => stash(tex, true))
          .replace(/\\\(([\s\S]+?)\\\)/g, (_, tex) => stash(tex, false))
          .replace(/(^|[^\\$\w])\$(?!\$)((?:\\[\s\S]|[^$\\\n])+?)\$(?![\d$])/g, (match, before, tex) =>
            looksLikeMath(tex) ? before + stash(tex, false) : match
          );
      })
      .join('');

    const html = DOMPurify.sanitize(marked.parse(text, { gfm: true, breaks: true }), {
      FORBID_TAGS: ['img', 'style', 'form', 'input', 'button', 'iframe', 'video', 'audio', 'picture', 'svg'],
    });

    return html.replace(/\uE000(\d+)\uE001/g, (_, index) => {
      const formula = formulas[Number(index)];
      try {
        return katex.renderToString(formula.tex.trim(), {
          displayMode: formula.display,
          throwOnError: false,
          strict: false,
        });
      } catch {
        return el('code', { text: formula.tex }).outerHTML;
      }
    });
  }

  function enhance(root) {
    for (const paragraph of root.querySelectorAll('p')) {
      const first = paragraph.firstChild;
      if (first && first.nodeName === 'STRONG' && /^(đáp số|đáp án|kết luận)/iu.test(first.textContent.trim())) {
        paragraph.classList.add('answer');
      }
    }
    for (const table of root.querySelectorAll('table')) {
      const wrap = el('div', { class: 'table-wrap' });
      table.replaceWith(wrap);
      wrap.append(table);
    }
    for (const pre of root.querySelectorAll('pre')) {
      const wrap = el('div', { class: 'code-block' });
      pre.replaceWith(wrap);
      wrap.append(pre, el('button', { class: 'code-block__copy', type: 'button', dataset: { action: 'copy-code' }, text: 'Chép' }));
    }
  }

  function renderSelects() {
    const conv = activeConv();
    if (!els.subjectSelect.options.length) {
      els.subjectSelect.append(...SUBJECTS.map((item) => el('option', { value: item.id, text: item.label })));
      els.gradeSelect.append(...GRADES.map((item) => el('option', { value: item.id, text: item.label })));
    }
    els.subjectSelect.value = conv.subject;
    els.gradeSelect.value = conv.grade;
  }

  function renderModes() {
    const conv = activeConv();
    els.modes.replaceChildren(
      ...MODES.map((mode) =>
        el('button', {
          class: 'mode',
          type: 'button',
          role: 'radio',
          'aria-checked': String(mode.id === conv.mode),
          tabindex: mode.id === conv.mode ? '0' : '-1',
          dataset: { mode: mode.id },
          text: mode.label,
        })
      )
    );
    const mode = modeOf(conv.mode);
    els.input.placeholder = (config.vision && mode.placeholderVision) || mode.placeholder;
  }

  function renderSidebar() {
    const convs = [...state.convs].sort((a, b) => b.updatedAt - a.updatedAt);
    els.historyEmpty.hidden = convs.length > 0;
    els.historyList.replaceChildren(
      ...convs.map((conv) =>
        el(
          'li',
          { class: `history__item${conv.id === activeId ? ' is-active' : ''}` },
          el(
            'button',
            {
              class: 'history__open',
              type: 'button',
              dataset: { open: conv.id },
              'aria-current': conv.id === activeId ? 'true' : null,
            },
            el('span', { class: 'history__title', text: conv.title || 'Bài chưa đặt tên' }),
            el('span', { class: 'history__meta', text: `${label(SUBJECTS, conv.subject)} · ${relativeTime(conv.updatedAt)}` })
          ),
          el(
            'button',
            {
              class: 'icon-btn history__delete',
              type: 'button',
              dataset: { delete: conv.id },
              'aria-label': `Xóa bài “${conv.title || 'chưa đặt tên'}”`,
              title: 'Xóa bài này',
            },
            icon('trash')
          )
        )
      )
    );
  }

  function welcomeEl(conv) {
    const examples = (EXAMPLES[conv.subject] || EXAMPLES.auto).map((item) =>
      typeof item === 'string' ? { subject: conv.subject, text: item } : item
    );
    return el(
      'section',
      { class: 'welcome' },
      el('h2', { class: 'welcome__title', html: 'Bạn đang <em>vướng bài</em> nào?' }),
      el('p', {
        class: 'welcome__lead',
        text: `${
          config.vision ? 'Gõ đề, dán ảnh chụp đề bài, hoặc thử một câu mẫu bên dưới.' : 'Gõ đề bài, hoặc thử một câu mẫu bên dưới.'
        } Mình giải thích từng bước để bạn hiểu chứ không chỉ chép đáp án.`,
      }),
      el(
        'div',
        { class: 'chips', role: 'group', 'aria-label': 'Chọn môn học' },
        SUBJECTS.map((item) =>
          el('button', {
            class: 'chip',
            type: 'button',
            'aria-pressed': String(item.id === conv.subject),
            dataset: { action: 'subject', value: item.id },
            text: item.label,
          })
        )
      ),
      el(
        'div',
        { class: 'examples' },
        examples.map((example) =>
          el(
            'button',
            { class: 'example', type: 'button', dataset: { action: 'example', text: example.text } },
            el('span', { class: 'example__tag', text: label(SUBJECTS, example.subject) }),
            el('span', { class: 'example__text', text: example.text })
          )
        )
      )
    );
  }

  function userMessageEl(message) {
    return el(
      'article',
      { class: 'msg msg--user', dataset: { id: message.id }, 'aria-label': 'Bạn hỏi' },
      el(
        'div',
        { class: 'msg__bubble' },
        message.image && el('img', { class: 'msg__image', src: message.image, alt: 'Ảnh đề bài bạn đã gửi' }),
        message.imageDropped && el('div', { class: 'msg__image-note', text: 'Ảnh đã được gỡ để tiết kiệm bộ nhớ trình duyệt.' }),
        message.content && el('div', { class: 'msg__text', text: message.content })
      )
    );
  }

  function aiMessageEl(message, isLast) {
    const body = el(
      'div',
      { class: 'msg__body' },
      el(
        'div',
        { class: 'msg__meta' },
        el('strong', { text: 'Hỏi Bài' }),
        el('span', { class: 'msg__mode', text: modeOf(message.mode).label })
      )
    );

    if (message.content) {
      const content = el('div', { class: 'md', html: renderMarkdown(message.content) });
      enhance(content);
      body.append(content);
    }

    if (message.wait) {
      body.append(
        el(
          'div',
          { class: 'notice' },
          icon('clock'),
          el(
            'div',
            { class: 'notice__body' },
            message.wait.freeTier
              ? 'Bản miễn phí đang giới hạn tốc độ trả lời. Câu hỏi của bạn sẽ tự gửi lại sau '
              : 'AI đang nhận quá nhiều câu hỏi. Câu hỏi của bạn sẽ tự gửi lại sau ',
            el('span', { class: 'notice__count', text: `${message.wait.left} giây` }),
            '.'
          )
        )
      );
    } else if (message.pending && !message.content) {
      body.append(
        el(
          'div',
          { class: 'thinking' },
          el('span', { class: 'thinking__dots', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')),
          !message.slow
            ? 'Đang đọc đề…'
            : config.freeTier
              ? 'Bản miễn phí trả lời khoảng 45 giây một câu. Câu của bạn đang xếp hàng…'
              : 'AI đang bận, bạn chờ thêm một chút nhé…'
        )
      );
    }

    if (message.error) {
      body.append(
        el('div', { class: 'notice notice--error', role: 'alert' }, icon('alert'), el('div', { class: 'notice__body', text: message.error }))
      );
    }

    if (!message.pending) {
      const actions = el('div', { class: 'msg__actions' });
      if (message.content) {
        actions.append(el('button', { class: 'text-btn', type: 'button', dataset: { action: 'copy' } }, icon('copy'), 'Chép'));
      }
      if (isLast) {
        actions.append(
          el('button', { class: 'text-btn', type: 'button', dataset: { action: 'regenerate' } }, icon('refresh'), message.error ? 'Thử lại' : 'Trả lời lại')
        );
      }
      if (actions.children.length) body.append(actions);

      if (isLast && message.content && !message.error) {
        body.append(
          el(
            'div',
            { class: 'followups' },
            modeOf(message.mode).followups.map((text) =>
              el('button', { class: 'followup', type: 'button', dataset: { action: 'followup', text }, text })
            )
          )
        );
      }
    }

    return el(
      'article',
      { class: 'msg msg--ai', dataset: { id: message.id }, 'aria-label': 'Hỏi Bài trả lời' },
      el('div', { class: 'msg__mark', 'aria-hidden': 'true', text: '?' }),
      body
    );
  }

  function messageEl(conv, message) {
    if (message.role === 'user') return userMessageEl(message);
    return aiMessageEl(message, conv.messages[conv.messages.length - 1] === message);
  }

  function renderThread() {
    const conv = activeConv();
    const empty = conv.messages.length === 0;
    els.main.classList.toggle('is-empty', empty);
    els.chatTitle.textContent = conv.title || 'Bài mới';
    els.messages.replaceChildren(...(empty ? [welcomeEl(conv)] : conv.messages.map((message) => messageEl(conv, message))));
  }

  function refreshMessage(message) {
    const conv = activeConv();
    if (!conv.messages.includes(message)) return;
    const current = els.messages.querySelector(`[data-id="${message.id}"]`);
    if (!current) return;
    current.replaceWith(messageEl(conv, message));
    if (pinned) scrollToBottom();
  }

  function scheduleRefresh(message) {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      refreshMessage(message);
    });
  }

  function scrollToBottom() {
    els.thread.scrollTop = els.thread.scrollHeight;
  }

  function renderComposer() {
    const busy = Boolean(stream);
    const ready = Boolean(els.input.value.trim() || attachment);
    els.sendBtn.disabled = !busy && !ready;
    els.sendBtn.classList.toggle('is-stop', busy);
    els.sendBtn.setAttribute('aria-label', busy ? 'Dừng trả lời' : 'Gửi câu hỏi');
    els.sendIcon.setAttribute('href', busy ? '#i-stop' : '#i-send');
    els.attachBtn.hidden = !config.vision;
    els.attachment.hidden = !attachment;
    if (attachment) els.attachmentImg.src = attachment;
    els.composerHint.textContent = busy
      ? 'Đang trả lời…'
      : coarsePointer
        ? ''
        : 'Enter để gửi · Shift + Enter để xuống dòng';
  }

  function renderAll() {
    renderSelects();
    renderModes();
    renderSidebar();
    renderThread();
    renderComposer();
  }

  function resizeInput() {
    els.input.style.height = 'auto';
    els.input.style.height = `${Math.min(els.input.scrollHeight, 200)}px`;
  }

  function showToast(text, action) {
    clearTimeout(toastTimer);
    els.toast.replaceChildren(text);
    if (action) {
      const button = el('button', { type: 'button', text: action.label });
      button.addEventListener('click', () => {
        els.toast.hidden = true;
        action.run();
      });
      els.toast.append(button);
    }
    els.toast.hidden = false;
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, action ? 6000 : 2600);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
    const helper = el('textarea', { readonly: true, style: 'position:fixed;opacity:0;top:0;left:0' });
    helper.value = text;
    document.body.append(helper);
    helper.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {}
    helper.remove();
    return copied;
  }

  function setSidebar(open) {
    els.sidebar.classList.toggle('is-open', open);
    els.scrim.hidden = !open;
    els.openSidebar.setAttribute('aria-expanded', String(open));
    if (open) els.closeSidebar.focus();
  }

  function stopStream() {
    if (stream) stream.controller.abort();
  }

  function openConversation(id) {
    if (id === activeId) return setSidebar(false);
    stopStream();
    activeId = id;
    pinned = true;
    renderAll();
    scrollToBottom();
    setSidebar(false);
  }

  function startNewConversation() {
    stopStream();
    draft = createConversation();
    activeId = draft.id;
    pinned = true;
    renderAll();
    setSidebar(false);
    if (!coarsePointer) els.input.focus();
  }

  function deleteConversation(id) {
    const index = state.convs.findIndex((conv) => conv.id === id);
    if (index < 0) return;
    const wasActive = id === activeId;
    if (wasActive) stopStream();
    const [removed] = state.convs.splice(index, 1);
    if (wasActive) {
      draft = createConversation();
      activeId = draft.id;
    }
    persist();
    renderAll();
    showToast('Đã xóa bài này.', {
      label: 'Hoàn tác',
      run: () => {
        state.convs.splice(index, 0, removed);
        persist();
        renderAll();
      },
    });
  }

  function makeTitle(text) {
    const line = text.trim().split('\n')[0].replace(/\s+/g, ' ');
    if (!line) return 'Ảnh đề bài';
    return line.length > 52 ? `${line.slice(0, 50).trimEnd()}…` : line;
  }

  function buildPayload(conv, reply) {
    const history = conv.messages.filter((message) => message !== reply && (message.role === 'user' || message.content));
    let imagesLeft = MAX_SENT_IMAGES;
    const messages = [];
    for (let index = history.length - 1; index >= 0; index -= 1) {
      const message = history[index];
      const entry = { role: message.role, content: message.content || '' };
      if (message.role === 'user' && message.image) {
        if (config.vision && imagesLeft > 0) {
          imagesLeft -= 1;
          entry.image = message.image;
        } else {
          entry.content = `${entry.content}\n[Lượt này có kèm một ảnh, hiện không còn đính kèm.]`.trim();
        }
      }
      messages.unshift(entry);
    }
    return { subject: conv.subject, grade: conv.grade, mode: reply.mode, messages };
  }

  async function requestReply(conv, reply, signal) {
    const slowTimer = setTimeout(() => {
      if (reply.content) return;
      reply.slow = true;
      refreshMessage(reply);
    }, SLOW_AFTER_MS);
    try {
      return await streamReply(conv, reply, signal);
    } finally {
      clearTimeout(slowTimer);
      delete reply.slow;
    }
  }

  function buildDirectBody(payload) {
    const history = payload.messages
      .filter((message) => message.content.trim())
      .slice(-DIRECT_HISTORY)
      .map(({ role, content }) => ({ role, content }));
    while (history.length && history[0].role !== 'user') history.shift();
    return {
      model: DIRECT_MODEL,
      stream: true,
      messages: [{ role: 'system', content: HoiBaiPrompts.buildSystemPrompt(payload) }, ...history],
    };
  }

  function retryInfo(response, info) {
    if (!config.direct) {
      if (response.status !== 429 || !info || !info.retryAfter) return null;
      return { retryAfter: info.retryAfter, freeTier: Boolean(info.freeTier) };
    }
    const header = Number(response.headers.get('Retry-After'));
    const match = String((info && info.message) || '').match(/retry after (\d+)\s*s/i);
    const seconds = header > 0 ? header : match ? Number(match[1]) : response.status === 429 ? 20 : 0;
    return seconds ? { retryAfter: Math.min(Math.ceil(seconds), 300), freeTier: true } : null;
  }

  async function streamReply(conv, reply, signal) {
    await configReady;
    const payload = buildPayload(conv, reply);
    let response;
    try {
      response = await fetch(config.direct ? DIRECT_API_URL : 'api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config.direct ? buildDirectBody(payload) : payload),
        signal,
      });
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      throw new Error(
        config.direct
          ? 'Không kết nối được tới dịch vụ AI. Kiểm tra mạng rồi thử lại nhé.'
          : 'Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại nhé.'
      );
    }

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      const info = data && data.error;
      const retry = retryInfo(response, info);
      if (retry) return retry;
      if (config.direct) throw new Error(`Dịch vụ AI đang gặp sự cố (mã ${response.status}). Bạn thử gửi lại sau ít phút nhé.`);
      throw new Error((info && info.message) || 'Không gửi được câu hỏi. Bạn thử lại sau ít phút nhé.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        let event;
        try {
          event = JSON.parse(data);
        } catch {
          continue;
        }
        const delta = event.delta || event.choices?.[0]?.delta?.content;
        if (typeof delta === 'string' && delta) {
          reply.content += delta;
          scheduleRefresh(reply);
        } else if (event.error) {
          reply.error =
            typeof event.error === 'string' ? event.error : 'Kết nối tới AI bị ngắt giữa chừng. Bấm “Trả lời lại” để thử lần nữa.';
        }
      }
    }
    return {};
  }

  function waitBeforeRetry(reply, seconds, freeTier, signal) {
    return new Promise((resolve, reject) => {
      const deadline = Date.now() + seconds * 1000;
      const tick = () => {
        const left = Math.ceil((deadline - Date.now()) / 1000);
        if (left <= 0) {
          finish();
          resolve();
          return;
        }
        reply.wait = { left, freeTier };
        refreshMessage(reply);
      };
      const onAbort = () => {
        finish();
        reject(new DOMException('Đã dừng', 'AbortError'));
      };
      const finish = () => {
        clearInterval(timer);
        signal.removeEventListener('abort', onAbort);
        delete reply.wait;
      };
      const timer = setInterval(tick, 1000);
      signal.addEventListener('abort', onAbort);
      tick();
    });
  }

  async function runReply(conv) {
    const reply = { id: uid(), role: 'assistant', content: '', mode: conv.mode, pending: true };
    conv.messages.push(reply);
    conv.updatedAt = Date.now();
    const controller = new AbortController();
    stream = { controller };
    pinned = true;
    persist();
    renderAll();
    scrollToBottom();

    try {
      for (let attempt = 1; ; attempt += 1) {
        const result = await requestReply(conv, reply, controller.signal);
        if (!result.retryAfter) break;
        if (attempt >= MAX_RETRIES) {
          throw new Error('AI vẫn đang quá tải sau nhiều lần thử. Bạn đợi vài phút rồi bấm “Thử lại” nhé.');
        }
        await waitBeforeRetry(reply, result.retryAfter + 1, result.freeTier, controller.signal);
        refreshMessage(reply);
      }
    } catch (error) {
      if (error.name !== 'AbortError') reply.error = error.message;
      else if (!reply.content) reply.error = 'Bạn đã dừng trước khi có câu trả lời.';
    } finally {
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      delete reply.pending;
      delete reply.wait;
      if (!reply.content && !reply.error) reply.error = 'AI không trả về nội dung nào. Bạn thử gửi lại nhé.';
      conv.updatedAt = Date.now();
      stream = null;
      persist();
      const keepPinned = pinned;
      renderAll();
      if (keepPinned && conv.id === activeId) scrollToBottom();
    }
  }

  function send(text, image) {
    const content = (text || '').trim();
    if (stream || (!content && !image)) return;
    const conv = activeConv();
    if (!state.convs.includes(conv)) state.convs.unshift(conv);
    if (!conv.title) conv.title = makeTitle(content);
    const message = { id: uid(), role: 'user', content };
    if (image) message.image = image;
    conv.messages.push(message);
    runReply(conv);
  }

  function submitComposer() {
    if (stream) return stopStream();
    const text = els.input.value;
    const image = attachment;
    if (!text.trim() && !image) return;
    els.input.value = '';
    attachment = null;
    resizeInput();
    send(text, image);
  }

  function regenerate() {
    if (stream) return;
    const conv = activeConv();
    const last = conv.messages[conv.messages.length - 1];
    if (!last || last.role !== 'assistant') return;
    conv.messages.pop();
    runReply(conv);
  }

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Không đọc được ảnh này. Thử dùng ảnh JPG hoặc PNG, hoặc chụp lại màn hình đề bài.'));
      };
      image.src = url;
    });
  }

  async function attachFile(file) {
    if (!file) return;
    if (!config.vision) {
      showToast('Bản này chưa đọc được ảnh. Bạn gõ đề bằng chữ giúp mình nhé.');
      return;
    }
    try {
      if (!file.type.startsWith('image/')) throw new Error('Chỉ gửi kèm được ảnh (JPG, PNG…). Với file khác, bạn hãy chụp màn hình đề bài.');
      if (file.size > 25 * 1024 * 1024) throw new Error('Ảnh nặng quá 25 MB. Bạn thử chụp lại hoặc cắt bớt ảnh nhé.');
      const image = await loadImage(file);
      const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      attachment = canvas.toDataURL('image/jpeg', 0.85);
      renderComposer();
      els.input.focus();
    } catch (error) {
      showToast(error.message);
    }
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const dark = theme === 'dark';
    els.themeIcon.setAttribute('href', dark ? '#i-sun' : '#i-moon');
    els.themeLabel.textContent = dark ? 'Giao diện sáng' : 'Giao diện tối';
    document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#13151d' : '#faf7f0');
  }

  function updatePreference(key, value) {
    const conv = activeConv();
    conv[key] = value;
    state.prefs[key] = value;
    persist();
  }

  els.composer.addEventListener('submit', (event) => {
    event.preventDefault();
    submitComposer();
  });

  els.input.addEventListener('input', () => {
    resizeInput();
    renderComposer();
  });

  els.input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229 || coarsePointer) return;
    event.preventDefault();
    if (!stream) submitComposer();
  });

  els.input.addEventListener('paste', (event) => {
    const file = [...(event.clipboardData?.files || [])].find((item) => item.type.startsWith('image/'));
    if (!file) return;
    event.preventDefault();
    attachFile(file);
  });

  els.attachBtn.addEventListener('click', () => els.fileInput.click());
  els.fileInput.addEventListener('change', () => {
    attachFile(els.fileInput.files[0]);
    els.fileInput.value = '';
  });
  els.removeAttachment.addEventListener('click', () => {
    attachment = null;
    renderComposer();
    els.input.focus();
  });

  els.modes.addEventListener('click', (event) => {
    const button = event.target.closest('[data-mode]');
    if (!button) return;
    updatePreference('mode', button.dataset.mode);
    renderModes();
  });

  els.modes.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = MODES.findIndex((mode) => mode.id === activeConv().mode);
    const next = MODES[(index + step + MODES.length) % MODES.length];
    updatePreference('mode', next.id);
    renderModes();
    els.modes.querySelector('[aria-checked="true"]').focus();
  });

  els.subjectSelect.addEventListener('change', () => {
    updatePreference('subject', els.subjectSelect.value);
    renderSidebar();
    if (!activeConv().messages.length) renderThread();
  });

  els.gradeSelect.addEventListener('change', () => updatePreference('grade', els.gradeSelect.value));

  els.messages.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'subject') {
      updatePreference('subject', target.dataset.value);
      renderSelects();
      renderThread();
      const pressed = els.messages.querySelector('.chip[aria-pressed="true"]');
      if (pressed) pressed.focus();
    } else if (action === 'example' || action === 'followup') {
      send(target.dataset.text);
    } else if (action === 'regenerate') {
      regenerate();
    } else if (action === 'copy') {
      const id = target.closest('[data-id]').dataset.id;
      const message = activeConv().messages.find((item) => item.id === id);
      const copied = message && (await copyText(message.content));
      showToast(copied ? 'Đã chép câu trả lời.' : 'Không chép được. Bạn hãy bôi đen rồi chép thủ công nhé.');
    } else if (action === 'copy-code') {
      const copied = await copyText(target.previousElementSibling.textContent);
      showToast(copied ? 'Đã chép đoạn mã.' : 'Không chép được. Bạn hãy bôi đen rồi chép thủ công nhé.');
    }
  });

  els.historyList.addEventListener('click', (event) => {
    const remove = event.target.closest('[data-delete]');
    if (remove) return deleteConversation(remove.dataset.delete);
    const open = event.target.closest('[data-open]');
    if (open) openConversation(open.dataset.open);
  });

  els.newChat.addEventListener('click', startNewConversation);
  els.openSidebar.addEventListener('click', () => setSidebar(true));
  els.closeSidebar.addEventListener('click', () => {
    setSidebar(false);
    els.openSidebar.focus();
  });
  els.scrim.addEventListener('click', () => setSidebar(false));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && els.sidebar.classList.contains('is-open')) {
      setSidebar(false);
      els.openSidebar.focus();
    }
  });

  els.themeToggle.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
    applyTheme(next);
  });

  els.thread.addEventListener('scroll', () => {
    pinned = els.thread.scrollHeight - els.thread.scrollTop - els.thread.clientHeight < 90;
  });

  const hasFiles = (event) => [...(event.dataTransfer?.types || [])].includes('Files');
  els.main.addEventListener('dragenter', (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth += 1;
    els.dropzone.hidden = !config.vision;
  });
  els.main.addEventListener('dragover', (event) => {
    if (hasFiles(event)) event.preventDefault();
  });
  els.main.addEventListener('dragleave', (event) => {
    if (!hasFiles(event)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) els.dropzone.hidden = true;
  });
  els.main.addEventListener('drop', (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth = 0;
    els.dropzone.hidden = true;
    attachFile(event.dataTransfer.files[0]);
  });

  const configReady = fetch('api/config')
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null)
    .then((data) => {
      if (!data || typeof data.vision !== 'boolean') {
        config.direct = true;
        config.freeTier = true;
        return;
      }
      config.freeTier = Boolean(data.freeTier);
      if (!data.vision) return;
      config.vision = true;
      renderModes();
      renderComposer();
      if (!activeConv().messages.length) renderThread();
    });

  applyTheme(document.documentElement.dataset.theme || 'light');
  renderAll();
  resizeInput();
  if (!coarsePointer) els.input.focus();
})();
