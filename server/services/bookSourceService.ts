export interface BookFormats {
  pdf_url?: string | null;
  epub_url?: string | null;
  text_url?: string | null;
  web_url?: string | null;
}

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  cover_url: string | null;
  source: string;
  has_full_text: boolean;
  downloadable: boolean;
  text_url: string | null;
  pdf_url: string | null;
  epub_url: string | null;
  formats: BookFormats;
  subjects: string[];
  isbn: string | null;
  doi: string | null;
  publication_year: number | null;
  publisher: string | null;
  description: string | null;
  language: string;
  license: string;
  commercial_use_allowed: boolean | null;
  attribution: string;
}

export interface SourceCapability {
  id: string;
  name: string;
  api_available: boolean;
  api_key_required: boolean;
  configured: boolean;
  formats: string[];
  license_summary: string;
}

export const SOURCE_CAPABILITIES: SourceCapability[] = [
  { id: 'gutenberg', name: 'Gutendex (Project Gutenberg)', api_available: true, api_key_required: false, configured: true, formats: ['TXT', 'HTML', 'EPUB'], license_summary: 'Public Domain' },
  { id: 'internetarchive', name: 'Internet Archive', api_available: true, api_key_required: false, configured: true, formats: ['PDF', 'TXT', 'EPUB'], license_summary: 'Public Domain / CC (Open items only)' },
  { id: 'doab', name: 'DOAB (Open Access Books)', api_available: true, api_key_required: false, configured: true, formats: ['PDF', 'EPUB'], license_summary: 'Open Access (CC BY / CC BY-NC)' },
  { id: 'oapen', name: 'OAPEN Library', api_available: true, api_key_required: false, configured: true, formats: ['PDF', 'EPUB'], license_summary: 'Open Access (CC BY / CC BY-NC)' },
  { id: 'openalex', name: 'OpenAlex', api_available: true, api_key_required: false, configured: true, formats: ['JSON', 'OA PDF'], license_summary: 'CC0 Metadata / Publisher OA' },
  { id: 'openlibrary', name: 'Open Library', api_available: true, api_key_required: false, configured: true, formats: ['JSON Metadata'], license_summary: 'CC0 Metadata' },
  { id: 'crossref', name: 'Crossref', api_available: true, api_key_required: false, configured: true, formats: ['JSON Metadata', 'DOI'], license_summary: 'Open Metadata (Polite Pool)' },
];

function makeStarter(partial: Partial<LibraryBook> & Pick<LibraryBook, 'id' | 'title' | 'author' | 'source' | 'subjects' | 'license' | 'attribution'>): LibraryBook {
  const textUrl = partial.text_url ?? null;
  const pdfUrl = partial.pdf_url ?? null;
  const epubUrl = partial.epub_url ?? null;
  return {
    id: partial.id,
    title: partial.title,
    author: partial.author,
    cover_url: partial.cover_url ?? null,
    source: partial.source,
    has_full_text: Boolean(textUrl || pdfUrl),
    downloadable: Boolean(textUrl || pdfUrl || epubUrl),
    text_url: textUrl,
    pdf_url: pdfUrl,
    epub_url: epubUrl,
    formats: { text_url: textUrl, pdf_url: pdfUrl, epub_url: epubUrl, web_url: partial.formats?.web_url ?? null },
    subjects: partial.subjects,
    isbn: partial.isbn ?? null,
    doi: partial.doi ?? null,
    publication_year: partial.publication_year ?? null,
    publisher: partial.publisher ?? null,
    description: partial.description ?? null,
    language: partial.language ?? 'en',
    license: partial.license,
    commercial_use_allowed: partial.commercial_use_allowed ?? true,
    attribution: partial.attribution,
  };
}

