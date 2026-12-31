import { touchControls, editable } from './touch-controls.js'
export default `
:host{display:block;height:100vh;height:100dvh;max-height:100%;min-height:0;overflow:clip;color-scheme:dark;--base:#0c0b19}
:host,*{scrollbar-width:none!important;scrollbar-color:transparent transparent!important;scrollbar-gutter:auto!important}
:host::-webkit-scrollbar,*::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
.app{display:flex;flex-direction:column;position:relative;isolation:isolate;overflow:hidden;height:100%;background:var(--base);color:#fff;font:16px/1.2 -apple-system,BlinkMacSystemFont,'Inter','Segoe UI',sans-serif;--bottom:max(12px,env(safe-area-inset-bottom));--top:max(17px,env(safe-area-inset-top));--ease:cubic-bezier(.3,1.5,.5,1)}
.app,.dock,.scenes aside,dialog{overscroll-behavior:none}
.dock,.dock button,.shade{touch-action:pinch-zoom}
.app.narrow{position:fixed;inset:0;height:auto;--top:calc(16px + env(safe-area-inset-top))}
button,input{font:inherit;color:inherit}
button{border:none;background:none;cursor:pointer;padding:0;display:inline-flex;align-items:center;justify-content:center;gap:6px;touch-action:pan-y}
button:active{opacity:.82}
button:disabled{cursor:default}
svg,${touchControls},${touchControls} *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-user-drag:none}
${editable},[contenteditable="true"] *{-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}
:focus-visible{outline:3px solid var(--power);outline-offset:-3px}
dialog [tabindex="-1"][autofocus]:focus,.app:not(.keyboard-nav) dialog button:focus,dialog:focus{outline:none}
.keyboard-nav dialog button:focus{outline:2px solid #fff;outline-offset:-3px}
svg{display:block;flex-shrink:0}
h1,h2,h3,p{margin:0}
h1,h2,strong{letter-spacing:-.035em;font-weight:720}
h1{font-size:34px}
.mode-title{font:inherit;letter-spacing:inherit;padding:0;min-height:44px;font-size:clamp(23px,7.8vw,34px)}
.mode-title span{font-size:19px;opacity:.7}
.mode-choice.chip{min-height:48px;width:100%}
.mode-choice[aria-pressed=true]{background:#7655cc99}
h2{font-size:30px}
h3{font-size:13px;font-weight:650;letter-spacing:.095em;text-transform:uppercase;opacity:.62;margin:4px 8px -4px}
small,.more,footer{font-size:14px;color:rgba(255,255,255,.66);display:block}
b{font-size:17px;font-weight:620}
strong{font-size:26px}
header,footer,.row{display:flex;align-items:center;justify-content:space-between;gap:10px}
header>div:first-child{min-width:0}
header>div>small,h2,.row span:not(.badge,.album) b,.row span small,.tile span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;display:block}
.sky,.sky i{position:absolute;inset:0;z-index:-1;pointer-events:none}
.sky i{width:min(92%,700px);height:55%;border-radius:50%;filter:blur(60px);opacity:.69;background:var(--sky0);left:-20%;top:-12%;animation:drift 18s ease-in-out infinite}
.sky i:nth-child(2){left:auto;right:-21%;top:26%;background:var(--sky1);animation-delay:-6s}
.sky i:nth-child(3){top:70%;left:-20%;background:var(--sky2);animation-delay:-12s;opacity:.49}
[data-page=energie] .sky i:first-child{left:20%;width:62%;opacity:.48}
[data-page=energie] .sky i:nth-child(2){left:-30%;top:41%;opacity:.52}
[data-page=energie] .sky i:nth-child(3){left:60%}
.wide .sky i{width:63%;height:72%;max-width:none}
@keyframes drift{0%,100%{transform:translate(0,0)}45%{transform:translate(9%,12%)}75%{transform:translate(-3%,7%)}}
@keyframes breathe{from{opacity:.3;transform:scale(.92)}to{opacity:.8;transform:scale(1.09)}}
@keyframes lift{from{transform:translateY(60px) scale(.7);opacity:0}to{transform:none;opacity:1}}
.glass{--edge:inset 0 1px 0 rgba(255,255,255,.45),inset 0 -1px 0 rgba(255,255,255,.08),0 10px 30px rgba(0,0,0,.25);
background:linear-gradient(150deg,rgba(255,255,255,.20),rgba(255,255,255,.06) 50%,rgba(255,255,255,.10));-webkit-backdrop-filter:blur(22px) saturate(180%);backdrop-filter:blur(22px) saturate(180%);border:1px solid rgba(255,255,255,.22);box-shadow:var(--edge);border-radius:27px}
.glass.tint{background:linear-gradient(150deg,color-mix(in srgb,var(--c) 70%,transparent),color-mix(in srgb,var(--c) 45%,transparent));box-shadow:var(--edge),0 0 22px color-mix(in srgb,var(--c) 40%,transparent)}
.glass .glass,.wide .tile,.notice:nth-of-type(n+3),.expanded main .glass,.app:has(dialog[open]) main .glass,aside .glass:nth-child(n+5){backdrop-filter:none;-webkit-backdrop-filter:none}
.pill{display:flex;align-items:center;justify-content:center;gap:6px;padding:10px 15px;border-radius:100px;font-size:15px;flex-shrink:0}
main{flex:1 1 0;min-height:0;display:flex;justify-content:center;gap:24px;padding:var(--top) 0 18px;overflow:clip}
.page{min-height:0;width:min(100%,440px);padding:0 16px 14px;display:flex;flex-direction:column;gap:13px;overflow:hidden auto;overscroll-behavior:none;min-width:0}
.page>*{flex-shrink:0}
.page>header{padding:0 7px}
.dock{position:relative;flex:none;align-self:center;margin-bottom:var(--bottom)}
.scenes aside{position:absolute;left:50%;transform:translateX(-50%)}
.dock,.scenes aside{width:min(440px,100%);padding:0 16px;z-index:8;align-items:center;gap:10px}
.dock:not([hidden]),nav{display:flex}
nav.glass{flex:1;padding:5px;height:64px;border-radius:40px}
nav button{flex:1;font-size:11px;gap:3px;flex-direction:column;border-radius:50px;opacity:.72}
nav .selected{background:#ffffff35;opacity:1}
.sparkle{border-radius:50%;width:64px;height:64px}
.sparkle svg{transition:transform .35s var(--ease)}
.expanded .sparkle svg{transform:rotate(45deg)}
.shade{position:absolute;inset:0;background:#05051355;z-index:6}
.scenes aside{display:flex;align-items:flex-end;flex-direction:column;bottom:calc(78px + var(--bottom));max-height:70%;overflow:auto;padding-top:16px}
.scenes .pill{animation:lift .32s var(--ease) both;padding:14px 22px;font-weight:600}
.toast,.banner{position:absolute;top:max(10px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:12;display:none}
.toast:not(:empty),.lost .banner{display:block;background:#241f38f5;padding:11px 16px;border-radius:22px;font-size:14px;width:max-content;max-width:80%;text-align:center;pointer-events:none}
.lost main{filter:grayscale(.95);opacity:.6}
.weather{font-weight:600}
.orbit{display:grid;position:relative;grid-template-columns:1fr 1fr;row-gap:clamp(12px,3.2vh,30px);align-items:center;padding:clamp(14px,3.8vh,38px) 4px 12px}
.orb,.core,.node{display:flex;align-items:center;justify-content:center;flex-direction:column;border-radius:50%}
.orb{width:clamp(73px,21.5vw,84px);aspect-ratio:1;font-size:14px;font-weight:600;gap:4px}
.orb:nth-of-type(even){justify-self:end}
.orb.bulb{background-color:#ff6e2240}
.bulb svg,.auto svg{color:var(--light)}
.bolt svg{color:var(--power)}
.orb.energy-orb{gap:1px;padding:0;white-space:nowrap;line-height:1.15}
.orb.energy-orb small{font-size:11px;font-weight:600;line-height:1.3}
.energy-orb svg,.energy-orb small{color:var(--meter)}
.meter-sun{--meter:#ffd365}
.meter-energyCell{--meter:#66efbf}
.meter-house{--meter:#92d7ff}
.meter-pylon{--meter:#d6b7ff}
.temp svg{color:var(--heat)}
.open svg{color:var(--warn)}
.lock svg,.green{color:var(--good)}
.core{position:absolute;width:clamp(162px,46vw,180px);aspect-ratio:1;left:50%;top:53%;transform:translate(-50%,-50%);gap:5px}
.core strong{font-size:clamp(23px,6.9vw,28px)}
.core:before{content:'';position:absolute;inset:0;border-radius:50%;z-index:-1;box-shadow:0 0 48px var(--c,#ffb080a0);animation:breathe 3s ease-in-out infinite alternate}
.alarm{--c:#f22846}
.core.yellow{--c:#e4a300}
.core.quiet:before{animation:none;opacity:.24}
.ops{--signal:#ffdb65;display:grid;gap:8px;padding:15px 16px;overflow-wrap:anywhere;border-color:color-mix(in srgb,var(--signal) 66%,transparent);background-color:color-mix(in srgb,var(--signal) 13%,transparent)}
.ops.red{--signal:#ff9990;background-color:#92163466}
.ops.new{box-shadow:var(--edge),0 0 18px color-mix(in srgb,var(--signal) 24%,transparent)}
.ops-label,.ops-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.ops-label{font-size:13px;font-weight:650;color:var(--signal)}
.ops-label span{margin-left:auto;color:#fff}
.ops-actions button{background:#16162e69;min-height:44px;border-radius:22px;flex:1;padding:8px 10px;font-size:13px;font-weight:600}
.ops-actions [data-ack]{touch-action:none;background:color-mix(in srgb,var(--signal) 80%,white);color:#281c28}
.ops-actions button:disabled{opacity:.55}
.ops:nth-of-type(n+3){backdrop-filter:none;-webkit-backdrop-filter:none}

.routine .row{justify-content:flex-start;padding-right:88px}
.routine small{margin-top:3px}
.pulse .glass.routine{position:relative;--sky:#dfd3ff;background:radial-gradient(ellipse at 88% 0,#8278ca66,transparent 60%),linear-gradient(135deg,#483773,#292448);padding:18px;gap:18px;border-radius:26px}
.pulse .glass.routine[data-key=routine-morning]{--sky:#ffe0a6;background:radial-gradient(ellipse at 88% 0,#ffbe6a55,transparent 60%),linear-gradient(135deg,#814842,#452638)}
.routine .row>div{flex:1}
.routine .row b{font-size:22px;letter-spacing:-.6px;display:block;margin:5px 0}
.routine .row small{display:block;white-space:normal;line-height:1.35}
.routine .row .routine-category{color:var(--sky);font-size:11px;letter-spacing:1.5px;font-weight:700}
.routine .routine-sky{position:absolute;inset:5px 9px auto auto;width:98px;height:auto;color:var(--sky);pointer-events:none}
@media(max-width:360px){.routine .routine-sky{width:78px}.routine .row{padding-right:68px}}
.routine .slide{height:58px;background:#0a101d9c;margin:0}
.routine .slide i{color:#201b2a;background:var(--sky);width:48px;height:48px;left:5px;top:5px}
.routine .slide span{padding-left:44px;opacity:clamp(0,calc(1 - var(--drag,0)*3),1);font-weight:600}
.gate-question{display:grid;gap:10px}
.gate-question p{margin:0 0 6px;line-height:1.45}
.gate-question button.chip{min-height:48px;width:100%;border-radius:15px}
.gate-question button[data-action=gateConfirmAction]{background:#ffcb78;color:#352008;font-weight:650}
.gate-hold{width:100%;position:relative;overflow:hidden;border:1px solid #ffc26499;background:#543918;color:#ffdb99;display:flex;align-items:center;justify-content:center;gap:10px;border-radius:15px;min-height:50px;touch-action:pan-y;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.gate-hold:before{content:"";position:absolute;inset:0;background:#ffbc5538;transform:scaleX(0);transform-origin:left}
.gate-hold.holding:before{transform:scaleX(1);transition:transform 1s linear}
.gate-hold span{font-size:12px}
.gate-hold:disabled{opacity:.5}
.sc-gate .gate-hold{margin-top:12px}
.gate button[data-action=gateStop]{background:#b92e40;color:white;font-weight:700;min-height:46px;border-radius:15px}

.pulse-rooms{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;min-width:0}
.pulse-rooms h3{grid-column:1/-1;margin-bottom:0}
.pulse-rooms .room-link{min-width:0;display:grid;grid-template-columns:1fr auto;gap:8px 4px;justify-items:start;text-align:left;border-radius:20px;padding:13px 14px;align-content:start}
.room-link>svg{opacity:.55;grid-area:1/2}
.room-link .room-symbol{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#ffffff16}
.room-link.lit .room-symbol{color:#ffdc91;background:#ffbc4924}
.room-link .room-copy{display:grid;gap:3px;grid-column:1/-1;min-width:0;overflow-wrap:anywhere}
.room-link .room-copy small{font-size:13px;opacity:.78;font-variant-numeric:tabular-nums}
.pulse-rooms .personal{grid-column:1/-1;grid-template-columns:auto 1fr auto;gap:12px;padding:15px}
.personal-room{grid-column:1/-1;border-radius:20px}
.personal-room .personal{width:100%;background:none;border:none;box-shadow:none}
.room-heat{display:flex;align-items:center;margin:0 12px;padding:5px 0;border-top:1px solid #ffffff24;gap:4px;font-size:15px}
.room-heat .heat-label{flex:1}
.room-heat .valve-opening{font-size:13px;font-variant-numeric:tabular-nums;margin-right:4px}
.room-heat .valve-opening i{font-size:16px}
@media(max-width:374px){.room-heat:has(.valve-opening)>svg{display:none}.room-heat{margin:0 6px;gap:2px}}
.room-heat>svg{color:#ffcb88}
.room-heat button{min-width:44px;height:44px;background:#ffffff14;border-radius:22px;font-size:22px}
.room-heat button:nth-of-type(2){font-size:16px;font-weight:600;min-width:72px;background:none}
.pulse-rooms>.personal,.pulse-rooms>.personal-room{grid-column:1/-1;background:linear-gradient(115deg,#49e1bc38,#ffffff10);border:1px solid #80f5d960}
.personal .room-symbol{width:44px;height:44px;background:#a6f5da;color:#114839}
.personal .room-copy{grid-column:2}
.personal .room-copy b{font-size:18px}
.personal>svg{grid-column:3;opacity:.85}
.room-link:active{transform:scale(.98)}
.attention-list{display:grid;gap:12px;min-width:0}.attention-list:empty{display:none}
.notice.red{background-color:#92163466;--signal:#ffaaa4}
.notice.yellow{background-color:#a669143a;--signal:#ffda80}
.notice:is(.red,.yellow) .badge{color:var(--signal);background:color-mix(in srgb,var(--signal) 20%,transparent)}
.notice .row span small,.notice .row span b{white-space:normal;overflow-wrap:anywhere;display:block}
.notice .resolve{min-height:44px;background:#ffffff20;border-radius:22px;font-weight:600}
.notice .resolve:disabled{opacity:.5}
.notice{padding:14px 16px;display:grid;gap:11px}
.row{width:100%;text-align:left;gap:11px}
.row span:nth-child(2){flex:1;min-width:0}
.badge,.album,.play,.slide i{display:grid;place-items:center;width:42px;height:42px;border-radius:14px;flex-shrink:0}
.badge{color:#ffb6ab;background:#ff866957}
.slide{background:#08091c62;box-shadow:inset 0 1px 5px #0004;border-radius:30px;height:50px;position:relative;display:grid;place-items:center;touch-action:none;cursor:grab}
.slide span{font-size:14px;font-weight:550;opacity:.68;padding-left:34px}
.slide i{position:absolute;left:4px;top:4px;background:#eeeef6de;color:#d73d30;border-radius:50%;transition:transform .34s var(--ease)}
.slide:active i{transition:none}
.slide[aria-disabled=true]{opacity:.54}

.gate{position:relative;overflow:hidden;isolation:isolate;width:100%;text-align:left;border-radius:22px}
.gate.red{background:#9e1939b5;color:white}
.gate.yellow{background:#8c571777}
.gate-fill{position:absolute;inset:0 auto 0 0;background:#ffb12e55;z-index:-1;transition:width .1s ease-in-out}
.gate-fill.closing{right:0;left:auto}
.gate-head{display:flex;flex:1;min-width:0;text-align:left;justify-content:flex-start;gap:8px}
.glass.gate-preview{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;padding:18px;border-radius:26px;background:linear-gradient(130deg,#283b48,#172331);flex:none}
.gate-preview.red{border-color:#ff8177}.gate-preview.yellow{border-color:#ffca73}
.gate-preview .gate-head{width:100%;padding:0;text-align:left;justify-content:space-between}
.gate-preview .gate-head>span{min-width:0;white-space:normal}
.gate-preview .gate-head small:first-child{color:#ffcb78;font-weight:700;font-size:11px;letter-spacing:1.55px}
.gate-preview .gate-head b{font-size:22px;letter-spacing:-.6px;margin:6px 0}
.gate-preview .gate-head small:last-child{font-size:13px;font-variant-numeric:tabular-nums;color:#d5dbea;white-space:normal}
.gate-preview .gate-drawing{width:clamp(78px,25vw,98px);height:auto;flex:none}
.gate-panel{transform-origin:90px 31px;transition:transform .25s linear}
.gate-meter{height:6px;overflow:hidden;border-radius:6px;background:#0a101d9c}
.gate-meter div{background:#ffcb78;height:100%;transition:width .25s linear}
.gate-preview .gate-hold,.gate-preview button[data-action=gateStop]{min-height:54px;width:100%;font-size:16px}
.gate-preview button[data-action=gateStop]:before{content:"";width:13px;height:13px;background:currentColor;border-radius:2px;margin-right:8px}

.gate-head b,.gate-head small{display:block}
.gate .garage-icon{width:42px;height:42px;flex:none;border-radius:50%;background:#ffb13433;color:#ffca73;display:grid;place-items:center}
.garage-icon path{transition:transform .25s linear}
.gate .impulse-stop{min-height:44px}
.gate .impulse-stop:disabled{opacity:.55}
.pulse,.quick-gate{container-type:inline-size}
@media(max-width:440px){
}
.gate-soon{display:grid;gap:12px}
.gate-habit{background-color:#aa650f60;box-shadow:var(--edge),0 0 19px #ffb64a26;border-radius:30px;touch-action:pan-y}
.gate-habit>div:first-child{display:flex;align-items:center;gap:9px}
.gate-habit>div>small{margin-left:auto;font-size:12px;text-align:right}
.gate-habit>div b{font-size:19px;font-weight:700}
.gate-time{margin:8px 0 0}
.gate-time>div{height:30px;position:relative;margin:0 18px;background:#1a102733;border-radius:8px}
.gate-time em,.gate-time i,.gate-time u{position:absolute;top:3px;bottom:3px;background:#ffa91770;border-radius:4px}
.gate-time i,.gate-time u{width:3px;background:#ffcc71;transform:translateX(-50%)}
.gate-time u{top:-3px;bottom:-3px;background:white;box-shadow:0 0 7px white}
.gate-time footer{display:grid;grid-template-columns:repeat(7,1fr);gap:0;text-align:center;font-size:11px;margin-top:6px}
.gate-time footer span:nth-child(4){font-weight:700;color:#ffcf77}
.gate-log{max-height:160px;overflow:auto}
.gate-log summary{cursor:pointer;padding:8px}
.core small{text-align:center;max-width:90%}
.track{flex:1;min-width:0;text-align:left;background:none}
.mini{text-align:center;padding:12px;display:grid;gap:16px;justify-items:center}.mini input{width:100%;height:44px}
.room header button{font-size:26px}
.player,.auto{padding:12px 14px}
.album{background:linear-gradient(140deg,#957fff,#fa77b3);width:50px;height:50px;overflow:hidden}
.album img{width:100%;height:100%;object-fit:cover}
.play{background:#f8f6ff;color:#171423;border-radius:50%}
/* Use the same text hierarchy for all Pulse cards, including HAUS-OPS. */
.pulse b{font-size:16px;font-weight:600;line-height:1.25}
.pulse small,.pulse .more,.pulse .slide span,.pulse .ops-actions button,.pulse .resolve{font-size:14px;line-height:1.3}
.pulse small{font-weight:400}
.pulse .weather,.pulse .orb{font-size:14px;font-weight:600;font-variant-numeric:tabular-nums}
.pulse .row>span:not(.album,.badge),.pulse .routine .row>div{min-width:0}
.pulse .notice .row span b,.pulse .notice .row span small{white-space:normal;overflow-wrap:anywhere}
.pulse .slide span{padding-inline:48px 8px;text-align:center}
.auto{padding:14px 16px;gap:8px}
.more{display:flex;align-self:center;gap:2px;padding:4px 10px}
.stack{padding:21px 12px 4px;position:relative;overflow:hidden;width:min(100%,800px);flex-shrink:1}
.room{position:relative;height:100%;padding:16px 14px 6px;display:flex;flex-direction:column;gap:12px;border-radius:38px;touch-action:pan-y;container-type:inline-size}
.room header{padding:0 4px}
.room header small{font-size:13px}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-content:start}
.room .grid{min-height:0;overflow:hidden auto;flex:1;overscroll-behavior:none;padding:2px 3px 12px}
@container (min-width:510px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@container (min-width:695px){.grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
.tile{height:clamp(130px,18vh,162px);flex-direction:column;position:relative;align-items:flex-start;justify-content:flex-end;isolation:isolate;overflow:hidden;border-radius:28px;gap:2px;padding:15px;touch-action:pan-y;text-shadow:0 1px 5px #0003}
.tile:is(.light,.cover,.sonos-volume)[role=slider],.wheel{touch-action:none}
.tile.cover strong{font-size:clamp(16px,5.4cqw,22px)}
.tile span{font-size:14px;opacity:.87}
.tile>svg:not(.arc),.dot{position:absolute;top:16px;left:16px}
.tile.glass.tint{background:linear-gradient(145deg,color-mix(in srgb,var(--c) 59%,transparent),color-mix(in srgb,var(--c) 12%,transparent));box-shadow:var(--edge),0 0 17px color-mix(in srgb,var(--c) 25%,transparent)}
.dot{width:28px;height:28px;border:2px solid #fff7;border-radius:50%}
.active .dot{background:radial-gradient(circle at 44% 34%,white,color-mix(in srgb,var(--c) 42%,white));box-shadow:0 0 15px white,0 0 24px var(--c);border:none}
.liquid,.slats,.battery i{position:absolute;inset:0;z-index:-1;transform-origin:bottom;transform:scaleY(var(--level));background:linear-gradient(var(--c),color-mix(in srgb,var(--c) 66%,#44212b));opacity:.89}
.liquid:after{content:'';position:absolute;inset:-9px -12% auto;border-radius:50%;height:22px;background:#fff2b577;box-shadow:inset 0 9px #fff3ae50}
.slats{transform-origin:top;transform:scaleY(calc(1 - var(--level)));background:repeating-linear-gradient(#ffffff70 0 15px,#ffffff40 16px 19px);border-bottom:4px solid #fffc}
.climate{align-items:center}
.offline{background:repeating-linear-gradient(-45deg,#33334066 0 6px,#9993 7px 10px);opacity:.8}
.contact{color:#ffe7bd;font-size:14px}
footer{justify-content:space-between;gap:2px;font-size:12px;text-align:center}
footer button{padding:8px}
/* Keep the iPhone scroll range independent of live values and SVG intrinsic sizing. */
.energy{gap:12px;overflow-anchor:none;font-variant-numeric:tabular-nums;-webkit-text-size-adjust:100%}
.energy>header>div{flex:1}
.energy>header>div small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.energy .day{grid-template-columns:minmax(0,1fr);grid-template-rows:auto 50px 36px}
.energy .day>svg{width:100%;height:36px}
.energy .metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
.energy .metrics strong{font-size:clamp(18px,5.5vw,24px)}
.energy .metrics small{font-size:clamp(10px,2.85vw,12px)}
.energy .day>small{grid-row:2/4;align-self:center;text-align:center}
.energy .flow{overflow:clip}
.energy .node{white-space:nowrap}
.energy .pv-card{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto 32px 18px 88px 20px 19px 19px}
.energy .pv-card>svg{height:83px}
.energy .pv-card>.pv-missing{grid-row:6/10;align-self:center;text-align:center}
.energy .pv-card>small{align-self:center}
.energy:has([data-forecast]) .tip{height:56px;flex-wrap:nowrap;padding:6px 12px}
.energy:has([data-forecast]) .tip b{min-width:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.energy [data-forecast]{min-width:0;contain:layout style}
.energy .pv-card{backdrop-filter:none;-webkit-backdrop-filter:none}
.pv-card{padding:16px 12px;display:grid;gap:7px;min-width:0;font-variant-numeric:tabular-nums}
.pv-card header,.pv-axis{display:flex;align-items:center;justify-content:space-between}
.pv-card header{font-size:16px}
.pv-card strong{font-size:26px;color:var(--light)}
.pv-card svg{width:100%;fill:var(--light);margin-top:5px;border-bottom:1px solid #fff3}
.pv-axis{font-size:11px;opacity:.72;margin-bottom:5px}
.pv-week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border-bottom:1px solid #fff2;padding:4px 0 14px;margin-bottom:7px}
.pv-week button{flex-direction:column;border-radius:12px;padding:8px 0;font-size:clamp(10px,2.9vw,12px);letter-spacing:-.3px}
.pv-week b{font-size:12px}
.pv-week button[aria-pressed=true]{color:var(--light);background:#ffcf6520;box-shadow:inset 0 0 0 1px #ffcf6566}
.pv-week span{display:flex;align-items:flex-end;width:42%;height:68px;border-radius:6px;background:#ffffff0d}
.pv-week i{width:100%;border-radius:6px;background:linear-gradient(#ffe69b,#ff994c)}
.energy .node[data-action^="energyDays:"]{padding:0;cursor:pointer}
.energy-week{font-variant-numeric:tabular-nums}
.energy-week .ew-summary{display:flex;gap:8px;margin-bottom:19px}
.ew-summary>div{flex:1;min-width:0;padding:13px 10px;border:1px solid #ffffff26;border-radius:20px;background:linear-gradient(140deg,color-mix(in srgb,var(--ink) 15%,transparent),#fff1)}
.ew-summary b,.ew-value b{color:var(--ink);font-size:14px}
.ew-summary strong{display:block;font-size:clamp(21px,6.2vw,27px);margin:5px 0}
.ew-summary em{font-size:13px;font-style:normal;font-weight:500}
.energy-week .ew-summary small{font-size:12px}
.ew-heading,.ew-day{display:flex;align-items:center;justify-content:space-between;gap:9px}
.ew-heading{color:#fffc;font-size:13px;margin:0 0 7px}
.ew-day{padding:10px 0;border-top:1px solid #ffffff1a;font-size:14px;min-height:43px}
.ew-day>div:first-child{width:85px}
.ew-day>div:last-child{flex:1;display:grid;gap:4px}
.ew-value{display:grid;grid-template-columns:1fr 62px;align-items:center;text-align:right}
.ew-value span{display:block;background:#ffffff14;border-radius:8px;height:7px}
.ew-value span span{background:var(--ink)}
.flow{position:relative;height:clamp(306px,45vh,420px)}
.flow>svg{position:absolute;width:100%;height:100%;fill:none;stroke-width:3;stroke-linecap:round;stroke-dasharray:1 12}
.flow path{animation:flow linear infinite}
@keyframes flow{to{stroke-dashoffset:-26}}
.node{position:absolute;transform:translate(-50%,-50%);left:50%;top:57%;width:36%;aspect-ratio:1;overflow:hidden;gap:2px;background-color:#122c42aa}
.node small{font-size:12px}
.node strong{font-size:clamp(19px,5.7vw,25px)}
.sun{top:17%;width:31%;background-color:#63542199}
.glow{box-shadow:var(--edge),0 0 38px #ffce5755}
.battery,.net{width:29%}
.battery{left:15%;background-color:#07518588}
.battery i{background:linear-gradient(#59cca9,#168fb8)}
.net{left:85%}
.net strong,.battery strong{font-size:clamp(17px,5.2vw,21px)}
.node.car{top:89%;width:auto;min-width:32%;aspect-ratio:auto;padding:13px;border-radius:23px;background-color:#0064be80}
.day{padding:14px 16px;display:grid;gap:9px}
.day button{font-size:14px;color:#ffffffbb}
.metrics{display:flex;justify-content:space-between;gap:3px}
.metrics small{font-size:12px}
.metrics strong{font-size:clamp(21px,6.4vw,25px)}
.m0{color:var(--light)}.m2{color:#d2baff}.m3{color:var(--power)}
.tip{font-size:14px;padding:14px 7px;flex-wrap:wrap}
.tip b{font-size:14px}
.plan{gap:20px}
.plan svg{width:100%;max-height:55vh}
.plan g{fill:#fff2;stroke:#fff6;stroke-width:1.5;cursor:pointer}
.plan text{text-anchor:middle;stroke:none;fill:white;font-weight:600}
.plan tspan{opacity:.72;font-size:.86em}
.plan .lit{fill:#ffc45477;filter:drop-shadow(0 0 9px #ffb84c80)}
.plan .danger{fill:#ed4646b0;animation:alert 1.3s infinite alternate}
@keyframes alert{to{opacity:.54}}
dialog.glass{overflow-y:auto;padding:20px;max-height:80%;width:min(92%,440px);background-color:#17182ec9;color:white}
dialog::backdrop{background:#09091477}
dialog h2{font-size:24px}
.detail-body{margin-top:20px;text-align:center}
.detail-body h3,.detail-body p{margin:18px 0 10px}
.chip{padding:12px 16px;border-radius:28px;background:#ffffff23;margin:4px;font-size:15px}
.wheel{display:block;margin:10px auto;width:216px;height:216px;border-radius:50%;background:radial-gradient(white,transparent 71%),conic-gradient(red,yellow,lime,cyan,blue,magenta,red)}
label{display:block;font-size:14px;margin:12px}
input[type=range]{display:block;width:100%;accent-color:var(--heat);margin-top:12px}
.year{text-align:left;padding:15px 0}
.metric{font-size:14px;margin:12px 0}
.metric b{float:right;font-size:14px}
.metric i{display:block;height:8px;border-radius:9px;margin-top:6px;background:currentColor;transform-origin:left}
.fast .glass,.fast .glass.tint{backdrop-filter:none;-webkit-backdrop-filter:none;background:linear-gradient(145deg,color-mix(in srgb,var(--c,#8795c9) 50%,#202039),#212237)}
.fast .tile:not(.active){background:#37364a}
.paused *,.paused *:before,.paused *:after{animation-play-state:paused!important}
@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}
@media(prefers-reduced-transparency:reduce){.app .glass,.app .glass.tint{backdrop-filter:none;-webkit-backdrop-filter:none;background:linear-gradient(145deg,color-mix(in srgb,var(--c,#66709b) 55%,#202039),#212237)}}
@media(max-height:760px){.page{gap:9px}.orbit{padding-block:7px;row-gap:12px}.room{gap:8px}.tile{height:129px}.auto,.player,.notice{padding:10px 13px}.flow{height:310px}}
@media(max-width:375px){.page{padding-inline:11px}.room{padding-inline:11px}.tile{padding:13px}.room header small{font-size:12px}.node small{font-size:11px}.stack{padding-inline:9px}.slide span{font-size:13px}}
.page.stack{padding-top:0;gap:10px}
.contacts{display:flex;gap:8px;overflow-x:auto;overscroll-behavior:none;flex:none}
.contacts,.contacts button{touch-action:pan-x}
.contacts button{flex:none;padding:0 16px;min-height:44px;border-radius:28px}
.stack .room{height:auto;flex:1;min-height:0;padding:12px;gap:8px}
.room h2{font-size:23px}.cell .dot,.cell .tile>svg{width:22px;height:22px;left:12px;top:12px}
.room header button,.expand-room{min-height:44px;min-width:44px;flex:none}
.expand-room{background:#ffffff17;border-radius:24px}
.room .grid{padding:6px;gap:10px}
.cell{position:relative;min-width:0}
.cell .tile{width:100%;height:100%;min-height:114px;padding:12px}
.cell,.grid>.climate{height:var(--size,146px);min-width:0}
.grid [hidden],.expand-room[hidden]{display:none}
.tile-more{position:absolute;right:0;top:0;width:44px;height:44px}
.tile.glass.gripped{transform:scale(1.04);z-index:2;box-shadow:var(--edge),0 0 22px var(--c),inset 0 0 16px #fff5}
.tile.climate{display:flex;padding:2px;gap:0;justify-content:center;align-items:center;background:linear-gradient(130deg,#d94e5755,#965ae15c)}
.climate button{min-width:44px;min-height:44px;gap:4px}
.climate div{display:flex;gap:8px}
.climate div button{background:#ffffff20;border-radius:50%;font-size:24px}
.dial{position:relative;display:grid;place-items:center;width:min(64vw,260px);aspect-ratio:1;margin:24px auto;border-radius:50%;background:conic-gradient(from 225deg,#ffbf70,#ff6977 75%,transparent 75%);touch-action:none}
.dial:before{content:'';position:absolute;inset:12px;background:#251f36;border-radius:50%}
.dial:after{content:'';position:absolute;inset:-3px;background:radial-gradient(circle at 50% 10px,white 9px,transparent 10px);transform:rotate(var(--angle))}
.dial strong{z-index:1;font-size:32px}
.undo{position:absolute;z-index:15;bottom:calc(78px + var(--bottom));left:50%;transform:translateX(-50%);background:#201c38f5;border:1px solid #fff5;padding:12px 16px;border-radius:30px;width:max-content;max-width:94%;min-height:44px;font-size:14px}
.app[data-page=raeume]>.undo{bottom:auto;top:calc(var(--top) + 66px);max-width:min(94%,400px)}
dialog .undo{position:sticky;bottom:0;left:0;transform:none;width:100%}
@media(max-height:500px){.stack .room{padding:4px 10px;gap:3px}.room h2{display:none}.room header{min-height:30px}.room header button{min-height:30px}.room .expand-room{min-height:32px}}

/* Keep the native overlay indicator outside the visible edge on touch screens. */
@media (pointer:coarse), (hover:none){
  .page:not(.stack,.energy){
    width:min(calc(100% + 12px),452px);margin-right:-12px;
    padding-right:28px;clip-path:inset(0 12px 0 0)
  }
  .room .grid,.gate-log{margin-right:-12px;clip-path:inset(0 12px 0 0)}
  .room .grid{padding-right:18px}
  .gate-log{padding-right:12px}
  .scenes aside{clip-path:inset(0 10px 0 0)}
}
@media (max-width:375px) and (pointer:coarse),(max-width:375px) and (hover:none){
  .page:not(.stack,.energy){padding-right:23px}
}

.tile.cover>svg{color:#fff;background:#11254285;padding:4px;width:34px;height:34px;top:10px;left:11px;border-radius:10px}
.tile.glass.cover:not(.offline){background:linear-gradient(145deg,#418baf91,#19356077)}
.room header{gap:0;justify-content:flex-start;flex:none}
.room header>div{flex:1;min-width:0}
.room header h2{font-size:clamp(20px,7cqw,30px)}
.room header button{width:44px;flex:none}
.room header [data-action=plan]{margin-left:auto;background:#ffffff16;border-radius:50%}
.page.plan{gap:6px;overflow:clip;display:flex}
.plan .floor{flex:1 1 0;min-height:0;display:flex;flex-direction:column;gap:6px}
.plan .floor svg{height:0;flex:1 1 0;min-height:0;max-height:none;width:100%}
.plan h1{font-size:clamp(21px,4vh,32px)}
.mini .row{gap:16px}
.mini .station{min-height:44px;background:#ffffff1a;border-radius:22px;padding:0 16px}
.mini .chip:active,.mini .play:active{transform:scale(.91)}
.track .album{display:grid;place-items:center;flex:none}
.track span:last-child{flex:1}
dialog.glass:has(.forecast){max-height:92dvh}
@media(max-height:740px){
dialog.glass:has(.forecast){padding:14px}
dialog.glass .forecast{margin-top:8px}
dialog.glass .forecast>div{padding-block:3px}
}
.mini .chip{display:grid;place-items:center;width:50px;height:50px;padding:0;border-radius:50%;margin:0}
.mini .play{width:60px;height:60px}
.mini label{width:100%;font-size:14px}
.forecast{margin-top:16px;font-variant-numeric:tabular-nums}
.forecast h3{margin:0 0 8px}
.forecast>div{display:grid;grid-template-columns: minmax(100px,1.3fr) 36px minmax(30px,1fr) 38px;align-items:center;gap:5px;border-top:1px solid #fff2;padding:6px 0;font-size:15px}
.forecast small{font-size:12px}
.forecast b,.forecast span+span{text-align:right;font-size:15px}
.forecast span+span{color:#b4dcff}
.forecast i{height:6px;border-radius:9px;position:relative;background:#fff2;overflow:hidden}
.forecast em{position:absolute;height:100%;min-width:2px;border-radius:inherit;background:linear-gradient(90deg,#78cdff,#ffe391)}
.mini label.volume{display:grid;grid-template-columns:1fr auto;align-items:center;text-align:left;font-size:17px;font-weight:600;color:white}
.mini .volume output{font-size:32px;font-weight:750;font-variant-numeric:tabular-nums;text-shadow:0 1px 5px #0008}
.mini .volume input{grid-column:1/-1;margin:0;accent-color:#70e7ff;touch-action:none}

.room header button.open-air{display:block;width:100%;text-align:left;font-size:13px;min-height:44px;margin:-10px 0 -12px}
.open-air small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:inherit}
dialog.glass:has(.air){width:min(96%,440px);max-height:94dvh;padding:14px;background:radial-gradient(ellipse at 2% 5%,#ab6426bb,transparent 58%),radial-gradient(ellipse at 100% 58%,#7d305caa,transparent 55%),radial-gradient(ellipse at 0% 98%,#453aa1cc,transparent 65%),#191424ee}
dialog:has(.air) h2{font-size:21px;white-space:normal;overflow-wrap:anywhere}
dialog:has(.air) h2 small{display:block;font-size:13px;font-weight:500;letter-spacing:0}
.air-chart .row:last-child span:nth-child(2){flex:none;text-align:right}
.air-chart .row:last-child span:not(.badge,.album) b{display:inline}
dialog:has(.air) .detail-body{margin-top:8px}
.air{display:grid;gap:12px;font-variant-numeric:tabular-nums}
.air small{font-size:12px;color:#fffd}
.air-hero{position:relative;padding:14px 0}
.air-hero>div{font-size:11px;letter-spacing:1.6px;font-weight:650}
.air-hero svg{width:234px;margin:6px auto 0}
.air-hero b{position:absolute;top:76px;left:0;right:0;font-size:36px;letter-spacing:-1px}
.air-hero span{font-size:16px;letter-spacing:0}
.air-hero strong{display:block;text-transform:capitalize;font-size:17px;letter-spacing:0}
.air-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
.air-metrics button{display:grid;justify-items:start;justify-content:stretch;gap:6px;text-align:left;padding:13px 8px;border-radius:20px;font-size:13px}
.air-metrics span:before{content:'';display:inline-block;width:7px;height:7px;background:var(--ink);border-radius:100%;margin-right:4px}
.air-metrics b{font-size:clamp(16px,5vw,21px);letter-spacing:-.7px;white-space:nowrap}
.air-metrics small{font-size:11px;overflow-wrap:anywhere}
.air-metrics [aria-pressed=true]{border-color:var(--ink);background:#ffffff24}
.air-chart{padding:10px 13px 14px;min-width:0}
.air-chart .row{gap:2px}
.air-chart .row>div{display:flex;background:#130b2544;border-radius:24px;padding:3px}
.air-chart button{font-size:13px;min-height:38px;border-radius:22px;padding:0 10px}
.air-chart button[aria-pressed=true]{background:#ffffff38}
.air-plot{width:100%;touch-action:pan-y;margin:7px 0}
.air-chart .row:last-child{border-top:1px solid #fff2;padding-top:10px;font-size:14px}
@media(max-height:760px){.air{gap:8px}.air-hero{padding:7px 0}.air-hero svg{width:180px}.air-hero b{top:52px;font-size:29px}.air-metrics button{padding:9px 6px}.air-plot{max-height:128px}}
@media(max-width:370px){.air-metrics span:before{display:none}.air-metrics button{font-size:12px;padding-inline:5px}.air-chart button{padding:0 7px}}

dialog.glass:has(.water-view){padding:14px;width:min(96%,440px);max-height:94dvh;background:radial-gradient(ellipse at 0 0,#206c91aa,transparent 70%),radial-gradient(ellipse at 100% 90%,#07696699,transparent 58%),#0e172bf5}
dialog:has(.water-view) .detail-body{margin-top:8px}
.water-view{display:grid;gap:10px;font-variant-numeric:tabular-nums;font-size:15px}
.water-view>strong{font-size:15px;color:#99edff}.water-view small,.water-cards span{font-size:12px;color:#fffd}
.water-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;text-align:left}
.water-view .glass{border-radius:20px;padding:12px;min-width:0}
.water-cards b{display:block;font-size:clamp(17px,5vw,22px);margin:5px 0;letter-spacing:-.6px}
.water-cards>div:first-child{background:linear-gradient(130deg,#17b4db80,#1882d044)}
.water-cards>div:nth-child(3) b{color:#8cf3e0}
.water-cards small{display:block;font-size:11px}
.water-graph svg{width:100%;margin-top:4px;fill:#fffd;font-size:11px}
.water-bars{display:flex;height:95px;margin:12px 0 5px}
.water-bars button{align-items:flex-end;flex:1}
.water-bars i{display:block;width:75%;border-radius:5px;background:linear-gradient(#7bddff,#358fdc)}
.water-bars .gap{background:repeating-linear-gradient(-45deg,#fff2 0 2px,transparent 2px 6px)}
.water-bars [aria-pressed=true] i{outline:2px solid white;outline-offset:1px}
.water-bars [aria-pressed=true] i:not(.gap){background:#79f2cc}
@media(max-height:740px){.water-view{gap:6px}.water-view .glass{padding:9px}.water-bars{height:64px}.water-graph svg{max-height:100px}}
`
