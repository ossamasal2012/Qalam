import type {DocumentRecord} from '../document-model/types';
import {extractPlainTextFromJson} from '../utils/metrics';
import {escapeHtml, sanitizeFileName} from '../utils/sanitize';
import {buildPrintPageCss} from '../utils/pagination';
import {triggerBlobDownload} from './docxExport';

type JsonNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: Array<{type: string; attrs?: Record<string, unknown>}>;
  content?: JsonNode[];
};

function toUnicodeRtf(str: string): string {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (str[i] === '\\' || str[i] === '{' || str[i] === '}') {
      out += '\\' + str[i];
    } else if (code === 10) {
      out += '\\par\n';
    } else if (code < 128) {
      out += str[i];
    } else {
      // Signed 16-bit RTF Unicode escape
      const signed = code > 32767 ? code - 65536 : code;
      out += `\\u${signed}?`;
    }
  }
  return out;
}

export function buildRtfString(doc: DocumentRecord): string {
  const plain = extractPlainTextFromJson(doc.content);
  const dirFlag = doc.direction === 'rtl' ? '\\rtlpar\\qr' : '\\ltrpar\\ql';
  return `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0\\fswiss IBM Plex Sans Arabic;}}\\viewkind4\\uc1 ${dirFlag} ${toUnicodeRtf(plain)} }`;
}

function jsonToMarkdown(node: JsonNode, listPrefix = ''): string {
  switch (node.type) {
    case 'doc':
      return (node.content || []).map((c) => jsonToMarkdown(c)).join('\n\n');
    case 'heading': {
      const level = Number(node.attrs?.level || 1);
      return `${'#'.repeat(Math.min(6, level))} ${(node.content || []).map((c) => jsonToMarkdown(c)).join('')}`;
    }
    case 'paragraph':
      return (node.content || []).map((c) => jsonToMarkdown(c)).join('');
    case 'text': {
      let txt = node.text || '';
      for (const m of node.marks || []) {
        if (m.type === 'bold') txt = `**${txt}**`;
        if (m.type === 'italic') txt = `*${txt}*`;
        if (m.type === 'strike') txt = `~~${txt}~~`;
        if (m.type === 'code') txt = `\`${txt}\``;
        if (m.type === 'link' && m.attrs?.href) txt = `[${txt}](${String(m.attrs.href)})`;
      }
      return txt;
    }
    case 'hardBreak':
      return '  \n';
    case 'bulletList':
      return (node.content || []).map((li) => jsonToMarkdown(li, '- ')).join('\n');
    case 'orderedList':
      return (node.content || []).map((li, i) => jsonToMarkdown(li, `${i + 1}. `)).join('\n');
    case 'listItem':
      return `${listPrefix}${(node.content || []).map((c) => jsonToMarkdown(c)).join('\n')}`;
    case 'blockquote':
      return (node.content || []).map((c) => `> ${jsonToMarkdown(c)}`).join('\n');
    case 'table': {
      const rows = (node.content || []).filter((r) => r.type === 'tableRow');
      if (rows.length === 0) return '';
      const mdRows = rows.map((r) => {
        const cells = (r.content || []).map((cell) =>
          (cell.content || []).map((cp) => jsonToMarkdown(cp)).join(' ').replace(/\|/g, '\\|')
        );
        return `| ${cells.join(' | ')} |`;
      });
      if (mdRows.length >= 1) {
        const colCount = rows[0].content?.length || 1;
        mdRows.splice(1, 0, `| ${Array(colCount).fill('---').join(' | ')} |`);
      }
      return mdRows.join('\n');
    }
    case 'equation':
      return `$$\n${String(node.attrs?.latex || '')}\n$$`;
    case 'horizontalRule':
      return '---';
    case 'pageBreak':
      return '\n---\n';
    default:
      return (node.content || []).map((c) => jsonToMarkdown(c)).join('');
  }
}

export function buildStandaloneHtml(doc: DocumentRecord, editorHtml: string): string {
  const author = doc.metadata.stripMetadataOnExport ? '' : escapeHtml(doc.metadata.author);
  return `<!doctype html>
<html lang="${doc.direction === 'rtl' ? 'ar' : 'en'}" dir="${doc.direction}">
<head>
  <meta charset="utf-8" />
  <meta name="author" content="${author}" />
  <title>${escapeHtml(doc.title)}</title>
  <style>
    ${buildPrintPageCss(doc.pageSettings)}
    body { font-family: "IBM Plex Sans Arabic", system-ui, sans-serif; color: #1a1d21; background: #fff; max-width: 820px; margin: 32px auto; padding: 0 24px; line-height: 1.65; }
    table { border-collapse: collapse; width: 100%; margin: 16px 0; }
    td, th { border: 1px solid #9aa5b4; padding: 8px 10px; }
    th { background: #e9eff8; }
    blockquote { border-inline-start: 3px solid #185ABD; background: #f4f7fc; padding: 8px 16px; margin: 12px 0; }
    img { max-width: 100%; height: auto; }
  </style>
</head>
<body>
  ${doc.pageSettings.headerText ? `<header style="font-size:12px;color:#64748b;margin-bottom:20px;">${escapeHtml(doc.pageSettings.headerText)}</header>` : ''}
  <main>${editorHtml}</main>
  ${doc.pageSettings.footerText ? `<footer style="font-size:12px;color:#64748b;margin-top:24px;">${escapeHtml(doc.pageSettings.footerText)}</footer>` : ''}
</body>
</html>`;
}

export function downloadHtml(doc: DocumentRecord, editorHtml: string): void {
  const html = buildStandaloneHtml(doc, editorHtml);
  triggerBlobDownload(new Blob([html], {type: 'text/html;charset=utf-8'}), `${sanitizeFileName(doc.title)}.html`);
}

export function downloadRtf(doc: DocumentRecord): void {
  const rtf = buildRtfString(doc);
  triggerBlobDownload(new Blob([rtf], {type: 'application/rtf;charset=utf-8'}), `${sanitizeFileName(doc.title)}.rtf`);
}

export function downloadMarkdown(doc: DocumentRecord): void {
  const md = jsonToMarkdown(doc.content as JsonNode);
  triggerBlobDownload(new Blob([md], {type: 'text/markdown;charset=utf-8'}), `${sanitizeFileName(doc.title)}.md`);
}

export function downloadTxt(doc: DocumentRecord): void {
  const txt = extractPlainTextFromJson(doc.content);
  triggerBlobDownload(new Blob([txt], {type: 'text/plain;charset=utf-8'}), `${sanitizeFileName(doc.title)}.txt`);
}

export function downloadJsonBackup(doc: DocumentRecord): void {
  const blob = new Blob([JSON.stringify(doc, null, 2)], {type: 'application/json;charset=utf-8'});
  triggerBlobDownload(blob, `${sanitizeFileName(doc.title)}.qalam.json`);
}
