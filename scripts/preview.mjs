import {readFileSync, writeFileSync} from 'node:fs'
const read=file=>readFileSync(new URL('../public/garden/'+file,import.meta.url),'utf8')
let html=read('index.html').replace('<link rel="stylesheet" href="/garden/garden.css">',()=>'<style>'+read('garden.css')+'</style>')
html=html.replace('<link rel="preload" href="/garden/editor.js" as="script">','')
const icon=readFileSync(new URL('../public/favicon.svg',import.meta.url)).toString('base64')
html=html.replace(/<link rel="(?:icon|apple-touch-icon)" [^>]+>/g,'')
  .replace('</head>','<link rel="icon" href="data:image/svg+xml;base64,'+icon+'">\n</head>')
for(const file of ['model.js','editor.js','garden.js']){
  let js=read(file)
  if(file==='garden.js')js=js.replace("const demo=location.protocol==='file:'","const demo=true")
  if(file==='garden.js')for(const name of ['sky.mp3','chime.mp3']){
    const bytes=readFileSync(new URL('../public/garden/'+name,import.meta.url))
    js=js.replace('/garden/'+name,'data:audio/mpeg;base64,'+bytes.toString('base64'))
  }
  html=html.replace('<script src="/garden/'+file+'"></script>',()=>'<script>\n'+js+'\n</script>')
}
writeFileSync(process.argv[2]||'yeon-preview.html',html)
