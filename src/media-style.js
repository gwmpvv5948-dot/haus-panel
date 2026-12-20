export default `
.mp-flip{position:relative;perspective:900px;width:100%;height:clamp(218px,calc(86dvh - 510px),240px)}
.mp-front,.mp-back{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;transition:transform .46s ease-in-out,visibility 0s .23s}
.mp-flip [inert]{visibility:hidden}
.mp-front{transform:rotateY(0);width:100%;height:100%}
.mp .mp-front .mp-art{height:100%;width:auto;max-width:100%;box-shadow:0 12px 26px #0004}
.mp-back{transform:rotateY(180deg);background:linear-gradient(145deg,#ffffff1a,#ffffff06),#131324cc;border:1px solid #fff4;border-radius:24px;padding:4px 14px 10px;display:flex;flex-direction:column;overflow:hidden}
.turned .mp-front{transform:rotateY(-180deg)}
.turned .mp-back{transform:rotateY(0)}
.mp-back button{width:100%;min-height:44px;text-align:left;gap:10px}
.mp-back button span{width:22px;display:grid;place-items:center;opacity:.8}
.mp-back button b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mp-back>button{font-size:17px}
.mp-back>button span{font-size:27px}
.mp-back [role=status]{font-size:14px}
.mp-album-list{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y}
.mp-album-row{display:flex}
.mp-album-row button:first-child{min-width:0;flex:1}
.mp-album-row button:last-child{width:44px;justify-content:center;color:#87e8fa}
.mp-album-list button{border-top:1px solid #fff2;font-size:14px}
.mp-album-list button b{font-weight:500;white-space:normal;overflow-wrap:anywhere}
.mp-album-list [aria-current]{color:#87e8fa}

.ml-open,.ml-find,.ml-tabs button{border-radius:24px;background:#ffffff1a;border:1px solid #fff3;min-height:42px}
dialog.glass:has(.mp.library){height:calc(100dvh - max(8px,env(safe-area-inset-top)))}
.mp.library .mp-body{overflow:hidden;min-height:0;justify-content:start}
.mp .ml{display:flex;flex:1;flex-direction:column;min-height:0;gap:10px;text-align:left}
.ml-find,.ml-tabs,.ml-row,.ml-name{display:flex;align-items:center;gap:8px;flex:none}
.mp .ml.sp-setup{overflow-y:auto;text-align:center;align-items:center;padding:clamp(6px,2dvh,18px) 4px 24px;gap:13px;overscroll-behavior:contain}
.sp-setup>*{flex:none}
.sp-progress{display:flex;width:100%;margin:0 0 9px;padding:0;list-style:none}
.sp-progress li{position:relative;display:grid;justify-items:center;gap:7px;flex:1;font-size:12px;color:#ffffffaf}
.sp-progress li:not(:first-child)::before{content:'';position:absolute;top:15px;right:calc(50% + 20px);width:calc(100% - 40px);height:2px;background:#ffffff30}
.sp-progress li.done::before,.sp-progress li[aria-current]::before{background:#80e8b3}
.sp-progress span{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-size:14px;font-weight:650;background:#ffffff12;border:1px solid #fff3}
.sp-progress .done span{background:#80e8b3;color:#123629;border-color:transparent}
.sp-progress [aria-current] span{border-color:#80e8b3;box-shadow:0 0 0 4px #80e8b31e}
.sp-progress li[aria-current],.sp-progress .done{color:#a7f6ce}
.sp-progress svg{width:20px;height:20px}
@media(prefers-reduced-motion:no-preference){.sp-progress svg{animation:q-appear .3s ease-out}}
.sp-setup .sp-info{font-size:13px;line-height:1.4;color:#ffffffb8}
.mp .sp-setup a.sp-go:has(~.sp-go){background:#ffffff14;border:1px solid #ffffff36;color:white}
.mp .sp-setup button:not(.sp-go){min-height:44px;font-size:15px}
.sp-setup h3,.sp-setup p{margin:0}
.mp.library:has(.sp-setup)::before,.mp.library:has(.sp-setup)::after{opacity:.22}
.mp .ml.sp-setup h3{font-size:23px;letter-spacing:-.02em;text-transform:none;opacity:1}
.sp-key::placeholder{color:#ffffffae}
.sp-setup small{color:#92edc5;font-size:14px}
.sp-setup p[role=status]{font-size:16px;line-height:1.45;color:#ffffffdc;margin-bottom:8px}
.sp-setup p[role=alert]{color:#ffb5ab}
.sp-setup a{color:white;font-size:14px}
.sp-emblem{display:grid;place-items:center;width:66px;height:66px;background:#ffffff16;border:1px solid #fff3;border-radius:22px;color:#84edb2}
.mp .sp-setup .sp-go{display:flex;align-items:center;justify-content:center;text-decoration:none;background:#80e8b3;color:#0b3027;min-height:50px;width:100%;border-radius:24px;padding:8px 14px;font-size:16px;font-weight:650}
.sp-key{width:100%;border-radius:18px;border:1px solid #fff5;background:#0002;color:white;padding:14px;font-size:16px;outline:none}
.sp-key:focus{border-color:#80e8b3}
.ml-find{padding:0 14px}
.ml-find input{flex:1;min-width:0;background:none;border:none;color:white;font-size:16px}
.ml-find input[type=search]{appearance:none;-webkit-appearance:none;outline:none;box-shadow:none;-webkit-tap-highlight-color:transparent}
.keyboard-nav .ml-find:focus-within{border-color:#ffffffa8;background:#ffffff24}
.ml-find input::placeholder{color:#fffb}
.ml-find button,.ml-row button{min-height:44px}
.ml-tabs{overflow-x:auto;overscroll-behavior-x:contain}
.ml-tabs,.ml-tabs button{touch-action:pan-x pinch-zoom}
.ml-tabs [data-action="ml:category:liked"]{width:44px;padding:0}
.ml-tabs button{flex:none;padding:0 13px;font-size:14px}
.ml-tabs .current{background:white;color:#21182c}
.ml-list{flex:1;align-content:start;overflow-y:auto;overscroll-behavior:contain;min-height:0;padding-bottom:14px}
.ml-row{gap:0;border-bottom:1px solid #fff2;padding:6px 0}
.ml-row button:not(.ml-name,.ma-link){width:39px;font-size:23px}
.ml-name{flex:1;min-width:0;text-align:left;justify-content:start}
.ml-name span:last-child{min-width:0}
.ml-name b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:15px}
.ml-cover{display:grid;place-items:center;flex:none;border-radius:12px;width:46px;height:46px;overflow:hidden;background:#ffffff19}
.md-playing{position:relative}
.ml-row .md-playing i{position:absolute;inset:0;height:100%;margin:0;padding:11px 0;justify-content:center;background:#100e21a6}
.ml-cover img{width:100%;height:100%;object-fit:cover}
/* Keep queue confirmations available to VoiceOver without moving the list. */
.mp .mp-confirm{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;pointer-events:none}
.ml [role=status]:empty{display:none}
.mp .ml [role=status],.ml-list p{font-size:14px;color:#fffd}

.ml-bar,.ml-album{display:flex;align-items:center;gap:8px;flex:none}
.ml-bar .ml-tabs{flex:1;min-width:0}
.ml-scope,.ml-all{flex:none;padding:0 12px;min-height:42px;border-radius:22px;font-size:14px;background:#ffffff24}
.ml-all{background:#b3fad2;color:#123629;font-weight:650}
.ml-album b{flex:1;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.mp .md-start{flex:none;width:100%;min-height:44px;background:linear-gradient(105deg,#af90ff38,#59ead522);border:1px solid #fff3;border-radius:16px;font-size:15px;font-weight:650}
.md-context{font-size:14px;color:#fffc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:none}
.mp .md-info{font-size:15px;line-height:1.45;color:#fffd;margin:6px 0}
.md-modes{display:grid;gap:10px;overflow:auto}
.mp .md-modes button{display:grid;grid-template-columns:34px 1fr;gap:4px 8px;padding:14px;text-align:left;background:#ffffff10;border-radius:18px;border:1px solid #fff2}
.md-modes span{grid-row:span 2;font-size:23px}
.mp .md-modes small,.mp .md-feedback small{font-size:13px;color:#fffc;line-height:1.35;white-space:normal}
.md-modes.compact{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;flex:none}
.mp .md-modes.compact button{display:flex;flex-direction:column;text-align:center;padding:6px 1px;font-size:12px;gap:2px}
.md-modes.compact span{font-size:18px}
.mp .md-modes.compact b{font-size:13px}
.mp.library:has(.md-modes):before,.mp.library:has(.md-modes):after{opacity:.52}
.mp .md-modes [aria-pressed=true],.mp .md-feedback [aria-pressed=true]{background:#b3fad2;color:#123629}
.md-feedback{display:flex;align-items:center;gap:4px;padding-bottom:7px;border-bottom:1px solid #fff2}
.md-feedback small{flex:1;min-width:0;overflow-wrap:anywhere}
.mp .md-feedback button{width:44px;height:44px;border-radius:16px;background:#fff1;font-size:18px;flex:none}
.mp .md-heart[data-saved=false] svg{fill:none}
.mp .md-heart[data-saved=true]{color:#ff91ad;opacity:1;background:#ff789322}
.ml-row:has(+.md-feedback){border:0}
.ml:has(.md-info) .ml-list{display:none}
.ml-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 14px;padding:4px 2px 20px}
.mp .ma-heading{font-size:17px;font-weight:700;margin:14px 0 7px}
.mp .ma-heading:first-child{margin-top:0}
.mp .ml-grid .ml-row>small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mp .mp-body button.ma-link{display:inline;width:auto;min-height:0;padding:4px 0;background:none;color:inherit;font:inherit;text-decoration:underline;text-underline-offset:3px;text-decoration-color:#ffffff60}
.ml-grid .ml-row{position:relative;display:block;padding:0;border:0;min-width:0}
.ml-grid .ml-name{width:100%;display:flex;flex-direction:column;align-items:stretch}
.ml-grid .ml-cover{height:auto;aspect-ratio:1;width:100%;border-radius:18px;background:linear-gradient(145deg,#ffffff33,#ffffff10);box-shadow:0 5px 16px #0003}
.ml-grid .ml-cover img{aspect-ratio:1}
.ml-grid .ml-name b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;white-space:normal;overflow-wrap:anywhere;line-height:1.2}
.ml-grid .ml-row button:not(.ml-name,.ma-link){position:absolute;top:0;width:38px;height:38px;min-height:38px;border-radius:50%;background:#101122d9;border:1px solid #fff4}
.ml-grid .ml-row button[data-action^="ml:play"]{right:7px;top:7px;background:white;color:#21182c}
.ml-grid .ml-row button[data-action^="ml:add"]{left:7px;top:7px}
.ml-grid .ml-row button[data-action^="ml:next"]{right:7px;top:51px}
.ml-grid>p,.ml-grid>.chip{grid-column:1/-1}
dialog.glass:has(.mp){inset:auto 0 0;margin:0 auto;width:min(100%,480px);max-width:100%;height:min(86dvh,875px);max-height:100dvh;border-radius:38px 38px 0 0;padding:0;overflow:hidden;background:#171526fc;-webkit-backdrop-filter:blur(34px);backdrop-filter:blur(34px);animation:acRise .32s ease-out}
.mp-mini,.mp header,.mp-body>.mp-art{touch-action:pan-y}.mp{height:100%;display:flex;flex-direction:column;padding:23px 0 0;isolation:isolate;color:white;text-shadow:none}
.mp{--volume-fill:linear-gradient(115deg,#337da0,#49bada);--volume-track:#242437;--warm:#bb3f61;--cool:#691886;--glow:#442461;--base-mp:#281832;background:radial-gradient(ellipse at 18% 95%,var(--glow),transparent 56%),var(--base-mp)}
.mp.music{--warm:#b26831;--cool:#005b9c;--glow:#773451;--base-mp:#192236}
.mp.mix{--warm:#93435f;--cool:#1450ac;--glow:#51246a;--base-mp:#23243b}
.mp:before,.mp:after{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;transition:color .8s}
.mp:before{background:radial-gradient(ellipse 104% 62% at 17% 0%,currentColor 0%,transparent 99%);color:color-mix(in srgb,var(--warm) 85%,var(--a))}
.mp:after{background:radial-gradient(ellipse 83% 56% at 100% 58%,currentColor 3%,transparent 100%);color:color-mix(in srgb,var(--cool) 92%,var(--b))}
.mp.sampled:before{color:color-mix(in srgb,var(--a) 62%,#100c20)}
.mp.sampled:after{color:color-mix(in srgb,var(--b) 58%,#111128)}
.mp .mp-body>.mp-art:has(img),.mp-mini .mp-art:has(img){background:none}
.mp.text-only .mp-body:not([data-key=mix]){justify-content:center;gap:clamp(16px,3.8dvh,34px)}
.mp.text-only .mp-body>div:first-child h2{font-size:27px;white-space:normal}
.mp.text-only .mp-body>div:first-child small:first-child{font-size:17px;margin-bottom:8px}
.mp.mix:after{background:radial-gradient(ellipse 98% 56% at 98% 49%,currentColor 4%,transparent 100%)}
.mp .mp-body>.mp-art{font-size:29px;font-weight:650;letter-spacing:-.05em;box-shadow:inset 0 1px 1px #fffa,0 17px 32px #08031f55}
.mp .mp-fav .mp-art{background:linear-gradient(140deg,var(--a),var(--b));text-shadow:0 1px 4px #0005}
.mp header small,.mp .mp-track small,.mp .mp-body>small{font-weight:400;color:#ffffffd9}
.mp .glass,.mp .mp-foot button,.mp .mp-tones>*,.mp .mp-group{background:linear-gradient(140deg,#ffffff33,#ffffff18);border:1px solid #ffffff42;box-shadow:inset 0 1px 1px #ffffff55,0 5px 13px #0e021a30}
.mp .mp-body>.mp-foot{margin-top:0}
.mp.music .mp-body:has(.mp-fav){gap:8px}

.mp.music .mp-body:has(.mp-fav) .mp-controls .main{width:70px;height:70px}
.mp .mp-controls .glass{width:56px;height:56px}
.mp .mp-controls .main{width:84px;height:84px}
.mp .mp-faders .vertical{background:var(--volume-track);box-shadow:inset 0 1px 1px #fffa}
.mp .mp-faders .vertical:before{box-shadow:0 -4px 14px #61cbf64d}
.mp .mp-vol:not(.vertical):before{box-shadow:4px 0 14px #63c8f34d}
.mp header{display:flex;gap:8px;align-items:center;margin:0;padding:0 20px 10px}
.mp header div{flex:1;min-width:0}
.mp header button,.mp-controls button,.mp>button{width:42px;height:42px;border-radius:50%;font-size:30px}
.mp h2,.mp small,.mp-mini b,.mp-mini small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mp h2{font-size:22px}
.mp .mp-scroll,.mp-mini .mp-scroll{container-type:inline-size;white-space:nowrap;text-overflow:clip;overflow:hidden}
.mp-scroll>span{display:block;width:max-content;min-width:100%;white-space:nowrap}
@keyframes mp-pan{0%,15%{transform:translateX(0)}85%,100%{transform:translateX(min(0px,calc(100cqw - 100%)))}}
@supports (width:1cqw){
  @media(prefers-reduced-motion:no-preference){.mp-scroll>span{animation:mp-pan 9s ease-in-out infinite alternate}}
}
@media(prefers-reduced-motion:reduce){.mp .mp-scroll>span,.mp-mini .mp-scroll>span{width:auto;white-space:normal;overflow-wrap:anywhere}}
.mp header h2{font-size:24px}
.mp small{font-size:14px;color:#fffe;margin-top:3px}
.mp-body{display:flex;flex-direction:column;justify-content:space-between;text-align:center;gap:11px;overflow:auto;overscroll-behavior:contain;padding:2px 18px max(22px,env(safe-area-inset-bottom));flex:1}
.mp-body>*{flex:none}
.mp-art{position:relative;display:grid;place-items:center;overflow:hidden;margin:0 auto;aspect-ratio:1;width:min(180px,23dvh);border-radius:28px;box-shadow:inset 0 1px 1px #fffa,0 13px 25px #06001940;background:linear-gradient(145deg,#fff3,transparent 42%),linear-gradient(140deg,var(--a),var(--b));font-size:clamp(18px,7vw,29px);font-weight:680;letter-spacing:-.04em;text-shadow:0 1px 4px #0006;overflow-wrap:anywhere;padding:7px}
.mp-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.mp.music .mp-body>.mp-art,.mp.tv .mp-body>.mp-art{width:min(240px,30dvh,90%)}
.mp strong{display:inline-block;background:#e4385e;color:white;padding:2px 6px;border-radius:6px;letter-spacing:.08em;font-size:12px}
.mp-controls{display:flex;justify-content:space-evenly;align-items:center;gap:6px}
.mp-controls .glass,.mp-controls .on{width:56px;height:56px}
.mp-controls .on{color:#7de3ff;background:#15203490}
.mp-controls .one:after{content:'1';font-size:11px}
.mp .main,.mp-mini .main{width:84px;height:84px;border-radius:50%;background:#faf9ff;color:#141120;box-shadow:0 8px 18px #0003}
.mp-vol{margin:0;position:relative;isolation:isolate;display:flex;align-items:center;justify-content:space-between;height:62px;padding:0 20px;border-radius:24px;background:var(--volume-track);overflow:hidden;font-weight:600;box-shadow:inset 0 2px 4px #0003}
.mp-vol:before{content:'';position:absolute;inset:0 auto 0 0;width:var(--v);background:var(--volume-fill);z-index:-1}
.mp-vol span{display:flex;align-items:center;gap:10px}
.mp-vol output{font-size:22px}
.mp-vol input{position:absolute;inset:0;margin:0;width:100%;height:100%;opacity:0;cursor:pointer;touch-action:none}
.mp-vol:focus-within{outline:2px solid #fff}
.mp h3{text-align:left;font-size:12px;margin:2px 4px -7px;opacity:.85}
.mp-fold{display:flex;justify-content:space-between;padding:0 16px;min-height:44px;background:#ffffff16;border:1px solid #fff3;border-radius:22px;font-size:14px;font-weight:600}
.mp-fold[aria-expanded=true] svg{transform:rotate(180deg)}
.mp .mp-body[data-key=queue]{justify-content:flex-start;gap:3px}
.mp .q-check{width:24px;height:24px;fill:#78e7bb;animation:q-appear .32s ease-out}
.q-check path{fill:none;stroke:#122b29;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:20;animation:q-stroke .3s ease-out}
@keyframes q-appear{0%{transform:scale(.5);opacity:0}65%{transform:scale(1.13)}100%{transform:scale(1);opacity:1}}
@keyframes q-stroke{from{stroke-dashoffset:20}to{stroke-dashoffset:0}}
@media(prefers-reduced-motion:reduce){.mp .q-check,.q-check path{animation:none}.mp .q-swipe>*{transition:none}}
.q-swipe{position:relative;overflow:hidden;flex:none;border-radius:16px;touch-action:pan-y}
.q-swipe.revealed{--slide:-96px}
.q-swipe .mp-song,.q-swipe .q-remove{transform:translateX(var(--slide,0px));transition:transform .19s ease-out}
.q-swipe.sliding>*{transition:none}
.q-swipe .q-remove{position:absolute;left:100%;height:100%;width:100%;background:#c63449;font-weight:600;font-size:14px;justify-content:start;padding-left:13px;border-radius:14px}
.q-swipe:has(.q-remove:focus-visible){--slide:-96px}
.mp-song{display:flex;align-items:center;text-align:left;gap:12px;padding:10px;border-radius:16px}
.mp-song{gap:9px;margin:0;padding:7px 4px;flex:none}
.mp-song .q-title{flex:1;min-width:0}
.mp-song .q-title button{display:block;width:100%;text-align:left}
.mp-song .q-title b,.mp-song .q-title small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mp-song .q-title small{opacity:.73;font-size:13px;margin-top:3px}
.mp-song .q-arrows{display:flex;gap:2px;flex:none}
.mp-song .q-arrows button{width:44px;height:44px;min-height:44px;border-radius:14px;background:#ffffff14}
.mp-song .q-arrows button:disabled{opacity:.22}
.mp-song .queue-art,.ml-row .queue-art{width:42px;height:42px;border-radius:10px}
.ml-row[aria-current]{padding:7px;gap:8px}
.mp-song>div{min-width:0;overflow-wrap:anywhere}
.mp-song[aria-current],.ml-row[aria-current]{position:sticky;top:0;z-index:1;background:#35324a;border-radius:16px;box-shadow:inset 0 0 0 1px #fff3}
.mp .mp-body:has(.mp-fold){gap:8px;justify-content:space-evenly}
.mp.music .mp-body:has(.mp-fold)>.mp-art{width:clamp(128px,calc(86dvh - 510px),240px)}
.mp.music .mp-body:has(.mp-fav)>.mp-art{width:clamp(120px,calc(86dvh - 596px),240px)}
.mp-fav{display:flex;gap:15px;overflow:auto;padding:6px;scroll-snap-type:x proximity}
.mp-fav button{flex:none;width:84px;gap:8px;justify-content:flex-start;flex-direction:column;font-size:12px;scroll-snap-align:center;touch-action:pan-x}
.mp-fav .mp-art{padding:2px;width:68px;border-radius:20px;font-size:12px;letter-spacing:-.03em;box-shadow:inset 0 1px 1px #fff7,0 6px 12px #07021d55}
.mp-fav .mp-fav-title{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere;white-space:normal;text-align:center;width:100%;line-height:15px;height:30px}
.mp-fav .selected .mp-art{outline:2px solid white;outline-offset:3px}
.mp-foot,.mp-tones{display:flex;gap:8px;margin-top:auto}
.mp-foot button,.mp-group,.mp-tones>*{background:#ffffff20;border:1px solid #fff5;box-shadow:inset 0 1px 1px #fff3;border-radius:22px;font-size:13px;padding:7px;min-height:39px;flex:auto;font-weight:600;overflow-wrap:anywhere}
.mp-group{flex:none;font-weight:400;min-height:30px}
.mp-track:has(.md-heart){position:relative;padding-right:50px;min-height:44px}
.mp-track .md-heart{position:absolute;right:0;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;background:#fff1}
.mp-track{text-align:left;margin:0 5px}
.mp-track i,.mp-song i,.ml-row i{float:right;display:flex;gap:3px;height:24px;align-items:end;margin:6px}
:is(.mp-track,.mp-song,.ml-row) em{background:#ffd160;width:3px;border-radius:2px;height:80%;animation:beats .6s ease infinite alternate}
:is(.mp-track,.mp-song,.ml-row) em:nth-child(2){animation-delay:-.4s}:is(.mp-track,.mp-song,.ml-row) em:nth-child(3){animation-delay:-.2s}
@keyframes beats{to{height:22%}}
.mp-seek{display:grid;grid-template-columns:1fr 1fr;text-align:left}
.mp-seek small:last-child{text-align:right}
.mp-seek input{grid-column:span 2;width:100%;margin:0;accent-color:white;touch-action:none}
.mp-faders{display:flex;gap:7px;overflow:auto;flex:1;min-height:215px}
.mp-faders>div{display:flex;flex-direction:column;flex:1;min-width:58px}
.mp-faders>div:first-child{flex:1.05}.mp-faders{gap:5px}.mp-faders>div:has(.wide-name){flex-grow:1.14}
.mp-faders .vertical{height:auto;flex:1;align-items:start;justify-content:center;padding:13px 0;border:1px solid #fff5}
.mp-faders .vertical:before{inset:auto 0 0;height:var(--v);width:100%}
.mp-faders .vertical input{writing-mode:vertical-lr;direction:rtl;-webkit-appearance:slider-vertical}
.mp-faders button{flex-direction:column;color:#7fe5ff;font-size:12px;min-height:66px;touch-action:pan-x}
.mp .mp-faders b{font-size:clamp(10px,2.7vw,12px);font-weight:550;letter-spacing:-.045em;color:white;overflow-wrap:anywhere}
.mp h2{font-weight:650}
.mp-mini .mp-art{font-size:8px}
.mp .mp-body .mp-tones small{font-size:12px}
.mp .mp-faders .mp-vol output{font-size:17px}
.mp .mp-art{background:linear-gradient(155deg,#ffffff47,transparent 42%),linear-gradient(140deg,var(--a),var(--b));text-shadow:0 1px 3px #0003}
.mp .mp-body>.glass{margin:auto}
.mp .mp-body>.mp-controls{margin-inline:0}
.mp .mp-seek input{appearance:none;height:6px;border-radius:4px;background:linear-gradient(to right,#fff var(--pos),#fff3 var(--pos));margin-block:10px}
.mp-seek input::-webkit-slider-thumb{appearance:none;width:16px;height:16px;border-radius:50%;background:white}
.mp-seek input::-moz-range-thumb{width:16px;height:16px;border:0;border-radius:50%;background:white}
.mp-faders .mp-open{min-height:44px;background:#ffffff20;border-radius:16px;color:white}
.mp-faders>div:not(:has(.mp-open)){padding-bottom:44px}
.mp-tones{flex-wrap:wrap;margin:0}
.mp-tones>*{display:flex;flex-direction:column;align-items:start;padding:9px 13px;border-radius:18px}
.mp-tones b{font-size:18px}
.mp-tones>div{flex-direction:row;align-items:center;justify-content:space-between}
.mp-tones>div button{font-size:23px;min-width:30px}
.mp-body>small{white-space:normal;text-align:left;line-height:1.4;font-size:13px}
.mp-ring{position:relative;margin:auto;width:min(240px,65vw);aspect-ratio:1;border:8px solid #ffffff36;border-radius:50%;display:grid;place-items:center;font-size:26px}
.mp-ring button{position:absolute;width:52px;height:52px;border-radius:50%;background:#453355;box-shadow:inset 0 1px 3px #fff8;font-size:16px;transform:rotate(var(--angle)) translateY(max(-112px,-30vw)) rotate(calc(-1 * var(--angle)))}
.mp-alert:not(:empty),.mp-error{background:#a42036;padding:13px;border-radius:20px}
.mp-alert:not(:empty){position:absolute;bottom:40px;left:20px;right:20px;text-align:center}
.mp-mini{position:relative;background:linear-gradient(110deg,color-mix(in srgb,var(--a) 36%,#191731aa),#ffffff12)}
.mp-mini .mp-art{width:44px;font-size:8px;border-radius:13px;flex:none;padding:2px}
.mp-mini .main{width:42px;height:42px;flex:none}
.mp-mini .main svg{width:18px}
.mp-mini .track span:last-child{min-width:0}
.mp-dots{position:absolute;left:50%;bottom:5px;display:flex;gap:4px}
.mp-dots i{width:5px;height:5px;border-radius:50%;background:#fff5}
.mp-dots .active{background:white}
@media(prefers-reduced-motion:reduce){:is(.mp-track,.mp-song,.ml-row) em,dialog.glass:has(.mp){animation:none}.mp:before,.mp:after{transition:none}}
`
