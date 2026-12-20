export default `
dialog.glass:has(.ar){inset:auto 0 0;margin:0 auto;width:min(100%,480px);max-width:100%;height:min(80dvh,740px);max-height:100dvh;border-radius:38px 38px 0 0;overflow:hidden;padding:23px 0 0;background:radial-gradient(ellipse 104% 62% at 6% 6%,#884347,transparent 85%),radial-gradient(ellipse 80% 58% at 99% 50%,#493395,transparent 85%),radial-gradient(ellipse 100% 68% at 8% 98%,#145471,transparent 83%),#191929f9;backdrop-filter:blur(30px);-webkit-backdrop-filter:blur(30px);border-top:1px solid #fff8}
@media(prefers-reduced-motion:no-preference){dialog.glass:has(.ar){animation:acRise .32s ease-out}}
.ar{display:flex;flex-direction:column;height:100%;color:white;text-align:left}
.ar header,.ar .ar-safe,.ar .ar-menu{display:flex;align-items:center;gap:10px}
.ar header{margin:0;padding:0 20px 17px 22px;justify-content:space-between}
.ar h2{margin:0;outline:none;font-size:25px;letter-spacing:-.8px}
.ar-body{min-height:0;overflow:auto;overscroll-behavior:contain;padding:0 17px max(16px,env(safe-area-inset-bottom))}
.ar .ar-close,.ar-safe,.ar-card,.ar-menu{background:linear-gradient(130deg,#ffffff22,#ffffff0a);border:1px solid #ffffff3d;box-shadow:inset 0 1px #ffffff38,0 6px 16px #0e0b1c16;border-radius:23px;padding:14px;width:100%;text-align:left}
.ar .ar-close,.ar i{height:40px;width:40px;display:grid;place-items:center;border-radius:50%;padding:0;flex:none}
.ar .ar-red{--accent:#ff9186}.ar .ar-green{--accent:#73efbe}.ar .ar-amber{--accent:#ffcf77}
.ar .ar-safe{min-height:74px;background:linear-gradient(112deg,color-mix(in srgb,var(--accent) 18%,transparent),#ffffff0d);border-color:color-mix(in srgb,var(--accent) 50%,transparent)}
.ar i{background:color-mix(in srgb,currentColor 16%,transparent);border-radius:14px}
.ar-safe i{color:var(--accent);height:44px;width:44px}
.ar strong{display:block;font-size:16px;letter-spacing:-.25px;font-weight:650}
.ar small{display:block;margin:3px 0 0;color:#fffc;font-size:13px;line-height:1.23}
.ar-safe b{margin-left:auto;font-size:17px}
.ar-safe>svg,.ar-menu>svg:last-child{flex:none;color:#fffb}
.ar-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0 18px}
.ar .ar-card{position:relative;display:block;min-height:112px;padding:12px 15px}
.ar-card i{height:35px;width:35px;border-radius:12px;margin-bottom:8px}
.ar-card>svg{position:absolute;right:11px;top:20px;color:#fff8}
.ar-card strong{font-size:15px}
.ar .ar-menu{padding:15px 17px;font-size:14px;font-weight:550}
.ar-menu>svg:last-child{margin-left:auto}
.ar footer,.ar details{display:block;text-align:center;color:#fffb;font-size:12px;margin-top:16px}
@media(max-height:810px){dialog.glass:has(.ar){height:min(91dvh,674px)}.ar .ar-card{min-height:96px;padding-block:9px}.ar-grid{margin-bottom:12px}}
@media(max-width:365px){.ar-body{padding-inline:12px}.ar .ar-card{padding-inline:10px}.ar-card strong{font-size:14px}.ar .ar-safe{gap:6px;padding:10px}.ar small{font-size:12px}}

.dock nav .sofa-open{flex:1.16;white-space:nowrap;letter-spacing:-.25px;opacity:1}
@media(max-width:375px){.dock nav:has(.sofa-open) button{font-size:10px;padding-inline:0}}
dialog.sofa-layer{padding:0;inset:auto 0 0;margin:0 auto;width:min(100%,520px);max-width:100%;height:calc(100dvh - max(10px,env(safe-area-inset-top)));max-height:100dvh;border:0;border-radius:24px 24px 0 0;background:#191c29;color:white;overflow:hidden}
dialog.sofa-layer[open]{display:flex;flex-direction:column}
.sofa-layer header{display:flex;align-items:center;justify-content:space-between;padding:6px 12px 6px 20px;background:linear-gradient(115deg,#314064,#252438)}
.sofa-layer header button{border-radius:50%;height:44px;width:44px;background:#ffffff20;color:white;font-size:26px}
.sofa-layer [role=status]{padding:24px;text-align:center}
.sofa-layer sofabaton-x-panel{min-height:0;flex:1;height:100%;overflow:auto;overscroll-behavior:contain}
`
