import config from './config.js'

const [orange, violet, teal] = config.palette.puls

export const splash = `<div class="splash" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
<div class="quick-gate" hidden></div>
<div class="welcome">
  <div class="house-mark" aria-hidden="true"><svg width="86" height="86" viewBox="0 0 180 180" fill="none" stroke="white" stroke-width="9.5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M39 89V75L90 32L141 75V89M39 120V139H141V120M26 105H72M108 105H154"/>
    <path stroke-width="6.4" stroke-linejoin="miter" d="M90 123L70 104C56 88 77 69 90 86C103 69 124 88 110 104Z"/>
  </svg></div>
  <div class="loading-line" aria-hidden="true"></div>
  <div role="status" aria-live="polite"><b>Hüttchen</b><small>verbinde …</small></div>
  <button hidden>Erneut versuchen</button>
</div>`

export const auroraStyle = `
.quick-gate:not([hidden]){position:absolute;z-index:18;top:max(14px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:min(410px,calc(100% - 28px));color:white}
.quick-gate .gate{background:linear-gradient(110deg,#725237,#392942);border:1px solid #ffffff59}
.quick-gate .gate-head{pointer-events:none}
.boot .toast{z-index:19;top:32%}
.splash,.welcome{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.splash{z-index:-1;background:var(--base);opacity:0;transition:opacity .4s}
.splash i{position:absolute;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,var(--color),transparent 68%)}
.splash i:first-child{--color:${orange}bf;width:108vmin;left:-30%;top:14%;--move:translate(41vw,14vh) scale(1.2);--time:7s}
.splash i:nth-child(2){--color:${violet}bf;width:118vmin;left:30%;top:31%;--move:translate(-44vw,-9vh) scale(.85);--time:8s}
.splash i:nth-child(3){--color:${teal}b3;width:113vmin;left:-15%;top:50%;--move:translate(38vw,-19vh) scale(1.15);--time:6s}
.splash i:nth-child(4){--color:${orange}80;width:92vmin;left:36%;top:7%;--move:translate(-31vw,24vh) scale(.9);--time:9s}
@keyframes auroraMove{to{transform:var(--move)}}
@keyframes auroraBeat{50%{transform:scale(.94)}}
@keyframes auroraLine{from{transform:translateX(-40px)}to{transform:translateX(120px)}}
.app:is([data-page=puls],[data-page=raeume],[data-page=energie]):not(.boot) .splash{opacity:.82;transition:opacity .55s}
.app:is([data-page=puls],[data-page=raeume],[data-page=energie]):not(.boot) .splash i{animation:auroraMove calc(var(--time) * 1.65) ease-in-out infinite alternate}
.app:is([data-page=puls],[data-page=raeume],[data-page=energie]) .sky i{animation-play-state:paused}
${['raeume', 'energie'].map(page => {
  const [first, second, third] = config.palette[page]
  const layer = '.app[data-page=' + page + ']:not(.boot) .splash i'
  return `
${layer}:first-child{--color:${first}bf}
${layer}:nth-child(2){--color:${second}bf}
${layer}:nth-child(3){--color:${third}b3}
${layer}:nth-child(4){--color:${first}80}`
}).join('')}
.boot .splash{opacity:1;transition:none}
.boot.quiet:not(.failed) .splash{opacity:.35}
.boot.quiet:not(.failed) .splash i{animation:none;will-change:auto}
.splash.daylight i:first-child{--color:var(--one)}
.splash.daylight i:nth-child(2){--color:var(--two)}
.splash.daylight i:nth-child(3){--color:var(--three)}
.splash.daylight i:nth-child(4){--color:var(--four)}
.boot .splash i{animation:auroraMove calc(var(--time) * var(--speed,.5)) ease-in-out infinite alternate;will-change:transform}
.boot.failed{--speed:2}
.boot.lite .splash i:nth-child(n+3){animation:none;will-change:auto}
.welcome{z-index:15;opacity:0;visibility:hidden;transform:scale(.92);transition:opacity .28s,transform .28s,visibility 0s .28s;text-align:center;padding:clamp(12px,calc(48dvh - 48px),max(12px,100dvh - 280px)) 12px 0;text-shadow:0 2px 12px #0006}
.boot.present .welcome{visibility:visible;opacity:1;transform:none;transition:opacity .16s}
.house-mark{display:grid;place-items:center;margin:auto;width:96px;height:96px;border-radius:30px;background:linear-gradient(160deg,#ffffff47,#ffffff14);box-shadow:inset 0 0 0 1px #ffffff59,0 20px 50px #0005}
.present .house-mark{animation:auroraBeat 2.4s ease-in-out infinite;will-change:transform}
.loading-line{width:120px;height:4px;margin:32px auto 64px;border-radius:4px;overflow:hidden;background:#ffffff2e}
.present .loading-line:before{content:'';display:block;width:40px;height:4px;border-radius:4px;background:white;animation:auroraLine 1.2s linear infinite;will-change:transform}
.welcome b,.welcome small{display:block;font-size:22px;font-weight:600}
.welcome small{font-size:15px;font-weight:500;color:#ffffffad;margin-top:6px}
.welcome button:not([hidden]){pointer-events:auto;background:#ffffff26;border:1px solid #fff5;border-radius:24px;padding:12px 20px;margin-top:16px}
.welcome button[hidden],.failed .loading-line,.boot .banner,.boot .sky{display:none}
.failed .house-mark{margin-bottom:20px}
.boot main,.boot .dock{visibility:hidden}
@media(max-height:550px){.loading-line{margin:18px auto 24px}.welcome{padding-top:max(8px,calc(50dvh - 124px));overflow:auto;pointer-events:auto}.welcome:not(.boot *){pointer-events:none}}
@media(prefers-reduced-motion:reduce){
.app .splash,.app .welcome{transition:opacity .2s,visibility 0s .2s!important;transform:none}
.app.boot .welcome{transition:opacity .2s!important}
.app .splash i,.app .house-mark,.app .loading-line:before{will-change:auto}
.app:not(.failed) .loading-line{background:none;height:auto;margin:22px auto}
.app:not(.failed) .loading-line:before{content:'lädt …';display:block;background:none;width:auto;height:auto}
}
`

