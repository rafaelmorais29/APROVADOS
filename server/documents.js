import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { normalize } from './content.js';

export async function pdfText(bytes, env) {
  const python = env.PDF_PYTHON;
  const executable = python || env.PDF_TEXT_BIN || 'pdftotext';
  const args = python ? [fileURLToPath(new URL('./pdf_text.py',import.meta.url))] : ['-f','1','-l','100','-enc','UTF-8','-layout','-','-'];
  return new Promise((resolve,reject) => {
    const child = execFile(executable,args,{ encoding:'utf8',maxBuffer:2_000_000,timeout:15000,windowsHide:true },(error,out) => {
      if (error) reject(error);
      else resolve(out);
    });
    child.stdin.on('error',() => {});
    child.stdin.end(bytes);
  });
}

export function extractSyllabus(text, subjects) {
  const normalizedSubjects = subjects.map(subject => [normalize(subject),subject]).sort((a,b) => b[0].length - a[0].length);
  const candidate = [];
  const seen = new Set();
  let current = '';
  let parent = '';
  function add(topic, subtopic = '') {
    const clean = topic.trim().replace(/[;.]$/,'').trim();
    if (clean.length < 2 || clean.length > 140 || subtopic.length > 140 || !current || candidate.length >= 160) return;
    const key = normalize([current,clean,subtopic].join(' '));
    if (seen.has(key)) return;
    seen.add(key);
    candidate.push({ subject:current,topic:clean,subtopic });
  }
  const lines = text.split(/\r?\n/).map(line => line.trim());
  const start = lines.findIndex(line => /^(?:\d+(?:\.\d+)*\s+)?(?:anexo\s+[ivx]+\s*[-–:]\s*)?(?:conte[úu]dos? program[áa]ticos?|objetos de avalia[cç][ãa]o)\s*[:.]?$/i.test(line));
  for (const raw of lines.slice(Math.max(0,start))) {
    let line = raw.replace(/^(?:\d+(?:\.\d+)*[.)\-:]?\s+|[-•]\s*)/,'').trim();
    if (!line || /^\d+$/.test(line)) continue;
    if (/^(?:ANEXO\b|CRONOGRAMA\b|DISPOSIÇÕES FINAIS\b)/i.test(line)) { current=''; parent=''; continue; }
    const header = normalizedSubjects.find(([key]) => normalize(line) === key || (line.includes(':') && normalize(line.split(':')[0]) === key));
    if (header) {
      current = header[1];
      parent = '';
      line = line.includes(':') ? line.slice(line.indexOf(':') + 1).trim() : '';
    }
    if (!line || !current) continue;
    const number = raw.match(/^(\d+(?:\.\d+)*)[.)\-:]?\s/);
    if (number?.[1].split('.').length > 1 && parent && !header) {
      const subtopic = line.replace(/[;.]$/,'');
      add(parent,subtopic);
    } else {
      const split = line.split(/;|\s+•\s+/);
      for (const part of split) add(part);
      parent = split.at(-1).replace(/[;.]$/,'').trim();
    }
  }
  return candidate;
}

export function extractQuestions(text, keyText) {
  const key = new Map();
  for (const match of keyText.matchAll(/\b(\d{1,3})(?:\s*[-.:)]\s*|\s+)([A-FCE])\b/gi)) {
    const index = Number(match[1]);
    const solution = match[2].toUpperCase();
    if (key.has(index) && key.get(index) !== solution) key.set(index,null);
    else key.set(index,solution);
  }
  const candidates = [];
  let current;
  function flush() {
    if (!current) return;
    const choice = key.get(current.number);
    const solution = current.labels.indexOf(choice);
    if (current.alternatives.length >= 2 && solution >= 0) {
      candidates.push({ number:current.number,prompt:current.prompt.trim(),alternatives:current.alternatives.map(value => value.trim()),solution });
    }
  }
  for (const line of text.split(/\r?\n/).map(part => part.trim()).filter(Boolean)) {
    const question = /^(?:QUEST[ÃA]O\s+)?(\d{1,3})[.)\-:]\s+(.+)$/i.exec(line);
    if (question) {
      flush();
      current = { number:Number(question[1]),prompt:question[2],labels:[],alternatives:[] };
      continue;
    }
    if (!current) continue;
    const choice = /^\(?([A-F])[.)]\s*(.+)$/.exec(line);
    if (choice) {
      current.labels.push(choice[1]);
      current.alternatives.push(choice[2]);
    } else if (current.alternatives.length) {
      current.alternatives[current.alternatives.length - 1] += ' ' + line;
    } else current.prompt += ' ' + line;
  }
  flush();
  return candidates.slice(0,25);
}
