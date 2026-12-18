export default `
dialog.glass:has(.fleet){inset:auto 0 0;margin:0 auto;width:min(100%,480px);max-width:100%;height:min(91dvh,860px);max-height:100dvh;border-radius:34px 34px 0 0;padding:26px 0 0;overflow:hidden;background:radial-gradient(ellipse at 10% 0%,#26323f,transparent 58%),linear-gradient(150deg,#171b21,#14151a);animation:acRise .3s ease-out}
dialog:has(.fleet) .sheet-grip{width:100%}
dialog:has(.fleet) .sheet-grip:before{left:calc(50% - 20px)}
.fleet{--accent:#a9c7df;display:flex;flex-direction:column;touch-action:pan-y;gap:14px;font-size:14px;user-select:none;padding:3px 17px max(24px,env(safe-area-inset-bottom));height:100%;overflow:auto;overscroll-behavior:contain}
.fleet>*{flex-shrink:0}
.fleet>div:first-child{position:relative;padding-right:48px}
.fleet .fback{position:absolute;right:0;top:0;width:38px;height:38px;border-radius:50%;background:#fff1;font-size:25px}
.fmodel{display:block;width:100%;height:auto;object-fit:contain;pointer-events:none;-webkit-user-drag:none}
.fplan{height:158px}
.fplan .ftire{width:48%;display:flex;align-items:baseline;gap:5px;border-top:1px solid #fff2;padding:8px 0}
.ftire small{order:-1;margin-right:auto}
.fleet .flabel.bottom{bottom:0}

.fleet h1{font-size:30px;letter-spacing:-.9px;overflow-wrap:anywhere;margin:0}
.fleet small{display:block;color:#fffa;font-size:12px;line-height:1.45}
.fleet button{font-weight:550;font-size:inherit}
.fleet a,.fwarn{color:#ffb266}
.fgreen{color:#68df9e}
.fleet .fback{color:#fffb;min-height:32px}
.fr,.ftoggle,.fstep,.fsoc,.factions,.ftabs,.fchoose,.fclim,.fpresets{display:flex;align-items:center;justify-content:space-between;gap:8px}
.fleet .floc,.fchoose button{border-radius:24px;padding:10px 14px;background:#ffffff0d;white-space:nowrap}
.ftabs,.fmain,.fstep,.fpresets button{background:#ffffff10;border-radius:26px;border:1px solid #ffffff13}
.ftabs{padding:4px;gap:2px}
.ftabs button,.fmain,.fpresets button{flex:1;min-height:38px;border-radius:24px}
.fchoose{justify-content:start;overflow:auto}
.fleet button.active{background:color-mix(in srgb,var(--accent) 18%,#ffffff0d);box-shadow:inset 0 1px #fff3}
.fcontent,.fc,.fleet fieldset{display:flex;flex-direction:column;gap:14px;min-width:0}
.fleet fieldset:disabled{opacity:.7}
.fleet .fcontrols:disabled{opacity:1}
.fleet .fcontrols:disabled :is(.ftabs,button,[data-gesture]),.fleet .floc:disabled{filter:grayscale(1);opacity:.46;pointer-events:none}
.fleet .fcontrols:disabled .ftabs button,.fleet .fcontrols:disabled button[data-gesture]{opacity:1}
.fleet .fcontrols:disabled .factions button[data-gesture]{opacity:.46}
.fleet fieldset{border:0;padding:0;margin:0}
.fc{padding:16px;border-radius:24px;background:linear-gradient(145deg,#ffffff10,#ffffff07);border:1px solid #ffffff14}
.fc:empty,.factions:empty{display:none}
.fc strong{font-size:34px;letter-spacing:-1.6px}
.fsoc strong{font-size:clamp(34px,11vw,49px)}
.fsoc em{font-size:20px;font-style:normal}
.fend{text-align:right;font-size:13px}
.fbar{position:relative;overflow:hidden;height:40px;border-radius:12px;background:#ffffff14;touch-action:none}
.fbar:before,.fbar:after,.fbar i{position:absolute;content:'';inset:0 auto 0 0;width:var(--soc);background:linear-gradient(100deg,#299362,#58d99b)}
.fbar:after{left:var(--soc);width:max(0%,calc(var(--goal) - var(--soc)));background:repeating-linear-gradient(-45deg,#54cd942e 0 6px,transparent 6px 12px)}
.fbar i{left:clamp(0%,var(--goal),100% - 4px);width:4px;background:white;box-shadow:0 0 5px #111}
.fleet .goal{white-space:nowrap;font-size:12px}
.fmain,.fstep{min-height:44px}
.fstep{gap:0}
.fstep button{width:38px;height:42px;font-size:21px}
.fstep b{white-space:nowrap}
.ftoggle{width:100%;min-height:50px;border-bottom:1px solid #ffffff14;padding:4px}
.fs{background:#ffffff21;border-radius:30px;width:46px;padding:3px;flex-shrink:0}
.fs:before{content:'';display:block;background:white;width:22px;height:22px;border-radius:50%}
.fs.active{background:#36b979}.fs.active:before{margin-left:auto}
.ftemp{text-align:center}.ftemp .fstep{font-size:22px;background:none;border:none}
.fclim{align-items:start;gap:14px}
.fclim>div:last-child{flex:1;min-width:0}
.cabin{display:grid;width:min(49%,170px);height:248px;grid-template-columns:repeat(6,1fr);grid-template-rows:24px 1fr 1fr 22px;gap:5px;padding:12px 9px;border-radius:60px 60px 42px 42px;border:1px solid #fff3;background:#fff1;text-align:center;align-items:center}
.cabin small{grid-column:1/7;font-size:10px;letter-spacing:1px}
.cabin small:last-child{grid-row:4;letter-spacing:0}
.fleet .seat{border:1px solid #fff2;border-radius:14px;background:#fff1;height:72px;font-size:10px;flex-direction:column}
.seat span{display:flex;gap:3px}.seat i{width:4px;height:14px;background:#fff3;border-radius:5px}
.seat i.hot{background:#ffb472;box-shadow:0 0 9px #ff8e31}
.fleet .warm{background:#ee78342b;border-color:#ffae72}
.s0{grid-area:2/1/3/4}.s1{grid-area:2/4/3/7}.s2{grid-area:3/1/4/3}.s3{grid-area:3/3/4/5}.s4{grid-area:3/5/4/7}
.fpresets{flex-wrap:wrap;margin:15px 0;font-size:12px;gap:4px}.fpresets small{width:100%}.fpresets button{padding:0 5px}
.fplan{position:relative;text-align:center;font-size:12px}

.flabel,.ftire{position:absolute;top:5px;left:0;text-align:left}
.flabel span{display:block;line-height:1.6}
.flabel.right,.ftire.right{left:auto;right:0;text-align:right}
.flabel.bottom{top:auto;bottom:4px}
.ftire b{font-size:17px}
.flock{position:relative;touch-action:none;border-radius:40px;border:1px solid #ffbc6277;background:#f693251c;height:54px;display:grid;place-items:center;padding-left:28px}
.flock.secured{border-color:#5ceeab69;background:#4bdf9d16}
.flock i{position:absolute;left:4px;transform:translateX(var(--progress,0px));background:white;color:#1c272d;width:42px;height:42px;border-radius:50%;display:grid;place-items:center}
.factions button{flex:1;position:relative;overflow:hidden;border-radius:17px;background:#fff1;flex-direction:column;height:66px;font-size:12px;-webkit-touch-callout:none}
.fleet .fwake{height:44px;position:relative;overflow:hidden;border:1px solid #fff2;background:#ffffff0e;border-radius:22px;gap:12px;touch-action:none;-webkit-touch-callout:none}
.fleet .fwake.holding:before{content:'';position:absolute;inset:0;background:#83c6ff40;transform-origin:left;animation:fcHold 1.2s linear both}
.factions button.holding:before{content:'';position:absolute;inset:0;background:#ffb05444;transform-origin:left;animation:fcHold 1s linear both}
@keyframes fcHold{from{transform:scaleX(0)}}
.orbit .orb.car-orb{grid-column:2;grid-row:2;justify-self:end;gap:2px;line-height:1.12}
.car-orb svg{color:#a6d9ff}
.car-orb.charging svg{color:#70edaf}
.car-orb small{font-size:10px;font-weight:500;opacity:.85}
.orbit:has(.car-orb):not(:has(.aq-orb)) .orb:nth-of-type(4){grid-column:2;grid-row:3;justify-self:end}
.orbit:has(.car-orb):not(:has(.aq-orb)) .orb:nth-of-type(3){grid-column:1;grid-row:3}
@media(max-width:365px){.fleet{font-size:12px}.fc{padding:11px}.fleet small{font-size:11px}.fstep button{width:32px}.fleet .seat{font-size:9px}.factions button{font-size:10px}.ftemp .fstep{font-size:18px}}

`
