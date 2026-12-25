import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  FootnoteReferenceRun,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
} from 'docx';
import type {DocumentRecord} from '../document-model/types';
import {getPageDimensionsMm, mmToTwips} from '../utils/pagination';
import {sanitizeFileName} from '../utils/sanitize';

type JsonNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: Array<{type: string; attrs?: Record<string, unknown>}>;
  content?: JsonNode[];
};

function mapAlign(align?: unknown, dir?: 'rtl' | 'ltr') {
  if (align === 'center') return AlignmentType.CENTER;
  if (align === 'right') return AlignmentType.RIGHT;
  if (align === 'left') return AlignmentType.LEFT;
  if (align === 'justify') return AlignmentType.JUSTIFIED;
  return dir === 'rtl' ? AlignmentType.RIGHT : AlignmentType.LEFT;
}

function parseHexColor(val?: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const m = val.match(/^#([0-9a-fA-F]{6})$/);
  if (m) return m[1].toUpperCase();
  return undefined;
}

function parseFontSizeHalfPt(val?: unknown): number | undefined {
  if (typeof val !== 'string') return undefined;
  const m = val.match(/^(\d+(?:\.\d+)?)\s*pt$/i);
  if (m) return Math.round(Number(m[1]) * 2);
  return undefined;
}

function dataUrlToUint8Array(dataUrl: string): {bytes: Uint8Array; type: 'png' | 'jpg' | 'gif'} | null {
  const m = dataUrl.match(/^data:image\/(png|jpeg|jpg|gif);base64,(.+)$/i);
  if (!m) return null;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : (m[1].toLowerCase() as 'png' | 'jpg' | 'gif');
  return {bytes, type: ext};
}

function buildTextRuns(
  nodes: JsonNode[] | undefined,
  defaultDir: 'rtl' | 'ltr',
  defaultFont: string
): Array<TextRun | ExternalHyperlink | FootnoteReferenceRun> {
  if (!Array.isArray(nodes)) return [];
  const runs: Array<TextRun | ExternalHyperlink | FootnoteReferenceRun> = [];

  for (const child of nodes) {
    if (child.type === 'hardBreak') {
      runs.push(new TextRun({break: 1}));
      continue;
    }
    if (child.type === 'mergeField') {
      runs.push(new TextRun({text: `«${String(child.attrs?.field || '')}»`, bold: true, color: '185ABD'}));
      continue;
    }
    if (child.type === 'footnoteMarker') {
      const fnNum = Number(child.attrs?.number || 1);
      runs.push(new FootnoteReferenceRun(Number.isFinite(fnNum) && fnNum > 0 ? fnNum : 1));
      continue;
    }
    if (child.type !== 'text' || typeof child.text !== 'string') continue;

    const marks = child.marks || [];
    let bold = false;
    let italics = false;
    let strike = false;
    let subScript = false;
    let superScript = false;
    let underline: {type: (typeof UnderlineType)[keyof typeof UnderlineType]} | undefined;
    let color: string | undefined;
    let fontFamily = defaultFont;
    let size: number | undefined;
    let linkHref: string | undefined;

    for (const mk of marks) {
      if (mk.type === 'bold') bold = true;
      else if (mk.type === 'italic') italics = true;
      else if (mk.type === 'strike' || mk.type === 'trackDelete') strike = true;
      else if (mk.type === 'underline' || mk.type === 'trackInsert') underline = {type: UnderlineType.SINGLE};
      else if (mk.type === 'doubleUnderline') underline = {type: UnderlineType.DOUBLE};
      else if (mk.type === 'subscript') subScript = true;
      else if (mk.type === 'superscript') superScript = true;
      else if (mk.type === 'textStyle') {
        color = parseHexColor(mk.attrs?.color) || color;
        if (typeof mk.attrs?.fontFamily === 'string') {
          fontFamily = mk.attrs.fontFamily.replace(/['"]/g, '');
        }
        size = parseFontSizeHalfPt(mk.attrs?.fontSize) || size;
      } else if (mk.type === 'link' && typeof mk.attrs?.href === 'string') {
        linkHref = mk.attrs.href;
      }
    }

    const run = new TextRun({
      text: child.text,
      bold,
      italics,
      strike,
      subScript,
      superScript,
      underline,
      color,
      size,
      font: {ascii: fontFamily, hAnsi: fontFamily, cs: fontFamily},
      rightToLeft: defaultDir === 'rtl',
    });

    if (linkHref) {
      runs.push(
        new ExternalHyperlink({
          link: linkHref,
          children: [new TextRun({text: child.text, style: 'Hyperlink', color: '185ABD', underline: {type: UnderlineType.SINGLE}})],
        })
      );
    } else {
      runs.push(run);
    }
  }
  return runs;
}

const HEADING_MAP: Record<number, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
  1: HeadingLevel.HEADING_1,
  2: HeadingLevel.HEADING_2,
  3: HeadingLevel.HEADING_3,
  4: HeadingLevel.HEADING_4,
  5: HeadingLevel.HEADING_5,
  6: HeadingLevel.HEADING_6,
};

function convertBlock(
  node: JsonNode,
  docDir: 'rtl' | 'ltr',
  defaultFont: string
): Array<Paragraph | Table> {
  const dir = (node.attrs?.dir === 'ltr' || node.attrs?.dir === 'rtl' ? node.attrs.dir : docDir) as 'rtl' | 'ltr';

  switch (node.type) {
    case 'paragraph': {
      const lh = Number(node.attrs?.paraLineHeight);
      const lineTwips = Number.isFinite(lh) && lh >= 1 && lh <= 4 ? Math.round(lh * 240) : undefined;
      return [
        new Paragraph({
          bidirectional: dir === 'rtl',
          alignment: mapAlign(node.attrs?.textAlign, dir),
          children: buildTextRuns(node.content, dir, defaultFont),
          spacing: {after: 120, line: lineTwips},
        }),
      ];
    }

    case 'heading': {
      const level = Number(node.attrs?.level || 1);
      return [
        new Paragraph({
          heading: HEADING_MAP[level] || HeadingLevel.HEADING_1,
          bidirectional: dir === 'rtl',
          alignment: mapAlign(node.attrs?.textAlign, dir),
          children: buildTextRuns(node.content, dir, defaultFont),
          spacing: {before: 180, after: 80},
        }),
      ];
    }

    case 'blockquote':
      return (node.content || []).flatMap((child) => {
        const res = convertBlock(child, dir, defaultFont);
        return res;
      });

    case 'bulletList':
    case 'orderedList': {
      const isOrdered = node.type === 'orderedList';
      const out: Paragraph[] = [];
      let idx = 1;
      for (const li of node.content || []) {
        const prefix = isOrdered ? `${idx++}. ` : '• ';
        const firstP = li.content?.[0];
        const runs = buildTextRuns(firstP?.content, dir, defaultFont);
        out.push(
          new Paragraph({
            bidirectional: dir === 'rtl',
            alignment: mapAlign(firstP?.attrs?.textAlign, dir),
            children: [new TextRun({text: prefix, bold: true, rightToLeft: dir === 'rtl'}), ...runs],
            indent: {start: 420},
            spacing: {after: 60},
          })
        );
      }
      return out;
    }

    case 'table': {
      const tDir = (node.attrs?.dir === 'ltr' || node.attrs?.dir === 'rtl' ? node.attrs.dir : docDir) as 'rtl' | 'ltr';
      const rows = (node.content || [])
        .filter((r) => r.type === 'tableRow')
        .map(
          (row) =>
            new TableRow({
              tableHeader: Boolean(row.content?.some((c) => c.type === 'tableHeader')),
              children: (row.content || []).map((cell) => {
                const isHeader = cell.type === 'tableHeader';
                const fill = parseHexColor(cell.attrs?.backgroundColor) || (isHeader ? 'E9EFF8' : undefined);
                const cellParagraphs = (cell.content || []).flatMap((cp) => {
                  if (cp.type === 'paragraph') {
                    return [
                      new Paragraph({
                        bidirectional: tDir === 'rtl',
                        alignment: mapAlign(cp.attrs?.textAlign, tDir),
                        children: buildTextRuns(cp.content, tDir, defaultFont),
                      }),
                    ];
                  }
                  return [new Paragraph({text: ''})];
                });
                return new TableCell({
                  children: cellParagraphs.length ? cellParagraphs : [new Paragraph({text: ''})],
                  shading: fill ? {fill} : undefined,
                  margins: {top: 80, bottom: 80, left: 120, right: 120},
                  columnSpan: Number(cell.attrs?.colspan || 1) > 1 ? Number(cell.attrs?.colspan) : undefined,
                  rowSpan: Number(cell.attrs?.rowspan || 1) > 1 ? Number(cell.attrs?.rowspan) : undefined,
                  borders: {
                    top: {style: BorderStyle.SINGLE, size: 4, color: '9AA5B4'},
                    bottom: {style: BorderStyle.SINGLE, size: 4, color: '9AA5B4'},
                    left: {style: BorderStyle.SINGLE, size: 4, color: '9AA5B4'},
                    right: {style: BorderStyle.SINGLE, size: 4, color: '9AA5B4'},
                  },
                });
              }),
            })
        );
      if (rows.length === 0) return [];
      return [
        new Table({
          width: {size: 100, type: WidthType.PERCENTAGE},
          visuallyRightToLeft: tDir === 'rtl',
          rows,
        }),
      ];
    }

    case 'image': {
      const src = typeof node.attrs?.src === 'string' ? node.attrs.src : '';
      const parsed = dataUrlToUint8Array(src);
      if (!parsed) {
        return [new Paragraph({text: `[Image: ${String(node.attrs?.alt || src)}]`})];
      }
      const wPct = Math.min(100, Math.max(15, Number(node.attrs?.widthPercent || 65)));
      const widthPx = Math.round((wPct / 100) * 520);
      return [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new ImageRun({
              type: parsed.type,
              data: parsed.bytes,
              transformation: {width: widthPx, height: Math.round(widthPx * 0.62)},
            }),
          ],
        }),
      ];
    }

    case 'equation':
      return [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          bidirectional: false,
          children: [
            new TextRun({
              text: String(node.attrs?.latex || ''),
              italics: true,
              font: 'Cambria Math',
              color: '123E7A',
            }),
          ],
          spacing: {before: 100, after: 100},
        }),
      ];

    case 'textBox':
      return [
        new Paragraph({
          bidirectional: docDir === 'rtl',
          shading: {fill: 'F4F7FC'},
          border: {
            top: {style: BorderStyle.SINGLE, size: 6, color: '185ABD'},
            bottom: {style: BorderStyle.SINGLE, size: 6, color: '185ABD'},
            left: {style: BorderStyle.SINGLE, size: 6, color: '185ABD'},
            right: {style: BorderStyle.SINGLE, size: 6, color: '185ABD'},
          },
          children: [new TextRun({text: String(node.attrs?.text || ''), rightToLeft: docDir === 'rtl'})],
          spacing: {before: 120, after: 120},
        }),
      ];

    case 'pageBreak':
      return [new Paragraph({children: [new PageBreak()]})];

    case 'horizontalRule':
      return [
        new Paragraph({
          border: {bottom: {style: BorderStyle.SINGLE, size: 6, color: 'CBD2DC'}},
          text: '',
        }),
      ];

    default:
      return [];
  }
}

