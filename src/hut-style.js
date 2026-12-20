// Convert moving distances from the 140-unit viewBox to full-size layer percentages.
export const style = `
:host{display:block;position:relative;aspect-ratio:1;pointer-events:none}
:host([freeze]) *{animation-play-state:paused!important}
.pet-hearts{position:absolute;inset:0;pointer-events:none;z-index:3;filter:drop-shadow(0 1px 2px #72204688)}
:is(svg,.stage,.fallen):not(.tumble):has(~ .tumble),.tumble ~ :is(svg,.stage,.fallen){visibility:hidden!important}
.tumble{transform-origin:center;will-change:transform}
.fallen{position:absolute;inset:0}
.fallen [data-plane=sq]>ellipse{display:none}
.visit-window{inset:5% 7% 9%;border:3px solid #ffe4c3;border-radius:45% 45% 10% 10%;background:linear-gradient(#315480,#9dcbd9);overflow:hidden;box-shadow:inset 0 0 0 4px #624c50,0 4px 0 #b28368}
.visit-window::before,.visit-window::after{content:"";position:absolute;inset:0 auto 0 0;width:17%;background:repeating-linear-gradient(90deg,#ae505c,#fa9988 8px);clip-path:polygon(0 0,100% 0,35% 65%,85% 100%,0 100%)}
.visit-window::after{left:auto;right:0;transform:scaleX(-1)}
.fallen *{animation:none!important}
:is(svg,.stage):has(~ .fallen),.fallen ~ :is(svg,.stage),.fallen:not(.tumble):has(~ .fallen){visibility:hidden!important}
.stage,.layer{position:absolute;inset:0}
.stage svg *:not(.advent-wire .oc-blink){animation:none!important}
svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
svg *{transform-box:fill-box;transform-origin:center}
.dizzy .swirl,.dizzy .halo path{transform-box:view-box;transform-origin:0 0}
.outer,.body{transform-origin:center bottom}
.huepfen .body{animation:hop 2.2s ease-in-out infinite}
.huepfen.alive .layer.body{animation:hutBreath 3.6s ease-in-out infinite}
@keyframes hutBreath{50%{transform:scale(.992,1.018)}}
.huepfen .eyes,:host([motion=blink]) .eyes{animation:blink 4.4s infinite}
.puff,.zzz{animation:rise 3s ease-out infinite}
.puff+.puff,.zzz+.zzz{animation-delay:-1.5s}
@keyframes blink{90%,96%{transform:none}93%{transform:scaleY(.08)}}
@keyframes hop{20%{transform:scale(1.04,.95)}45%{transform:translateY(-6px) scale(.98,1.03)}70%{transform:none}}
@keyframes rise{0%,100%{opacity:0}18%{opacity:.8}100%{transform:translateY(-16px)}}

.subdued{display:none}
.low-mood .roof-tiles{
  --curl-left:translateY(-2px) rotate(-17deg);
  --curl-right:translateY(-1px) rotate(15deg);
  opacity:.54
}
:host([bad-hair]) .roof-tiles{
  --curl-left:translate(-1px,-3px) rotate(-35deg);
  --curl-right:translate(1px,-1px) rotate(29deg);
  opacity:.59
}
:host([bad-hair]) .curl-row>g:nth-child(3n+1){
  --curl-left:translate(1px,1px) rotate(23deg);
  --curl-right:translate(-1px,-4px) rotate(-44deg)
}
.wind-lock{transform-box:fill-box;transform-origin:center top}
.low-mood .subdued{display:inline}
.low-mood:not(.pfeifen,.kalt) .mouth,.low-mood.pfeifen .brows{display:none}
.low-mood [fill="#FF8FA8"]{opacity:.15}
.low-mood .eyes{transform:scaleY(.84)}
.pfeifen .lips{animation:whistle .8s ease-in-out infinite}
@keyframes whistle{0%,100%{transform:translateX(2px) scale(.9,.86)}32%,45%{transform:translateX(-3.5px) scale(1.12,1.02)}}
.pfeifen .body{animation:sway 1.6s infinite}
.pfeifen .pupils{animation:roll 3.2s infinite}
.note{animation:music 2.4s infinite both}
@keyframes sway{25%{transform:rotate(-3deg)}75%{transform:rotate(3deg)}}
@keyframes roll{0%,100%{transform:translateX(-1.6px)}50%{transform:translateX(0px)}}
@keyframes music{0%,100%{opacity:0}20%,55%{opacity:1}30%{transform:translate(-19px,-9px) rotate(-5deg)}100%{transform:translate(-32px,-35px) rotate(-15deg)}}
.rauchringe .body{animation:puff 3.2s infinite}
.ring{animation:ring 3.2s ease-out infinite both}
.ring+.ring{animation-delay:1.067s}
.ring+.ring+.ring{animation-delay:2.133s}
@keyframes ring{0%{opacity:0;transform:scale(.4)}12%{opacity:1}100%{opacity:0;transform:translateY(-28px) scale(1.9)}}
@keyframes puff{4%,37%,70%{transform:scale(1.04,.96)}12%,33%,45%,66%,78%{transform:none}}
.curl{transform-box:view-box;animation:curl 1.4s infinite;transform-origin:26px 80px;--turn:105deg}
.right{transform-origin:94px 80px;--turn:-105deg;animation-delay:-.7s}
.band{transform-origin:left 38%;animation:wave 1.4s infinite}
.biceps{animation:flexArm 1.4s infinite}
.right .biceps{animation-delay:-.7s}
@keyframes flexArm{0%,95%,100%{transform:scale(.62)}40%,55%{transform:scale(1.13)}}
.kraftsport .body{animation:lift 1.4s infinite}
@keyframes lift{20%,70%{transform:scale(1.03,.96)}50%{transform:none}}
@keyframes curl{40%,55%{transform:rotate(var(--turn))}95%{transform:none}}
@keyframes wave{50%{transform:rotate(14deg)}}
.tanzen .body{animation:dance 1s infinite}
.tanzen.studio-dance .body{animation:none!important}
.tanzen .note{animation-name:beat;animation-duration:1s}
@keyframes dance{0%,100%{transform:rotate(-5deg)}25%,75%{transform:translateY(-7px)}50%{transform:rotate(5deg)}}
@keyframes beat{0%,100%{opacity:0}50%{opacity:1;transform:translateY(-9px) rotate(15deg)}}

.umschauen .body{animation:look 4s infinite}
.umschauen .pupils{animation:scan 4s infinite;--dx:4px}
@keyframes scan{12%,37%{transform:translateX(calc(-1 * var(--dx)))}57%,82%{transform:translateX(var(--dx))}}
@keyframes look{12%,37%{transform:rotate(-4deg)}57%,82%{transform:rotate(4deg)}}
.zeigen .body{animation:point 3.6s infinite}
.zeigen .pupils{transform:translate(4px,-4px)}
.zeigen .badge{animation:pop 3.6s infinite}
@keyframes point{20%,41%,63%,80%{transform:rotate(7deg)}30%,52%{transform:translateY(-6px) rotate(7deg)}}
@keyframes pop{30%,52%{transform:scale(1.3)}41%,65%{transform:none}}
.lupe .glass,.lupe .pupils{animation:inspect 3s infinite;--dx:26px}
.lupe .pupils{--dx:3.5px}
@keyframes inspect{25%{transform:translateX(calc(-1 * var(--dx)))}75%{transform:translateX(var(--dx))}}

.angst .body{transform:scale(.94)}
.angst .outer{animation:shake .28s linear infinite}
.angst .pupils{animation:dart 1.6s steps(1) infinite}
.drop{animation:fall 1.4s infinite}
.drop+g .drop{animation-delay:-.7s}
@keyframes shake{25%{transform:translateX(-1.5px)}75%{transform:translateX(1.5px)}}
@keyframes dart{0%{transform:translateX(-3px)}26%{transform:translateX(3px)}53%{transform:translateY(-2px)}77%{transform:translateY(2px)}}
@keyframes fall{0%,100%{opacity:0}20%{opacity:1}100%{transform:translateY(12px)}}
.sirene .body{animation:alert .5s infinite}
.lamp{animation:flash .5s infinite}
.beams{animation:spin 1.2s linear infinite}
@keyframes alert{50%{transform:translateY(-3px)}}
@keyframes flash{50%{opacity:.25}}
@keyframes spin{to{transform:rotate(360deg)}}
.verstecken .body{animation:hide 2.4s infinite}
.verstecken .pupils{animation:scan 2.4s infinite;--dx:3px}
.rays{animation:flash .6s infinite}
@keyframes hide{0%,55%,100%{transform:scale(1.08,.84)}70%,77%{transform:none}}

.saegen .body{animation:snore 4s infinite}
.saegen .mouth{animation:yawn 4s infinite}
.saegen .roof{animation:rattle 4s infinite}
.rumble{animation:rumble 4s infinite}
.snoreZ{animation:snoreZ 4s linear infinite both}
@keyframes snore{0%,100%{transform:none}38%{transform:scale(.94,1.12) rotate(-3deg)}46%{transform:scale(.93,1.14) rotate(-3deg)}57%{transform:scale(1.13,.82) rotate(2deg)}72%{transform:scale(1.08,.88)}85%{transform:scale(.99,1.02)}}
@keyframes yawn{0%,100%{transform:scale(.42,.28)}36%,47%{transform:scale(1.12,1.08)}56%{transform:scale(.78,.65)}63%{transform:scale(1,.83)}74%,88%{transform:scale(.38,.25)}}
@keyframes rattle{44%,73%{transform:none}51%,61%{transform:translateY(-5px) rotate(4deg)}56%,66%{transform:translateY(-1px) rotate(-4deg)}}
@keyframes rumble{0%,45%,76%,100%{opacity:0;transform:scale(.8)}52%,64%{opacity:1;transform:scale(1.03)}58%{opacity:.55;transform:scale(.94)}}
@keyframes snoreZ{0%,32%{opacity:0;transform:scale(.45)}43%{opacity:1}63%{opacity:.95}76%,100%{opacity:0;transform:translate(-19px,-50px) rotate(-14deg) scale(1.38)}}
.schnarchen .body{animation:breathe 3s infinite}
.bubble{transform-origin:left bottom;animation:bubble 3s infinite}
@keyframes breathe{50%{transform:scale(1.02,.97)}}
@keyframes bubble{0%{transform:scale(.2)}58%{transform:scale(1)}60%{opacity:1;transform:scale(1.3)}62%,100%{opacity:0}}
.thought{animation:think 4s infinite both}
.thought+.thought{animation-delay:.35s}
.thought+.thought+.thought{animation-delay:.7s}
.sheep{animation:alert 1.3s infinite}
@keyframes think{0%,82%,100%{opacity:0;transform:scale(.6)}15%,68%{opacity:1;transform:none}}
.wegnicken .body{animation:nod 3.2s infinite}
.wegnicken .pupils{transform:translateY(3px)}
.wegnicken .lids{transform-origin:center top;animation:close 3.2s infinite}
@keyframes nod{65%{transform:translateY(2px) rotate(8deg)}76%{transform:translateY(-1px) rotate(-2deg)}}
@keyframes close{0%,100%{transform:scaleY(.55)}65%{transform:none}76%{transform:scaleY(.25)}}
.drool{transform-origin:center top;animation:drool 3.6s infinite}
@keyframes drool{0%{transform:scale(.3)}70%{transform:none;opacity:1}94%,100%{transform:translateY(9px);opacity:0}}

.chill{transform-origin:50% 100%;animation:mcchill 4s ease-in-out infinite}
@keyframes mcchill{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(-6deg) translateY(1px)}}
.shine{animation:mcshine 3s infinite}
@keyframes mcshine{0%,40%{opacity:0;transform:translateX(-4px)}55%{opacity:.85}70%,100%{opacity:0;transform:translateX(4px)}}
.spark,.twk{transform-origin:center;animation:mcspark 1.6s ease-in-out infinite}
@keyframes mcspark{0%,100%{transform:scale(.3);opacity:.3}50%{transform:scale(1);opacity:1}}
.sunr{transform-origin:center;animation:spin 8s linear infinite}
.shiver{animation:mcshiv .16s linear infinite}
@keyframes mcshiv{0%,100%{transform:translateX(-1px)}50%{transform:translateX(1px)}}
.snow{animation:mcsnow 3.2s linear infinite}
@keyframes mcsnow{0%{opacity:0;transform:translateY(0)}10%{opacity:.9}100%{opacity:0;transform:translate(6px,120px)}}
.smk2{transform-origin:center;animation:mcsmk 2.4s ease-out infinite}
@keyframes mcsmk{0%{opacity:0;transform:translate(0,0) scale(.6)}30%{opacity:.85}100%{opacity:0;transform:translate(6px,-18px) scale(1.7)}}
.scarf{animation:mcscarf 2s ease-in-out infinite}
@keyframes mcscarf{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}
.umb{animation:mcumb 4s ease-in-out infinite}
@keyframes mcumb{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
.rain{animation:mcrain 1s linear infinite}
@keyframes mcrain{0%{opacity:0;transform:translateY(-10px)}10%{opacity:.85}100%{opacity:0;transform:translateY(86px)}}
.boxdrop{animation:mcbox 4s ease-in infinite}
@keyframes mcbox{0%{opacity:0;transform:translateY(-90px)}8%{opacity:1}32%{transform:translateY(0)}38%{transform:translateY(-7px)}44%,92%{opacity:1;transform:translateY(0)}100%{opacity:0;transform:translateY(0)}}
.hopE{transform-origin:50% 100%;animation:mchop 4s ease-in-out infinite}
@keyframes mchop{0%,44%{transform:translateY(0)}52%{transform:translateY(-9px)}60%,100%{transform:translateY(0)}}
.cupl{animation:mccup 3s ease-in-out infinite}
@keyframes mccup{0%,100%{transform:rotate(0)}50%{transform:rotate(-14deg)}}
.steam{animation:mcstm 2.4s ease-out infinite}
@keyframes mcstm{0%{opacity:0;transform:translateY(0)}30%{opacity:.85}100%{opacity:0;transform:translateY(-10px)}}
.point{animation:mcpt .8s ease-in-out infinite}
@keyframes mcpt{0%,100%{transform:rotate(9deg)}50%{transform:rotate(-9deg)}}
.sash{animation:mcsash 1.2s ease-in-out infinite alternate}
@keyframes mcsash{0%{transform:scaleX(1)}100%{transform:scaleX(-.5)}}
.knock{animation:mckn 1.6s ease-in-out infinite}
@keyframes mckn{0%,30%,60%,100%{transform:scale(1)}15%,45%{transform:scale(1.35)}}
.tock{animation:mctk 1.6s steps(1) infinite}
@keyframes mctk{0%{opacity:0}15%{opacity:1}25%{opacity:0}45%{opacity:1}55%{opacity:0}}
.ripple{transform-origin:center;animation:mcrip 1.6s ease-out infinite}
@keyframes mcrip{0%,14%,44%{opacity:0;transform:scale(1)}16%,46%{opacity:.8;transform:scale(1)}40%,70%,100%{opacity:0;transform:scale(2.2)}}
.cone{animation:mccone 2.4s ease-in-out infinite alternate}
@keyframes mccone{0%{transform:rotate(-16deg)}100%{transform:rotate(16deg)}}
.torchp{animation:mctp 2.4s ease-in-out infinite alternate}
@keyframes mctp{0%{transform:translate(2.5px,-1px)}100%{transform:translate(4px,3.5px)}}
.icy{animation:mcicy 3s ease-in-out infinite alternate}
@keyframes mcicy{0%{transform:scaleY(.5)}100%{transform:scaleY(1)}}
.blk{animation:mcblk 3s ease-in-out infinite}
@keyframes mcblk{50%{transform:translateY(1.5px)}}
.capt{animation:mccap 3s ease-in-out infinite}
@keyframes mccap{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(5deg)}}
.shoot{animation:mcsh 4s ease-out infinite}
@keyframes mcsh{0%{opacity:0;transform:translate(0,0)}4%{opacity:1}30%{opacity:0;transform:translate(110px,40px)}100%{opacity:0;transform:translate(110px,40px)}}
.peek1{animation:mcpk 4s steps(1) infinite}
@keyframes mcpk{0%{opacity:0}8%{opacity:1}36%{opacity:0}}
.bigH{transform-origin:50% 100%;animation:mcbig .9s ease-in-out infinite}
@keyframes mcbig{0%,100%{transform:translateY(0) scale(1.03,.97)}45%{transform:translateY(-10px) scale(.97,1.04)}}
.waveL{animation:mcwl .45s ease-in-out infinite alternate}
@keyframes mcwl{0%{transform:rotate(-13deg)}100%{transform:rotate(13deg)}}
.waveR{animation:mcwrr .45s ease-in-out infinite alternate}
@keyframes mcwrr{0%{transform:rotate(13deg)}100%{transform:rotate(-13deg)}}
.hrt{animation:mcht 2s ease-out infinite}
@keyframes mcht{0%{opacity:0;transform:translateY(0)}20%{opacity:1}100%{opacity:0;transform:translateY(-24px)}}
.zz{animation:rise 3s ease-out infinite}
.twk{animation-duration:1.4s}
.kalt .mouth,.eis .mouth{animation:chatter .16s infinite}
@keyframes chatter{50%{transform:translateY(1px) scaleY(.72)}}
.lampe .pupils{animation:mctp 2.4s ease-in-out infinite alternate}
.lampe.stage,.stern.stage{clip-path:circle(51.42857% at center)}
.fenster .pupils{transform:translate(-4px,-2px)}
.paket .pupils{transform:translate(-3.5px,3px)}
.decke .body,.muetze .body,.stern .body{animation:breathe 3s infinite}
.starGaze{animation:trackStar 4s infinite}
@keyframes trackStar{0%,8%{transform:translateX(-1px)}30%,100%{transform:translateX(6px)}}
.layer{animation-fill-mode:both}
@media(prefers-reduced-motion:reduce){.shoot{transform:translate(48px,16px)}.snow,.rain{transform:translateY(38px)}.steam,.hrt,.smk2,.zz{opacity:.8}.tock,.ripple{opacity:.65}}

:host([motion=blink]) svg *:not(.eyes),:host([motion=off]) svg *{animation:none}
:host([motion=blink]) .puff+.puff,:host([motion=off]) .puff+.puff{opacity:0}
@media(prefers-reduced-motion:reduce){svg *{animation:none!important}.puff+.puff{opacity:0}}
`.replace(/^@keyframes .*?$|--dx:[\d.]+px/gm, (rule) =>
  rule.replace(/(-?[\d.]+)px/g, (_, n) => Number(n) / 1.4 + '%'),
)
