export default `
.ls .ls-row.ls-living{height:148px}
.ls-living .ls-devices{display:grid;grid-template-rows:repeat(2,60px);grid-auto-columns:53px;grid-auto-flow:column;row-gap:7px;align-items:center}
.ls .ls-room .ls-tv{display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px;width:94px;margin-top:12px;border-radius:16px;background:#ff746223;border:1px solid #ffab9977;color:#ffe1db;font-size:12px;font-weight:700}
.ls .ls-tv:disabled{opacity:.55}

.ls-floors,.ls-close,.ls-chip,.ls-row,.ls-tile,.ls-toggle,.ls-shade{background:linear-gradient(125deg,#ffffff24,#ffffff0c);border:1px solid #ffffff3d;box-shadow:inset 0 1px 0 #ffffff46,0 5px 16px #0e0b1c22;backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px)}
.ls-chip{display:inline-flex;align-items:center;justify-content:center;gap:6px;border-radius:30px;min-height:37px;padding:0 13px;font-size:13px;font-weight:590;white-space:nowrap}.ls-chip svg{width:16px}.ls-floors{display:flex;padding:4px;margin:18px 15px 12px;border-radius:22px;touch-action:pan-y}.ls-floors button{flex:1;font-size:13px;height:30px;border-radius:22px;font-weight:600;color:#fffc}.ls-floors .ls-active{color:white;background:#ffffff30;box-shadow:inset 0 1px #fffa}.ls-floors b{display:inline-block;background:#ffd17a;color:#40270c;padding:1px 6px;border-radius:14px;margin-left:5px;font-size:11px}
.ls-body{overflow:auto;flex:1;min-height:0;padding:0 13px 10px}.ls-row{display:flex;align-items:center;gap:5px;border-radius:24px;height:82px;padding-left:13px;margin-bottom:9px;overflow:hidden}.ls-warm{background:linear-gradient(108deg,#ffd27a35,transparent 63%),linear-gradient(145deg,#fff1,#fff0)}.ls-room{flex:0 0 100px}.ls-name{display:block;text-align:left;font-size:13.5px;font-weight:640;white-space:nowrap}.ls-name.ls-long{font-size:12px}.ls-name span{color:#fffb}.ls-room small{display:block;font-size:11px;color:#fffc;margin:4px 0}.ls-toggle{width:40px;height:22px;border-radius:30px;display:block;background:#08071588;padding:1px;box-shadow:inset 0 1px 3px #0003;border:none}.ls-toggle:before{content:'';display:block;border-radius:50%;width:20px;height:20px;background:white;box-shadow:0 1px 3px #0005}.ls-toggle.ls-on{background:#f6b93c}.ls-on.ls-toggle:before{margin-left:auto}
.ls-devices{flex:1;overflow-x:auto;display:flex;padding:9px 5px 8px 0;scroll-snap-type:x proximity}.ls-device{flex:0 0 53px;width:53px;scroll-snap-align:start;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:pan-x}.ls-device small{display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-size:10.5px;margin:5px 1px 0;color:#fffd}
.ls-orb,.ls-blind{display:grid;place-items:center;position:relative;width:40px;height:40px;border-radius:100%;margin:auto;border:1.5px solid #ffffff64;background:#fff1;isolation:isolate}.ls-orb svg{width:16px;opacity:.85}.ls-lit{border:0;background:radial-gradient(circle at 37% 31%,white,color-mix(in srgb,var(--c),white 30%) 30%,var(--c) 72%,color-mix(in srgb,var(--c),black 20%));box-shadow:0 0 19px color-mix(in srgb,var(--c) 48%,transparent)}.ls-ring:after{content:'';position:absolute;inset:-4px;border-radius:50%;background:conic-gradient(var(--c) var(--v),#ffffff22 0);mask:radial-gradient(closest-side,transparent 88%,black 90%);-webkit-mask:radial-gradient(closest-side,transparent 88%,black 90%)}.ls-blind{width:35px;border-radius:9px;background:#72a3de66;overflow:hidden;align-items:end;padding-bottom:2px;font-size:10px;font-weight:650;text-shadow:0 1px 3px #07122c}.ls-blind:before{content:'';position:absolute;inset:0 0 var(--v);background:repeating-linear-gradient(#192545 0 3px,#44547d 3px 5px);z-index:-1}
.ls-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.ls-tile{min-height:121px;border-radius:26px;display:flex;flex-direction:column;text-align:left;padding:15px;position:relative;overflow:hidden;isolation:isolate;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}.ls-tile:last-child:nth-child(odd){grid-column:span 2}.ls-tile .ls-orb{margin:0;width:29px;height:29px}.ls-tile b{margin-top:auto;font-size:25px;letter-spacing:-.8px}.ls-tile:before{content:'';position:absolute;inset:auto 0 0;height:var(--v);background:linear-gradient(color-mix(in srgb,var(--c) 76%,transparent),color-mix(in srgb,var(--c) 30%,transparent));z-index:-1}.ls-tile small{font-size:14px}.ls-shade{border-radius:24px;padding:14px;margin-top:10px}.ls-shade .ls-chip{padding:0 12px;min-height:34px}.ls-shade .ls-head div{flex:1}.ls-shade small{display:block}.ls-slider{position:relative;padding:13px;background:linear-gradient(90deg,#79abe665 var(--v),#09122844 0);border-radius:15px;margin-top:14px;font-size:13px}.ls-slider input{position:absolute;inset:0;width:100%;height:100%;opacity:0;margin:0}
.ls-dim{position:absolute;top:205px;width:84px;height:230px;border-radius:35px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;padding:15px 4px;box-shadow:inset 0 1px #fff6,0 18px 42px #05051277;background:linear-gradient(to top,var(--c),color-mix(in srgb,var(--c) 50%,#343043) var(--v),#232033 var(--v),#3b2e31);border:1px solid #ffffff52;z-index:7;touch-action:none;user-select:none}.ls-dim b{font-size:19px}.ls-dim small{font-weight:620;font-size:11px;text-shadow:0 1px 5px #0009}
dialog.glass:has(.ls){inset:auto 0 0;margin:0 auto;width:min(100%,480px);max-width:100%;height:min(88dvh,820px);max-height:100dvh;border-radius:38px 38px 0 0;padding:27px 0 0;overflow:hidden;animation:acRise .32s ease-out;background:radial-gradient(ellipse 96% 58% at 24% 20%,#855d29 0%,#57432f 35%,transparent 77%),radial-gradient(ellipse 90% 50% at 96% 59%,#403094,transparent 79%),radial-gradient(ellipse 90% 57% at 15% 96%,#184972,transparent 79%),#151521}
.ls{height:100%;display:flex;flex-direction:column;min-height:0}
.ls-top{padding:0 16px 14px;touch-action:pan-y}
.ls-back{font-size:14px;color:#fffd;padding:2px 0 10px}
.ls [data-all-off]{position:relative;overflow:hidden;isolation:isolate;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.ls [data-all-off] i{position:absolute;inset:0;background:#ffb76166;transform:scaleX(0);transform-origin:left;z-index:-1}
.ls [data-all-off] b{display:block;font-size:10px;font-weight:500;opacity:.85}
.ls-head{display:flex;align-items:center;gap:7px;justify-content:space-between}
.ls-head>div:first-child{flex:1;min-width:0}
.ls h2{outline:none;font-size:clamp(21px,6.6vw,29px);line-height:1.2;overflow-wrap:anywhere}
.ls-head small{font-size:12px;color:#fffd;display:block;margin-top:3px}
.ls-close{width:37px;height:37px;border-radius:50%;flex:none}
.ls-floors{margin:17px 0 0;overflow:auto}
.ls-floors button{min-width:64px}
.ls-body{padding-bottom:max(20px,env(safe-area-inset-bottom));overscroll-behavior:contain}
.ls-room{min-width:0}.ls-top .ls-chip{font-size:12px;padding:0 10px}
.ls-name{max-width:100%;overflow:hidden;text-overflow:ellipsis}
.ls-devices{min-width:0}
.ls-device{display:block;min-width:0}.ls-device small{letter-spacing:-.15px}
.ls-device small{width:100%;margin-inline:0}
.ls-blind{font-style:normal}
.ls-dense .ls-row{height:70px;margin-bottom:6px}
.ls-dim{pointer-events:none}
.ls-palette{position:absolute;left:50%;transform:translateX(-50%);background:#201c30ed;box-shadow:inset 0 1px #fff6,0 6px 25px #0005;border-radius:30px;padding:8px;display:flex;gap:8px;z-index:8}
.ls-palette button{border-radius:50%;width:32px;height:32px;box-shadow:inset 0 0 0 1px #fff6}
.ls-hint{margin:20px auto;text-align:center;font-size:12px;color:#fffc}
.ls h3{margin:20px 4px 10px}
.ls-tile{align-items:flex-start;gap:2px;touch-action:pan-y}
.ls-tile small{font-size:14px}
.ls-slider input{touch-action:none}
.ls-feedback{position:absolute;bottom:max(28px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);border-radius:24px;padding:13px 18px;font-size:14px;background:#191627f7;border:1px solid #fff5;width:max-content;max-width:92%;box-shadow:0 7px 22px #0005}
.ls button:disabled{opacity:.5}
.ls button:disabled i{border-style:dashed}
.ls-moving:before{animation:lsMove .55s linear infinite}
@keyframes lsMove{to{background-position:0 5px}}
@media(max-width:370px){.ls-head .ls-chip{padding-inline:9px}.ls-top{padding-inline:12px}.ls-head{gap:4px}.ls-room{flex-basis:94px}.ls-device{flex-basis:49px}.ls h2{outline:none;font-size:20px}}
@media(prefers-reduced-motion:reduce){dialog.glass:has(.ls),.ls-moving:before{animation:none}}

.ls-head:has([data-action="ls:edit"]) h2{font-size:clamp(17px,4.7vw,22px)}
.ls-head:has([data-action="ls:edit"]){gap:5px}
.le{padding:0 15px 10px;gap:10px}
.le-head,.le-line{display:flex;align-items:center;justify-content:space-between;gap:8px}
.le-head button,.le-reset{min-height:44px;font-size:15px;color:#ffdc95}
.le-head b{font-size:13px;color:#fffd}
.le .ls-floors{margin:0;flex:none}
.le .ls-floors button[aria-pressed=true]{background:#ffffff30;border-radius:22px}
.le .ls-body{padding:0 0 16px;overflow-anchor:none}
.le-item{position:relative;background:#ffffff10;border:1px solid #ffffff21;border-radius:18px;margin:6px 0}
.le-lift{z-index:2;background:#443a57;box-shadow:0 7px 24px #0006}
.le-line{padding:5px 5px 5px 10px;gap:4px}
.le-title{flex:1;min-width:0;display:block;text-align:left;padding:7px;min-height:48px}
.le-title b,.le-title small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.le-title small{margin-top:4px;font-size:12px}
.le-grip,.le-check{flex:0 0 44px;height:44px;color:#fff9}
.le-grip{touch-action:none;cursor:grab}
.le-check{position:relative;isolation:isolate;font-weight:bold}
.le-check:before{content:'';position:absolute;inset:10px;border:1px solid #fff6;border-radius:50%;z-index:-1}
.le-check[aria-checked=true]{color:#362614}
.le-check[aria-checked=true]:before{background:#ffcf77;border-color:#ffcf77}
.le-fields{display:grid;gap:10px;padding:2px 15px 16px}
.le-fields label{font-size:13px;color:#fffd;display:grid;gap:4px;min-width:0}
.le-fields input,.le-fields select{width:100%;min-width:0;border:1px solid #fff3;background:#17142a99;color:white;font:16px system-ui;border-radius:12px;padding:9px;min-height:44px;user-select:text;-webkit-user-select:text}
.le-reset{color:#ffb8ad;flex:none}
.le [role=status]{color:#ffdb91}
.le-types{display:flex;flex:none;padding:3px;background:#100e204d;border:1px solid #fff2;border-radius:22px}
.le-types button{flex:1;min-height:38px;border-radius:20px;font-size:15px}
.le-types button[aria-pressed=true]{background:#ffcf7729;color:#ffdc95;font-weight:650}
.le-add{flex:none;min-height:44px;background:#ffcf771a;color:#ffdc95;border:1px solid #ffcf7740;border-radius:16px;font-weight:600}
.le-fields.le-search{padding:0}
.le-choice{display:flex;width:100%;padding-right:16px;text-align:left}
.le-choice[aria-pressed=true]{background:#ffcf771a;border-color:#ffcf7780}
.le-choice>span:last-child{color:#ffdc95;font-size:21px}
.le-choice small{white-space:normal;overflow-wrap:anywhere}
.le-head button:disabled{opacity:.45}
`
