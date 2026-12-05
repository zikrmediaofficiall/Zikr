import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync('src/app/(ar)/reciters/page.tsx', 'utf8');
const search = readFileSync('src/features/quran/components/reciter-search.tsx', 'utf8');

// The reciters index must be server-rendered so the list is in the HTML for
// crawlers and for users on a slow connection; only the filter box is client.
assert.ok(!page.includes("'use client'"), 'reciters page must not be a client component');
assert.ok(page.includes('async function'), 'reciters page must be an async server component');
assert.ok(page.includes('getRecitersFromDb'), 'reciters page must read the database server-side');
assert.ok(page.includes('fallbackReciters'), 'reciters page must fall back to bundled data');
assert.ok(page.includes('revalidate'), 'reciters page must declare a revalidate window');
assert.ok(!page.includes('useEffect'), 'reciters page must not fetch in an effect');

assert.ok(search.includes("'use client'"), 'the search box stays a client island');
assert.ok(search.includes('useState'), 'the search box keeps local query state');
assert.ok(search.includes('filtered.map'), 'the search box renders the filtered server-provided list');
assert.ok(search.includes('reciters.filter'), 'filtering runs over the server-provided prop');

// Arabic search must ignore diacritics and hamza forms.
assert.ok(search.includes('[\\u064B-\\u0652'), 'search must strip Arabic diacritics');
assert.ok(search.includes('normalize'), 'search must normalize before matching');

console.log('reciters page SSR contract: ok');
