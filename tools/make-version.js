// uso: node make-version.js <cartella web> <versione> "<note>" [minShell]
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const [dir,version,notes,minShell]=process.argv.slice(2);
const files=['index.html','app.js','excel.js'],sha256={};
for(const f of files)sha256[f]=crypto.createHash('sha256').update(fs.readFileSync(path.join(dir,f))).digest('hex');
const v={version,notes:notes||'',files,sha256};if(minShell)v.minShell=minShell;
fs.writeFileSync(path.join(dir,'version.json'),JSON.stringify(v,null,1)+'\n');console.log(JSON.stringify(v));
