// These props stay inside the moving body, including in the split SVG renderer.
const arm = d => `<path d="${d}" stroke="#2F9E86" stroke-width="7" fill="none"/>`
const waves = '<g class="soundWave" stroke="#ffe59a" stroke-width="2.6" fill="none"><path d="M111 59q5 4 3 10M115 54q9 7 6 17"/></g>'
// Anchor the text centre at the ear canal, inside both animated ear layers.
const chatter = [0,1,2,3].map(i =>
  `<text class="chatter ${i%2?'rightWord':'leftWord'}" x="99" y="75" text-anchor="middle" fill="${i%2?'#FFDF88':'#CFC1FF'}" font-family="system-ui,sans-serif" font-weight="800" font-size="12" style="animation-delay:-${i*.8}s">bla</text>`
).join('')

// Attach the pinna to the right wall. The inner fold moves with the outer rim.
const ear = `<g class="earEntrance" style="transform-box:view-box;transform-origin:93px 76px"><g class="listeningEar" style="transform-box:view-box;transform-origin:93px 76px">
  <g style="transform-box:view-box;transform-origin:0 0" transform="translate(93 76) scale(.66) translate(-92 -76)">
  <path d="M89 81C86 64 92 52 105 53C120 54 122 70 113 81C108 87 111 97 100 98C92 99 89 92 90 87Z" fill="#287e70" opacity=".38"/>
  <path d="M89 82C85 67 91 51 104 51C119 51 121 68 111 80C106 87 110 95 99 96C92 96 89 91 90 86" fill="#76e6c6" stroke="#288d79" stroke-width="2.6"/>
  <path d="M95 73C94 64 98 57 105 58C114 59 113 69 106 76C102 80 104 88 99 88C95 88 94 84 96 80Q100 76 95 73Z" fill="#ffb5ab"/>
  <path d="M95 72C94 63 99 56 106 58Q113 60 111 67M95 72Q104 72 102 79Q101 83 98 83" fill="none" stroke="#b65d66" stroke-width="2.7"/>
  <path d="M94 61Q97 55 103 55" stroke="#c1ffea" stroke-width="2.5" fill="none"/>
</g>${chatter}</g></g>`
export const listeningProps = {
  lauschen:ear+waves,
  radio:ear+waves,
  ansage:ear+'<g class="earHand" style="transform-box:view-box;transform-origin:94px 85px">'+
    arm('M94 85Q113 102 108 81')+'<path d="M108 85Q102 81 107 75Q114 77 112 83Z" fill="#60dbb8" stroke="#2f9e86" stroke-width="2"/></g>'+waves,
  meldung:ear+arm('M94 85Q97 107 69 98')+'<circle cx="68" cy="98" r="5" fill="#379e88"/>',
  buch:ear+'<g class="storyBook"><path d="M35 88Q46 85 60 92Q72 85 85 88V107Q72 104 60 110Q48 104 35 107Z" fill="#bd5367" stroke="#813850" stroke-width="2"/><path d="M37 89Q47 87 60 93Q73 87 83 89M60 93V107" stroke="#ffedc8" stroke-width="2" fill="none"/>'+arm('M25 86Q20 99 36 99M95 86Q100 99 84 99')+'</g>',
  reklame:ear+arm('M24 84Q20 101 69 96M96 84Q100 104 50 98'),
}
export const listeningStyle = `
@media(prefers-reduced-motion:no-preference){
  :host(:not([motion=off],[motion=blink])) .chatter{animation:wordLeft 3.2s ease-in-out infinite both}
  :host(:not([motion=off],[motion=blink])) .rightWord{animation-name:wordRight}
}
@keyframes wordLeft{
  0%{opacity:0;transform:translate(-68%,-41%) rotate(-18deg)}
  12%{opacity:1;transform:translate(-49%,-39%) rotate(-9deg)}
  33%{transform:translate(-24%,-44%) rotate(6deg)}
  54%{transform:translate(1%,-34%) rotate(18deg) scale(.96)}
  66%{opacity:1;transform:translate(5%,-17%) rotate(10deg) scale(.78)}
  78%,100%{opacity:0;transform:translate(0,0) scale(0)}
}
@keyframes wordRight{
  0%,20%{opacity:0;transform:translate(24%,9%) rotate(12deg)}
  35%{opacity:1;transform:translate(18%,0%) rotate(-6deg)}
  50%{transform:translate(14%,-9%) rotate(-14deg)}
  64%{opacity:1;transform:translate(8%,-5%) rotate(-6deg) scale(.8)}
  78%,100%{opacity:0;transform:translate(0,0) scale(0)}
}
:host([motion=off]) .chatter,:host([motion=blink]) .chatter{display:none}
@media(prefers-reduced-motion:reduce){.chatter{display:none}}
.earEntrance{animation:earOpen .38s ease-out both}
.listeningEar{animation:earWiggle 3.2s .38s ease-in-out infinite}
@keyframes earOpen{from{transform:scale(.3) rotate(-12deg);opacity:0}to{transform:none;opacity:1}}
@keyframes earWiggle{0%,62%,100%{transform:none}18%{transform:rotate(5deg) scale(1.05)}36%{transform:rotate(-4deg)}48%{transform:rotate(3deg)}}
.lauschen .body{animation:earTilt 4s ease-in-out infinite}
.radio .body{animation:radioNod 3.6s ease-in-out infinite}
.ansage .body{animation:perkUp 2.4s ease-in-out infinite}
.ansage .earHand{animation:cupEar 2.4s ease-in-out infinite}
.meldung .body{animation:consider 4s ease-in-out infinite}
.buch .body{animation:unwind 5s ease-in-out infinite}
.buch .storyBook{animation:pageLift 5s ease-in-out infinite}
.reklame .body{animation:impatient 3.6s ease-in-out infinite}
.reklame .pupils{animation:rollEyes 3.6s ease-in-out infinite}
:is(.meldung,.lauschen,.ansage) .pupils{animation:glance 4s ease-in-out infinite}
.soundWave{animation:listenWave 1.8s infinite}
@keyframes listenWave{0%,85%,100%{opacity:0;transform:scale(.8)}40%{opacity:.38;transform:translateX(1.6%) scale(1.04)}}
@keyframes earTilt{30%,53%{transform:rotate(7deg)}80%{transform:rotate(-2deg)}}
@keyframes radioNod{22%,46%{transform:scaleY(.946) rotate(2deg)}34%,58%{transform:scaleY(1.01)}}
@keyframes perkUp{14%,70%{transform:scaleY(1.04) rotate(4deg)}}
@keyframes cupEar{0%,100%{transform:rotate(58deg)}18%,76%{transform:rotate(-6deg)}}
@keyframes consider{40%,65%{transform:rotate(-5deg) scaleY(.97)}}
@keyframes unwind{50%{transform:rotate(-4deg) scaleY(.953)}}
@keyframes pageLift{50%{transform:translateY(-2%)}}
@keyframes impatient{45%,70%{transform:rotate(-4deg)}}
@keyframes glance{23%,61%{transform:translate(2.2%,-1.7%)}}
@keyframes rollEyes{15%{transform:translateX(-2.5%)}32%,50%{transform:translateY(-3%)}66%{transform:translateX(2.5%)}}
`
