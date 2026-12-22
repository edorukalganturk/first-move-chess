import {chromium,expect} from '@playwright/test';
import fs from 'node:fs';
import {Chess} from 'chess.js';
const dir='output/journey-qa';fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const errors=[],checks=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5206/scripts/qa/journey-harness.html');
 await expect(page.locator('.journey-tabs')).toBeVisible();
 if(await page.locator('.chessboard').count()) await page.getByRole('button',{name:'Leave expedition',exact:true}).click();
 await expect(page.getByRole('button',{name:'Start an expedition',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Start an expedition',exact:true}).click();
 await expect(page.locator('.journey-hub .chessboard')).toBeVisible();
 const r=await page.request.post('http://127.0.0.1:5206/api/journey',{headers:{Authorization:'Bearer test-browser'},data:{action:'sync',requestId:crypto.randomUUID()}});
 const data=await r.json(),q=data.state.run.questions[data.state.run.index],move=new Chess(q.puzzle.fen).move(q.focus.move.san);
 await page.locator('.chessboard [data-square="'+move.from+'"]').click();
 await page.locator('.chessboard [data-square="'+move.to+'"]').click();
 await expect(page.getByRole('button',{name:'Next stop',exact:true})).toBeVisible();
 await page.screenshot({path:dir+'/integrated-expedition-1440.png',fullPage:true});
 await page.getByRole('button',{name:'Treasury',exact:true}).click();
 await expect(page.locator('.set-card')).toHaveCount(9);
 const crystal=page.locator('.set-card').filter({hasText:'The Crystal Vault'});if(await crystal.getByRole('button',{name:'Use',exact:true}).count())await crystal.getByRole('button',{name:'Use',exact:true}).click();
 await page.getByRole('button',{name:'Expeditions',exact:true}).click();
 await expect(page.locator('.chessboard [data-piece-set="ager"]')).not.toHaveCount(0);
 await page.getByRole('button',{name:'Weekly league',exact:true}).last().click();
 await expect(page.locator('.leaderboard li.self')).toHaveCount(1);
 checks.push('A real board move is validated by the server and credited; integrated treasury, owned piece selection and real-user leaderboard work.');
 const names={en:'Weekly league',tr:'Haftalık lig',de:'Wochenliga',es:'Liga semanal',fr:'Ligue hebdomadaire'};
 for(const [code,name]of Object.entries(names)){
  await page.locator('.language-picker select').selectOption(code);
  await expect(page.getByRole('button',{name,exact:true}).last()).toBeVisible();
  await page.getByRole('button',{name,exact:true}).last().click();
  await expect(page.locator('.leaderboard li.self')).toHaveCount(1);
 }
 checks.push('All five languages translate the league navigation and preserve the account view.');
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:dir+'/integrated-league-390.png',fullPage:true});
 for(const tab of ['Expéditions','Trésor','Ligue hebdomadaire']){
  await page.getByRole('button',{name:tab,exact:true}).last().click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 await page.getByRole('button',{name:'Expéditions',exact:true}).last().click();
 await page.screenshot({path:dir+'/integrated-expedition-390.png',fullPage:true});
 checks.push('390px integrated screens have no horizontal overflow.');
 expect(errors).toEqual([]);
 fs.writeFileSync(dir+'/ui-report.json',JSON.stringify({checks,errors},null,2));console.log(JSON.stringify({checks,errors}));
}finally{await browser.close();}
