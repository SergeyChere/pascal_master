// Puts src/* together into one page, index.html, nothing minified
import fs from 'fs';
const dir = new URL('./src/', import.meta.url);
let html = fs.readFileSync(new URL('page.html', dir), 'utf8');
for (const f of ['pascal', 'world', 'sound', 'course', 'sandbox', 'quiz', 'art', 'stage', 'stage3d', 'stageflat', 'app']) {
  const js = fs.readFileSync(new URL(f + '.js', dir), 'utf8').replace(/^if \(typeof module.*$\n?/m, '').trimEnd();
  if (/<\/script/i.test(js)) throw new Error('</script in ' + f);
  html = html.replace(`/*{{${f}.js}}*/`, () => js);
}
fs.writeFileSync(new URL('./index.html', import.meta.url), html);
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
