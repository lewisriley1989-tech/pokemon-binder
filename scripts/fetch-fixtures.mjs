// Saves real TCGdex responses used by the tests (run when the API shape needs re-checking).
import { writeFile } from 'node:fs/promises';

export const fixtureName = url => {
  const u = new URL(url);
  return 'tcgdex' + u.pathname.replace('/v2/en', '').replace(/\//g, '_')
    + (u.search ? '_' + new URLSearchParams(u.search).toString().replace(/[^a-z0-9]/gi, '_') : '') + '.json';
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const B = 'https://api.tcgdex.net/v2/en';
  const urls = [`${B}/cards?dexId=eq:50`, `${B}/sets`, `${B}/series/tcgp`,
    ...['base1-47', 'sv03.5-050', '2017sm-9', 'xy10-36'].map(id => `${B}/cards/${id}`)];
  for (const url of urls) {
    const res = await fetch(url);
    const name = fixtureName(url);
    await writeFile(new URL('../tests/fixtures/' + name, import.meta.url), await res.text());
    console.log(res.status, name);
  }
}
