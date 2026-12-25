import JSZip from 'jszip';
import type {DocumentComment, FootnoteEntry, ImportReport} from '../document-model/types';
import {isEncryptedBackupEnvelope, type EncryptedBackupEnvelope} from '../utils/cryptoBackup';
import {safeDomPurify} from '../utils/sanitize';

export interface ImportResult {
  title: string;
  html?: string;
  jsonDoc?: Record<string, unknown>;
  direction?: 'rtl' | 'ltr';
  headerText?: string;
  footerText?: string;
  footnotes?: FootnoteEntry[];
  comments?: DocumentComment[];
  encryptedEnvelope?: EncryptedBackupEnvelope;
  report: ImportReport;
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;

function detectDirection(text: string): 'rtl' | 'ltr' {
  return ARABIC_CHAR_RE.test(text) ? 'rtl' : 'ltr';
}

function stripExt(name: string): string {
  return name.replace(/\.[^.]+$/, '') || 'Imported Document';
}

export async function importDocumentFile(file: File): Promise<ImportResult> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const baseTitle = stripExt(file.name);
  const now = new Date().toISOString();

  if (ext === 'json') {
    const raw = await file.text();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (isEncryptedBackupEnvelope(parsed)) {
      return {
        title: baseTitle,
        encryptedEnvelope: parsed,
        report: {
          fileName: file.name,
          format: 'qalam-encrypted',
          preservedFeatures: ['AES-256-GCM encrypted backup'],
          unsupportedFeatures: [],
          warnings: [],
          originalSizeBytes: file.size,
          timestamp: now,
        },
      };
    }
    if (parsed.content && typeof parsed.content === 'object') {
      return {
        title: typeof parsed.title === 'string' ? parsed.title : baseTitle,
        jsonDoc: parsed.content as Record<string, unknown>,
        direction: parsed.direction === 'ltr' ? 'ltr' : 'rtl',
        report: {
          fileName: file.name,
          format: 'json',
          preservedFeatures: ['Full structured document JSON'],
          unsupportedFeatures: [],
          warnings: [],
          originalSizeBytes: file.size,
          timestamp: now,
        },
      };
    }
    throw new Error('Invalid Qalam JSON backup file');
  }

