import {readFileSync, writeFileSync} from 'node:fs'
const read=file=>readFileSync(new URL('../public/garden/'+file,import.meta.url),'utf8')
let html=read('index.html').replace('<link rel="stylesheet" href="/garden/garden.css">',()=>'<style>'+read('garden.css')+'</style>')
for(const file of ['model.js','editor.js','garden.js']){
  let js=read(file)
  if(file==='garden.js')js=js.replace("const demo=location.protocol==='file:'","const demo=true")
  html=html.replace('<script src="/garden/'+file+'"></script>',()=>'<script>\n'+js+'\n</script>')
}
writeFileSync(process.argv[2]||'yeon-preview.html',html)
