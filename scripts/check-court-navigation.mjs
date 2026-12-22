import {chromium,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const base=process.env.CHESSMAHAL_TEST_URL||'http://127.0.0.1:5184/';
const out=resolve('output/qa-court-navigation-20261105');mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const checks=[],errors=[];function check(name,ok){if(!ok)throw Error(name);checks.push(name);}
try{
 const page=await browser.newPage({viewport:{width:1440,height:1100}});page.on('pageerror',e=>errors.push(e.message));await page.goto(base);await page.evaluate(()=>document.fonts.ready);
 await expect(page.locator('.training-page .chessboard')).toBeVisible();check('Learn opens the live board directly',true);
 for(const text of ['Your workspace','Practice settings','Learn openings']){check(`removed text: ${text}`,await page.getByText(text,{exact:true}).count()===0);}
 check('old welcome, breadcrumb and extra stage strip removed',await page.locator('.featured-lesson,.dashboard-grid,.breadcrumb,.topbar,.learning-stages').count()===0);
 await expect(page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Learn',exact:true})).toHaveAttribute('aria-current','page');
 check('daily goal and milestones live in the game atlas column',await page.locator('.training-page .court-atlas-column .daily-card').count()===1&&await page.locator('.training-page .court-atlas-column .milestone-card').count()===1);
 const before=await page.evaluate(()=>localStorage.getItem('first-move.progress.v1'));
 await page.locator('.lesson-footer .primary').click();await expect(page.locator('.move-badge')).toHaveText('1. e4');
 await page.getByRole('button',{name:'Back to your journey',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Your opening atlas',exact:true})).toBeVisible();await expect(page.locator('.opening-card')).toHaveCount(20);
 await page.getByRole('textbox',{name:'Find an opening or variation'}).fill('sicilian');await expect(page.locator('.opening-card')).toHaveCount(1);
 await page.keyboard.press('Escape');await expect(page.locator('.move-badge')).toHaveText('1. e4');check('opening atlas searches catalog without resetting underlying board',true);
 await page.locator('.court-atlas-options button').filter({hasText:'Sicilian Defense'}).click();await page.locator('.variation-list button').first().click();
 await expect(page.locator('.training-heading h1')).toHaveText('Sicilian Defense');
 for(const name of ['Puzzles','Review','My progress']){
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name,exact:true}).click();await expect(page.locator('.page-heading')).toBeVisible();
  check(`${name} uses parchment and carved book frame`,await page.locator('.page-heading').evaluate(e=>getComputedStyle(e).borderLeftWidth==='10px'));
  await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(500);await page.screenshot({path:resolve(out,`${name.toLowerCase().replaceAll(' ','-')}-desktop.png`)});
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Learn',exact:true}).click();await expect(page.locator('.training-page .chessboard')).toBeVisible();await expect(page.locator('.training-heading h1')).toHaveText('Sicilian Defense');
 }
 check('Learn returns to selected opening from every other page',true);
 await page.reload();await expect(page.locator('.training-heading h1')).toHaveText('Sicilian Defense');check('selected opening survives reload',true);
 check('navigation and catalog preserve all progress',before===await page.evaluate(()=>localStorage.getItem('first-move.progress.v1')));
 for(const [width,height] of [[1440,1100],[1024,900],[768,1024],[390,844],[320,844]]){
  await page.setViewportSize({width,height});await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(500);
  const m=await page.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect().toJSON();return {header:r('.court-navigation'),back:r('.training-page>.back-link'),board:r('.board-wrap'),overflow:document.documentElement.scrollWidth>innerWidth};});
  check(`navigation aligns with Back to your journey at ${width}px`,Math.abs(m.header.x-m.back.x)<1&&m.header.bottom<=m.back.top);
  check(`no horizontal overflow at ${width}px`,!m.overflow);
  await expect(page.getByRole('navigation',{name:'Main navigation'})).toBeVisible();await page.screenshot({path:resolve(out,`game-${width}.png`)});
 }
 await page.getByRole('button',{name:'Open practice settings',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');check('icon-only settings remains accessible on mobile',true);
 await page.getByRole('button',{name:'Change daily goal',exact:true}).click();await page.locator('.goal-options button').filter({hasText:'20 moves'}).click();await page.getByRole('button',{name:'Done',exact:true}).click();await expect(page.locator('.training-page .goal-ring strong')).toContainText('/ 20');check('moved daily goal remains interactive',true);
 check('no browser errors',errors.length===0);
 writeFileSync(resolve(out,'validation.json'),JSON.stringify({base,checks,errors},null,2));console.log(JSON.stringify({checks:checks.length,errors,out}));
}finally{await browser.close();}