  if (ext === 'docx') {
    const buf = await file.arrayBuffer();
    const unsupported: string[] = [];
    const warnings: string[] = [];
    const preserved = ['Paragraphs & Headings', 'Bold/Italic/Underline', 'Tables', 'Lists', 'Links', 'Embedded images'];
    let headerText: string | undefined;
    let footerText: string | undefined;
    const footnotes: FootnoteEntry[] = [];
    const comments: DocumentComment[] = [];

    const extractXmlText = (xml: string) =>
      Array.from(xml.matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/gi))
        .map((m) => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'))
        .join('')
        .trim();

    try {
      const zip = await JSZip.loadAsync(buf);
      const docXml = await zip.file('word/document.xml')?.async('text');
      if (docXml) {
        if (/<w:drawing\b|<v:shape\b/i.test(docXml)) {
          warnings.push('Embedded drawings or complex SmartArt may simplify during import.');
        }
        if (/<c:chart\b/i.test(docXml)) unsupported.push('Native OOXML Charts');
        if (/<w:txbxContent\b/i.test(docXml)) unsupported.push('Floating Word Text Boxes');
        if (/<m:oMath\b/i.test(docXml)) unsupported.push('Native OMML Equations (review formatting)');
      }

      // Extract header/footer text
      const headerXml = await zip.file('word/header1.xml')?.async('text');
      if (headerXml) {
        const hTxt = extractXmlText(headerXml);
        if (hTxt) {
          headerText = hTxt;
          preserved.push('Header');
        }
      }
      const footerXml = await zip.file('word/footer1.xml')?.async('text');
      if (footerXml) {
        const fTxt = extractXmlText(footerXml);
        if (fTxt) {
          footerText = fTxt;
          preserved.push('Footer');
        }
      }

      // Extract real OOXML footnotes
      const fnXml = await zip.file('word/footnotes.xml')?.async('text');
      if (fnXml) {
        const fnMatches = Array.from(fnXml.matchAll(/<w:footnote\b[^>]*w:id="(\d+)"[^>]*>([\s\S]*?)<\/w:footnote>/gi));
        for (const m of fnMatches) {
          const idNum = Number(m[1]);
          if (idNum <= 0) continue; // skip Word separator entries (-1, 0)
          const text = extractXmlText(m[2]);
          if (text) {
            footnotes.push({id: `fn-${idNum}`, number: idNum, text, kind: 'footnote'});
          }
        }
        if (footnotes.length > 0) preserved.push(`Footnotes (${footnotes.length})`);
      }

      // Extract real OOXML comments
      const cmXml = await zip.file('word/comments.xml')?.async('text');
      if (cmXml) {
        const cmMatches = Array.from(cmXml.matchAll(/<w:comment\b([^>]*)>([\s\S]*?)<\/w:comment>/gi));
        for (const m of cmMatches) {
          const attrs = m[1] || '';
          const author = attrs.match(/w:author="([^"]*)"/i)?.[1] || 'Reviewer';
          const date = attrs.match(/w:date="([^"]*)"/i)?.[1] || now;
          const idStr = attrs.match(/w:id="([^"]*)"/i)?.[1] || String(comments.length + 1);
          const content = extractXmlText(m[2]);
          if (content) {
            comments.push({
              id: `c-imp-${idStr}`,
              author,
              content,
              quotedText: '',
              createdAt: date,
              resolved: false,
              replies: [],
            });
          }
        }
        if (comments.length > 0) preserved.push(`Comments (${comments.length})`);
      }
    } catch {
      warnings.push('Could not inspect OOXML metadata.');
    }

    const mammoth = await import('mammoth');
    const converted = await mammoth.convertToHtml({arrayBuffer: buf});
    const cleanHtml = await safeDomPurify(converted.value);
    const msgs = (converted.messages || []).map((m) => m.message).slice(0, 8);

    return {
      title: baseTitle,
      html: cleanHtml,
      direction: detectDirection(cleanHtml),
      headerText,
      footerText,
      footnotes: footnotes.length ? footnotes : undefined,
      comments: comments.length ? comments : undefined,
      report: {
        fileName: file.name,
        format: 'docx',
        preservedFeatures: preserved,
        unsupportedFeatures: unsupported,
        warnings: [...warnings, ...msgs],
        originalSizeBytes: file.size,
        timestamp: now,
      },
    };
  }

  if (ext === 'odt') {
    const buf = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(buf);
    const xml = await zip.file('content.xml')?.async('text');
    if (!xml) throw new Error('Invalid ODT file (missing content.xml)');
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xml, 'text/xml');
    const nodes = Array.from(xmlDoc.getElementsByTagNameNS('*', 'p')).concat(
      Array.from(xmlDoc.getElementsByTagNameNS('*', 'h'))
    );
    const htmlParts = nodes.map((el) => {
      const txt = (el.textContent || '').trim();
      if (!txt) return '';
      if (el.localName === 'h') {
        const lvl = Math.min(6, Math.max(1, Number(el.getAttribute('text:outline-level') || 2)));
        return `<h${lvl}>${txt.replace(/</g, '&lt;')}</h${lvl}>`;
      }
      return `<p>${txt.replace(/</g, '&lt;')}</p>`;
    });
    const cleanHtml = await safeDomPurify(htmlParts.join('\n'));
    return {
      title: baseTitle,
      html: cleanHtml,
      direction: detectDirection(cleanHtml),
      report: {
        fileName: file.name,
        format: 'odt',
        preservedFeatures: ['Paragraphs', 'Headings', 'Plain text structure'],
        unsupportedFeatures: ['Complex styles', 'Embedded charts/shapes'],
        warnings: ['ODT import extracts headings and paragraphs; verify layout after opening.'],
        originalSizeBytes: file.size,
        timestamp: now,
      },
    };
  }

  if (ext === 'html' || ext === 'htm') {
    const raw = await file.text();
    const cleanHtml = await safeDomPurify(raw);
    return {
      title: baseTitle,
      html: cleanHtml,
      direction: detectDirection(cleanHtml),
      report: {
        fileName: file.name,
        format: 'html',
        preservedFeatures: ['Sanitized HTML markup', 'Headings', 'Tables', 'Links'],
        unsupportedFeatures: ['Scripts & unsafe embeds (stripped for security)'],
        warnings: [],
        originalSizeBytes: file.size,
        timestamp: now,
      },
    };
  }

  if (ext === 'md' || ext === 'markdown') {
    const raw = await file.text();
    const lines = raw.replace(/\r\n/g, '\n').split('\n');
    const html = lines
      .map((line) => {
        if (/^###\s+/.test(line)) return `<h3>${line.replace(/^###\s+/, '')}</h3>`;
        if (/^##\s+/.test(line)) return `<h2>${line.replace(/^##\s+/, '')}</h2>`;
        if (/^#\s+/.test(line)) return `<h1>${line.replace(/^#\s+/, '')}</h1>`;
        if (/^-\s+/.test(line)) return `<ul><li>${line.replace(/^-\s+/, '')}</li></ul>`;
        if (/^>\s+/.test(line)) return `<blockquote>${line.replace(/^>\s+/, '')}</blockquote>`;
        if (!line.trim()) return '';
        const formatted = line
          .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
          .replace(/\*(.+?)\*/g, '<em>$1</em>');
        return `<p>${formatted}</p>`;
      })
      .join('\n');
    const cleanHtml = await safeDomPurify(html);
    return {
      title: baseTitle,
      html: cleanHtml,
      direction: detectDirection(raw),
      report: {
        fileName: file.name,
        format: 'md',
        preservedFeatures: ['Headings', 'Bold & Italic', 'Lists', 'Blockquotes'],
        unsupportedFeatures: [],
        warnings: [],
        originalSizeBytes: file.size,
        timestamp: now,
      },
    };
  }

  if (ext === 'rtf') {
    const raw = await file.text();
    // Basic RTF text extractor handling Unicode \uN? escapes
    const text = raw
      .replace(/\\u(-?\d+)\??/g, (_, n) => {
        const code = Number(n);
        return String.fromCharCode(code < 0 ? code + 65536 : code);
      })
      .replace(/\\par\b/g, '\n')
      .replace(/\\[a-z]+-?\d* ?/gi, '')
      .replace(/[{}]/g, '')
      .trim();
    const html = text.split(/\n+/).map((l) => `<p>${l.replace(/</g, '&lt;')}</p>`).join('\n');
    return {
      title: baseTitle,
      html: await safeDomPurify(html),
      direction: detectDirection(text),
      report: {
        fileName: file.name,
        format: 'rtf',
        preservedFeatures: ['Text content & Unicode Arabic'],
        unsupportedFeatures: ['Complex RTF tables and embedded images'],
        warnings: ['RTF import performs basic text extraction.'],
        originalSizeBytes: file.size,
        timestamp: now,
      },
    };
  }

  // Plain TXT fallback
  const txt = await file.text();
  const html = txt
    .replace(/\r\n/g, '\n')
    .split(/\n+/)
    .map((line) => `<p>${line.replace(/</g, '&lt;')}</p>`)
    .join('\n');
  return {
    title: baseTitle,
    html: await safeDomPurify(html),
    direction: detectDirection(txt),
    report: {
      fileName: file.name,
      format: ext || 'txt',
      preservedFeatures: ['UTF-8 text paragraphs'],
      unsupportedFeatures: [],
      warnings: ext === 'doc' ? ['Legacy binary .doc files are not supported natively; convert to .docx first.'] : [],
      originalSizeBytes: file.size,
      timestamp: now,
    },
  };
}