export async function exportToDocxBlob(doc: DocumentRecord, defaultFont = 'IBM Plex Sans Arabic'): Promise<Blob> {
  const root = doc.content as JsonNode;
  const children: Array<Paragraph | Table> = [];
  for (const block of root.content || []) {
    children.push(...convertBlock(block, doc.direction, defaultFont));
  }

  // Build native OOXML footnotes map + append endnotes if present
  const ooxmlFootnotes: Record<string, {children: Paragraph[]}> = {};
  const nativeFootnotes = doc.footnotes.filter((f) => f.kind === 'footnote');
  const endnotes = doc.footnotes.filter((f) => f.kind === 'endnote');

  for (const fn of nativeFootnotes) {
    ooxmlFootnotes[String(fn.number)] = {
      children: [
        new Paragraph({
          bidirectional: doc.direction === 'rtl',
          children: [
            new TextRun({text: fn.text, size: 18, rightToLeft: doc.direction === 'rtl'}),
          ],
        }),
      ],
    };
  }

  if (endnotes.length > 0) {
    children.push(
      new Paragraph({
        bidirectional: doc.direction === 'rtl',
        border: {top: {style: BorderStyle.SINGLE, size: 4, color: '94A3B8'}},
        spacing: {before: 240, after: 80},
        children: [new TextRun({text: doc.direction === 'rtl' ? 'الحواشي الختامية:' : 'Endnotes:', bold: true})],
      })
    );
    for (const en of endnotes) {
      children.push(
        new Paragraph({
          bidirectional: doc.direction === 'rtl',
          children: [
            new TextRun({text: `[${en.number}] `, bold: true, color: '185ABD'}),
            new TextRun({text: en.text, size: 20}),
          ],
        })
      );
    }
  }

  if (children.length === 0) {
    children.push(new Paragraph({text: ''}));
  }

  const dims = getPageDimensionsMm(doc.pageSettings);
  const stripMeta = Boolean(doc.metadata.stripMetadataOnExport);

  const makeHeader = (text?: string) =>
    text
      ? new Header({
          children: [
            new Paragraph({
              bidirectional: doc.direction === 'rtl',
              alignment: doc.direction === 'rtl' ? AlignmentType.RIGHT : AlignmentType.LEFT,
              children: [new TextRun({text, size: 18, color: '64748B'})],
            }),
          ],
        })
      : undefined;

  const makeFooter = (text?: string, includePageNum = true) => {
    const fc: TextRun[] = [];
    if (text) {
      fc.push(new TextRun({text: text + '   ', size: 18, color: '64748B'}));
    }
    if (includePageNum && doc.pageSettings.showPageNumbers) {
      fc.push(
        new TextRun({children: [PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES], size: 18, color: '64748B'})
      );
    }
    return fc.length
      ? new Footer({
          children: [new Paragraph({alignment: AlignmentType.CENTER, children: fc})],
        })
      : undefined;
  };

  const defaultHeader = makeHeader(doc.pageSettings.headerText);
  const evenHeader = doc.pageSettings.differentOddEven
    ? makeHeader(doc.pageSettings.headerEvenText || doc.pageSettings.headerText)
    : undefined;
  const firstHeader = doc.pageSettings.differentFirstPage ? new Header({children: [new Paragraph({text: ''})]}) : undefined;

  const defaultFooter = makeFooter(doc.pageSettings.footerText, true);
  const evenFooter = doc.pageSettings.differentOddEven
    ? makeFooter(doc.pageSettings.footerEvenText || doc.pageSettings.footerText, true)
    : undefined;
  const firstFooter =
    doc.pageSettings.differentFirstPage || doc.pageSettings.hidePageNumberOnFirst
      ? makeFooter(doc.pageSettings.differentFirstPage ? '' : doc.pageSettings.footerText, !doc.pageSettings.hidePageNumberOnFirst)
      : undefined;

  const docxDoc = new Document({
    title: doc.title,
    creator: stripMeta ? undefined : doc.metadata.author,
    subject: stripMeta ? undefined : doc.metadata.subject,
    keywords: stripMeta ? undefined : doc.metadata.keywords,
    evenAndOddHeaderAndFooters: Boolean(doc.pageSettings.differentOddEven),
    footnotes: Object.keys(ooxmlFootnotes).length > 0 ? ooxmlFootnotes : undefined,
    sections: [
      {
        properties: {
          titlePage: Boolean(doc.pageSettings.differentFirstPage || doc.pageSettings.hidePageNumberOnFirst),
          page: {
            size: {
              width: mmToTwips(dims.widthMm),
              height: mmToTwips(dims.heightMm),
              orientation:
                doc.pageSettings.orientation === 'landscape'
                  ? PageOrientation.LANDSCAPE
                  : PageOrientation.PORTRAIT,
            },
            margin: {
              top: mmToTwips(doc.pageSettings.margins.top),
              bottom: mmToTwips(doc.pageSettings.margins.bottom),
              left: mmToTwips(doc.pageSettings.margins.left),
              right: mmToTwips(doc.pageSettings.margins.right),
            },
          },
        },
        headers:
          defaultHeader || firstHeader || evenHeader
            ? {
                default: defaultHeader,
                first: firstHeader,
                even: evenHeader,
              }
            : undefined,
        footers:
          defaultFooter || firstFooter || evenFooter
            ? {
                default: defaultFooter,
                first: firstFooter,
                even: evenFooter,
              }
            : undefined,
        children,
      },
    ],
  });

  return Packer.toBlob(docxDoc);
}

export async function downloadDocx(doc: DocumentRecord, defaultFont?: string): Promise<void> {
  const blob = await exportToDocxBlob(doc, defaultFont);
  triggerBlobDownload(blob, `${sanitizeFileName(doc.title)}.docx`);
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
