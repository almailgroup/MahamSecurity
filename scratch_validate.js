const fs = require('fs');
const path = require('path');

const locales = ['en', 'ar', 'hi', 'ur'];

locales.forEach(lng => {
  const filePath = path.join(__dirname, `src/i18n/locales/${lng}/translation.json`);
  console.log(`Checking ${lng} translation.json at ${filePath}...`);
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(content);
    console.log(`  => SUCCESS: ${lng} is valid JSON. Keys count: ${Object.keys(parsed).length}`);
  } catch (err) {
    console.error(`  => ERROR in ${lng}:`, err.message);
  }
});
