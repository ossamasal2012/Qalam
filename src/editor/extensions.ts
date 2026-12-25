import {Extension, Mark, Node, mergeAttributes} from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import {TextStyle, Color, FontFamily, FontSize, LineHeight, BackgroundColor} from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import {Table, TableRow, TableHeader, TableCell} from '@tiptap/extension-table';
import Placeholder from '@tiptap/extension-placeholder';
import {ReactNodeViewRenderer} from '@tiptap/react';
import {EquationView} from './nodes/EquationView';
import {ShapeView} from './nodes/ShapeView';
import {ChartView} from './nodes/ChartView';
import {ImageView} from './nodes/ImageView';
import {TocView} from './nodes/TocView';
import {FootnoteMarkerView, MergeFieldView, PageBreakView, TextBoxView} from './nodes/SimpleNodeViews';

// Paragraph & Heading global attributes: bidi dir, indent, spacing, border, shading
export const ParagraphAttributes = Extension.create({
  name: 'paragraphAttributes',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading', 'blockquote'],
        attributes: {
          dir: {
            default: null,
            parseHTML: (el) => el.getAttribute('dir'),
            renderHTML: (attrs) => (attrs.dir ? {dir: attrs.dir} : {}),
          },
          indent: {
            default: 0,
            parseHTML: (el) => Number(el.getAttribute('data-indent') || 0),
            renderHTML: (attrs) => {
              const lvl = Number(attrs.indent || 0);
              if (!lvl) return {};
              return {
                'data-indent': String(lvl),
                style: `margin-inline-start: ${lvl * 28}px;`,
              };
            },
          },
          spaceBefore: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-space-before'),
            renderHTML: (attrs) =>
              attrs.spaceBefore ? {'data-space-before': attrs.spaceBefore, style: `margin-top: ${attrs.spaceBefore};`} : {},
          },
          spaceAfter: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-space-after'),
            renderHTML: (attrs) =>
              attrs.spaceAfter ? {'data-space-after': attrs.spaceAfter, style: `margin-bottom: ${attrs.spaceAfter};`} : {},
          },
          paraBorder: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-para-border'),
            renderHTML: (attrs) =>
              attrs.paraBorder === 'box'
                ? {'data-para-border': 'box', style: 'border: 1px solid #94a3b8; padding: 6px 10px; border-radius: 3px;'}
                : attrs.paraBorder === 'bottom'
                  ? {'data-para-border': 'bottom', style: 'border-bottom: 1.5px solid #185ABD; padding-bottom: 4px;'}
                  : {},
          },
          paraShading: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-para-shading'),
            renderHTML: (attrs) =>
              attrs.paraShading
                ? {'data-para-shading': attrs.paraShading, style: `background-color: ${attrs.paraShading}; padding: 4px 8px; border-radius: 3px;`}
                : {},
          },
          paraLineHeight: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-line-height'),
            renderHTML: (attrs) =>
              attrs.paraLineHeight ? {'data-line-height': attrs.paraLineHeight, style: `line-height: ${attrs.paraLineHeight};`} : {},
          },
        },
      },
    ];
  },
});

export const DoubleUnderline = Mark.create({
  name: 'doubleUnderline',
  parseHTML() {
    return [{tag: 'span[data-double-underline]'}];
  },
  renderHTML({HTMLAttributes}) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-double-underline': 'true',
        style: 'text-decoration: underline; text-decoration-style: double;',
      }),
      0,
    ];
  },
});

export const LetterSpacing = Mark.create({
  name: 'letterSpacing',
  addAttributes() {
    return {
      spacing: {
        default: '0.08em',
        parseHTML: (el) => el.style.letterSpacing || el.getAttribute('data-letter-spacing'),
        renderHTML: (attrs) =>
          attrs.spacing ? {'data-letter-spacing': attrs.spacing, style: `letter-spacing: ${attrs.spacing};`} : {},
      },
    };
  },
  parseHTML() {
    return [{tag: 'span[data-letter-spacing]'}];
  },
  renderHTML({HTMLAttributes}) {
    return ['span', mergeAttributes(HTMLAttributes), 0];
  },
});

export const CommentMark = Mark.create({
  name: 'comment',
  inclusive: false,
  addAttributes() {
    return {
      commentId: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-comment-id'),
        renderHTML: (attrs) => (attrs.commentId ? {'data-comment-id': attrs.commentId} : {}),
      },
    };
  },
  parseHTML() {
    return [{tag: 'span[data-comment-id]'}];
  },
  renderHTML({HTMLAttributes}) {
    return ['span', mergeAttributes(HTMLAttributes, {class: 'qalam-comment-mark'}), 0];
  },
});