export const CURATED_STARTER_BOOKS: LibraryBook[] = [
  makeStarter({
    id: 'curated:think-python',
    title: 'Think Python',
    author: 'Allen B. Downey',
    source: 'curated',
    subjects: ['Python', 'Computer Science', 'Programming'],
    license: 'CC BY-NC-SA 4.0 (Green Tea Press)',
    commercial_use_allowed: false,
    attribution: 'Allen B. Downey — Think Python (Green Tea Press)',
    description: 'Introductory Python programming and computational thinking.',
  }),
  makeStarter({
    id: 'gutenberg:132',
    title: 'The Art of War',
    author: 'Sun Tzu',
    cover_url: 'https://www.gutenberg.org/cache/epub/132/pg132.cover.medium.jpg',
    source: 'gutenberg',
    text_url: 'https://www.gutenberg.org/cache/epub/132/pg132.txt',
    epub_url: 'https://www.gutenberg.org/ebooks/132.epub3.images',
    subjects: ['Strategy', 'Philosophy', 'Classics'],
    license: 'Public Domain (Project Gutenberg)',
    attribution: 'Project Gutenberg #132 (Public Domain)',
  }),
  makeStarter({
    id: 'gutenberg:2680',
    title: 'Meditations',
    author: 'Marcus Aurelius',
    cover_url: 'https://www.gutenberg.org/cache/epub/2680/pg2680.cover.medium.jpg',
    source: 'gutenberg',
    text_url: 'https://www.gutenberg.org/cache/epub/2680/pg2680.txt',
    epub_url: 'https://www.gutenberg.org/ebooks/2680.epub3.images',
    subjects: ['Stoicism', 'Philosophy', 'Classics'],
    license: 'Public Domain (Project Gutenberg)',
    attribution: 'Project Gutenberg #2680 (Public Domain)',
  }),
  makeStarter({
    id: 'curated:byte-of-python',
    title: 'A Byte of Python',
    author: 'Swaroop C H',
    source: 'curated',
    subjects: ['Python', 'Tech & AI', 'Beginner Coding'],
    license: 'CC BY-SA 4.0',
    attribution: 'Swaroop C H — A Byte of Python (CC BY-SA 4.0)',
  }),
  makeStarter({
    id: 'curated:ml-yearning',
    title: 'Mathematics for Machine Learning',
    author: 'Marc Peter Deisenroth, A. Aldo Faisal, Cheng Soon Ong',
    source: 'curated',
    subjects: ['Machine Learning', 'Linear Algebra', 'AI Systems'],
    license: 'Free Educational Edition (mml-book.github.io)',
    attribution: 'Deisenroth, Faisal, Ong — Mathematics for Machine Learning',
  }),
  makeStarter({
    id: 'gutenberg:5001',
    title: 'Relativity: The Special and General Theory',
    author: 'Albert Einstein',
    cover_url: 'https://www.gutenberg.org/cache/epub/5001/pg5001.cover.medium.jpg',
    source: 'gutenberg',
    text_url: 'https://www.gutenberg.org/cache/epub/5001/pg5001.txt',
    epub_url: 'https://www.gutenberg.org/ebooks/5001.epub3.images',
    subjects: ['Physics', 'Science', 'Classics'],
    license: 'Public Domain (Project Gutenberg)',
    attribution: 'Project Gutenberg #5001 (Public Domain)',
  }),
  makeStarter({
    id: 'gutenberg:1497',
    title: 'The Republic',
    author: 'Plato',
    cover_url: 'https://www.gutenberg.org/cache/epub/1497/pg1497.cover.medium.jpg',
    source: 'gutenberg',
    text_url: 'https://www.gutenberg.org/cache/epub/1497/pg1497.txt',
    epub_url: 'https://www.gutenberg.org/ebooks/1497.epub3.images',
    subjects: ['Philosophy', 'History', 'Classics'],
    license: 'Public Domain (Project Gutenberg)',
    attribution: 'Project Gutenberg #1497 (Public Domain)',
  }),
];

const DEFAULT_HEADERS = {
  'User-Agent': 'AdhyayLearningPlatform/1.0 (https://github.com/rahulkate173/Adhyay)',
  Accept: 'application/json',
};

async function fetchJsonWithRetry<T>(url: string, timeoutMs = 8000, retries = 1): Promise<T | null> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const resp = await fetch(url, {
        headers: DEFAULT_HEADERS,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if ((resp.status === 429 || resp.status >= 500) && attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        continue;
      }
      if (!resp.ok) return null;
      return (await resp.json()) as T;
    } catch {
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 300));
        continue;
      }
      return null;
    }
  }
  return null;
}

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

