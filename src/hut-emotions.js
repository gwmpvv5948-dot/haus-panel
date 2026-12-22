// Alternate a full listening beat with a shuffled reaction. Keep the deck
// across short announcements and temporary interruptions by other scenes.
const reactions = ['think', 'shock', 'laugh', 'doubt', 'love', 'angry']
export function listeningDeck(random = Math.random) {
  let bag = [], last
  return () => {
    if (!bag.length) bag = [...reactions]
    const choices = bag.filter(item => item !== last)
    last = choices[Math.floor(random() * choices.length)]
    bag.splice(bag.indexOf(last), 1)
    return last
  }
}

const plane = (name, art) => `<g data-plane="${name}">${art}</g>`
const stroke = (path, width = 3.3) =>
  `<path d="${path}" stroke="#24203A" stroke-width="${width}" fill="none"/>`

// Separate planes let the compositor move both corners around the same point.
export function listeningFace(eyes) {
  return `<g fill="#FF8FA8" opacity=".8"><circle cx="34" cy="88" r="5"/><circle cx="86" cy="88" r="5"/></g>` +
    plane('hearEyes', eyes) +
    plane('hearLeft', stroke('M39 60Q47 55 54 60', 2.5)) +
    plane('hearRight', stroke('M66 59Q74 53 81 58', 2.5)) +
    plane('hearSmile', plane('hearL', stroke('M49 91Q54 94 60 94')) +
      plane('hearR', stroke('M60 94Q66 94 71 91'))) +
    plane('hearOh', '<ellipse cx="60" cy="94" rx="5.6" ry="6.8"/><ellipse cx="60" cy="98" rx="3.3" ry="2" fill="#ff859a"/>') +
    plane('hearRays', '<path stroke="#ffe199" stroke-width="2.7" d="M12 43l-7-7M9 53H0M21 36l-4-9"/>') +
    plane('hearGrin', stroke('M38 77Q47 64 56 77M64 77Q73 64 82 77', 4) +
      plane('hearHa', '<path d="M44 87H76Q73 102 60 102Q47 102 44 87"/><path d="M49 87H71Q69 91 60 91Q51 91 49 87" fill="white"/><path d="M51 99Q59 92 69 99Q60 105 51 99" fill="#ff859a"/>')) +
    plane('hearAngry',
      '<g fill="#ff655e" opacity=".8"><circle cx="34" cy="88" r="6"/><circle cx="86" cy="88" r="6"/></g>' +
      stroke('M36 58L55 67M65 67L84 58', 4) + stroke('M49 97Q60 87 71 97', 3.8) +
      '<path d="M92 25q0 6-6 6M98 25q0 6 6 6M86 37q6 0 6 6M104 37q-6 0-6 6" fill="none" stroke="#ff7168" stroke-width="3"/>') +
    plane('hearDoubt', stroke('M50 94Q58 91 69 92')) +
    plane('hearLove', '<g fill="#ff5883"><path d="M47 84C24 68 42 60 47 69C53 60 70 68 47 84"/><path d="M73 84C50 68 68 60 73 69C79 60 96 68 73 84"/></g>' + stroke('M49 91Q60 103 71 91', 3.4))
}

