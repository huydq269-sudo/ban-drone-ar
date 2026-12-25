import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const svgNamespace = 'http://www.w3.org/2000/svg';
// Che do hai may: chi js/net/phong.js duoc goi dung may chu ghep phong nay, ngoai ra khong noi nao khac.
const matchmaker = { file: 'js/net/phong.js', address: 'wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.4' };
// Duong vong khi hai may khong nhin thay nhau: chi js/net/vong.js, tin da khoa.
const relay = { file: 'js/net/vong.js', addresses: ['wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt-dashboard.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'] };

function sourceFiles(directory, extension) {
  return readdirSync(path.join(root, directory), { withFileTypes: true }).flatMap(entry => {
    const file = path.posix.join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(file, extension);
    return entry.isFile() && file.endsWith(extension) ? [file] : [];
  });
}

function read(file) {
  return readFileSync(path.join(root, file), 'utf8');
}

function withoutComments(file, source) {
  if (file.endsWith('.html')) return source.replace(/<!--[\s\S]*?-->/g, '');
  if (file.endsWith('.css')) return source.replace(/\/\*[\s\S]*?\*\//g, '');
  // Keep quoted strings intact, including URLs containing //.
  return source.replace(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,
    (match, literal) => literal ?? '');
}

function checkReference(file, reference, allowInline = false) {
  const ref = reference.trim();
  const label = `${file} -> ${reference}`;
  // Embedded assets and same-page fragments do not request a file.
  if (allowInline && (ref.startsWith('data:') || ref.startsWith('#'))) return;
  assert.ok(ref && !/^(?:[a-z][a-z\d+.-]*:|\/|\\)/i.test(ref), `${label}: expected a relative path`);
  const pathname = decodeURIComponent(ref.split(/[?#]/, 1)[0]);
  assert.ok(!pathname.includes('\\'), `${label}: expected URL path separators`);
  const target = path.resolve(root, path.dirname(file), pathname);
  const relative = path.relative(root, target);
  assert.ok(relative && !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith(`..${path.sep}`),
    `${label}: path escapes the project`);

  // existsSync alone would accept the wrong capitalization on Windows.
  let current = root;
  for (const segment of relative.split(path.sep)) {
    assert.ok(statSync(current).isDirectory(), `${label}: parent is not a directory`);
    assert.ok(readdirSync(current).includes(segment), `${label}: missing file or wrong case (${segment})`);
    current = path.join(current, segment);
  }
  assert.ok(statSync(current).isFile(), `${label}: target must be a file`);
}

function attributes(tag) {
  const result = new Map();
  for (const match of tag.matchAll(/\s([^\s=<>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    result.set(match[1].toLowerCase(), match[2] ?? match[3] ?? match[4]);
  }
  return result;
}

function htmlTags(source) {
  return source.matchAll(/<[a-z][\w:-]*(?:"[^"]*"|'[^']*'|[^'"<>])*>/gi);
}

function checkHtml(file, source) {
  for (const [tag] of htmlTags(source)) {
    const attrs = attributes(tag);
    for (const name of ['src', 'href']) {
      if (attrs.has(name)) checkReference(file, attrs.get(name), true);
    }
  }

  const imports = new Map();
  for (const [, openingTag, body] of source.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script\s*>/gi)) {
    if (attributes(openingTag).get('type') !== 'importmap') continue;
    const map = JSON.parse(body);
    for (const [name, target] of Object.entries(map.imports ?? {})) {
      assert.equal(typeof target, 'string', `${file}: invalid importmap target for ${name}`);
      checkReference(file, target);
      imports.set(name, target);
    }
    for (const scopedImports of Object.values(map.scopes ?? {})) {
      for (const target of Object.values(scopedImports)) checkReference(file, target);
    }
  }
  return imports;
}

function checkModuleImports(file, source, imports) {
  // Static imports, side-effect imports, re-exports and literal import().
  const specifiers = /\b(?:import\s*(?:\(\s*|(?:[^;"'`]*?\bfrom\s*)?)|export\s+(?:\*|\{[^}]*\})\s*(?:as\s+\w+\s*)?from\s*)(["'])([^"']+)\1/g;
  for (const [, , specifier] of source.matchAll(specifiers)) {
    if (imports.has(specifier)) {
      checkReference('index.html', imports.get(specifier));
    } else {
      assert.match(specifier, /^\.{1,2}\//, `${file} -> ${specifier}: imports must be relative or mapped`);
      checkReference(file, specifier);
    }
  }
}

function checkCssReferences(file, source) {
  // JS assets: new URL('x', import.meta.url) resolves against the module's own folder, not a CSS url().
  source = source.replace(/\bnew URL\(\s*(["'])([^"']+)\1\s*,\s*import\.meta\.url\s*\)/g, (_, __, reference) => {
    checkReference(file, reference);
    return '';
  });
  for (const match of source.matchAll(/(?<!new )\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi)) {
    checkReference(file, match[1] ?? match[2] ?? match[3], true);
  }
  // CSS also allows @import "file.css" without url().
  for (const [, , reference] of source.matchAll(/@import\s*(["'])([^"']+)\1/gi)) {
    checkReference(file, reference);
  }
}

function checkDomReferences(source) {
  // DOM relative URLs resolve against the HTML page, not the JS module.
  for (const [, , reference] of source.matchAll(/(?:\.(?:src|href)\s*=\s*|\.setAttribute\(\s*['"](?:src|href)['"]\s*,\s*)(['"])([^'"]+)\1/g)) {
    checkReference('index.html', reference, true);
  }
}

function checkNetworkAddresses(file, source) {
  const addresses = /\b(?:https?|wss?|ftp):\/\/[^\s"'`<>)]+|["'`(]\s*(\/\/[^\s"'`<>)]+)/gi;
  for (const [match, protocolRelative] of source.matchAll(addresses)) {
    const address = protocolRelative ?? match;
    if (file === matchmaker.file && address.startsWith(matchmaker.address)) continue;
    if (file === relay.file && relay.addresses.includes(address)) continue;
    assert.equal(address, svgNamespace, `${file}: external network address ${address}`);
  }
}

function checkPageIds(html, scripts) {
  const ids = new Set();
  for (const [tag] of htmlTags(html)) {
    const id = attributes(tag).get('id');
    if (id) ids.add(id);
  }
  for (const [, source] of scripts) {
    // IDs assigned to elements created in JS are allowed, e.g. btn-skip-camera.
    for (const [, , id] of source.matchAll(/(?:\.id\s*=\s*|\.setAttribute\(\s*['"]id['"]\s*,\s*)(['"])([^'"]+)\1/g)) {
      ids.add(id);
    }
  }
  for (const [file, source] of scripts) {
    for (const [, , id] of source.matchAll(/\bgetElementById\(\s*(['"])([^'"]+)\1/g)) {
      assert.ok(ids.has(id), `${file}: missing page id #${id}`);
    }
    for (const [, , selector] of source.matchAll(/\b(?:querySelector(?:All)?|closest|matches)\(\s*(['"`])([\s\S]*?)\1/g)) {
      for (const [, id] of selector.matchAll(/#([\w-]+)/g)) {
        assert.ok(ids.has(id), `${file}: missing page id #${id}`);
      }
    }
  }
}

const html = withoutComments('index.html', read('index.html'));
const cssFiles = sourceFiles('css', '.css');
const jsFiles = sourceFiles('js', '.js');
const sources = new Map([['index.html', html], ...[...cssFiles, ...jsFiles].map(file => [file, withoutComments(file, read(file))])]);

test('HTML references, importmap, module imports and CSS URLs resolve with exact case', () => {
  const imports = checkHtml('index.html', html);
  for (const [file, source] of sources) {
    if (file.endsWith('.js')) {
      checkModuleImports(file, source, imports);
      checkDomReferences(source);
    }
    checkCssReferences(file, source);
  }
});

test('all UI and main page ID lookups have matching elements', () => {
  checkPageIds(html, ['js/ui.js', 'js/main.js'].map(file => [file, sources.get(file)]));
});

test('runtime source contains no external network addresses', () => {
  for (const [file, source] of sources) checkNetworkAddresses(file, source);
});

test('negative controls reject root-relative, wrong-case and missing paths', () => {
  assert.doesNotThrow(() => checkReference('index.html', './css/style.css'));
  assert.throws(() => checkHtml('index.html', '<script src="/js/main.js"></script>'), /relative path/);
  assert.throws(() => checkHtml('index.html', '<link href="./css/Style.css">'), /wrong case/);
  assert.throws(() => checkHtml('index.html', '<script type="importmap">{"imports":{"x":"/vendor/three.module.js"}}</script>'), /relative path/);
  assert.throws(() => checkModuleImports('js/main.js', 'import "./view/missing-for-test.js";', new Map()), /missing file/);
  assert.throws(() => checkCssReferences('css/style.css', 'a { background: url(/image.png); }'), /relative path/);
  assert.throws(() => checkDomReferences('image.src = "/image.png";'), /relative path/);
});

test('negative controls reject missing IDs and external addresses', () => {
  assert.throws(() => checkPageIds('<div id="present"></div>', [['js/ui.js', 'document.querySelector("#absent .panel")']]), /missing page id #absent/);
  assert.doesNotThrow(() => checkPageIds('<div id="present"></div>', [['js/main.js', 'el.id = "created"; document.getElementById("created");']]));
  assert.throws(() => checkNetworkAddresses('js/net/phong.js', 'fetch("https://example.com/data")'), /external network address/);
  assert.throws(() => checkNetworkAddresses('js/main.js', `new WebSocket('${matchmaker.address}')`), /external network address/);
  assert.throws(() => checkNetworkAddresses('js/main.js', 'fetch("https://example.com/data")'), /external network address/);
  assert.throws(() => checkNetworkAddresses('js/main.js', 'fetch("//example.com/data")'), /external network address/);
  assert.doesNotThrow(() => checkNetworkAddresses('js/ui.js', `const NS = '${svgNamespace}';`));
});