// 1. Gutendex (Project Gutenberg)
async function searchGutendex(query: string, page = 1): Promise<LibraryBook[]> {
  const url = `https://gutendex.com/books/?search=${encodeURIComponent(query)}&page=${page}`;
  const data = await fetchJsonWithRetry<{ results?: any[] }>(url, 9000);
  if (!data) return [];
  return (data.results || []).slice(0, 10).map((item) => {
    const formats = item.formats || {};
    const textUrl = pickGutenbergTextUrl(formats);
    const epubUrl = typeof formats['application/epub+zip'] === 'string' ? formats['application/epub+zip'] : null;
    let author = item.authors?.[0]?.name || 'Unknown Author';
    if (typeof author === 'string' && author.includes(', ')) {
      const [last, first] = author.split(',', 2).map((s) => s.trim());
      if (first) author = `${first} ${last}`;
    }
    const lang = Array.isArray(item.languages) && item.languages[0] ? String(item.languages[0]) : 'en';
    return makeStarter({
      id: `gutenberg:${item.id}`,
      title: String(item.title || 'Untitled').trim(),
      author: String(author),
      cover_url: typeof formats['image/jpeg'] === 'string' ? formats['image/jpeg'] : null,
      source: 'gutenberg',
      text_url: textUrl,
      epub_url: epubUrl,
      formats: { text_url: textUrl, epub_url: epubUrl, web_url: `https://www.gutenberg.org/ebooks/${item.id}` },
      subjects: Array.isArray(item.subjects) ? item.subjects.slice(0, 4).map(String) : [],
      language: lang,
      license: item.copyright === false ? 'Public Domain' : 'Project Gutenberg License',
      commercial_use_allowed: item.copyright === false,
      attribution: `Project Gutenberg #${item.id}`,
    });
  });
}

// 2. Open Library (Metadata only unless matched with open downloads)
async function searchOpenLibrary(query: string, page = 1): Promise<LibraryBook[]> {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=10&page=${page}`;
  const data = await fetchJsonWithRetry<{ docs?: any[] }>(url, 9000);
  if (!data) return [];
  const results: LibraryBook[] = [];
  for (let idx = 0; idx < (data.docs || []).length; idx++) {
    const doc = data.docs![idx];
    const title = String(doc.title || '').trim();
    if (!title) continue;
    const author = doc.author_name?.[0] ? String(doc.author_name[0]) : 'Unknown Author';
    const coverUrl = doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null;
    const isbn = Array.isArray(doc.isbn) && doc.isbn[0] ? String(doc.isbn[0]) : null;
    results.push({
      id: `openlibrary:${doc.key || `ol-${idx}`}`,
      title,
      author,
      cover_url: coverUrl,
      source: 'openlibrary',
      has_full_text: false,
      downloadable: false,
      text_url: null,
      pdf_url: null,
      epub_url: null,
      formats: { web_url: doc.key ? `https://openlibrary.org${doc.key}` : null },
      subjects: Array.isArray(doc.subject) ? doc.subject.slice(0, 4).map(String) : [],
      isbn,
      doi: null,
      publication_year: typeof doc.first_publish_year === 'number' ? doc.first_publish_year : null,
      publisher: Array.isArray(doc.publisher) && doc.publisher[0] ? String(doc.publisher[0]) : null,
      description: null,
      language: Array.isArray(doc.language) && doc.language[0] ? String(doc.language[0]) : 'en',
      license: 'Metadata Only (Open Library CC0)',
      commercial_use_allowed: null,
      attribution: `Open Library (${doc.key || 'catalog'})`,
    });
  }
  return results;
}

// 3. Internet Archive (Strictly excludes access-restricted / borrow-only items)
async function resolveArchiveOpenFiles(identifier: string): Promise<BookFormats | null> {
  const meta = await fetchJsonWithRetry<any>(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, 5000, 0);
  if (!meta || !meta.server || !meta.dir) return null;
  if (meta.metadata?.['access-restricted-item'] === 'true') return null;

  const files: any[] = Array.isArray(meta.files) ? meta.files : [];
  let textUrl: string | null = null;
  let pdfUrl: string | null = null;
  let epubUrl: string | null = null;

  for (const f of files) {
    if (f.private === 'true' || f.private === true) continue;
    const name = String(f.name || '');
    const fmt = String(f.format || '');
    const full = `https://${meta.server}${meta.dir}/${encodeURIComponent(name)}`;
    if (!textUrl && (fmt === 'DjVuTXT' || fmt === 'Text' || name.endsWith('_djvu.txt') || name.endsWith('.txt'))) {
      textUrl = full;
    } else if (!pdfUrl && (fmt === 'Text PDF' || fmt === 'Standard LuraTech PDF' || name.toLowerCase().endsWith('.pdf'))) {
      pdfUrl = full;
    } else if (!epubUrl && (fmt === 'EPUB' || name.toLowerCase().endsWith('.epub'))) {
      epubUrl = full;
    }
  }
  if (!textUrl && !pdfUrl && !epubUrl) return null;
  return { text_url: textUrl, pdf_url: pdfUrl, epub_url: epubUrl, web_url: `https://archive.org/details/${identifier}` };
}