export const TrackInsertMark = Mark.create({
  name: 'trackInsert',
  addAttributes() {
    return {
      changeId: {default: null, parseHTML: (el) => el.getAttribute('data-change-id'), renderHTML: (a) => ({'data-change-id': a.changeId})},
      author: {default: 'Author', parseHTML: (el) => el.getAttribute('data-author'), renderHTML: (a) => ({'data-author': a.author})},
      createdAt: {default: null, parseHTML: (el) => el.getAttribute('data-created-at'), renderHTML: (a) => ({'data-created-at': a.createdAt})},
    };
  },
  parseHTML() {
    return [{tag: 'ins[data-change-id]'}];
  },
  renderHTML({HTMLAttributes}) {
    return ['ins', mergeAttributes(HTMLAttributes, {class: 'qalam-track-ins'}), 0];
  },
});

export const TrackDeleteMark = Mark.create({
  name: 'trackDelete',
  addAttributes() {
    return {
      changeId: {default: null, parseHTML: (el) => el.getAttribute('data-change-id'), renderHTML: (a) => ({'data-change-id': a.changeId})},
      author: {default: 'Author', parseHTML: (el) => el.getAttribute('data-author'), renderHTML: (a) => ({'data-author': a.author})},
      createdAt: {default: null, parseHTML: (el) => el.getAttribute('data-created-at'), renderHTML: (a) => ({'data-created-at': a.createdAt})},
    };
  },
  parseHTML() {
    return [{tag: 'del[data-change-id]'}];
  },
  renderHTML({HTMLAttributes}) {
    return ['del', mergeAttributes(HTMLAttributes, {class: 'qalam-track-del'}), 0];
  },
});

export const BookmarkMark = Mark.create({
  name: 'bookmark',
  addAttributes() {
    return {
      name: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-bookmark') || el.getAttribute('id'),
        renderHTML: (a) => (a.name ? {id: `bm-${a.name}`, 'data-bookmark': a.name} : {}),
      },
    };
  },
  parseHTML() {
    return [{tag: 'span[data-bookmark]'}];
  },
  renderHTML({HTMLAttributes}) {
    return ['span', mergeAttributes(HTMLAttributes, {style: 'border-bottom: 1px dotted #185ABD;'}), 0];
  },
});

export const PageBreakNode = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      kind: {default: 'page'},
    };
  },
  parseHTML() {
    return [{tag: 'div[data-page-break]'}];
  },
  renderHTML({HTMLAttributes}) {
    return ['div', mergeAttributes(HTMLAttributes, {'data-page-break': HTMLAttributes.kind || 'page', class: 'qalam-page-break'})];
  },
  addNodeView() {
    return ReactNodeViewRenderer(PageBreakView);
  },
});

export const EquationNode = Node.create({
  name: 'equation',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      latex: {default: 'E = mc^2'},
      displayMode: {default: true},
    };
  },
  parseHTML() {
    return [{tag: 'div[data-equation]'}];
  },
  renderHTML({HTMLAttributes}) {
    return ['div', mergeAttributes(HTMLAttributes, {'data-equation': HTMLAttributes.latex})];
  },
  addNodeView() {
    return ReactNodeViewRenderer(EquationView);
  },
});

export const ShapeNode = Node.create({
  name: 'shape',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      id: {default: ''},
      shapeType: {default: 'rounded-rect'},
      width: {default: 240},
      height: {default: 110},
      fillColor: {default: '#EBF2FC'},
      strokeColor: {default: '#185ABD'},
      strokeWidth: {default: 2},
      opacity: {default: 1},
      rotation: {default: 0},
      text: {default: ''},
      textColor: {default: '#1E232A'},
      align: {default: 'center'},
    };
  },
  parseHTML() {
    return [{tag: 'div[data-shape]'}];
  },
  renderHTML({HTMLAttributes}) {
    return ['div', mergeAttributes(HTMLAttributes, {'data-shape': HTMLAttributes.shapeType})];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ShapeView);
  },
});

export const ChartNode = Node.create({
  name: 'chart',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      config: {
        default: {
          id: 'ch1',
          type: 'column',
          title: 'النتائج الربعية',
          labels: ['Q1', 'Q2', 'Q3', 'Q4'],
          datasets: [{label: 'الإيرادات', color: '#185ABD', values: [45, 68, 62, 92]}],
          showLegend: true,
          showGrid: true,
          width: 560,
          height: 290,
        },
      },
    };
  },
  parseHTML() {
    return [{tag: 'div[data-chart]'}];
  },
  renderHTML({HTMLAttributes}) {
    return ['div', mergeAttributes(HTMLAttributes, {'data-chart': 'true'})];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ChartView);
  },
});

