// Loaded only after the user picks screenshots. Tesseract itself is a separate lazy chunk.
export async function readPlanImages(files, onProgress) {
  const { createWorker } = await import('tesseract.js');
  const base = new URL('./tesseract/', document.baseURI).href;
  const worker = await createWorker('eng', 1, {
    workerPath: base + 'worker.min.js',
    corePath: base,
    langPath: base,
    workerBlobURL: false,
    logger: m => { if (onProgress && m.status) onProgress(m); },
  });
  try {
    const parts = [];
    for (const file of files) {
      const { data } = await worker.recognize(file);
      parts.push(data.text || '');
    }
    return parts.join('\n');
  } finally {
    await worker.terminate();
  }
}