async function searchInternetArchive(query: string, page = 1): Promise<LibraryBook[]> {
  const qExpr = `(${query}) AND mediatype:texts AND NOT collection:inlibrary AND NOT collection:printdisabled`;
  const url =
    `https://archive.org/advancedsearch.php?q=${encodeURIComponent(qExpr)}` +
    `&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=year&fl[]=publisher&fl[]=licenseurl&fl[]=rights&fl[]=subject&fl[]=language` +
    `&rows=6&page=${page}&output=json`;
  const data = await fetchJsonWithRetry<{ response?: { docs?: any[] } }>(url, 8000);
  const docs = data?.response?.docs || [];
  if (docs.length === 0) return [];

  const resolved = await Promise.all(
    docs.slice(0, 5).map(async (doc): Promise<LibraryBook | null> => {
      const id = String(doc.identifier || '').trim();
      if (!id) return null;
      const formats = await resolveArchiveOpenFiles(id);
      if (!formats) return null;

      const rawCreator = Array.isArray(doc.creator) ? doc.creator[0] : doc.creator;
      const rawLicense = String(doc.licenseurl || doc.rights || '').trim();
      const isPublicOrCC = /publicdomain|creativecommons\.org|zero\/1\.0/i.test(rawLicense);
      const isNonCommercial = /by-nc/i.test(rawLicense);
      const subjects = Array.isArray(doc.subject)
        ? doc.subject.slice(0, 4).map(String)
        : typeof doc.subject === 'string'
        ? [doc.subject]
        : [];

      return {
        id: `internetarchive:${id}`,
        title: String(doc.title || id).trim(),
        author: rawCreator ? String(rawCreator) : 'Unknown Author',
        cover_url: `https://archive.org/services/img/${encodeURIComponent(id)}`,
        source: 'internetarchive',
        has_full_text: Boolean(formats.text_url || formats.pdf_url),
        downloadable: true,
        text_url: formats.text_url || null,
        pdf_url: formats.pdf_url || null,
        epub_url: formats.epub_url || null,
        formats,
        subjects,
        isbn: null,
        doi: null,
        publication_year: doc.year ? Number(doc.year) || null : null,
        publisher: doc.publisher ? String(Array.isArray(doc.publisher) ? doc.publisher[0] : doc.publisher) : null,
        description: null,
        language: doc.language ? String(Array.isArray(doc.language) ? doc.language[0] : doc.language) : 'en',
        license: rawLicense || 'Internet Archive Open Access',
        commercial_use_allowed: isPublicOrCC ? !isNonCommercial : null,
        attribution: `Internet Archive (${id})`,
      } satisfies LibraryBook;
    }),
  );

  return resolved.filter((x): x is LibraryBook => x !== null);
}

