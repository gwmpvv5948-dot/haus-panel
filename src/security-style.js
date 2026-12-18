export default `
dialog.glass:has(.sc){--glow:#247965;inset:auto 0 0;margin:0 auto;width:min(100%,480px);max-width:100%;height:min(88dvh,850px);max-height:100dvh;border-radius:38px 38px 0 0;padding:22px 0 0;overflow:hidden;animation:acRise .32s ease-out;background:radial-gradient(ellipse 104% 62% at 9% 3%,var(--glow),transparent 80%),radial-gradient(ellipse 86% 54% at 98% 52%,#46339b,transparent 82%),radial-gradient(ellipse 100% 64% at 17% 97%,#204c77,transparent 83%),#191929fa;backdrop-filter:blur(32px);-webkit-backdrop-filter:blur(32px)}
dialog.glass:has(.sc-summary.red){--glow:#ae494b}dialog.glass:has(.sc-summary.amber){--glow:#ae602d}dialog.glass:has(.sc-summary.amber.running){--glow:#ad731c}
.sc{height:100%;display:flex;flex-direction:column;color:white;text-align:left}
.sc header,.sc-row,.sc-run,.sc-ticks,.sc-tile span{display:flex;align-items:center;justify-content:space-between;gap:10px}
.sc header{padding:0 20px 9px;margin:0}.sc h2{margin:0;font-size:24px;letter-spacing:-.7px;outline:none}
.sc-body{min-height:0;overflow:auto;overscroll-behavior:contain;padding:0 15px calc(22px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:11px}
.sc-body>*{flex:none}
.sc .red{--ink:#ff9b94;--tint:#ff6659}.sc .amber{--ink:#ffcf77;--tint:#ffb634}.sc .green{--ink:#76f6c1;--tint:#50dba8}
.sc-card,.sc-close,.sc-info,.sc-stop{border:1px solid #ffffff47;box-shadow:inset 0 1px #ffffff38,0 6px 16px #0f091a22;background:linear-gradient(120deg,#ffffff22,#ffffff0f);border-radius:22px;padding:13px 15px}
.sc-card:is(.red,.amber,.green){border-color:color-mix(in srgb,var(--tint) 62%,transparent);background:linear-gradient(120deg,color-mix(in srgb,var(--tint) 28%,transparent),#fff1)}
.sc-close,.sc-info,.sc-icon{width:40px;height:40px;display:grid;place-items:center;flex:none;padding:0}
.sc-info{width:31px;height:31px;font:italic bold 16px Georgia}.sc-icon{width:44px;height:44px;border-radius:14px;background:#ffb43238;color:#ffdd9e}.red .sc-icon{background:#ff858533;color:#ffc6bf}
.sc-row>div:first-of-type{flex:1;min-width:0}.sc-row b{font-size:15px;line-height:1.17}.sc small,.sc p{display:block;font-size:12px;line-height:1.35;color:#fffc;margin:2px 0 0}.sc p{margin:9px 0 0}.sc .red p{font-weight:600;color:white;margin-left:54px}
.sc-summary{min-height:64px;padding:10px 15px}.sc-summary svg{color:var(--ink);flex:none}.sc-summary b{font-size:17px}.sc-summary>div:last-child{text-align:right}.sc-summary small{margin:0}
.sc .slide{position:relative;display:grid;place-items:center;width:100%;height:52px;margin:13px 0 0;border-radius:30px;background:#100b1f70;box-shadow:inset 0 2px 5px #10092066;color:#fffd;font-size:14px;font-weight:600;padding:0 5px 0 47px;touch-action:none}
.sc .slide.close{padding:0 47px 0 5px}.sc .slide i{position:absolute;left:4px;top:4px;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:#a35c00;background:#faf9ff;box-shadow:0 2px 8px #0005}.sc .slide.close i{left:auto;right:4px;color:#c83d2d}
.sc .slide.gate-slide span{padding:0;color:#fffd}.sc .slide.gate-slide i svg{color:inherit;stroke:currentColor}.sc .slide.close:before{background:#ff675b80}.sc-assist{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}.sc-run{margin-top:10px}.sc-run strong{font-size:29px}.sc-stop{font-weight:650;background:#b83d39}.sc-stop:disabled{opacity:.55}.sc-progress{height:5px;border-radius:6px;overflow:hidden;background:#0004;margin-top:8px}.sc-progress i{display:block;height:100%;background:#ffcb69;transition:width .25s linear}
.sc h3{margin:5px 6px 7px;text-transform:uppercase;font-size:12px;font-weight:600;letter-spacing:1.2px;color:#fffb}.sc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.sc .sc-tile{display:block;padding:9px 10px;height:64px;border-radius:19px;text-align:left}.sc .sc-tile span{display:flex;width:100%;gap:2px;color:#fffd}.sc-tile em{font-size:10px;color:var(--ink,#64e4b7);font-style:normal}.sc-tile b{display:block;margin-top:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11.5px;font-weight:600}.sc-tile.offline{border-style:dashed;--ink:white}
.sc-history{padding:0 15px;margin-top:4px}.sc-history .sc-row{width:100%;min-height:44px}.sc-history b,.sc-history button span{font-size:13px}.sc-history button span{color:#fffb}.sc-scroll{overflow-x:auto;overscroll-behavior-x:contain}.sc-day{width:200%;padding:0 22px 3px;box-sizing:border-box}.sc-ticks span{width:0;display:flex;justify-content:center}
.sc-history .sc-door{--tint:#74caff;--lane:22px}.sc-history .sc-window{--tint:#63f1c0;--lane:66px}.sc-history .sc-garage{--tint:#ffbc58;--lane:110px}
.sc-axis{height:132px;position:relative;background:repeating-linear-gradient(transparent 0 21px,#fff4 21px 23px,transparent 23px 44px)}
.sc-axis i{position:absolute;inset-block:8px;width:2px;background:#fffc;pointer-events:none}
.sc-axis button{position:absolute;top:var(--lane);transform:translate(-50%,-50%);height:44px;width:44px;border:0;background:transparent;padding:0;display:grid;place-items:center}
.sc-axis button:before{content:'';width:20px;height:20px;box-sizing:border-box;border:2px solid #191929;border-radius:50%;background:var(--tint)}
.sc-axis button[aria-pressed=true]:before{box-shadow:0 0 0 2px white}
.sc-history .sc-legend{justify-content:space-evenly;margin:0;font-size:12px}
.sc-ticks,.sc-events{font-size:11px;color:#fffb}.sc-events{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 14px;color:#fffd}.sc-events span:before{content:'';display:inline-block;background:var(--tint);width:9px;height:9px;margin-right:5px;border-radius:50%}
@keyframes scPulse{50%{opacity:.48}}@media(prefers-reduced-motion:no-preference){.sc-summary.running svg{animation:scPulse 1.4s infinite}}@media(prefers-reduced-motion:reduce){dialog.glass:has(.sc){animation:none}.sc *{transition:none!important}}
@media(max-width:360px){.sc .slide{font-size:12px}.sc .sc-tile{padding:8px 6px}.sc-history .sc-row>*{font-size:11px}}
`
