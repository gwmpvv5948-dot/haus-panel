export default `
dialog.glass:has(.aq){inset:auto 0 0;margin:0 auto;width:min(100%,480px);max-width:100%;height:min(92dvh,880px);max-height:100dvh;border-radius:38px 38px 0 0;padding:26px 0 0;overflow:hidden;animation:acRise .32s ease-out;background:radial-gradient(ellipse at 10% 12%,#9a493ecc,transparent 58%),radial-gradient(ellipse at 90% 70%,#60249b99,transparent 60%),#17121d}
@media(prefers-reduced-motion:reduce){dialog.glass:has(.aq){animation:none}}
.aq header{display:flex;align-items:center;justify-content:space-between;margin:0}
.aq header .chip{width:44px;height:44px;margin:0}
.aq-source{font-size:13px;color:#fffd;margin:3px 0 7px;overflow-wrap:anywhere}
.aq{display:flex;flex-direction:column;height:100%;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 16px max(16px,env(safe-area-inset-bottom));font-variant-numeric:tabular-nums;gap:12px}
.aq>*{flex:none}
.aq-tile{overflow-wrap:anywhere}
.aq .aq-card p button{text-align:left;text-decoration:underline}
.aq-tile:active{opacity:.9}
.aq h1{font-size:30px;margin:6px 0 2px}
.aq small{color:#fffc;font-size:13px;font-weight:400}
.aq-tabs{border-radius:24px;padding:4px;display:flex;flex-wrap:wrap;gap:3px}
.aq-tabs button{font-size:14px;min-height:36px;border-radius:20px;flex:1;padding:0 6px}
.aq-tabs .on{background:#ffffff35;box-shadow:inset 0 1px #fff5}
.aq-select button{font-size:12px;flex:auto}
.aq-badge{display:inline-block;font-size:12px;font-weight:650;color:#19121a;padding:2px 8px;border-radius:20px}
.aq-ring{position:relative;width:min(260px,100%);margin:0 auto}
.aq-ring svg,.aq-plot{width:100%;fill:#fffb;font-size:10px}
.aq-ring>div{position:absolute;left:19%;top:24%;width:62%;aspect-ratio:1;border-radius:50%;background:linear-gradient(145deg,color-mix(in srgb,var(--tone) 54%,transparent),#fff1);display:grid;place-content:center;justify-items:center;gap:5px}
.aq-ring strong{font-size:54px;line-height:1.04;letter-spacing:-2px}
.aq-card,.aq-tile{padding:14px;border-radius:24px;font-size:14px;line-height:1.4}
.aq-card>small{display:block}
.aq-open{background:linear-gradient(120deg,#5ed3a835,#ffffff14);border-color:#5ed3a898}
.aq-close{background:#e8c54723}
.aq-card>.row{margin-top:7px}
.aq-boost{background:#5ed3a8;color:#123831;font-weight:650;border-radius:30px;padding:10px;font-size:13px}
.aq-metric>div:first-child{display:flex;align-items:center;font-size:14px;gap:5px}
.aq-metric b{font-size:19px;margin-left:auto}
.aq-metric>small{text-align:right;display:block;font-size:11px}
.aq-track{display:flex;gap:2px;position:relative;margin:7px 3px 11px;height:8px}
.aq-track i{opacity:.42;border-radius:6px}
.aq-track b,.aq-track em{position:absolute;border-radius:5px;background:white}
.aq-track b{height:20px;width:4px;top:-6px;transform:translateX(-50%);box-shadow:0 0 0 2px #191225}
.aq-track em{height:2px;top:13px;opacity:.5}
.aq-rooms{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.aq-tile{min-height:112px;display:flex;flex-direction:column;justify-content:space-between;align-items:start;text-align:left;background:linear-gradient(to top,#fff1,color-mix(in srgb,var(--shade,#fff) 68%,transparent) var(--level,0%),#ffffff12 var(--level,0%))}
.aq-tile strong{font-size:26px}
.aq .aq-tile{padding:11px 9px;font-size:13px;gap:4px}
.aq .aq-tile b{font-size:14px}
.aq .aq-tile small{font-size:11px}
.aq .aq-tile .aq-badge{padding:2px 5px;font-size:11px}
.aq strong small,.aq b small{display:inline;letter-spacing:normal}
.aq .aq-metric b{white-space:nowrap}
.aq .aq-select{flex-wrap:nowrap;overflow-x:auto;border-radius:20px}
.aq .aq-select button{flex:1;min-width:0;padding:0 3px;font-size:11px;overflow-wrap:anywhere;line-height:1.15}
.aq .aq-select .aq-more{flex:0 0 42px}
.aq .aq-select.more{flex-wrap:wrap}
.aq .aq-select.more button{flex:1 0 28%}
.aq .aq-card small{line-height:1.3}
.aq .aq-card>.row:first-child{margin-top:0}
.aq .aq-card{padding:12px}
.aq .aq-metric{line-height:1.1}
.aq .aq-metric .aq-track{margin-block:5px 9px}
.aq .aq-tile strong{font-size:26px}
.aq-plot{touch-action:pan-y}
.aq-grid{display:grid;grid-template-columns:35px repeat(24,1fr);gap:2px;align-items:center;margin-top:8px;font-size:11px}
.aq-grid :nth-child(151){font-weight:bold}
.aq-grid button,.aq-grid i{height:19px;border-radius:3px;background:#ffffff0b}
.aq-hours{margin:4px 0 0 35px;display:flex;justify-content:space-between;font-size:11px}
.aq output{text-align:center;display:block;margin-top:5px}
.aq-scroll{max-height:270px;overflow:auto}
.aq table{width:100%;text-align:left;font-size:13px}
.aq th{position:sticky;top:0;background:#371e37}
.orbit:has(.aq-orb,.car-orb){grid-template-rows:repeat(3,auto);row-gap:7px;padding-top:10px}
.orbit:has(.aq-orb,.car-orb) .orb{width:min(20vw,76px)}
.orbit .aq-orb{grid-column:1;grid-row:1;gap:1px}
.orbit .aq-orb+.orb:nth-of-type(2){grid-column:1;grid-row:2;justify-self:start}
.orbit .aq-orb~.orb:nth-of-type(3){grid-column:2;grid-row:1;justify-self:end}
.orbit .aq-orb~.orb:nth-of-type(4){grid-column:1;grid-row:3;justify-self:start}
.orbit .aq-orb~.orb:nth-of-type(5){grid-column:2;grid-row:3;justify-self:end}
.orbit .aq-orb~.orb:nth-of-type(3),.orbit .aq-orb~.orb:nth-of-type(5){margin-right:0}
.aq-orb .aq-badge{font-size:11px;padding:2px 5px}
.orbit:has(.aq-orb,.car-orb) .core{width:min(45%,175px);top:50%}
dialog.glass{position:fixed}
dialog .sheet-grip{position:absolute;top:0;left:50%;transform:translateX(-50%);height:30px;width:108px;touch-action:none;z-index:10;cursor:grab}
.sheet-grip:before{content:'';position:absolute;left:34px;top:9px;width:40px;height:5px;border-radius:6px;background:#fff7}
dialog .ac-sheet:before,dialog .vent header:before,dialog .heat-header:before{visibility:hidden}
`