// 4 & 5. DOAB & OAPEN (DSpace Open Access Books REST APIs)
function parseDspaceBook(item: any, source: 'doab' | 'oapen', baseOrigin: string): LibraryBook | null {
  const metaList: Array<{ key?: string; value?: string }> = Array.isArray(item.metadata) ? item.metadata : [];
  const getMeta = (keys: string[]) => metaList.find((m) => m.key && keys.includes(m.key))?.value?.trim() || null;
  const getAllMeta = (keys: string[]) =>
    metaList.filter((m) => m.key && keys.includes(m.key) && m.value).map((m) => String(m.value).trim());

  const title = String(item.name || getMeta(['dc.title']) || '').trim();
  if (!title) return null;

  const authors = getAllMeta(['dc.contributor.author', 'dc.creator']);
  const bitstreams: any[] = Array.isArray(item.bitstreams) ? item.bitstreams : [];
  let pdfUrl: string | null = null;
  let epubUrl: string | null = null;
  let coverUrl: string | null = null;

  for (const bs of bitstreams) {
    const link = typeof bs.retrieveLink === 'string' ? `${baseOrigin}${bs.retrieveLink}` : null;
    if (!link) continue;
    const fmt = String(bs.format || '').toLowerCase();
    const name = String(bs.name || '').toLowerCase();
    if (!pdfUrl && (fmt.includes('pdf') || name.endsWith('.pdf'))) pdfUrl = link;
    else if (!epubUrl && (fmt.includes('epub') || name.endsWith('.epub'))) epubUrl = link;
    else if (!coverUrl && (fmt.includes('jpeg') || fmt.includes('png') || name.endsWith('.jpg'))) coverUrl = link;
  }

  const license = getMeta(['dc.rights', 'oapen.rights']) || 'Open Access Book';
  const doi = getMeta(['oapen.identifier.doi', 'dc.identifier.doi']);
  const isbn = getMeta(['dc.identifier.isbn', 'oapen.relation.isbn']);
  const yearStr = getMeta(['dc.date.issued']);

  return {
    id: `${source}:${item.uuid || item.id || title.slice(0, 24)}`,
    title,
    author: authors.slice(0, 3).join(', ') || 'Open Access Author',
    cover_url: coverUrl,
    source,
    has_full_text: Boolean(pdfUrl),
    downloadable: Boolean(pdfUrl || epubUrl),
    text_url: null,
    pdf_url: pdfUrl,
    epub_url: epubUrl,
    formats: {
      pdf_url: pdfUrl,
      epub_url: epubUrl,
      web_url: item.handle ? `${baseOrigin}/handle/${item.handle}` : baseOrigin,
    },
    subjects: getAllMeta(['dc.subject']).slice(0, 4),
    isbn,
    doi,
    publication_year: yearStr ? Number(yearStr.slice(0, 4)) || null : null,
    publisher: getMeta(['dc.publisher', 'oapen.imprint']),
    description: getMeta(['dc.description.abstract']),
    language: getMeta(['dc.language.iso', 'dc.language']) || 'en',
    license,
    commercial_use_allowed: /cc0|cc-by(?!-nc)|cc by(?!-nc)/i.test(license) ? true : /nc/i.test(license) ? false : null,
    attribution: `${source.toUpperCase()} (${getMeta(['dc.publisher']) || 'Open Access'})`,
  };
}

async function searchDspaceCatalog(query: string, source: 'doab' | 'oapen', page = 1): Promise<LibraryBook[]> {
  const baseOrigin = source === 'doab' ? 'https://directory.doabooks.org' : 'https://library.oapen.org';
  const offset = Math.max(0, (page - 1) * 6);
  const url = `${baseOrigin}/rest/search?query=${encodeURIComponent(query)}&expand=metadata,bitstreams&limit=6&offset=${offset}`;
  const items = await fetchJsonWithRetry<any[]>(url, 8000);
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => parseDspaceBook(item, source, baseOrigin))
    .filter((b): b is LibraryBook => b !== null);
}

