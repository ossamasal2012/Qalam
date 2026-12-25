import JSZip from 'jszip';
import type {DocumentRecord} from '../document-model/types';
import {escapeXml, sanitizeFileName} from '../utils/sanitize';
import {triggerBlobDownload} from './docxExport';

type JsonNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  content?: JsonNode[];
};

function nodeText(n: JsonNode): string {
  if (n.type === 'text' && typeof n.text === 'string') return n.text;
  if (Array.isArray(n.content)) return n.content.map(nodeText).join('');
  return '';
}

function buildOdtBodyXml(root: JsonNode, dir: 'rtl' | 'ltr'): string {
  const lines: string[] = [];
  const pStyle = dir === 'rtl' ? 'P_RTL' : 'P_LTR';

  for (const block of root.content || []) {
    if (block.type === 'heading') {
      const level = Math.min(6, Math.max(1, Number(block.attrs?.level || 1)));
      lines.push(`<text:h text:style-name="H${level}" text:outline-level="${level}">${escapeXml(nodeText(block))}</text:h>`);
    } else if (block.type === 'paragraph') {
      const style = block.attrs?.dir === 'ltr' ? 'P_LTR' : block.attrs?.dir === 'rtl' ? 'P_RTL' : pStyle;
      lines.push(`<text:p text:style-name="${style}">${escapeXml(nodeText(block))}</text:p>`);
    } else if (block.type === 'bulletList' || block.type === 'orderedList') {
      lines.push('<text:list>');
      for (const li of block.content || []) {
        lines.push(`<text:list-item><text:p text:style-name="${pStyle}">${escapeXml(nodeText(li))}</text:p></text:list-item>`);
      }
      lines.push('</text:list>');
    } else if (block.type === 'table') {
      lines.push('<table:table table:name="Table1">');
      for (const row of block.content || []) {
        if (row.type !== 'tableRow') continue;
        lines.push('<table:table-row>');
        for (const cell of row.content || []) {
          lines.push(`<table:table-cell><text:p text:style-name="${pStyle}">${escapeXml(nodeText(cell))}</text:p></table:table-cell>`);
        }
        lines.push('</table:table-row>');
      }
      lines.push('</table:table>');
    } else if (block.type === 'equation') {
      lines.push(`<text:p text:style-name="P_CENTER">${escapeXml(String(block.attrs?.latex || ''))}</text:p>`);
    }
  }
  return lines.join('\n');
}

export async function exportToOdtBlob(doc: DocumentRecord): Promise<Blob> {
  const zip = new JSZip();
  zip.file('mimetype', 'application/vnd.oasis.opendocument.text', {compression: 'STORE'});

  zip.file(
    'META-INF/manifest.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
  <manifest:file-entry manifest:full-path="meta.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`
  );

  const author = doc.metadata.stripMetadataOnExport ? '' : escapeXml(doc.metadata.author);
  zip.file(
    'meta.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-meta xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/" office:version="1.2">
  <office:meta>
    <dc:title>${escapeXml(doc.title)}</dc:title>
    <dc:creator>${author}</dc:creator>
  </office:meta>
</office:document-meta>`
  );

  const body = buildOdtBodyXml(doc.content as JsonNode, doc.direction);
  zip.file(
    'content.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
  office:version="1.2">
  <office:automatic-styles>
    <style:style style:name="P_RTL" style:family="paragraph">
      <style:paragraph-properties fo:text-align="right" style:writing-mode="rl-tb"/>
    </style:style>
    <style:style style:name="P_LTR" style:family="paragraph">
      <style:paragraph-properties fo:text-align="left" style:writing-mode="lr-tb"/>
    </style:style>
    <style:style style:name="P_CENTER" style:family="paragraph">
      <style:paragraph-properties fo:text-align="center"/>
    </style:style>
    <style:style style:name="H1" style:family="paragraph">
      <style:text-properties fo:font-size="20pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="H2" style:family="paragraph">
      <style:text-properties fo:font-size="16pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="H3" style:family="paragraph">
      <style:text-properties fo:font-size="13pt" fo:font-weight="bold"/>
    </style:style>
  </office:automatic-styles>
  <office:body>
    <office:text>
      ${body}
    </office:text>
  </office:body>
</office:document-content>`
  );

  return zip.generateAsync({type: 'blob', mimeType: 'application/vnd.oasis.opendocument.text'});
}

export async function downloadOdt(doc: DocumentRecord): Promise<void> {
  const blob = await exportToOdtBlob(doc);
  triggerBlobDownload(blob, `${sanitizeFileName(doc.title)}.odt`);
}
