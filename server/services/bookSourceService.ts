export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  cover_url: string | null;
  source: string;
  has_full_text: boolean;
  text_url: string | null;
  subjects: string[];
}

export const CURATED_STARTER_BOOKS: LibraryBook[] = [
  {
    id: 'curated:think-python',
    title: 'Think Python',
    author: 'Allen B. Downey',
    cover_url: null,
    source: 'curated',
    has_full_text: false,
    text_url: null,
    subjects: ['Python', 'Computer Science', 'Programming'],
  },
  {
    id: 'gutenberg:132',
    title: 'The Art of War',
    author: 'Sun Tzu',
    cover_url: 'https://www.gutenberg.org/cache/epub/132/pg132.cover.medium.jpg',
    source: 'gutenberg',
    has_full_text: true,
    text_url: 'https://www.gutenberg.org/cache/epub/132/pg132.txt',
    subjects: ['Strategy', 'Philosophy', 'Classics'],
  },
  {
    id: 'gutenberg:2680',
    title: 'Meditations',
    author: 'Marcus Aurelius',
    cover_url: 'https://www.gutenberg.org/cache/epub/2680/pg2680.cover.medium.jpg',
    source: 'gutenberg',
    has_full_text: true,
    text_url: 'https://www.gutenberg.org/cache/epub/2680/pg2680.txt',
    subjects: ['Stoicism', 'Philosophy', 'Classics'],
  },
  {
    id: 'curated:byte-of-python',
    title: 'A Byte of Python',
    author: 'Swaroop C H',
    cover_url: null,
    source: 'curated',
    has_full_text: false,
    text_url: null,
    subjects: ['Python', 'Tech & AI', 'Beginner Coding'],
  },
  {
    id: 'curated:algorithms-concepts',
    title: 'Introduction to Algorithms Concepts',
    author: 'Open STEM Series',
    cover_url: null,
    source: 'curated',
    has_full_text: false,
    text_url: null,
    subjects: ['Algorithms', 'Data Structures', 'Tech & AI'],
  },
  {
    id: 'gutenberg:5001',
    title: 'Relativity: The Special and General Theory',
    author: 'Albert Einstein',
    cover_url: 'https://www.gutenberg.org/cache/epub/5001/pg5001.cover.medium.jpg',
    source: 'gutenberg',
    has_full_text: true,
    text_url: 'https://www.gutenberg.org/cache/epub/5001/pg5001.txt',
    subjects: ['Physics', 'Science', 'Classics'],
  },
  {
    id: 'gutenberg:1497',
    title: 'The Republic',
    author: 'Plato',
    cover_url: 'https://www.gutenberg.org/cache/epub/1497/pg1497.cover.medium.jpg',
    source: 'gutenberg',
    has_full_text: true,
    text_url: 'https://www.gutenberg.org/cache/epub/1497/pg1497.txt',
    subjects: ['Philosophy', 'History', 'Classics'],
  },
];

function pickGutenbergTextUrl(formats: Record<string, unknown>): string | null {
  const preferred = [
    'text/plain; charset=utf-8',
    'text/plain; charset=us-ascii',
    'text/plain',
    'text/html; charset=utf-8',
    'text/html',
  ];
  for (const key of preferred) {
    const val = formats[key];
    if (typeof val === 'string' && val.startsWith('http') && !val.endsWith('.zip')) return val;
  }
  for (const [key, val] of Object.entries(formats)) {
    if (key.startsWith('text/plain') && typeof val === 'string' && val.startsWith('http') && !val.endsWith('.zip')) {
      return val;
    }
  }
  return null;
}

async function searchGutendex(query: string): Promise<LibraryBook[]> {
  try {
    const url = `https://gutendex.com/books/?search=${encodeURIComponent(query)}`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!resp.ok) return [];
    const data = (await resp.json()) as { results?: any[] };
    return (data.results || []).slice(0, 12).map((item) => {
      const formats = item.formats || {};
      const textUrl = pickGutenbergTextUrl(formats);
      let author = item.authors?.[0]?.name || 'Unknown Author';
      if (typeof author === 'string' && author.includes(', ')) {
        const [last, first] = author.split(',', 2).map((s) => s.trim());
        if (first) author = `${first} ${last}`;
      }
      return {
        id: `gutenberg:${item.id}`,
        title: String(item.title || 'Untitled').trim(),
        author: String(author),
        cover_url: typeof formats['image/jpeg'] === 'string' ? formats['image/jpeg'] : null,
        source: 'gutenberg',
        has_full_text: Boolean(textUrl),
        text_url: textUrl,
        subjects: Array.isArray(item.subjects) ? item.subjects.slice(0, 4).map(String) : [],
      };
    });
  } catch {
    return [];
  }
}

