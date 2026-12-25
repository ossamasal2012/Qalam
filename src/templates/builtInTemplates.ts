import type {DocumentTemplate} from '../document-model/types';
import {DEFAULT_PAGE_SETTINGS} from '../document-model/types';

function p(text: string, dir: 'rtl' | 'ltr' = 'rtl', align?: string) {
  return {
    type: 'paragraph',
    attrs: {dir, textAlign: align || (dir === 'rtl' ? 'right' : 'left')},
    content: text ? [{type: 'text', text}] : [],
  };
}

function h(level: number, text: string, dir: 'rtl' | 'ltr' = 'rtl', align?: string) {
  return {
    type: 'heading',
    attrs: {level, dir, textAlign: align || (dir === 'rtl' ? 'right' : 'left')},
    content: [{type: 'text', text}],
  };
}

function bulletList(items: string[], dir: 'rtl' | 'ltr' = 'rtl') {
  return {
    type: 'bulletList',
    content: items.map((item) => ({
      type: 'listItem',
      content: [p(item, dir)],
    })),
  };
}

export const BUILT_IN_TEMPLATES: DocumentTemplate[] = [
  {
    id: 'tpl-blank',
    titleAr: 'مستند فارغ',
    titleEn: 'Blank Document',
    category: 'general',
    descriptionAr: 'ابدأ الكتابة بحرية من صفحة بيضاء نظيفة.',
    descriptionEn: 'Start fresh with a clean blank page.',
    direction: 'rtl',
    accentColor: '#185ABD',
    pageSettings: {...DEFAULT_PAGE_SETTINGS},
    content: {type: 'doc', content: [p('', 'rtl')]},
  },
  {
    id: 'tpl-report',
    titleAr: 'تقرير احترافي',
    titleEn: 'Executive Report',
    category: 'business',
    descriptionAr: 'تقرير أعمال متكامل مع ملخص تنفيذي وجدول مؤشرات.',
    descriptionEn: 'Structured business report with executive summary and KPI table.',
    direction: 'rtl',
    accentColor: '#185ABD',
    pageSettings: {
      ...DEFAULT_PAGE_SETTINGS,
      headerText: 'التقرير السنوي — مسودة تنفيذية',
      footerText: 'قلم — سري للاستخدام الداخلي',
      showPageNumbers: true,
    },
    content: {
      type: 'doc',
      content: [
        h(1, 'تقرير الأداء السنوي ٢٠٢٦', 'rtl'),
        p('الملخص التنفيذي: يستعرض هذا التقرير أبرز الإنجازات والمؤشرات الرئيسية خلال العام المالي الحالي مع خارطة الطريق للعام القادم.', 'rtl'),
        h(2, '1. الأهداف الاستراتيجية', 'rtl'),
        bulletList([
          'تحسين جودة المنتجات وتطوير تجربة المستخدم بنسبة 40%.',
          'التوسع في الأسواق الإقليمية وبناء شراكات تقنية مستدامة.',
          'رفع كفاءة العمليات التشغيلية وخفض التكاليف الإدارية.',
        ], 'rtl'),
        h(2, '2. مؤشرات الأداء الرئيسية', 'rtl'),
        {
          type: 'table',
          attrs: {dir: 'rtl', tableStyle: 'table-dark-header'},
          content: [
            {
              type: 'tableRow',
              content: [
                {type: 'tableHeader', content: [p('المؤشر', 'rtl', 'center')]},
                {type: 'tableHeader', content: [p('المستهدف', 'rtl', 'center')]},
                {type: 'tableHeader', content: [p('المحقق', 'rtl', 'center')]},
                {type: 'tableHeader', content: [p('الحالة', 'rtl', 'center')]},
              ],
            },
            {
              type: 'tableRow',
              content: [
                {type: 'tableCell', content: [p('نمو الإيرادات', 'rtl')]},
                {type: 'tableCell', content: [p('20%', 'ltr', 'center')]},
                {type: 'tableCell', content: [p('24.5%', 'ltr', 'center')]},
                {type: 'tableCell', content: [p('متجاوز للهدف', 'rtl', 'center')]},
              ],
            },
            {
              type: 'tableRow',
              content: [
                {type: 'tableCell', content: [p('رضا العملاء', 'rtl')]},
                {type: 'tableCell', content: [p('90%', 'ltr', 'center')]},
                {type: 'tableCell', content: [p('93%', 'ltr', 'center')]},
                {type: 'tableCell', content: [p('ممتاز', 'rtl', 'center')]},
              ],
            },
          ],
        },
        h(2, '3. التوصيات والخطوات القادمة', 'rtl'),
        p('نوصي بالاستمرار في الاستثمار في البحث والتطوير، وتعزيز قدرات الفريق التقني، وإطلاق النسخة الثانية من المنصة في الربع الأول.', 'rtl'),
      ],
    },
  },
  {
    id: 'tpl-research',
    titleAr: 'بحث علمي وأكاديمي',
    titleEn: 'Academic Research Paper',
    category: 'academic',
    descriptionAr: 'هيكل بحث علمي يشمل الملخص والمنهجية والمعادلات والمراجع.',
    descriptionEn: 'Research paper layout with abstract, methodology, equations, and references.',
    direction: 'rtl',
    accentColor: '#1E5631',
    pageSettings: {
      ...DEFAULT_PAGE_SETTINGS,
      showPageNumbers: true,
      pageNumberPosition: 'bottom-center',
    },
    content: {
      type: 'doc',
      content: [
        h(1, 'عنوان البحث العلمي هنا', 'rtl', 'center'),
        p('إعداد الباحث: الاسم الكامل — القسم الأكاديمي — الجامعة', 'rtl', 'center'),
        h(2, 'الملخص (Abstract)', 'rtl'),
        p('تتناول هذه الدراسة تحليل أثر التحول الرقمي على جودة معالجة الوثائق متعددة اللغات في المؤسسات الأكاديمية، مع التركيز على تحديات النصوص ثنائية الاتجاه (RTL/LTR).', 'rtl', 'justify'),
        h(2, '1. المقدمة', 'rtl'),
        p('تُعد معالجة المستندات الإلكترونية من الركائز الأساسية للبحث العلمي الحديث، حيث تتطلب دقة عالية في تنسيق الفقرات والجداول والمعادلات الرياضية.', 'rtl', 'justify'),
        h(2, '2. الإطار الرياضي', 'rtl'),
        {type: 'equation', attrs: {latex: 'E = \\sum_{i=1}^{n} w_i \\cdot x_i + \\frac{\\alpha}{\\sqrt{\\beta}}', displayMode: true}},
        h(2, '3. المنهجية والنتائج', 'rtl'),
        p('اعتمدت الدراسة على المنهج الوصفي التحليلي لاختبار عينات من المستندات العربية والإنجليزية المختلطة.', 'rtl', 'justify'),
        h(2, '4. الخاتمة والتوصيات', 'rtl'),
        p('أظهرت النتائج أهمية اعتماد محركات تحرير منظمة تدعم المعايير المفتوحة مثل OOXML وODT.', 'rtl', 'justify'),
        h(2, 'المراجع', 'rtl'),
        p('[1] يرجى استخدام تبويب مراجع ← إدراج اقتباس / قائمة المراجع لإضافة المصادر تلقائياً.', 'rtl'),
      ],
    },
  },
  {
    id: 'tpl-letter',
    titleAr: 'خطاب رسمي',
    titleEn: 'Formal Business Letter',
    category: 'business',
    descriptionAr: 'نموذج خطاب رسمي متوازن مع الترويسة والتاريخ والتوقيع.',
    descriptionEn: 'Clean formal letter with header, date, body, and signature block.',
    direction: 'rtl',
    accentColor: '#374151',
    pageSettings: {...DEFAULT_PAGE_SETTINGS},
    content: {
      type: 'doc',
      content: [
        p('التاريخ: .... / .... / 2026', 'rtl', 'left'),
        h(2, 'السيد / السيدة المحترمـ(ـة)', 'rtl'),
        p('تحية طيبة وبعد،،،', 'rtl'),
        p('الموضوع: خطاب رسمي بشأن طلب تعاون مشترك', 'rtl'),
        p('نهديكم أطيب التحيات، وبالإشارة إلى الموضوع أعلاه، نود أن نعرب عن اهتمامنا الكبير بالتعاون معكم في تنفيذ المشاريع القادمة بما يحقق الأهداف المشتركة.', 'rtl', 'justify'),
        p('نرجو التكرم بالاطلاع على التفاصيل المرفقة وموافاتنا بردكم الكريم في أقرب فرصة ممكنة، شاكرين لكم حسن تعاونكم الدائم.', 'rtl', 'justify'),
        p('وتفضلوا بقبول فائق الاحترام والتقدير،،،', 'rtl'),
        p('الاسم الكامل / المسمى الوظيفي', 'rtl'),
        p('التوقيع: ______________________', 'rtl'),
      ],
    },
  },
  {
    id: 'tpl-cv',
    titleAr: 'سيرة ذاتية (CV)',
    titleEn: 'Resume / CV',
    category: 'personal',
    descriptionAr: 'سيرة ذاتية عصرية واضحة للطباعة والتصدير PDF.',
    descriptionEn: 'Clean, ATS-friendly modern resume ready for PDF export.',
    direction: 'rtl',
    accentColor: '#0F4C81',
    pageSettings: {
      ...DEFAULT_PAGE_SETTINGS,
      marginPreset: 'narrow',
      margins: {top: 15, bottom: 15, left: 16, right: 16},
      showPageNumbers: false,
    },
    content: {
      type: 'doc',
      content: [
        h(1, 'الاسم الكامل', 'rtl'),
        p('المسمى الوظيفي | البريد الإلكتروني: name@example.com | الهاتف: +966 50 000 0000 | المدينة، الدولة', 'rtl'),
        h(2, 'الملخص المهني', 'rtl'),
        p('متخصص ذو خبرة تتجاوز 5 سنوات في هندسة البرمجيات وتطوير المنتجات الرقمية عالية الاعتمادية.', 'rtl'),
        h(2, 'الخبرات العملية', 'rtl'),
        h(3, 'مهندس برمجيات أول — شركة التقنية الحديثة (2023 – الآن)', 'rtl'),
        bulletList([
          'قيادة فريق تطوير الواجهات وبناء معمارية تطبيقات الويب متعددة اللغات.',
          'رفع سرعة تحميل الصفحات بنسبة 45% وتحسين تجربة الاستخدام.',
        ], 'rtl'),
        h(2, 'المؤهلات العلمية', 'rtl'),
        p('بكالوريوس علوم الحاسوب — الجامعة — تقدير ممتاز (2020)', 'rtl'),
        h(2, 'المهارات', 'rtl'),
        p('TypeScript · React · تصميم الأنظمة · قواعد البيانات · العربية والإنجليزية', 'rtl'),
      ],
    },
  },
  {
    id: 'tpl-minutes',
    titleAr: 'محضر اجتماع',
    titleEn: 'Meeting Minutes',
    category: 'business',
    descriptionAr: 'توثيق جدول الأعمال والحضور والقرارات والمهام المكلفة.',
    descriptionEn: 'Capture attendees, agenda, decisions, and action items.',
    direction: 'rtl',
    accentColor: '#2B5B84',
    pageSettings: {...DEFAULT_PAGE_SETTINGS},
    content: {
      type: 'doc',
      content: [
        h(1, 'محضر اجتماع الفريق', 'rtl'),
        p('التاريخ: .... / .... / 2026 | الوقت: 10:00 صباحاً | المكان: قاعة الاجتماعات الرئيسية', 'rtl'),
        h(2, 'الحضور', 'rtl'),
        bulletList(['اسم الرئيس (مدير الاجتماع)', 'اسم المقرر (كاتب المحضر)', 'أسماء الأعضاء المشاركين'], 'rtl'),
        h(2, 'جدول الأعمال', 'rtl'),
        bulletList(['مراجعة مخرجات الاجتماع السابق.', 'مناقشة خطة العمل للربع القادم.', 'توزيع المسؤوليات والمواعيد النهائية.'], 'rtl'),
        h(2, 'القرارات والمهام', 'rtl'),
        {
          type: 'table',
          attrs: {dir: 'rtl', tableStyle: 'table-striped'},
          content: [
            {
              type: 'tableRow',
              content: [
                {type: 'tableHeader', content: [p('المهمة / القرار', 'rtl')]},
                {type: 'tableHeader', content: [p('المسؤول', 'rtl')]},
                {type: 'tableHeader', content: [p('الموعد النهائي', 'rtl')]},
              ],
            },
            {
              type: 'tableRow',
              content: [
                {type: 'tableCell', content: [p('إعداد المسودة الأولى للتقرير', 'rtl')]},
                {type: 'tableCell', content: [p('—', 'rtl')]},
                {type: 'tableCell', content: [p('.... / .... / 2026', 'rtl')]},
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'tpl-contract',
    titleAr: 'عقد اتفاقية',
    titleEn: 'Service Agreement Contract',
    category: 'legal',
    descriptionAr: 'صياغة عقد خدمات قانوني متسلسل البنود.',
    descriptionEn: 'Structured legal service agreement template.',
    direction: 'rtl',
    accentColor: '#3F3F46',
    pageSettings: {...DEFAULT_PAGE_SETTINGS, pageBorder: 'thin', pageBorderColor: '#64748b'},
    content: {
      type: 'doc',
      content: [
        h(1, 'عقد تقديم خدمات', 'rtl', 'center'),
        p('إنه في يوم ........... الموافق .... / .... / 2026 تم الاتفاق بين كل من:', 'rtl'),
        p('الطرف الأول: ...................... (ويشار إليه بـ "العميل").', 'rtl'),
        p('الطرف الثاني: ...................... (ويشار إليه بـ "مقدم الخدمة").', 'rtl'),
        h(2, 'البند الأول: نطاق العمل', 'rtl'),
        p('يلتزم الطرف الثاني بتقديم الخدمات المحددة في الملحق الفني المرفق بهذا العقد وفق أعلى معايير الجودة.', 'rtl', 'justify'),
        h(2, 'البند الثاني: المقابل المالي وطريقة الدفع', 'rtl'),
        p('يتقاضى الطرف الثاني مبلغاً إجمالياً قدره (...............) يُدفع على دفعات متفق عليها.', 'rtl', 'justify'),
        h(2, 'البند الثالث: مدة العقد والسرية', 'rtl'),
        p('يسري هذا العقد لمدة (...........)، ويلتزم الطرفان بالمحافظة على سرية كافة المعلومات والوثائق المتبادلة.', 'rtl', 'justify'),
        p('توقيع الطرف الأول: ______________     توقيع الطرف الثاني: ______________', 'rtl', 'center'),
      ],
    },
  },
  {
    id: 'tpl-invoice',
    titleAr: 'فاتورة ضريبية',
    titleEn: 'Professional Invoice',
    category: 'business',
    descriptionAr: 'نموذج فاتورة مرتب يتضمن جدول البنود والإجمالي.',
    descriptionEn: 'Clean invoice layout with itemized table and totals.',
    direction: 'rtl',
    accentColor: '#047857',
    pageSettings: {...DEFAULT_PAGE_SETTINGS},
    content: {
      type: 'doc',
      content: [
        h(1, 'فاتورة رقم #2026-001', 'rtl'),
        p('تاريخ الإصدار: .... / .... / 2026 | تاريخ الاستحقاق: .... / .... / 2026', 'rtl'),
        p('مصدّرة من: اسم الشركة — العنوان — الرقم الضريبي', 'rtl'),
        p('موجّهة إلى: اسم العميل — الشركة — البريد الإلكتروني', 'rtl'),
        {
          type: 'table',
          attrs: {dir: 'rtl', tableStyle: 'table-dark-header'},
          content: [
            {
              type: 'tableRow',
              content: [
                {type: 'tableHeader', content: [p('الوصف', 'rtl')]},
                {type: 'tableHeader', content: [p('الكمية', 'rtl', 'center')]},
                {type: 'tableHeader', content: [p('سعر الوحدة', 'rtl', 'center')]},
                {type: 'tableHeader', content: [p('الإجمالي', 'rtl', 'center')]},
              ],
            },
            {
              type: 'tableRow',
              content: [
                {type: 'tableCell', content: [p('خدمة تصميم وتطوير', 'rtl')]},
                {type: 'tableCell', content: [p('1', 'ltr', 'center')]},
                {type: 'tableCell', content: [p('2,500.00', 'ltr', 'center')]},
                {type: 'tableCell', content: [p('2,500.00', 'ltr', 'center')]},
              ],
            },
            {
              type: 'tableRow',
              content: [
                {type: 'tableCell', content: [p('ضريبة القيمة المضافة (15%)', 'rtl')]},
                {type: 'tableCell', content: [p('—', 'ltr', 'center')]},
                {type: 'tableCell', content: [p('—', 'ltr', 'center')]},
                {type: 'tableCell', content: [p('375.00', 'ltr', 'center')]},
              ],
            },
            {
              type: 'tableRow',
              content: [
                {type: 'tableCell', content: [p('المبلغ الإجمالي المستحق', 'rtl')]},
                {type: 'tableCell', content: [p('', 'ltr', 'center')]},
                {type: 'tableCell', content: [p('', 'ltr', 'center')]},
                {type: 'tableCell', content: [p('2,875.00', 'ltr', 'center')]},
              ],
            },
          ],
        },
        p('ملاحظة: يرجى التحويل إلى الحساب البنكي المعتمد وذكر رقم الفاتورة.', 'rtl'),
      ],
    },
  },
  {
    id: 'tpl-certificate',
    titleAr: 'شهادة تقدير',
    titleEn: 'Certificate of Appreciation',
    category: 'academic',
    descriptionAr: 'تصميم أفقي أنيق بإطار رسمي لشهادات الشكر والتقدير.',
    descriptionEn: 'Landscape framed certificate ready for printing.',
    direction: 'rtl',
    accentColor: '#9A6700',
    pageSettings: {
      ...DEFAULT_PAGE_SETTINGS,
      orientation: 'landscape',
      pageBorder: 'double',
      pageBorderColor: '#9A6700',
      showPageNumbers: false,
    },
    content: {
      type: 'doc',
      content: [
        p('', 'rtl', 'center'),
        h(1, 'شهادة شكر وتقدير', 'rtl', 'center'),
        p('تتشرف إدارة المؤسسة بمنح هذه الشهادة إلى:', 'rtl', 'center'),
        h(2, '[ اسم المكرم / المكرمة ]', 'rtl', 'center'),
        p('تقديراً للجهود المتميزة والمساهمة الفاعلة في إنجاح المشروع وتحقيق التميز خلال العام ٢٠٢٦، متمنين لكم دوام التوفيق والنجاح.', 'rtl', 'center'),
        p('', 'rtl', 'center'),
        p('التاريخ: .... / .... / 2026             التوقيع والختم: _____________________', 'rtl', 'center'),
      ],
    },
  },
  {
    id: 'tpl-memo',
    titleAr: 'مذكرة داخلية',
    titleEn: 'Internal Memorandum',
    category: 'business',
    descriptionAr: 'مذكرة إدارية سريعة ومختصرة للمراسلات الداخلية.',
    descriptionEn: 'Concise internal memo for organizational updates.',
    direction: 'rtl',
    accentColor: '#185ABD',
    pageSettings: {...DEFAULT_PAGE_SETTINGS},
    content: {
      type: 'doc',
      content: [
        h(1, 'مذكرة داخلية', 'rtl'),
        p('إلى: جميع أعضاء الفريق', 'rtl'),
        p('من: الإدارة العليا', 'rtl'),
        p('التاريخ: .... / .... / 2026', 'rtl'),
        p('الموضوع: تحديث إجراءات العمل والاجتماعات الأسبوعية', 'rtl'),
        {type: 'horizontalRule'},
        p('نود إعلامكم بأنه سيتم تحديث مواعيد الاجتماعات الأسبوعية اعتباراً من مطلع الشهر القادم لتُعقد يوم الإثنين في تمام الساعة العاشرة صباحاً.', 'rtl', 'justify'),
      ],
    },
  },
  {
    id: 'tpl-cover',
    titleAr: 'غلاف بحث جامعي',
    titleEn: 'University Cover Page',
    category: 'academic',
    descriptionAr: 'صفحة غلاف أكاديمية منسقة مع بيانات الطالب والمشرف.',
    descriptionEn: 'Formal academic title page with student and advisor fields.',
    direction: 'rtl',
    accentColor: '#1E3A8A',
    pageSettings: {...DEFAULT_PAGE_SETTINGS, hidePageNumberOnFirst: true, pageBorder: 'accent', pageBorderColor: '#1E3A8A'},
    content: {
      type: 'doc',
      content: [
        p('اسم الجامعة / الكلية / القسم', 'rtl', 'center'),
        p('', 'rtl', 'center'),
        h(1, 'عنوان البحث أو الرسالة الجامعية', 'rtl', 'center'),
        p('بحث مقدم لاستكمال متطلبات مقرر / درجة البكالوريوس أو الماجستير', 'rtl', 'center'),
        p('', 'rtl', 'center'),
        p('إعداد الطالب: الاسم الكامل', 'rtl', 'center'),
        p('إشراف الأستاذ الدكتور: اسم المشرف', 'rtl', 'center'),
        p('العام الجامعي: 2026 / 2027', 'rtl', 'center'),
        {type: 'pageBreak'},
        h(1, 'الفصل الأول: المقدمة', 'rtl'),
        p('ابدأ بكتابة محتوى الفصل الأول هنا...', 'rtl'),
      ],
    },
  },
  {
    id: 'tpl-english-report',
    titleAr: 'تقرير إنجليزي (LTR)',
    titleEn: 'Project Brief (English LTR)',
    category: 'business',
    descriptionAr: 'قالب مشروع باللغة الإنجليزية واتجاه LTR مستقل عن لغة الواجهة.',
    descriptionEn: 'Clean English LTR project proposal independent of UI language.',
    direction: 'ltr',
    accentColor: '#185ABD',
    pageSettings: {
      ...DEFAULT_PAGE_SETTINGS,
      headerText: 'Qalam Project Brief — Confidential',
      footerText: 'Generated with Qalam Document Studio',
      showPageNumbers: true,
    },
    content: {
      type: 'doc',
      content: [
        h(1, 'Project Proposal & Scope', 'ltr'),
        p('This brief outlines the objectives, timeline, deliverables, and risk mitigation plan for the upcoming platform release.', 'ltr'),
        h(2, '1. Objectives', 'ltr'),
        bulletList([
          'Deliver a fast, offline-first editing experience with genuine DOCX and ODT interoperability.',
          'Guarantee crisp bilingual Arabic (RTL) and English (LTR) typography.',
          'Maintain strict local privacy with zero mandatory cloud uploads.',
        ], 'ltr'),
        h(2, '2. Milestones', 'ltr'),
        p('Phase 1 completes architecture and core editing engine. Phase 2 delivers pagination, tables, media, equations, and review tools.', 'ltr'),
      ],
    },
  },
];

export function createSampleWelcomeDoc(): Record<string, unknown> {
  return {
    type: 'doc',
    content: [
      h(1, 'مرحباً بك في قلم — معالج المستندات الاحترافي', 'rtl'),
      p(
        'يوفر لك تطبيق قلم بيئة تحرير مكتبية متكاملة تعمل مباشرة داخل متصفحك مع حفظ تلقائي محلي عبر IndexedDB ودعم كامل للغتين العربية (RTL) والإنجليزية (LTR) في مستند واحد.',
        'rtl',
        'justify'
      ),
      h(2, 'أبرز القدرات المدمجة', 'rtl'),
      bulletList(
        [
          'محرك تحرير منظم (Tiptap / ProseMirror) يحافظ على هيكل المستند وتنسيقاته مع تراجع وإعادة غير محدودة.',
          'دعم النصوص ثنائية الاتجاه: يمكنك كتابة جمل عربية وإنجليزية مثل Qalam Document Studio مع أرقام مثل 2026 وعلامات الترقيم (الأقواس، النقاط، الفواصل) بسلاسة تامة.',
          'شريط أدوات Ribbon احترافي يضم: الصفحة الرئيسية، إدراج، تخطيط، مراجع، مراسلات (دمج CSV حقيقي)، مراجعة (تعليقات وتعقب تغييرات)، عرض، ومساعدة.',
          'تصدير واستيراد حقيقي لملفات Word (.docx) وOpenDocument (.odt) وHTML وMarkdown وRTF وTXT، بالإضافة إلى الطباعة المتجهة وحفظ PDF بدقة الطباعة.',
        ],
        'rtl'
      ),
      h(2, 'مثال جدول منسّق', 'rtl'),
      {
        type: 'table',
        attrs: {dir: 'rtl', tableStyle: 'table-dark-header'},
        content: [
          {
            type: 'tableRow',
            content: [
              {type: 'tableHeader', content: [p('الميزة', 'rtl', 'center')]},
              {type: 'tableHeader', content: [p('الوصف', 'rtl', 'center')]},
              {type: 'tableHeader', content: [p('التوافق', 'rtl', 'center')]},
            ],
          },
          {
            type: 'tableRow',
            content: [
              {type: 'tableCell', content: [p('المعادلات العلمية', 'rtl')]},
              {type: 'tableCell', content: [p('محرر KaTeX بصري وأوامر LaTeX', 'rtl')]},
              {type: 'tableCell', content: [p('طباعة وPDF', 'rtl', 'center')]},
            ],
          },
          {
            type: 'tableRow',
            content: [
              {type: 'tableCell', content: [p('تعقب التغييرات', 'rtl')]},
              {type: 'tableCell', content: [p('تسجيل الإضافات والحذوفات مع القبول والرفض', 'rtl')]},
              {type: 'tableCell', content: [p('محلي وآمن', 'rtl', 'center')]},
            ],
          },
        ],
      },
      h(2, 'معادلة علمية تفاعلية (اضغط للتعديل)', 'rtl'),
      {
        type: 'equation',
        attrs: {
          latex: 'f(x) = \\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}',
          displayMode: true,
        },
      },
      h(2, 'Bilingual Section Example (English LTR)', 'ltr'),
      p(
        'Qalam keeps your UI language completely independent from your document content. You can switch the interface between Arabic and English anytime without altering your paragraph directions or formatting.',
        'ltr',
        'left'
      ),
    ],
  };
}