export function startSplash(host) {
  const { app, $ } = host
  const welcome = $('.welcome'), button = $('.welcome button')
  const started = performance.now()
  let show, timeout, finish, ready
  let mode
  try { mode = localStorage.getItem('haus:aurora') } catch {}
  const h = new Date().getHours()
  const sky = $('.splash')
  app.classList.toggle('quiet', mode === 'off')
  sky.classList.toggle('daylight', mode === 'daylight')
  if (mode === 'daylight') {
    const colors = h < 6 || h >= 23 ? ['#425ba586','#4fa8ff86','#5184bf7d','#6471b874']
      : h < 11 ? ['#ff8874bf','#ff699ebf','#ef8873b3','#ffb547a6']
      : h < 18 ? ['#477bffbf','#4fa8ffbf','#3fd0c0b3','#56d7e7a6']
      : ['#a566ffbf','#7954dbbf','#e58370b3','#ff9947a6']
    ;['one','two','three','four'].forEach((key,i) => sky.style.setProperty('--' + key, colors[i]))
  }
  const status = (title, line) => {
    welcome.querySelector('b').textContent = title
    welcome.querySelector('small').textContent = line
  }
  function stop() {
    clearTimeout(show)
    clearTimeout(timeout)
    clearTimeout(finish)
  }
  function fail(auth = false) {
    stop()
    app.classList.add('present', 'failed')
    status(auth ? 'Bitte neu anmelden' : 'Home Assistant nicht erreichbar',
      auth ? 'Deine Anmeldung ist abgelaufen' : 'Prüfe WLAN oder Adresse')
    button.hidden = false
    button.textContent = auth ? 'Anmelden' : 'Erneut versuchen'
    button.onclick = () => auth ? location.reload() : retry()
  }
  function retry() {
    stop()
    host.boot = startSplash(host)
    host.init()
  }
  function reveal() {
    const blobs = [...app.querySelectorAll('.splash i')]
    const positions = blobs.map(el => getComputedStyle(el).transform)
    blobs.forEach((el, i) => { el.style.transform = positions[i] })
    app.classList.remove('boot', 'present', 'failed')
    welcome.setAttribute('aria-hidden', 'true')
    button.hidden = true
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const el of [$('main'), $('.dock')])
      el.animate([reduced ? { opacity: 0 } : { opacity: 0, transform: 'translateY(12px)' }, {}],
        { duration: reduced ? 200 : 300, easing: 'ease-out' })
    host.boot = null
  }
  for (const el of app.querySelectorAll('.splash i')) el.style.removeProperty('transform')
  app.classList.add('boot')
  app.classList.remove('failed', 'present')
  app.classList.toggle('lite', navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 2)
  welcome.removeAttribute('aria-hidden')
  button.hidden = true
  status('Hüttchen', 'verbinde …')
  if (mode !== 'off') show = setTimeout(() => app.classList.add('present'), 300)
  timeout = setTimeout(() => {
    if (host.hass?.connected && host.hasConfig) {
      app.classList.add('present')
      status('Hüttchen', 'Räume werden noch geladen …')
      timeout = setTimeout(fail, 12000)
    } else fail()
  }, 8000)
  return {
    stop, fail,
    loading() {
      if (ready) {
        clearTimeout(finish)
        ready = false
        timeout = setTimeout(fail, 8000)
      }
      if (!app.classList.contains('failed')) status('Hüttchen', 'lade Räume …')
    },
    ready(counts) {
      if (ready) return
      ready = true
      stop()
      const elapsed = performance.now() - started
      if (host.m?.C.gate || mode === 'off' || elapsed < 300 || app.classList.contains('failed')) return reveal()
      app.classList.add('present')

      status(h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : h < 23 ? 'Guten Abend' : 'Gute Nacht',
        counts ? counts.rooms + ' Räume · ' + counts.devices + ' Geräte' : 'Hüttchen')
      finish = setTimeout(reveal, Math.max(0, 600 - elapsed))
    },
  }
}
