export default `
.ac-pill{border-radius:24px;min-height:44px;padding:0 12px;color:#b1e4ff}
.pulse header:has(.ac-pill){gap:6px}
.pulse header:has(.ac-pill)>div{flex:1}
.ac-tile{background:linear-gradient(135deg,color-mix(in srgb,var(--tint) 48%,transparent),#fff1);height:var(--size,146px);justify-content:center;flex-direction:column;gap:4px}
.ac-tile strong{font-size:clamp(14px,4vw,20px)}
dialog.glass:has(.ac-sheet){position:fixed;inset:auto 0 0;margin:0 auto;width:min(100%,480px);max-width:100%;height:min(86dvh,840px);max-height:100dvh;border-radius:38px 38px 0 0;padding:0;overflow:hidden;background:#171828aa;backdrop-filter:blur(34px);-webkit-backdrop-filter:blur(34px);animation:acRise .32s ease-out}
@keyframes acRise{from{transform:translateY(100%)}}
.ac-sheet{height:100%;display:flex;flex-direction:column;gap:8px;isolation:isolate;position:relative;text-align:center;padding:9px 16px max(14px,env(safe-area-inset-bottom));background:#15182455}
.ac-sheet:before{content:'';height:5px;width:40px;border-radius:8px;background:#fff7;align-self:center;flex:none}
.ac-sheet:after{content:'';position:absolute;inset:0;z-index:-2;background:radial-gradient(ellipse at 0 0,transparent,#11131ed9 60%),linear-gradient(145deg,#fff1,transparent);background-color:color-mix(in srgb,var(--tint) 75%,transparent);transition:background-color .6s}
.ac-controls:before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;opacity:.7;background:radial-gradient(ellipse at 95% 56%,var(--glow,transparent),transparent 58%),radial-gradient(ellipse at 20% 95%,var(--wash,transparent),transparent 45%)}
.ac-sheet[data-mode=heat]{--glow:#ff8a009e;--wash:#dc336eac}
.ac-sheet[data-mode=cool]{--glow:#00bde593;--wash:#5952ffbb}
.ac-sheet[data-mode=dry]{--glow:#3fd0c08e;--wash:#366bb9}
.ac-sheet header{text-align:left;padding-inline:4px}
.ac-sheet header h2{font-size:25px}
.ac-sheet small{display:block;color:#fffc;font-size:13px;font-weight:400}
.ac-sheet header button{width:44px;height:44px;padding:0;margin:0;border-radius:50%}
.ac-controls{display:flex;flex-direction:column;justify-content:space-between;gap:5px;flex:1;min-height:0}
.ac-machine{width:min(260px,82%);height:clamp(60px,12dvh,110px);margin:0 auto;min-height:36px}
.ac-machine div{position:relative;height:min(44px,6vh);border:1px solid #fff6;border-radius:18px;background:linear-gradient(160deg,#ffffff53,#ffffff1a);box-shadow:0 8px 18px #13102233,inset 0 1px #fff3}
.ac-machine div:before{content:'';position:absolute;bottom:8px;left:8%;width:84%;height:5px;border-radius:5px;background:#16111a85}
.ac-machine div:after{content:'';position:absolute;right:9%;top:10px;width:6px;height:6px;border-radius:50%;background:var(--tint);box-shadow:0 0 10px var(--tint)}
.ac-machine svg{height:calc(100% - min(44px,6vh));width:100%;overflow:visible;stroke:var(--tint);stroke-width:2.4;fill:none;stroke-dasharray:6 8;stroke-linecap:round;opacity:.85}
.ac-machine path{animation:flowAC var(--speed) linear infinite}
.ac-machine .vertical g,.ac-machine .both g{transform-origin:50% 0;animation:rotateAC 3s ease-in-out infinite}
.ac-machine .horizontal,.ac-machine .both{animation:sideAC 3s ease-in-out infinite}
@keyframes flowAC{to{stroke-dashoffset:-28}}
@keyframes rotateAC{0%,100%{transform:rotate(-14deg)}50%{transform:rotate(14deg)}}
@keyframes sideAC{0%,100%{transform:translateX(-26px)}50%{transform:translateX(26px)}}
.ac-set{display:flex;align-items:center;justify-content:space-between;padding-inline:7px}
.ac-set strong,.ac-off{font-size:clamp(48px,min(18vw,9dvh),76px);line-height:1.04;font-weight:600;letter-spacing:-.06em;font-variant-numeric:tabular-nums}
.ac-off{opacity:.55}
.ac-set button,.ac-strip,.ac-tabs button,.ac-foot button,.ac-next,.ac-resume,.ac-error button,.ac-strip.swing_mode button{border:1px solid #fff4;background:linear-gradient(130deg,#fff3,#ffffff12);box-shadow:inset 0 1px #fff3;border-radius:22px}
.ac-set button{height:52px;width:52px;border-radius:50%;font-size:27px}
.ac-line{font-size:clamp(11px,3.3vw,14px);color:#fffd;margin-top:5px}
.ac-ruler{touch-action:none;position:relative;height:66px;min-height:46px;mask-image:linear-gradient(90deg,transparent,#000 12% 88%,transparent);overflow:hidden}
.ac-ruler div,.ac-ruler b{position:absolute;top:3px;left:50%;transition:transform .2s}
.ac-ruler.moving div{transition:none}
.ac-ruler i{position:absolute;top:13px;height:20px;width:2px;background:#fff8;border-radius:3px}
.ac-ruler i.half{height:10px;top:23px}
.ac-ruler span{position:absolute;top:25px;left:0;transform:translateX(-50%);font:12px system-ui;color:#fffc}
.ac-ruler:after{content:'';position:absolute;top:3px;left:50%;height:37px;width:4px;background:var(--tint);box-shadow:0 0 12px var(--tint);border-radius:5px}
.ac-ruler b{margin-left:50%;transform:translateX(-50%);font-size:10px}
.ac-ruler b:after{content:'';display:block;margin:3px auto;border-radius:50%;width:9px;height:9px;background:white;box-shadow:0 0 9px white}
.ac-set.dim,.ac-ruler[aria-disabled=true]{opacity:.35}
.ac-controls[inert]{filter:grayscale(1);opacity:.45}
.ac-strip,.ac-foot,.ac-tabs{display:flex;padding:3px;gap:2px;overflow-x:auto;scrollbar-width:none;flex:none}
.ac-strip button,.ac-foot button,.ac-tabs button{min-width:44px;min-height:44px;border-radius:18px;font-size:clamp(10px,2.95vw,13px);padding:4px;flex:1 0 auto;white-space:nowrap;touch-action:pan-x}
.ac-strip button{flex-direction:column;gap:4px;font-weight:550;min-height:clamp(44px,6.6vh,60px)}
.ac-strip button:not([aria-checked=true]){color:#fffc}
.ac-strip em{font:20px/20px system-ui;height:20px;display:flex;align-items:end;gap:2px}
.ac-strip em i{width:3px;background:currentColor;border-radius:2px}
.ac-strip.swing_mode{padding:0;background:none;box-shadow:none;border:0;gap:6px}
.ac-strip button[aria-checked=true],.ac-tabs [aria-pressed=true],.ac-foot [aria-pressed=true]{background:color-mix(in srgb,var(--tint) 47%,#fff1);box-shadow:0 0 16px color-mix(in srgb,var(--tint) 44%,transparent),inset 0 0 0 1px #fff5}
.ac-cap{text-align:left;text-transform:uppercase;font-size:11px;letter-spacing:1.3px;font-weight:650;color:#fffb;margin:0 5px 5px}
.ac-tabs,.ac-foot{padding:0;gap:5px}
.ac-foot{flex-wrap:wrap}
.ac-foot button{padding-inline:7px}
.ac-energy{font-weight:650!important;margin-left:auto;white-space:nowrap}
.ac-resume,.ac-next{min-height:48px;display:flex;gap:12px;text-align:left;justify-content:space-between;width:100%;padding:10px 15px;font-size:14px}
.ac-resume{background:color-mix(in srgb,var(--resume) 34%,#ffffff0d);font-size:17px;font-weight:650;min-height:66px}
.ac-resume span{flex:1}
.ac-plans:not(:empty):before{content:"ALS NÄCHSTES";display:block;text-align:left;font-size:11px;letter-spacing:1px;margin:6px}
.ac-next{margin-bottom:6px}
.ac-error{background:#9e2538;padding:8px;border-radius:18px;font-size:13px}
.ac-error button{padding:0 12px;min-height:44px;margin:4px}
.ac-failed{position:absolute;bottom:15%;left:10%;right:10%}
@media(max-height:820px){dialog.glass:has(.ac-sheet){height:96dvh}.ac-sheet{gap:4px;padding-inline:12px}.ac-controls{gap:3px}.ac-machine{height:12vh}.ac-ruler{height:56px}.ac-cap{margin-bottom:2px}.ac-set strong{font-size:54px}.ac-set button{width:44px;height:44px}.ac-controls[inert] .ac-machine,.ac-controls[inert] .ac-ruler{display:none}}
@media(max-height:630px){dialog.glass:has(.ac-sheet){height:100dvh}.ac-machine,.ac-cap{display:none}.ac-controls{overflow:auto}}
@media(prefers-reduced-motion:reduce){.ac-sheet *,.ac-sheet:after,dialog.glass:has(.ac-sheet){animation:none!important;transition:none!important}}
`
