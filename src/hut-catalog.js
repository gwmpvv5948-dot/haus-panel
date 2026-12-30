import { additions } from './hut-context.js'
import { cartoons } from './hut-cartoon.js'
import { dances } from './hut-dances.js'
import { listening } from './hut-media.js'
import { examples, exampleContext } from './hut-occasions.js'

const reactions={think:'Nachdenklich',shock:'Erschrocken',laugh:'Lachend',doubt:'Skeptisch',love:'Verliebt',angry:'Wütend'}
const cartoonHints={
  gummi:'Zufällig oder bei Heimkehr',lachanfall:'Etwa stündlich, öfter bei Laune 9–10',
  doppelblick:'Einmal zu Beginn eines Hinweises',dachflug:'Alarmbeginn · 3 Sekunden',
  panik:'Nach dem Dachflug · 4 Sekunden',zerfliessen:'Laune 1–2 · etwa alle 30 Sekunden',
  langziehen:'Langsam am Dach nach oben ziehen',gruen:'Nur bei gelber Luftwarnung (CO₂, Feinstaub oder VOC)'
}
export const catalog=[
  ['Alltag','fein','Bei „Alles fein“ wechseln sich Grundbewegung, Wetter und Zufall ab.',[
    ['huepfen','Hüpfen','Grundbewegung'],
    ['pfeifen','Pfeifen','Zufällig bei „Alles fein“'],
    ['rauchringe','Rauchringe','Zufällig im Leerlauf'],
    ['kraftsport','Kraftsport','Drei bis vier Durchläufe'],
    ['paket',null,'Nur zufällig'],
    ['willkommen',null,'Zufällig oder bei Heimkehr'],
    ['kaffee',null,'Morgens von 6 bis 10 Uhr']
  ]],
  ['Wetter','fein','Regen hat Vorrang vor Kälte und Sonne.',[
    ['sonne',null,'Sonne oder Solarertrag'],
    ['regen',null,'Regen bei jeder Temperatur'],
    ['kalt',null,'Unter der Kälteschwelle'],
    ['schnee','Schneefall','Wenn es schneit',{special:'schnee'}],
    ['huepfen','Zerzaustes Dach','Starker Wind oder Böen',{hairDay:true,wind:{steady:50,peak:78,degrees:270}}]
  ]],
  ['Cartoon-Gesten','fein','Standardwerte für die normale Stärke. Nachts gibt es nur die Alarmgesten.',Object.keys(cartoons).map(s=>
    [s,cartoons[s],cartoonHints[s],{},s==='doppelblick'?'hinweis':['dachflug','panik'].includes(s)?'alarm':'fein'])],
  ['Musik','fein','„Mit Tanzpausen“ zeigt den Ablauf in der Puls-Kugel. Die sieben einzelnen Tänze laufen hier in Schleife.',[
    ['tanzen','Mit Tanzpausen','Eine normale Szene, dann zwei oder drei Tänze',{music:true,media:'tanzen',weather:'regen'}],
    ...Object.keys(dances).map(dance=>
    ['tanzen',dance,'Einzelvorschau',{dance}])]],
  ['Zuhören','fein','Die Art der Wiedergabe bestimmt die Szene.',Object.entries(listening).map(([s,title])=>{
    const [source,gesture]=title.split(' · ')
    return [s,source,gesture]
  })],
  ['Gefühle beim Zuhören','fein','Zwischen zwei Reaktionen hört Hüttchen wieder aufmerksam zu.',Object.entries(reactions).map(([reaction,title])=>
    ['lauschen',title,'Zufällige Reaktion',{reaction}])],
  ['Haushalt','fein','Während laufender Programme erscheinen kurze Szenen.',[
    ['spuelen',null,'Spülmaschine läuft'],['waschen',null,'Waschmaschine läuft'],
    ['spuelen','Beide Geräte','Wechsel im Zeitraffer',{wash:'both'}],
    ['spuelen','Programmende','Zurück zur Grundbewegung',{wash:'end'}]
  ]],
  ['Hinweis','hinweis','Bei einem neuen Hinweis kommt zuerst der Doppel-Blick.',[
    ['umschauen','Umschauen','Aufmerksamer Blick'],
    ['zeigen','Auf das „!“ zeigen','Wiederkehrende Erinnerung'],
    ['lupe','Lupe','Beim Öffnen im Hinweis-Modus'],
    ['fenster',null,'Gelber Alarm für ein Fenster',{rain:true}],
    ['klopfen',null,'Erinnerung an das Fenster']
  ]],
  ['Alarm','alarm','Dachflug und Panik-Rennen starten höchstens einmal in 60 Sekunden.',[
    ['angst','Ängstlich umschauen','Grundbewegung im Alarm'],
    ['sirene','Sirene','Roter HAUS-OPS-Alarm oder Alarmanlage am Tag'],
    ['lampe',null,'Alarm nach Sonnenuntergang'],
    ['eis',null,'Bei Kälte am Tag'],
    ['verstecken','Verstecken','Nach einer Minute ohne Reaktion']
  ]],
  ['Nachtruhe','nacht','Standardmäßig eine Zufallsszene alle 10–20 Minuten sichtbarer Zeit. Beim Öffnen liegt die Chance bei 40 %.',[
    ['seite',null,'Normale Schlafposition'],['muetze',null,'Alternative Schlafposition'],
    ['decke',null,'Bei Kälte statt Schlafmütze oder zufällig'],
    ['schafe',null,'Erste 30 Minuten'],['schnarchen','Schnarchen','Zufällig'],
    ['saegen','Starkes Schnarchen','Zufällig'],['rotz',null,'Zufällig'],['teddy',null,'Zufällig'],
    ['traeumen','Träumen','Zufällig'],['traum',null,'Sonniger Tag',{night:{dream:'sun'}}],
    ['traum','Traum vom Paket','Mit Tagessignal',{night:{dream:'gift'}}],
    ['traum','Traum vom Besuch','Mit Tagessignal',{night:{dream:'visit'}}],
    ['mond',null,'Vollmondnähe oder klarer Himmel'],['stern',null,'Zufällig in der Nacht'],
    ['wegnicken','Wegnicken','Zufällig'],['sabbern','Sabbern','Ab 2 Uhr'],
    ['wandeln',null,'Ab 2 Uhr · einmal pro Nacht']
  ]],
  ['Anlässe','fein','Feiertage und Ereignisse aus Home Assistant.',Object.entries(examples).filter(([id])=>id!=='schnee').map(([id,title])=>
    [id==='urlaubHinweis'?'fenster':'huepfen',title,id==='party'?'Home-Status „Party“ oder separater Auslöser, auch nachts':'Beispiel',exampleContext(id),id==='urlaubHinweis'?'hinweis':'fein'])],
  ['Berührung','fein','Die Beispiele laufen automatisch und ändern die Laune nicht.',[
    ['huepfen','Zerdrücken','Antippen oder gedrückt halten',{effect:'press'}],
    ['huepfen','Streicheln','Sanft über Hüttchen streichen',{effect:'pet'}],
    ['huepfen','Schubsen','Schnell wischen · danach schwindelig',{effect:'push'}]
  ]]
]
export const totalPreviews=catalog.reduce((n,g)=>n+g[3].length,0)
export function catalogHTML(){
  return catalog.map(([name,mood,hint,items],i)=>`<details ${i===0?'open':''}><summary>${name} · ${items.length}</summary><p>${hint}</p><div class="hut-demo">${items.map(([s,title,when,ctx={},status=mood])=>{
    const label=title||additions[s]
    return `<article data-mood="${status}"><span><haus-huettchen catalog ${ctx.music?'':'preview'} mood="${status}" scene="${s}" ${ctx.wash?'wash-demo="'+ctx.wash+'"':''} context='${JSON.stringify(ctx)}' label="${label}"></haus-huettchen></span><b>${label}</b><small>${when}</small></article>`
  }).join('')}</div></details>`).join('')
}
