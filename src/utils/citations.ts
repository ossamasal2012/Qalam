import type {CitationSource, CitationStyle} from '../document-model/types';

export function formatInlineCitation(source: CitationSource, style: CitationStyle): string {
  const authorShort = (source.author || 'Unknown').split(/[,،]/)[0].trim();
  const year = source.year || 'n.d.';
  switch (style) {
    case 'MLA':
      return `(${authorShort}${source.pages ? ` ${source.pages}` : ''})`;
    case 'Chicago':
      return `(${authorShort} ${year}${source.pages ? `, ${source.pages}` : ''})`;
    case 'APA':
    default:
      return `(${authorShort}, ${year})`;
  }
}

export function formatBibliographyEntry(source: CitationSource, style: CitationStyle): string {
  const author = (source.author || 'Unknown').trim();
  const year = (source.year || 'n.d.').trim();
  const title = (source.title || 'Untitled').trim();
  const publisher = source.publisher?.trim();
  const journal = source.journal?.trim();
  const volume = source.volume?.trim();
  const pages = source.pages?.trim();
  const city = source.city?.trim();
  const url = source.url?.trim();

  if (style === 'MLA') {
    if (source.type === 'article' && journal) {
      return `${author}. "${title}." ${journal}${volume ? `, vol. ${volume}` : ''}, ${year}${pages ? `, pp. ${pages}` : ''}.`;
    }
    if (source.type === 'website' && url) {
      return `${author}. "${title}." ${year}. ${url}.`;
    }
    return `${author}. ${title}. ${publisher || city || ''}${publisher || city ? ', ' : ''}${year}.`;
  }

  if (style === 'Chicago') {
    if (source.type === 'article' && journal) {
      return `${author}. "${title}." ${journal} ${volume || ''} (${year})${pages ? `: ${pages}` : ''}.`.replace(/\s+/g, ' ');
    }
    const pubPart = [city, publisher].filter(Boolean).join(': ');
    return `${author}. ${title}. ${pubPart ? `${pubPart}, ` : ''}${year}.${url ? ` ${url}.` : ''}`;
  }

  // APA 7th edition
  if (source.type === 'article' && journal) {
    return `${author} (${year}). ${title}. ${journal}${volume ? `, ${volume}` : ''}${pages ? `, ${pages}` : ''}.${url ? ` ${url}` : ''}`;
  }
  if (source.type === 'website' && url) {
    return `${author} (${year}). ${title}. ${url}`;
  }
  return `${author} (${year}). ${title}.${publisher ? ` ${publisher}.` : ''}${url ? ` ${url}` : ''}`;
}

export function sortBibliography(sources: CitationSource[], style: CitationStyle): string[] {
  return [...sources]
    .sort((a, b) => a.author.localeCompare(b.author, 'ar'))
    .map((s) => formatBibliographyEntry(s, style));
}
