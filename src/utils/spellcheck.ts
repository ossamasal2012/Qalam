export interface SpellingIssue {
  word: string;
  suggestion: string;
  kind: 'typo' | 'repeated' | 'spacing';
  index: number;
}

const COMMON_AR_FIXES: Record<string, string> = {
  هاذا: 'هذا',
  هاذه: 'هذه',
  لاكن: 'لكن',
  لاكنه: 'لكنه',
  الذيـ: 'الذي',
  اللتي: 'التي',
  الذينن: 'الذين',
  الى: 'إلى',
  انشاءالله: 'إن شاء الله',
  'ان شاء الله': 'إن شاء الله',
  اذا: 'إذا',
  مسؤلية: 'مسؤولية',
  مؤتمرر: 'مؤتمر',
  شكرا: 'شكراً',
  ايضا: 'أيضاً',
  دايما: 'دائماً',
  احمد: 'أحمد',
  اسامه: 'أسامة',
  اكثر: 'أكثر',
  الادارة: 'الإدارة',
  الاعمال: 'الأعمال',
  الاهداف: 'الأهداف',
  الموؤسسة: 'المؤسسة',
  القران: 'القرآن',
  مستشفي: 'مستشفى',
  علي: 'على',
};

const COMMON_EN_FIXES: Record<string, string> = {
  teh: 'the',
  recieve: 'receive',
  seperate: 'separate',
  occured: 'occurred',
  definately: 'definitely',
  goverment: 'government',
  enviroment: 'environment',
  documnet: 'document',
  profesional: 'professional',
  managment: 'management',
  calender: 'calendar',
  untill: 'until',
  becuase: 'because',
  wich: 'which',
  thier: 'their',
  adn: 'and',
  acheive: 'achieve',
  adress: 'address',
  wierd: 'weird',
  tommorow: 'tomorrow',
};

export function runLocalSpellCheck(
  text: string,
  personalDict: string[] = [],
  ignoredWords: string[] = []
): SpellingIssue[] {
  const skip = new Set([...personalDict, ...ignoredWords].map((w) => w.toLowerCase()));
  const issues: SpellingIssue[] = [];

  const tokenRe = /[\u0600-\u06FF]+|[A-Za-z]+/g;
  let match: RegExpExecArray | null;
  let prevWord = '';
  let prevEnd = -1;

  while ((match = tokenRe.exec(text)) !== null) {
    const word = match[0];
    const lower = word.toLowerCase();

    if (skip.has(lower)) {
      prevWord = lower;
      prevEnd = match.index + word.length;
      continue;
    }

    // Repeated word check
    if (prevWord && prevWord === lower && word.length > 1 && match.index - prevEnd <= 3) {
      issues.push({
        word: `${prevWord} ${word}`,
        suggestion: word,
        kind: 'repeated',
        index: match.index,
      });
    }

    if (COMMON_AR_FIXES[word]) {
      issues.push({
        word,
        suggestion: COMMON_AR_FIXES[word],
        kind: 'typo',
        index: match.index,
      });
    } else if (COMMON_EN_FIXES[lower]) {
      const fix = COMMON_EN_FIXES[lower];
      const suggestion =
        word[0] === word[0].toUpperCase() ? fix[0].toUpperCase() + fix.slice(1) : fix;
      issues.push({
        word,
        suggestion,
        kind: 'typo',
        index: match.index,
      });
    }

    prevWord = lower;
    prevEnd = match.index + word.length;
  }

  return issues.slice(0, 80);
}
