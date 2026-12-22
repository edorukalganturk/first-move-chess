import {chromium,expect} from '@playwright/test';
import fs from 'node:fs';
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1400,height:1000},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5206/scripts/qa/journey-harness.html?new');
 await page.locator('.language-picker select').selectOption('en');
 await expect(page.locator('.expedition-requirements')).toBeVisible();
 await expect(page.locator('.readiness-checklist li[data-complete="false"]')).toHaveCount(3);
 await expect(page.getByText('0 / 8',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Learn a free variation',exact:true})).toBeVisible();
 await expect(page.getByText('Restore 1 focus every 15 minutes, up to 25. Offline time counts too.',{exact:true})).toBeVisible();
 fs.mkdirSync('output/journey-qa',{recursive:true});await page.screenshot({path:'output/journey-qa/readiness-1400.png',fullPage:true});
 const names={tr:'Başlamadan önce',de:'Bevor du startest',es:'Antes de empezar',fr:'Avant de commencer',en:'Before you start'};
 for(const [lang,name]of Object.entries(names)){
  await page.locator('.language-picker select').selectOption(lang);await expect(page.getByRole('heading',{name,exact:true})).toBeVisible();
 }
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:'output/journey-qa/readiness-390.png',fullPage:true});
 expect(errors).toEqual([]);console.log('PASS Marathon requirements show missing unlock, Recall and eight positions, completed focus, free Master route, five languages and mobile layout.');
}finally{await browser.close();}
