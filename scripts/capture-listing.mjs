// Read-only local test capture. No forms, account sessions, or file uploads.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const [url, outputDir, moduleDir, browserPath] = process.argv.slice(2);
if (!url || !outputDir || !moduleDir || !browserPath) throw new Error('Usage: capture-listing URL OUTPUT_DIR NODE_MODULES BROWSER_PATH');
const require = createRequire(resolve(moduleDir, '_entry.cjs'));
const { chromium } = require('playwright');
mkdirSync(outputDir, {recursive:true});
const browser = await chromium.launch({headless:true, executablePath:browserPath});
try {
  const page = await browser.newPage({viewport:{width:1280,height:900}});
  const response = await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  if (!response?.ok()) throw new Error('Listing HTTP status '+response?.status());
  await page.locator('body').waitFor();
  const tables = page.locator('table').filter({hasText:'修繕積立金'});
  const table = tables.last();
  await table.screenshot({path:resolve(outputDir,'listing-table.png'), timeout:30000});
  await page.pdf({path:resolve(outputDir,'listing-print.pdf'),format:'A4',printBackground:true});
  const receipt = {url:page.url(),status:response.status(),title:await page.title(),tableText:await table.innerText(),capture:'live headless browser, exact source page',pdf:'browser print of live listing, not an original broker PDF'};
  writeFileSync(resolve(outputDir,'capture-receipt.json'),JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify({ok:true,status:receipt.status,title:receipt.title,png:resolve(outputDir,'listing-table.png'),pdf:resolve(outputDir,'listing-print.pdf')}));
} finally {await browser.close();}