export const emotionStyle = `
/* The unsplit SVG is also used for static previews. */
[data-plane=hearAngry],[data-plane=hearOh],[data-plane=hearGrin],[data-plane=hearDoubt],[data-plane=hearLove],[data-plane=hearRays],
.hearAngry,.hearOh,.hearGrin,.hearDoubt,.hearLove,.hearRays{opacity:0}
.stage :is([data-plane=hearAngry],[data-plane=hearOh],[data-plane=hearGrin],[data-plane=hearDoubt],[data-plane=hearLove],[data-plane=hearRays]){opacity:1}
.stage .layer:is(.hearAngry,.hearOh,.hearGrin,.hearDoubt,.hearLove,.hearSmile,.hearEyes,.hearLeft,.hearRight){transition:opacity .12s,transform .2s}
.stage[data-listen] .layer.body{animation-duration:3.6s}
[data-listen] .hearBody{transform-origin:50% 83%}
[data-listen] .hearEyes{transform-origin:50% 60%;animation:hearBlink 3.6s infinite}
[data-listen] .hearLeft{transform-origin:41% 49%}
[data-listen] .hearRight{transform-origin:59% 49%}
[data-listen] :is(.hearL,.hearR,.hearSmile,.hearDoubt,.hearOh){transform-origin:50% 74.286%}
[data-listen] :is(.hearL,.hearR){animation:hearCurl 3.6s ease-in-out infinite}
[data-listen] .hearR{animation-direction:reverse}
[data-listen] .layer.hearGaze{animation:hearFollow 3.6s ease-in-out infinite}
[data-listen=think] .layer.hearGaze{animation-name:hearConsider}
[data-listen=think] .hearSmile{transform:translate(-1.43%,-.71%) scaleX(.78)}
[data-listen=think] .hearL{animation-name:hearPress}
:is([data-listen=think],[data-listen=doubt]) .hearLeft{transform:translateY(-2.86%) rotate(-13deg)}
:is([data-listen=think],[data-listen=doubt]) .hearBody{animation:hearTilt 3.6s ease-in-out}
:is([data-listen=shock],[data-listen=laugh],[data-listen=doubt],[data-listen=love]) .hearSmile,
:is([data-listen=laugh],[data-listen=love]) .hearEyes,[data-listen=laugh] :is(.hearLeft,.hearRight){opacity:0}
[data-listen=shock] .hearOh,[data-listen=laugh] .hearGrin,[data-listen=doubt] .hearDoubt,[data-listen=love] .hearLove{opacity:1}
[data-listen=shock] .hearBody{animation:hearStartle 3.6s ease-out}
[data-listen=shock] .hearEyes{animation:none;transform:scale(1.09)}
[data-listen=shock] .layer.hearGaze{animation:none;transform:translateX(.8%)}
[data-listen=shock] .hearGaze circle{transform:scale(.72)}
[data-listen=shock] :is(.hearLeft,.hearRight){transform:translateY(-4%)}
[data-listen=shock] .hearRays{animation:hearFlash 1.4s both}
[data-listen=shock] .hearOh{animation:hearGasp 3.6s both}
[data-listen=laugh] .hearBody{animation:hearChuck 1.2s ease-in-out 3}
[data-listen=laugh] .hearHa{transform-origin:50% 70%;animation:hearHa .6s ease-in-out 6}
[data-listen=doubt] .hearRight{transform:translateY(2%) rotate(15deg)}
[data-listen=doubt] .layer.hearGaze{animation-name:hearSide}
[data-listen=doubt] .hearDoubt{animation:hearSkew 3.6s}
[data-listen=love] .hearBody{animation:hearSway 1.8s ease-in-out 2}
[data-listen=love] .hearLove{transform-origin:50% 60%;animation:hearBeat 1.2s 3}
[data-listen=angry] :is(.hearLeft,.hearRight,.hearSmile){opacity:0}
[data-listen=angry] .hearAngry{opacity:1}
[data-listen=angry] .hearEyes{animation:none;transform:scaleY(.8)}
[data-listen=angry] .layer.hearGaze{animation:hearGlare 3.6s ease-in-out}
[data-listen=angry] .hearBody{animation:hearShake 3.6s ease-in-out}
@keyframes hearGlare{12%,40%{transform:translate(2.4%,-1%)}46%,72%{transform:translate(-1.6%,-1%)}}
@keyframes hearShake{
  8%,18%,28%{transform:translateX(-1.3%) rotate(-4deg)}
  13%,23%{transform:translateX(1.3%) rotate(4deg)}
  34%,72%{transform:scale(1.035,.96)}
}
@keyframes hearBlink{0%,82%,88%,100%{transform:none}85%{transform:scaleY(.065)}}
@keyframes hearFollow{14%,41%{transform:translate(2.85%,-.7%)}54%,75%{transform:translate(1.4%,.7%)}}
@keyframes hearCurl{28%,56%{transform:rotate(-12deg)}75%{transform:rotate(5deg)}}
@keyframes hearPress{20%,55%{transform:rotate(-26deg)}70%{transform:rotate(8deg)}}
@keyframes hearConsider{15%,41%{transform:translate(-2.1%,-2.1%)}51%,78%{transform:translate(1.4%,-2.85%)}}
@keyframes hearTilt{25%,72%{transform:rotate(-5deg)}}
@keyframes hearStartle{7%{transform:translateY(-4%) scale(.96,1.05)}15%{transform:scale(1.04,.96)}24%,60%{transform:translateY(-1.4%)}}
@keyframes hearFlash{0%{opacity:0;transform:scale(.7)}15%,63%{opacity:1;transform:none}100%{opacity:0;transform:scale(1.1)}}
@keyframes hearGasp{0%,100%{transform:scale(.5)}9%,39%{transform:scale(1.16)}72%{transform:scale(.85)}}
@keyframes hearChuck{17%,48%{transform:translateY(-2.8%) rotate(-2deg)}31%,63%{transform:scale(1.04,.94) rotate(2deg)}}
@keyframes hearHa{50%{transform:scale(1.08,.65)}}
@keyframes hearSide{14%,58%{transform:translateX(-2.85%)}66%,82%{transform:translateX(2.1%)}}
@keyframes hearSkew{45%,70%{transform:translateX(2.1%) rotate(-10deg)}}
@keyframes hearSway{25%{transform:rotate(4deg)}75%{transform:rotate(-4deg)}}
@keyframes hearBeat{10%,26%{transform:scale(1.16)}18%{transform:scale(.98)}}
`
