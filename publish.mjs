import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
const files='index.html style.css app.js core.js local-board.js'.split(' ');
mkdirSync('site',{recursive:true});
for(const f of files) copyFileSync(f,'site/'+f);
const html=readFileSync('index.html','utf8').replace('<script src="app.js">','<script src="core.js"></script><script src="local-board.js"></script><script src="app.js">').replace('</html>','<script src="offline.js"></script></html>');
writeFileSync('site/index.html',html);
writeFileSync('site/offline.js',"if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.warn);");
const version=process.env.GITHUB_SHA || Date.now();
writeFileSync('site/sw.js', 'const assets='+JSON.stringify([...files,'offline.js'])+'; const version="'+version+'";'+readFileSync('worker.js','utf8'));