export const TextBoxNode = Node.create({
  name: 'textBox',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      text: {default: 'مربع نص — اضغط للتحرير'},
      backgroundColor: {default: '#F4F7FC'},
      borderColor: {default: '#185ABD'},
    };
  },
  parseHTML() {
    return [{tag: 'div[data-textbox]'}];
  },
  renderHTML({HTMLAttributes}) {
    return ['div', mergeAttributes(HTMLAttributes, {'data-textbox': 'true'})];
  },
  addNodeView() {
    return ReactNodeViewRenderer(TextBoxView);
  },
});

export const TocNode = Node.create({
  name: 'toc',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {title: {default: 'جدول المحتويات'}};
  },
  parseHTML() {
    return [{tag: 'div[data-toc]'}];
  },
  renderHTML({HTMLAttributes}) {
    return ['div', mergeAttributes(HTMLAttributes, {'data-toc': 'true'})];
  },
  addNodeView() {
    return ReactNodeViewRenderer(TocView);
  },
});

export const FootnoteMarkerNode = Node.create({
  name: 'footnoteMarker',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return {
      number: {default: 1},
      text: {default: ''},
      kind: {default: 'footnote'},
    };
  },
  parseHTML() {
    return [{tag: 'sup[data-footnote]'}];
  },
  renderHTML({HTMLAttributes}) {
    return ['sup', mergeAttributes(HTMLAttributes, {'data-footnote': String(HTMLAttributes.number)}), `[${HTMLAttributes.number}]`];
  },
  addNodeView() {
    return ReactNodeViewRenderer(FootnoteMarkerView);
  },
});

export const MergeFieldNode = Node.create({
  name: 'mergeField',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return {
      field: {default: 'الاسم'},
      previewValue: {default: undefined},
    };
  },
  parseHTML() {
    return [{tag: 'span[data-merge-field]'}];
  },
  renderHTML({HTMLAttributes}) {
    return ['span', mergeAttributes(HTMLAttributes, {'data-merge-field': HTMLAttributes.field}), `«${HTMLAttributes.field}»`];
  },
  addNodeView() {
    return ReactNodeViewRenderer(MergeFieldView);
  },
});

export const CustomImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      widthPercent: {default: 70},
      rotation: {default: 0},
      flipH: {default: false},
      flipV: {default: false},
      align: {default: 'center'},
      wrap: {default: 'inline'},
      cropPercent: {default: 0},
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageView);
  },
});

export const CustomTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      dir: {
        default: null,
        parseHTML: (el) => el.getAttribute('dir'),
        renderHTML: (a) => (a.dir ? {dir: a.dir} : {}),
      },
      tableStyle: {
        default: 'table-default',
        parseHTML: (el) => el.getAttribute('data-table-style') || 'table-default',
        renderHTML: (a) => ({'data-table-style': a.tableStyle || 'table-default', class: a.tableStyle || ''}),
      },
    };
  },
});

export const CustomTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: null,
        parseHTML: (el) => el.style.backgroundColor || el.getAttribute('data-bg'),
        renderHTML: (a) => (a.backgroundColor ? {style: `background-color: ${a.backgroundColor};`, 'data-bg': a.backgroundColor} : {}),
      },
    };
  },
});

export const CustomTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: null,
        parseHTML: (el) => el.style.backgroundColor || el.getAttribute('data-bg'),
        renderHTML: (a) => (a.backgroundColor ? {style: `background-color: ${a.backgroundColor};`, 'data-bg': a.backgroundColor} : {}),
      },
    };
  },
});

export function buildEditorExtensions(placeholderText: string) {
  return [
    StarterKit.configure({
      underline: false,
      link: false,
      heading: {levels: [1, 2, 3, 4, 5, 6]},
    }),
    Underline,
    DoubleUnderline,
    LetterSpacing,
    TextStyle,
    Color,
    BackgroundColor,
    FontFamily,
    FontSize,
    LineHeight,
    Highlight.configure({multicolor: true}),
    Subscript,
    Superscript,
    TextAlign.configure({
      types: ['heading', 'paragraph'],
      alignments: ['left', 'center', 'right', 'justify'],
    }),
    Link.configure({
      openOnClick: false,
      autolink: true,
      HTMLAttributes: {rel: 'noopener noreferrer nofollow', target: '_blank'},
    }),
    CustomImage.configure({allowBase64: true}),
    CustomTable.configure({resizable: true}),
    TableRow,
    CustomTableHeader,
    CustomTableCell,
    ParagraphAttributes,
    CommentMark,
    TrackInsertMark,
    TrackDeleteMark,
    BookmarkMark,
    PageBreakNode,
    EquationNode,
    ShapeNode,
    ChartNode,
    TextBoxNode,
    TocNode,
    FootnoteMarkerNode,
    MergeFieldNode,
    Placeholder.configure({placeholder: placeholderText}),
  ];
}
