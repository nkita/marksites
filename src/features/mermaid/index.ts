import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

let runtime: string | undefined;

export function renderMermaidRuntime(): string {
  // The published IIFE includes diagram loaders; ESM assets require external chunks.
  runtime ??= readFileSync(
    createRequire(import.meta.url).resolve("mermaid/dist/mermaid.min.js"),
    "utf8",
  ).replace(/<\/script/gi, "<\\/script");
  return `<script>${runtime}\nmermaid.initialize({startOnLoad:false,securityLevel:'strict',layout:'dagre',look:'classic'});\n</script>`;
}

export const mermaidControl = `<button type="button" class="code-tool mermaid-toggle" data-mermaid-toggle aria-expanded="false"><svg class="action-icon switch-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5h11m-3-3 3 3-3 3M13.5 11h-11m3-3-3 3 3 3"/></svg><span class="code-tool-label">図を表示</span></button>`;
export const mermaidPanel = `<div class="mermaid-panel" hidden></div>`;
export const mermaidError = `<span class="mermaid-error" role="status" hidden></span>`;

export const mermaidStyles = `
.mermaid-panel{padding:16px;overflow:auto;background:var(--bgColor-default,#fff);text-align:center}
.mermaid-panel svg{height:auto}.mermaid-error{flex:1;min-width:0;margin:6px 8px;text-align:right;font-size:.75rem;color:var(--fgColor-danger,#cf222e)}
.code-block>pre[hidden],.mermaid-panel[hidden],.mermaid-error[hidden]{display:none}
`;

export function renderMermaidController(): string {
  return `<script>(()=>{
const blocks=[...document.querySelectorAll('.markdown-content .code-block')].filter(block=>block.querySelector('[data-mermaid-toggle]')).map(block=>({
  block,button:block.querySelector('[data-mermaid-toggle]'),code:block.querySelector('pre'),panel:block.querySelector('.mermaid-panel'),error:block.querySelector('.mermaid-error'),show:true,revision:0,theme:null
}));
let queue=Promise.resolve(),nextId=0;
const theme=()=>document.body.dataset.theme==='dark'?'dark':'default';
function labels(state){const en=document.body.dataset.language==='en';state.button.querySelector('.code-tool-label').textContent=state.show?(en?'Show code':'コードを表示'):(en?'Show diagram':'図を表示');if(!state.error.hidden)state.error.textContent=en?'Invalid Mermaid syntax.':'無効なMermaid構文です'}
function sync(state){state.code.hidden=state.show;state.panel.hidden=!state.show;state.button.setAttribute('aria-expanded',String(state.show));labels(state)}
function draw(state){
  const revision=++state.revision;
  queue=queue.then(async()=>{
    if(revision!==state.revision||!state.show||state.block.closest('main').hidden)return;
    const selectedTheme=theme();
    if(state.theme===selectedTheme&&state.panel.querySelector('svg'))return;
    state.panel.setAttribute('aria-busy','true');
    try{
      mermaid.initialize({startOnLoad:false,securityLevel:'strict',layout:'dagre',look:'classic',theme:selectedTheme,suppressErrorRendering:true,fontFamily:'Arial, sans-serif'});
      const {svg}=await mermaid.render('marksites-mermaid-'+(++nextId),state.code.textContent,state.panel);
      if(revision!==state.revision||!state.show)return;
      state.panel.innerHTML=svg;
      state.theme=selectedTheme;
      state.error.hidden=true;
    }catch{
      if(revision!==state.revision)return;
      state.panel.replaceChildren();state.theme=null;state.show=false;state.error.hidden=false;sync(state);
    }finally{state.panel.removeAttribute('aria-busy')}
  });
}
for(const state of blocks){
  state.button.addEventListener('click',()=>{state.show=!state.show;state.error.hidden=true;sync(state);if(state.show)draw(state);else ++state.revision});
  sync(state);draw(state);
}
new MutationObserver(records=>{
  for(const state of blocks){labels(state);if(state.show&&records.some(record=>record.attributeName!=='data-language'))draw(state)}
}).observe(document.body,{attributes:true,attributeFilter:['data-theme','data-language','data-document-view']});
})()</script>`;
}
