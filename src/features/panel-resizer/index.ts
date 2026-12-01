import type { DocumentFeature } from "../types.js";

/** Drag handles that resize the desktop file and document sidebars. */
export type PanelResizerFeature = DocumentFeature;

const styles = `
.panel-resizer{position:absolute;z-index:46;top:0;bottom:0;box-sizing:border-box;width:9px;padding:0;cursor:col-resize;touch-action:none;outline:0}
.panel-resizer::after{position:absolute;top:0;bottom:0;left:3px;width:3px;content:"";background:transparent;border-radius:2px;transition:background-color .12s}
.panel-resizer:hover::after,.panel-resizer:focus-visible::after,.panel-resizer.is-dragging::after{background:var(--borderColor-accent-emphasis,#0969da)}
.panel-resizer[data-panel-resizer="file"]{position:fixed;top:56px;left:calc(var(--file-sidebar-width,280px) - 5px)}
.file-sidebar[hidden]+.panel-resizer{display:none}
.panel-resizer[data-panel-resizer="document"]{left:0}
body.is-resizing-panel,body.is-resizing-panel *{cursor:col-resize!important;user-select:none!important}
@media(max-width:900px){.panel-resizer{display:none}}
@media(prefers-reduced-motion:reduce){.panel-resizer::after{transition:none}}`;

const script = `<script>(()=>{
const compact=matchMedia('(max-width: 900px)'),pageUrl=new URL(location.href),contentMinimum=360;
const panels=[
{name:'file',selector:'.file-sidebar',property:'--file-sidebar-width',parameter:'file-sidebar-width',initial:280,minimum:200,maximum:560,direction:1,label:'ファイルサイドバーの幅を変更'},
{name:'document',selector:'.document-sidebar',property:'--document-sidebar-width',parameter:'document-sidebar-width',initial:300,minimum:220,maximum:640,direction:-1,label:'目次サイドバーの幅を変更'}
].map(panel=>({...panel,element:document.querySelector(panel.selector),width:panel.initial,preferred:panel.initial})).filter(panel=>panel.element);
if(!panels.length)return;
const visibleWidth=panel=>panel.element.hidden||panel.element.classList.contains('is-desktop-hidden')?0:panel.width;
const upperBound=panel=>{const others=panels.filter(other=>other!==panel).reduce((sum,other)=>sum+visibleWidth(other),0);return Math.max(panel.minimum,Math.min(panel.maximum,innerWidth-others-contentMinimum-96))};
const clamp=(panel,value)=>Math.round(Math.max(panel.minimum,Math.min(upperBound(panel),value)));
function apply(panel,value,remember=true){panel.width=clamp(panel,value);if(remember)panel.preferred=panel.width;if(panel.width===panel.initial)document.body.style.removeProperty(panel.property);else document.body.style.setProperty(panel.property,panel.width+'px');panel.handle.setAttribute('aria-valuenow',String(panel.width));panel.handle.setAttribute('aria-valuemax',String(upperBound(panel)))}
function updateUrl(url){for(const panel of panels){url.searchParams.delete(panel.parameter);if(panel.preferred!==panel.initial)url.searchParams.set(panel.parameter,String(panel.preferred))}return url}
function syncState(){history.replaceState(null,'',updateUrl(new URL(location.href)));for(const link of document.querySelectorAll('a[href]')){const rawHref=link.getAttribute('href');if(!rawHref||rawHref.startsWith('#'))continue;const url=new URL(rawHref,location.href);if(url.protocol!==location.protocol||url.host!==location.host||!url.pathname.endsWith('.html'))continue;link.href=updateUrl(url).href}}
for(const panel of panels){
const handle=document.createElement('div');handle.className='panel-resizer';handle.dataset.panelResizer=panel.name;handle.tabIndex=0;handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','vertical');handle.setAttribute('aria-controls',panel.element.id||'');if(!panel.element.id)handle.removeAttribute('aria-controls');handle.setAttribute('aria-label',panel.label);handle.title=panel.label;handle.setAttribute('aria-valuemin',String(panel.minimum));panel.handle=handle;
if(panel.name==='file')panel.element.after(handle);else panel.element.append(handle);
const requested=Number(pageUrl.searchParams.get(panel.parameter));if(Number.isFinite(requested)&&requested>0)panel.preferred=panel.width=Math.round(Math.max(panel.minimum,Math.min(panel.maximum,requested)));
let start=null;
handle.addEventListener('pointerdown',event=>{if(event.button!==0||compact.matches)return;event.preventDefault();start={x:event.clientX,width:panel.width,pointer:event.pointerId};handle.setPointerCapture(event.pointerId);handle.classList.add('is-dragging');document.body.classList.add('is-resizing-panel')});
handle.addEventListener('pointermove',event=>{if(!start||event.pointerId!==start.pointer)return;apply(panel,start.width+(event.clientX-start.x)*panel.direction)});
const finish=event=>{if(!start||event.pointerId!==start.pointer)return;start=null;handle.classList.remove('is-dragging');document.body.classList.remove('is-resizing-panel');syncState()};
handle.addEventListener('pointerup',finish);handle.addEventListener('pointercancel',finish);
handle.addEventListener('dblclick',()=>{apply(panel,panel.initial);syncState()});
handle.addEventListener('keydown',event=>{if(event.altKey||event.ctrlKey||event.metaKey)return;const step=event.shiftKey?64:16;let next;if(event.key==='ArrowLeft')next=panel.width-step*panel.direction;else if(event.key==='ArrowRight')next=panel.width+step*panel.direction;else if(event.key==='Home')next=panel.minimum;else if(event.key==='End')next=upperBound(panel);else if(event.key==='Enter')next=panel.initial;else return;event.preventDefault();event.stopPropagation();apply(panel,next);syncState()});
}
let resizeFrame=0;addEventListener('resize',()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{for(const panel of panels)apply(panel,panel.preferred,false)})});
for(const panel of panels)apply(panel,panel.preferred,false);syncState();
})()</script>`;

export function createPanelResizerFeature(enabled: boolean): PanelResizerFeature {
  return enabled ? { markup: "", styles, script } : { markup: "", styles: "", script: "" };
}
