const fs = require('node:fs');

const file = process.argv[2];
const html = fs.readFileSync(file, 'utf8');
const dataPattern = /(window\.dataBase64\s*=\s*["'])([A-Za-z0-9+/=]+)(["'])/;
const match = html.match(dataPattern);
if (!match) throw new Error('Genially data not found');

const data = JSON.parse(Buffer.from(match[2], 'base64').toString('utf8'));

// The extension normally uses the numeric ID in a Genially URL. GitHub Pages
// has no numeric path segment, so the selector and viewers need the same
// game-specific fallback. Keep it separate from other games on this origin.
const fallback = "'Obraschenie-avatar'";
let selectors = 0;
let viewers = 0;

for (const item of data.RichContents) {
    const source = item.Source;
    if (source.includes('data-type="personnage"')) {
        if (!source.includes("var ref = '';") || !source.includes("var referencia = '';")) {
            throw new Error('Unexpected avatar selector source');
        }
        item.Source = source
            .replace("var ref = '';", `var ref = ${fallback};`)
            .replace("var referencia = '';", `var referencia = ${fallback};`);
        selectors++;
    } else if (source.includes('data-type="choix"')) {
        const pathLookup = 'var url = window.location.pathname.split("/");';
        if (!source.includes(pathLookup)) throw new Error('Unexpected avatar viewer source');
        item.Source = source.replace(pathLookup, `var referencia = ${fallback};\n\t\t${pathLookup}`);
        viewers++;
    }
}

if (selectors !== 3 || viewers !== 9) {
    throw new Error(`Expected three avatar selectors and nine viewers, found ${selectors} and ${viewers}`);
}

// The exported viewer uses atob() directly before reading the JSON. Preserve
// its ASCII-only Unicode escapes so Cyrillic text displays correctly.
const json = JSON.stringify(data).replace(/[\u007f-\uffff]/g, character =>
    '\\u' + character.charCodeAt(0).toString(16).padStart(4, '0')
);
const encoded = Buffer.from(json, 'ascii').toString('base64');
fs.writeFileSync(file, html.replace(dataPattern, (_, prefix, oldData, quote) => prefix + encoded + quote));
console.log(`Fixed ${selectors} avatar selectors and ${viewers} viewers.`);