async function searchOpenLibrary(query: string): Promise<LibraryBook[]> {
  try {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=12`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!resp.ok) return [];
    const data = (await resp.json()) as { docs?: any[] };
    const results: LibraryBook[] = [];
    for (let idx = 0; idx < (data.docs || []).length; idx++) {
      const doc = data.docs![idx];
      const title = String(doc.title || '').trim();
      if (!title) continue;
      const author = doc.author_name?.[0] ? String(doc.author_name[0]) : 'Unknown Author';
      const coverUrl = doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null;
      results.push({
        id: `openlibrary:${doc.key || `ol-${idx}`}`,
        title,
        author,
        cover_url: coverUrl,
        source: 'openlibrary',
        has_full_text: false,
        text_url: null,
        subjects: Array.isArray(doc.subject) ? doc.subject.slice(0, 4).map(String) : [],
      });
    }
    return results;
  } catch {
    return [];
  }
}

export async function searchFreeBooks(query: string, source = 'all'): Promise<LibraryBook[]> {
  const cleanQ = (query || '').trim();
  const src = (source || 'all').toLowerCase();

  if (!cleanQ) {
    if (src === 'gutenberg') return CURATED_STARTER_BOOKS.filter((b) => b.source === 'gutenberg');
    if (src === 'openlibrary') return CURATED_STARTER_BOOKS.filter((b) => b.source === 'curated');
    return [...CURATED_STARTER_BOOKS];
  }

  const tasks: Promise<LibraryBook[]>[] = [];
  if (src === 'all' || src === 'gutenberg') tasks.push(searchGutendex(cleanQ));
  if (src === 'all' || src === 'openlibrary') tasks.push(searchOpenLibrary(cleanQ));

  const batches = await Promise.all(tasks);
  const combined: LibraryBook[] = [];

  if (batches.length === 2) {
    const [gList, olList] = batches;
    const maxLen = Math.max(gList.length, olList.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < gList.length) combined.push(gList[i]);
      if (i < olList.length) combined.push(olList[i]);
    }
  } else if (batches.length === 1) {
    combined.push(...batches[0]);
  }

  const qLower = cleanQ.toLowerCase();
  const seenTitles = new Set(combined.map((b) => b.title.toLowerCase()));
  for (const starter of CURATED_STARTER_BOOKS) {
    const hay = `${starter.title} ${starter.author} ${starter.subjects.join(' ')}`.toLowerCase();
    if (hay.includes(qLower) && !seenTitles.has(starter.title.toLowerCase())) {
      combined.unshift(starter);
      seenTitles.add(starter.title.toLowerCase());
    }
  }

  return combined.slice(0, 24);
}

export function cleanGutenbergText(rawText: string, maxChars = 20000): string {
  let text = rawText || '';

  if (text.slice(0, 1000).toLowerCase().includes('<html') || text.slice(0, 2000).toLowerCase().includes('<body')) {
    text = text
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }

  const startMatch = text.match(/\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK.*?\*\*\*/i);
  if (startMatch && startMatch.index !== undefined) {
    text = text.slice(startMatch.index + startMatch[0].length);
  }
  const endMatch = text.match(/\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK.*/i);
  if (endMatch && endMatch.index !== undefined) {
    text = text.slice(0, endMatch.index);
  }

  text = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (text.length <= maxChars) return text;

  const splits = text.split(/^(?=(?:chapter|book|part|letter)\s+(?:[ivxlcdm]+|\d+)\b)/gim);
  const meaningful = splits.map((s) => s.trim()).filter((s) => s.length > 350);
  if (meaningful.length >= 4) {
    const perChunk = Math.max(1800, Math.floor(maxChars / Math.min(6, meaningful.length)));
    return meaningful
      .slice(0, 6)
      .map((c) => c.slice(0, perChunk))
      .join('\n\n---\n\n')
      .slice(0, maxChars);
  }

  return text.slice(0, maxChars);
}

export async function fetchGutenbergText(textUrl: string): Promise<string> {
  const resp = await fetch(textUrl, { signal: AbortSignal.timeout(20000) });
  if (!resp.ok) {
    throw new Error(`Gutenberg HTTP ${resp.status}`);
  }
  const raw = await resp.text();
  const cleaned = cleanGutenbergText(raw);
  if (cleaned.length < 100) {
    throw new Error('Downloaded book text was empty or too short.');
  }
  return cleaned;
}