// 6. OpenAlex (OA books & research monographs)
async function searchOpenAlex(query: string, page = 1): Promise<LibraryBook[]> {
  const apiKey = (process.env.OPENALEX_API_KEY || '').trim();
  const keyParam = apiKey ? `&api_key=${encodeURIComponent(apiKey)}` : '';
  const url =
    `https://api.openalex.org/works?search=${encodeURIComponent(query)}` +
    `&filter=is_oa:true&per-page=8&page=${page}${keyParam}`;
  const data = await fetchJsonWithRetry<{ results?: any[] }>(url, 8000);
  if (!data?.results) return [];

  return data.results
    .filter((w) => w.title)
    .map((w) => {
      const authors = Array.isArray(w.authorships)
        ? w.authorships
            .slice(0, 3)
            .map((a: any) => a?.author?.display_name)
            .filter(Boolean)
            .join(', ')
        : 'Unknown Author';
      const pdfUrl = w.primary_location?.pdf_url || w.best_oa_location?.pdf_url || null;
      const webUrl = w.open_access?.oa_url || w.id || null;
      const lic = w.best_oa_location?.license || w.open_access?.oa_status || 'Open Access';
      return {
        id: `openalex:${String(w.id || w.title).replace('https://openalex.org/', '')}`,
        title: String(w.title).trim(),
        author: authors || 'Academic Authors',
        cover_url: null,
        source: 'openalex',
        has_full_text: Boolean(pdfUrl),
        downloadable: Boolean(pdfUrl),
        text_url: null,
        pdf_url: pdfUrl,
        epub_url: null,
        formats: { pdf_url: pdfUrl, web_url: webUrl },
        subjects: Array.isArray(w.topics) ? w.topics.slice(0, 4).map((t: any) => String(t.display_name || '')) : [],
        isbn: null,
        doi: w.doi ? String(w.doi).replace(/^https?:\/\/doi\.org\//i, '') : null,
        publication_year: typeof w.publication_year === 'number' ? w.publication_year : null,
        publisher: w.primary_location?.source?.display_name || null,
        description: null,
        language: w.language || 'en',
        license: String(lic),
        commercial_use_allowed: /cc0|cc-by(?!-nc)/i.test(String(lic)) ? true : null,
        attribution: `OpenAlex CC0 Metadata (${w.primary_location?.source?.display_name || 'OA Repository'})`,
      } satisfies LibraryBook;
    });
}

// 7. Crossref (Polite Pool book/monograph metadata + OA links)
async function searchCrossref(query: string, page = 1): Promise<LibraryBook[]> {
  const offset = Math.max(0, (page - 1) * 6);
  const url =
    `https://api.crossref.org/works?query=${encodeURIComponent(query)}` +
    `&filter=type:book,type:monograph&rows=6&offset=${offset}&mailto=adhyay@example.org`;
  const data = await fetchJsonWithRetry<{ message?: { items?: any[] } }>(url, 8000);
  const items = data?.message?.items || [];

  return items
    .filter((item) => Array.isArray(item.title) && item.title[0])
    .map((item) => {
      const authors = Array.isArray(item.author)
        ? item.author
            .slice(0, 3)
            .map((a: any) => [a.given, a.family].filter(Boolean).join(' '))
            .filter(Boolean)
            .join(', ')
        : 'Unknown Author';
      const licObj = Array.isArray(item.license) ? item.license[0] : null;
      const licUrl = licObj?.URL ? String(licObj.URL) : '';
      const hasOpenLic = /creativecommons|publicdomain/i.test(licUrl);
      const pdfLink = Array.isArray(item.link)
        ? item.link.find((l: any) => String(l['content-type'] || '').includes('pdf'))?.URL || null
        : null;
      const safePdf = hasOpenLic && pdfLink ? String(pdfLink) : null;
      const isbn = Array.isArray(item.ISBN) && item.ISBN[0] ? String(item.ISBN[0]) : null;
      const issuedYear = item.issued?.['date-parts']?.[0]?.[0] || null;

      return {
        id: `crossref:${item.DOI || item.title[0]}`,
        title: String(item.title[0]).trim(),
        author: authors || 'Unknown Author',
        cover_url: null,
        source: 'crossref',
        has_full_text: Boolean(safePdf),
        downloadable: Boolean(safePdf),
        text_url: null,
        pdf_url: safePdf,
        epub_url: null,
        formats: { pdf_url: safePdf, web_url: item.URL || (item.DOI ? `https://doi.org/${item.DOI}` : null) },
        subjects: Array.isArray(item.subject) ? item.subject.slice(0, 4).map(String) : [],
        isbn,
        doi: item.DOI ? String(item.DOI) : null,
        publication_year: typeof issuedYear === 'number' ? issuedYear : null,
        publisher: item.publisher ? String(item.publisher) : null,
        description: null,
        language: item.language || 'en',
        license: licUrl || 'Publisher Metadata Only (Crossref)',
        commercial_use_allowed: hasOpenLic ? !/by-nc/i.test(licUrl) : null,
        attribution: `Crossref (${item.publisher || 'DOI Registry'})`,
      } satisfies LibraryBook;
    });
}

// 8. Optional Google Books (Only active if GOOGLE_BOOKS_API_KEY is configured)
async function searchGoogleBooks(query: string, page = 1): Promise<LibraryBook[]> {
  const apiKey = (process.env.GOOGLE_BOOKS_API_KEY || '').trim();
  if (!apiKey) return [];
  const startIndex = Math.max(0, (page - 1) * 8);
  const url =
    `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}` +
    `&maxResults=8&startIndex=${startIndex}&key=${encodeURIComponent(apiKey)}`;
  const data = await fetchJsonWithRetry<{ items?: any[] }>(url, 8000);
  if (!data?.items) return [];

  return data.items
    .filter((v) => v.volumeInfo?.title)
    .map((v) => {
      const info = v.volumeInfo || {};
      const access = v.accessInfo || {};
      const isPublic = Boolean(access.publicDomain);
      const pdfUrl = isPublic && access.pdf?.isAvailable && access.pdf?.downloadLink ? String(access.pdf.downloadLink) : null;
      const epubUrl = isPublic && access.epub?.isAvailable && access.epub?.downloadLink ? String(access.epub.downloadLink) : null;
      const isbnObj = Array.isArray(info.industryIdentifiers)
        ? info.industryIdentifiers.find((i: any) => i.type === 'ISBN_13' || i.type === 'ISBN_10')
        : null;

      return {
        id: `googlebooks:${v.id}`,
        title: String(info.title).trim(),
        author: Array.isArray(info.authors) ? info.authors.slice(0, 3).join(', ') : 'Unknown Author',
        cover_url: info.imageLinks?.thumbnail ? String(info.imageLinks.thumbnail).replace(/^http:/, 'https:') : null,
        source: 'googlebooks',
        has_full_text: Boolean(pdfUrl),
        downloadable: Boolean(pdfUrl || epubUrl),
        text_url: null,
        pdf_url: pdfUrl,
        epub_url: epubUrl,
        formats: { pdf_url: pdfUrl, epub_url: epubUrl, web_url: info.previewLink || null },
        subjects: Array.isArray(info.categories) ? info.categories.slice(0, 4).map(String) : [],
        isbn: isbnObj?.identifier ? String(isbnObj.identifier) : null,
        doi: null,
        publication_year: info.publishedDate ? Number(String(info.publishedDate).slice(0, 4)) || null : null,
        publisher: info.publisher ? String(info.publisher) : null,
        description: info.description ? String(info.description).slice(0, 280) : null,
        language: info.language || 'en',
        license: isPublic ? 'Public Domain (Google Books)' : 'Copyrighted Preview Only',
        commercial_use_allowed: isPublic ? true : false,
        attribution: `Google Books (${info.publisher || v.id})`,
      } satisfies LibraryBook;
    });
}

// ---------------------------------------------------------------------------
// Deduplication Engine (ISBN -> DOI -> Normalized Title + Author)
// ---------------------------------------------------------------------------
function normStr(s: string): string {
  return (s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function deduplicateBooks(items: LibraryBook[]): LibraryBook[] {
  const byKey = new Map<string, LibraryBook>();

  const scoreRichness = (b: LibraryBook): number =>
    (b.text_url ? 8 : 0) +
    (b.pdf_url ? 6 : 0) +
    (b.epub_url ? 3 : 0) +
    (b.cover_url ? 2 : 0) +
    (b.description ? 1 : 0);

  for (const item of items) {
    const isbnNorm = item.isbn ? item.isbn.replace(/[^0-9Xx]/g, '') : '';
    const doiNorm = item.doi ? item.doi.toLowerCase().trim() : '';
    const taKey = `${normStr(item.title)}::${normStr(item.author.split(',')[0] || '')}`;

    const key =
      (isbnNorm.length >= 10 && byKey.has(`isbn:${isbnNorm}`) ? `isbn:${isbnNorm}` : null) ||
      (doiNorm && byKey.has(`doi:${doiNorm}`) ? `doi:${doiNorm}` : null) ||
      (byKey.has(`ta:${taKey}`) ? `ta:${taKey}` : null) ||
      (isbnNorm.length >= 10 ? `isbn:${isbnNorm}` : doiNorm ? `doi:${doiNorm}` : `ta:${taKey}`);

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, item);
      continue;
    }

    const preferNew = scoreRichness(item) > scoreRichness(existing);
    const primary = preferNew ? item : existing;
    const secondary = preferNew ? existing : item;

    const merged: LibraryBook = {
      ...primary,
      cover_url: primary.cover_url || secondary.cover_url,
      text_url: primary.text_url || secondary.text_url,
      pdf_url: primary.pdf_url || secondary.pdf_url,
      epub_url: primary.epub_url || secondary.epub_url,
      isbn: primary.isbn || secondary.isbn,
      doi: primary.doi || secondary.doi,
      description: primary.description || secondary.description,
      publisher: primary.publisher || secondary.publisher,
      publication_year: primary.publication_year || secondary.publication_year,
      formats: {
        text_url: primary.text_url || secondary.text_url,
        pdf_url: primary.pdf_url || secondary.pdf_url,
        epub_url: primary.epub_url || secondary.epub_url,
        web_url: primary.formats.web_url || secondary.formats.web_url,
      },
      subjects: [...new Set([...primary.subjects, ...secondary.subjects])].slice(0, 5),
      has_full_text: Boolean(primary.text_url || secondary.text_url || primary.pdf_url || secondary.pdf_url),
      downloadable: Boolean(
        primary.text_url || secondary.text_url || primary.pdf_url || secondary.pdf_url || primary.epub_url || secondary.epub_url,
      ),
    };
    byKey.set(key, merged);
  }

  return [...byKey.values()].sort((a, b) => Number(b.has_full_text) - Number(a.has_full_text));
}

export async function searchFreeBooks(query: string, source = 'all', page = 1): Promise<LibraryBook[]> {
  const cleanQ = (query || '').trim();
  const src = (source || 'all').toLowerCase();
  const pageNum = Math.max(1, Number(page) || 1);

  if (!cleanQ) {
    if (src === 'gutenberg') return CURATED_STARTER_BOOKS.filter((b) => b.source === 'gutenberg');
    if (src === 'curated') return CURATED_STARTER_BOOKS.filter((b) => b.source === 'curated');
    if (src === 'all') return [...CURATED_STARTER_BOOKS];
    // For category-specific browse with empty query, query a high-signal default keyword
    return searchFreeBooks('computer science', src, pageNum);
  }

  const tasks: Promise<LibraryBook[]>[] = [];
  if (src === 'all') {
    tasks.push(
      searchGutendex(cleanQ, pageNum),
      searchInternetArchive(cleanQ, pageNum),
      searchDspaceCatalog(cleanQ, 'doab', pageNum),
      searchDspaceCatalog(cleanQ, 'oapen', pageNum),
      searchOpenAlex(cleanQ, pageNum),
      searchOpenLibrary(cleanQ, pageNum),
    );
  } else if (src === 'gutenberg') tasks.push(searchGutendex(cleanQ, pageNum));
  else if (src === 'internetarchive') tasks.push(searchInternetArchive(cleanQ, pageNum));
  else if (src === 'doab') tasks.push(searchDspaceCatalog(cleanQ, 'doab', pageNum));
  else if (src === 'oapen') tasks.push(searchDspaceCatalog(cleanQ, 'oapen', pageNum));
  else if (src === 'openalex') tasks.push(searchOpenAlex(cleanQ, pageNum));
  else if (src === 'crossref') tasks.push(searchCrossref(cleanQ, pageNum));
  else if (src === 'openlibrary') tasks.push(searchOpenLibrary(cleanQ, pageNum));
  else if (src === 'googlebooks') tasks.push(searchGoogleBooks(cleanQ, pageNum));
  else tasks.push(searchGutendex(cleanQ, pageNum), searchOpenLibrary(cleanQ, pageNum));

  const batches = await Promise.all(tasks);
  const rawCombined = batches.flat();

  const qLower = cleanQ.toLowerCase();
  if (pageNum === 1 && (src === 'all' || src === 'curated' || src === 'gutenberg')) {
    for (const starter of CURATED_STARTER_BOOKS) {
      const hay = `${starter.title} ${starter.author} ${starter.subjects.join(' ')}`.toLowerCase();
      if (hay.includes(qLower)) {
        rawCombined.unshift(starter);
      }
    }
  }

  return deduplicateBooks(rawCombined).slice(0, 24);
}

export function cleanGutenbergText(rawText: string, maxChars = 28000): string {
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
    const perChunk = Math.max(2200, Math.floor(maxChars / Math.min(6, meaningful.length)));
    return meaningful
      .slice(0, 6)
      .map((c) => c.slice(0, perChunk))
      .join('\n\n---\n\n')
      .slice(0, maxChars);
  }

  return text.slice(0, maxChars);
}

export async function fetchGutenbergText(textUrl: string): Promise<string> {
  const resp = await fetch(textUrl, { headers: DEFAULT_HEADERS, signal: AbortSignal.timeout(18000) });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  const raw = await resp.text();
  const cleaned = cleanGutenbergText(raw);
  if (cleaned.length < 100) {
    throw new Error('Downloaded book text was empty or too short.');
  }
  return cleaned;
}

export async function fetchPermittedPdfBytes(pdfUrl: string, maxBytes = 12 * 1024 * 1024): Promise<Buffer> {
  const resp = await fetch(pdfUrl, { headers: DEFAULT_HEADERS, signal: AbortSignal.timeout(20000) });
  if (!resp.ok) {
    throw new Error(`PDF download HTTP ${resp.status}`);
  }
  const lenHeader = Number(resp.headers.get('content-length') || 0);
  if (lenHeader > maxBytes) {
    throw new Error('Open-access PDF exceeds 12MB direct-ingest limit.');
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  if (buf.length === 0 || buf.length > maxBytes) {
    throw new Error('PDF payload is empty or too large for direct ingestion.');
  }
  return buf;
}
