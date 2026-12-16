export default `
dialog.glass:has(.vent){position:fixed;inset:auto 0 0;margin:0 auto;width:min(100%,480px);max-width:100%;height:min(86dvh,830px);max-height:100dvh;border-radius:38px 38px 0 0;padding:0;overflow:hidden;background:#0c1a34b8;backdrop-filter:blur(34px);-webkit-backdrop-filter:blur(34px);animation:acRise .32s ease-out}
.vent{display:flex;height:100%;flex-direction:column;gap:8px;padding:9px 16px max(14px,env(safe-area-inset-bottom));background:radial-gradient(ellipse at 0 0,#299fe0ac,transparent 58%),radial-gradient(ellipse at 90% 65%,#0dbeaf77,transparent 57%),radial-gradient(ellipse at 5% 98%,#6253ecaa,transparent 43%)}
.vent:has(.vent-hint){background:radial-gradient(ellipse at 0 0,#ff873fc9,transparent 62%),radial-gradient(ellipse at 90% 72%,#673ddeb5,transparent 58%)}
.vent:has([inert]){background:linear-gradient(155deg,#525765ba,#202130aa)}
.vent header{position:relative;padding:14px 5px 0;touch-action:none}
.vent header:before{content:'';position:absolute;top:0;left:calc(50% - 20px);width:40px;height:5px;border-radius:6px;background:#fff7}
.vent header h2{font-size:26px}
.vent header button{border-radius:50%;width:44px;height:44px;margin:0;padding:0}
.vent small,.vent-hint small{display:block;color:#fffd;font-size:12px}
.vent-controls{display:flex;flex-direction:column;flex:1;justify-content:space-evenly;min-height:0;gap:4px}
.vent-controls[inert]{opacity:.38;filter:grayscale(1)}
.vent-wheel{position:relative;align-self:center;aspect-ratio:1;height:clamp(150px,30dvh,260px);max-height:48%;min-height:145px}
.vent-ring,.vent-ring svg{width:100%;height:100%;touch-action:none}
.vent-core{position:absolute;inset:20%;border-radius:50%;display:flex;flex-direction:column;gap:4px;border:1px solid #fff6;box-shadow:inset 0 1px #fff5,0 6px 18px #02102366;background:linear-gradient(135deg,color-mix(in srgb,var(--vc) 54%,transparent),#fff1);font-size:18px}
.vent-core svg{color:#fff;animation:vent-spin var(--speed) linear infinite}
.vent-core[aria-checked=false] svg{opacity:.5;animation:none}
@keyframes vent-spin{to{transform:rotate(360deg)}}
.vent-core small{font-size:clamp(10px,2.9vw,13px)}
.vent-head{display:flex;align-items:center;justify-content:space-between;font-size:11px;letter-spacing:1.2px;font-weight:650;color:#fffb;margin:0 4px 6px}
.vent-head span{letter-spacing:0;font-size:13px;color:white}
.vent-strength{height:56px;display:flex;justify-content:space-between;align-items:center;padding:0 15px;position:relative;touch-action:none;border-radius:20px;overflow:hidden;font-size:13px;background:#02122455;box-shadow:inset 0 2px 6px #0003}
.vent-strength:before,.vent-strength:after{content:'';position:absolute;inset:0}
.vent-strength:before{width:var(--fill);background:linear-gradient(100deg,#ffffff22,var(--vc));box-shadow:0 0 25px var(--vc);opacity:.73}
.vent-strength:after{inset:25% 0;background:repeating-linear-gradient(90deg,transparent 0 calc(25% - 1px),#fff5 calc(25% - 1px) 25%)}
.vent-strength span{position:relative;font-weight:650;text-shadow:0 1px 5px #0006}
.vent-modes,.vent-chips{display:flex;gap:7px;overflow-x:auto;flex:none}
.vent-modes{padding:4px}
.vent-modes button,.vent-chips button,.vent-plan,.vent-hint,.vent-alert,.vent-tile{background:linear-gradient(135deg,#fff3,#ffffff0d);border:1px solid #fff4;border-radius:20px;box-shadow:inset 0 1px #fff4}
.vent-modes button{min-width:96px;height:96px;align-items:flex-start;justify-content:flex-start;flex-direction:column;padding:10px;font-size:14px;gap:2px;touch-action:pan-x}
.vent-modes svg{color:var(--mode);margin-bottom:auto}
.vent-modes [aria-checked=true]{transform:scale(1.04);border-color:var(--mode);background:color-mix(in srgb,var(--mode) 36%,#ffffff15);box-shadow:inset 0 1px #fff5,0 0 14px color-mix(in srgb,var(--mode) 38%,transparent)}
.vent-chips button,.vent-plan,.vent-status button{flex:1;min-height:44px;font-size:12px;white-space:nowrap;gap:4px;padding-inline:8px}
.vent-chip i{width:7px;height:7px;border-radius:50%}
.vent-status,.vent-source{text-align:center;font-size:13px;color:#fffd}
.vent-msg:empty{display:none}
.vent-status button{min-height:44px;color:white;font-weight:650;text-decoration:underline}
.vent-hint,.vent-alert{display:flex;align-items:center;gap:6px;padding:10px 12px;background:#e8883680;font-size:14px;touch-action:pan-y}
.vent-hint>div{flex:1}
.vent-hint button{min-width:44px;min-height:44px;font-size:21px}
.vent-hint button:first-of-type{background:white;color:#7a400c;font-size:13px;border-radius:22px;padding:0 10px;font-weight:650;white-space:nowrap}
.vent-alert{background:#be444659}
.vent-fail{position:absolute;bottom:15%;background:#812f42}

.vent-entry{min-width:44px;height:44px;color:#95f6e5}
.pulse header:has(.vent-entry){gap:4px}
.pulse header:has(.vent-entry) .weather{padding-inline:9px}
.pulse header:has(.vent-entry) .mode-title{font-size:clamp(20px,6vw,29px)}
@media(max-height:800px){dialog.glass:has(.vent){height:96dvh}.vent{gap:4px;padding-inline:12px}.vent-modes button{height:82px}.vent-wheel{height:28dvh}.vent-strength{height:48px}.vent-controls:has(.vent-status button) .vent-wheel{height:24dvh}.vent-core svg{width:26px;height:26px}.vent-core{gap:0;font-size:16px}}
@media(max-height:660px){.vent{gap:2px}.vent-head{margin-bottom:2px}.vent-modes button{height:66px;padding:4px 8px}.vent-modes svg{height:16px}.vent-source{display:none!important}.vent-controls{gap:1px}.vent-wheel{min-height:128px}.vent-core small{font-size:9px}}
@media(max-height:540px){.vent{overflow-y:auto}.vent-controls{flex:none}}
@media(prefers-reduced-motion:reduce){.vent-core svg,dialog.glass:has(.vent){animation:none}}
`
