import { chromium } from 'playwright';

const env = { ...process.env, LD_LIBRARY_PATH: '/tmp/alllibs' };
const browser = await chromium.launch({ headless: true, env });
const page = await browser.newPage();

// Capture console messages
const consoleMessages = [];
page.on('console', msg => consoleMessages.push(`${msg.type()}: ${msg.text()}`));
page.on('pageerror', err => consoleMessages.push('PAGEERR: ' + err.message));

try {
  await page.goto('http://localhost:3000/edit', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(4000);

  // Check if the editor is rendered
  const title = await page.title();
  console.log('Page title:', title);

  // Check for main elements
  const bodyText = await page.textContent('body');
  console.log('Body text length:', bodyText.length);
  console.log('Body text preview:', bodyText.substring(0, 500));

  // Check for specific editor elements
  const preview = await page.$('div[class*="preview"]');
  console.log('Preview element found:', !!preview);

  const previewBox = await page.$('div[class*="preview"]');
  if (previewBox) {
    const box = await previewBox.boundingBox();
    console.log('Preview box size:', box ? `${box.width}x${box.height}` : 'not found');
  }

  // Check for timeline
  const timeline = await page.$('div[class*="timeline"]');
  console.log('Timeline element found:', !!timeline);

  // Check for any video elements
  const videoCount = await page.locator('video').count();
  console.log('Video elements found:', videoCount);

  // Check for the ProjectEditor root
  const editor = await page.$('[class*="ProjectEditor"]');
  console.log('ProjectEditor element found:', !!editor);

  // Screenshot
  await page.screenshot({ path: '/workspace/chats/513431e50d175db9b54f00b9/artifacts/after.png', fullPage: false });

  console.log('Console messages:');
  consoleMessages.forEach(m => console.log('  ' + m));

} catch (e) {
  console.error('Error:', e.message);
  console.error(e.stack);
}

await browser.close();
