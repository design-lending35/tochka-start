let pdfLibrary;
let pdfDownloadUrl;
let pdfStatus;
let preparingPdf = false;

function loadPdfScript(src) {
  return new Promise((resolve, reject) => {
    const script = el('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error('Could not load ' + src));
    };
    document.head.append(script);
  });
}

async function diaryCoverImage() {
  const image = new Image();
  image.src = 'assets/hero.webp';
  await image.decode();
  const canvas = el('canvas');
  canvas.width = Math.min(780, image.naturalWidth);
  canvas.height = Math.round(image.naturalHeight * canvas.width / image.naturalWidth);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', .88);
}

function diaryPdf(coverImage) {
  const content = [{
    stack: [
      {text: 'ЛИЧНАЯ РАБОЧАЯ ТЕТРАДЬ · 2026', style: 'caption', characterSpacing: 1.4},
      {text: 'Точка старта.', style: 'title', margin: [0, 24, 0, 0]},
      {text: 'Для себя.', style: 'title', italics: true, margin: [0, 0, 0, 24]},
      {image: coverImage, fit: [315, 340], alignment: 'center', margin: [0, 0, 0, 23]},
      {text: 'Завершено: ' + state.done.length + ' из ' + total, style: 'caption'}
    ],
    alignment: 'center',
    margin: [0, 51, 0, 0]
  }];

  chapters.forEach(([title, , prompts, count = 1], i) => {
    const entries = [];
    prompts.forEach((value, j) => {
      const [question, fields] = Array.isArray(value) ? value : [value, count];
      const answers = [];
      for (let k = 0; k < fields; k++) {
        const id = i + '-' + j + '-' + k;
        const answer = state.answers[id];
        if (typeof answer !== 'string' || !answer.trim()) continue;
        answers.push({text: (fields > 1 ? (k + 1) + '. ' : '') + answer, style: 'answer'});
        const date = new Date(state.answerDates[id]);
        if (!Number.isNaN(date.getTime())) {
          answers.push({text: date.toLocaleDateString('ru-RU'), style: 'date'});
        }
      }
      if (!answers.length) return;
      entries.push({text: question, style: 'question'}, ...answers);
    });
    if (!entries.length) return;
    content.push({
      stack: [
        {text: 'РАЗДЕЛ ' + (i + 1) + ' ИЗ ' + total, style: 'caption'},
        {text: title, style: 'chapter'}
      ],
      style: 'chapterHeading',
      unbreakable: true,
      ...(content.length === 1 ? {pageBreak: 'before', margin: [0, 0, 0, 10]} : {})
    }, ...entries);
  });
  if (content.length === 1) {
    content[0].stack.push({text: 'Записей пока нет.', margin: [0, 10, 0, 0]});
  }

  return {
    info: {title: 'Точка старта. Для себя. — итоги 2026'},
    content,
    pageSize: 'A4',
    pageMargins: [54, 51, 54, 57],
    defaultStyle: {color: '#13273f', fontSize: 11, lineHeight: 1.3},
    styles: {
      caption: {fontSize: 9, color: '#694634'},
      title: {fontSize: 38, lineHeight: 1, color: '#4e0000'},
      chapterHeading: {margin: [0, 17, 0, 10]},
      chapter: {fontSize: 24, color: '#4e0000', margin: [0, 3, 0, 0]},
      question: {fontSize: 13, bold: true, color: '#4e0000', margin: [0, 9, 0, 4]},
      answer: {margin: [11, 0, 0, 4]},
      date: {fontSize: 9, color: '#694634', margin: [11, 0, 0, 7]}
    },
    footer: page => ({text: String(page), alignment: 'center', fontSize: 9, color: '#694634', margin: [0, 15, 0, 0]}),
    pageBreakBefore: (node, following) =>
      (node.style === 'question' || node.style === 'chapterHeading') && following.length === 0
  };
}

async function exportPdf(event) {
  if (preparingPdf) return;
  preparingPdf = true;
  const button = event.currentTarget;
  const label = button.textContent;
  button.disabled = true;
  pdfStatus?.remove();
  const status = el('div', 'Готовим PDF…', 'pdf-download-status');
  status.setAttribute('role', 'status');
  button.after(status);
  pdfStatus = status;

  try {
    pdfLibrary ??= (async () => {
      if (!window.pdfMake) await loadPdfScript('vendor/pdfmake.min.js');
      await loadPdfScript('vendor/vfs_fonts.js');
    })().catch(error => {
      pdfLibrary = undefined;
      throw error;
    });
    const [, coverImage] = await Promise.all([pdfLibrary, diaryCoverImage()]);
    const pdf = window.pdfMake.createPdf(diaryPdf(coverImage));
    const blob = await new Promise((resolve, reject) => {
      const chunks = [];
      const stream = pdf.getStream();
      stream.on('data', chunk => chunks.push(chunk));
      stream.on('error', reject);
      stream.on('end', () => resolve(new Blob(chunks, {type: 'application/pdf'})));
      stream.end();
    });
    if (pdfDownloadUrl) URL.revokeObjectURL(pdfDownloadUrl);
    pdfDownloadUrl = URL.createObjectURL(blob);

    const download = el('a', 'Скачать PDF');
    download.href = pdfDownloadUrl;
    download.download = 'Точка старта — итоги 2026.pdf';

    const preview = el('a', 'Открыть PDF');
    preview.href = pdfDownloadUrl;
    preview.target = '_blank';
    preview.rel = 'noopener';

    status.replaceChildren(el('span', 'PDF готов. Если загрузка не началась, воспользуйся ссылкой.'), download, preview);
    download.click();
  } catch {
    status.textContent = 'Не удалось подготовить PDF. Попробуй ещё раз.';
  } finally {
    preparingPdf = false;
    button.disabled = false;
    button.textContent = label;
  }
}
