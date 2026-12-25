export interface DiffToken {
  type: 'equal' | 'insert' | 'delete';
  value: string;
}

/**
 * Word-level LCS diff algorithm for Document Comparison.
 * Caps LCS DP table size gracefully for very large documents by chunking paragraphs.
 */
export function diffWords(original: string, revised: string): DiffToken[] {
  const tokA = original.match(/\S+|\s+/g) || [];
  const tokB = revised.match(/\S+|\s+/g) || [];

  if (tokA.length * tokB.length > 250000) {
    // Fallback to line-level diff for huge documents to keep UI responsive
    return diffLines(original, revised);
  }

  const m = tokA.length;
  const n = tokB.length;
  const dp: Uint32Array[] = Array.from({length: m + 1}, () => new Uint32Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (tokA[i] === tokB[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const raw: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (tokA[i] === tokB[j]) {
      raw.push({type: 'equal', value: tokA[i]});
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({type: 'delete', value: tokA[i]});
      i++;
    } else {
      raw.push({type: 'insert', value: tokB[j]});
      j++;
    }
  }
  while (i < m) raw.push({type: 'delete', value: tokA[i++]});
  while (j < n) raw.push({type: 'insert', value: tokB[j++]});

  return mergeAdjacentDiffs(raw);
}

function diffLines(original: string, revised: string): DiffToken[] {
  const linesA = original.split('\n');
  const linesB = revised.split('\n');
  const m = linesA.length;
  const n = linesB.length;
  const dp: Uint32Array[] = Array.from({length: m + 1}, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = linesA[i] === linesB[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (linesA[i] === linesB[j]) {
      out.push({type: 'equal', value: linesA[i] + '\n'});
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({type: 'delete', value: linesA[i++] + '\n'});
    } else {
      out.push({type: 'insert', value: linesB[j++] + '\n'});
    }
  }
  while (i < m) out.push({type: 'delete', value: linesA[i++] + '\n'});
  while (j < n) out.push({type: 'insert', value: linesB[j++] + '\n'});
  return mergeAdjacentDiffs(out);
}

function mergeAdjacentDiffs(tokens: DiffToken[]): DiffToken[] {
  const merged: DiffToken[] = [];
  for (const tok of tokens) {
    if (merged.length > 0 && merged[merged.length - 1].type === tok.type) {
      merged[merged.length - 1].value += tok.value;
    } else {
      merged.push({...tok});
    }
  }
  return merged;
}

export function summarizeDiff(tokens: DiffToken[]): {insertions: number; deletions: number; unchanged: number} {
  let insertions = 0;
  let deletions = 0;
  let unchanged = 0;
  for (const t of tokens) {
    const words = t.value.trim().split(/\s+/).filter(Boolean).length;
    if (t.type === 'insert') insertions += words;
    else if (t.type === 'delete') deletions += words;
    else unchanged += words;
  }
  return {insertions, deletions, unchanged};
}
