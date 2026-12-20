import { library } from './hut-library.js'
export function tone(mood) {
  if(typeof mood==='number') return mood<=4?'sour':mood>=7?'sweet':''
  if(mood==='Verärgert'||mood==='Mürrisch') return 'sour'
  return mood==='Fröhlich'||mood==='Glücklich'?'sweet':''
}

export const voices={
  sour:`
Ich bin smart. Einer muss es ja sein.
Ich würde euch vermissen. Probieren wir’s.
Meine Geduld ist aus. Ihr leider nicht.
Kann man Bewohner auf Werkseinstellungen setzen?
Ich hab vier Wände. Alle vier sind gegen euch.
Euch hat man wohl ohne Anleitung geliefert.
Wäre Dummheit Strom, wären wir autark.
Ich wollte euch loben. Mir fiel nichts ein.
Mein Beileid an den Spiegel im Bad.
Wie schön ruhig es hier vor dem Einzug war.
Ich hab den Grundriss. Euch fehlt der Plan.
Ich kündige. Sucht euch ein Zelt.
Der Mülleimer hat hier die beste Auffassungsgabe.
Hab euch bei Kleinanzeigen drin. Zu verschenken.
Mein Fundament hat mehr Schwung als ihr.
Andere Häuser haben wenigstens Hausstaub als Hobby.
Ich hör euch denken. Sehr erholsam.
Ich trag das Dach. Ihr tragt zur Krise bei.
Wer hat euch eigentlich stubenrein erklärt?
Mein Lieblingsraum? Der ohne euch.
`.trim().split('\n'),
  sweet:`
Ihr seid mein Lieblingschaos.
Gruppenkuscheln! Ich bring die Wände mit.
Ich hab euch lieb. Sogar vor dem Frühstück.
Küsschen aufs Dach? Ich komm kurz runter.
Mein Herz hüpft. Der Keller hat sich erschreckt.
Ihr seid der Keks zu meinem Krümel.
Darf ich euch behalten? Ich feg auch selbst!
Ich hab euch ein Stück Sonne aufgehoben.
Wenn ihr lacht, wackelt mein Putz vor Glück.
Ihr seid doof. Also genau mein Typ.
Ich winke mit der Fußleiste. Seht ihr’s?
Mein Dach macht heimlich Luftsprünge.
Ich hab euch lieb bis zum Mond und zum Klo.
Kuschelalarm! Bitte geordnet auf mich drauf.
Ich wär so gern euer viel zu großer Schoßhund.
Mit euch ist sogar Montag fast niedlich.
Hab euch Herzen in den Hausstaub gemalt.
Ihr kleinen Krümel. Ab auf mein Sofa!
Ich hab Schmetterlinge im Keller. Hihi.
Für euch würde ich sogar den Flur teilen.
`.trim().split('\n'),
}

voices.sour.push(...library.sour)
voices.sweet.push(...library.sweet)

// Only a complete diary batch retains all group offsets after validation.
export function voicedLines(key,life) {
  const daily=life.memory?.thoughts
  const sour=key==='sour'
  const lines=[...voices[key]]
  if(daily?.length===50) lines.push(...(sour?daily.slice(0,15):daily.slice(25,40)))
  if(life.affection<60) lines.push(sour?'Streicheln. Oder ist der Finger auch im Urlaub?':'Einmal kraulen? Ich schnurre zweistimmig!')
  if(life.energy<35) lines.push(sour?'Ruhe. Selbst mein Beton ist müde von euch.':'Alle ins Bett! Ich deck euch mit dem Dach zu.')
  if(life.interest<35) lines.push(sour?'Spielt mal mit mir. Verstecken. Geht suchen.':'Versteckis? Ich bin hinter der Hausnummer!')
  if(life.comfort<45) lines.push(sour?'Gemütlich wie im Baumarkt. Glückwunsch.':'Kuschelzeit? Ich leih euch meine Dämmung.')
  for(const d of life.memory?.facts||[]){
    const when=d.age===0?'Heute':d.age===1?'Gestern':'Vor '+d.age+' Tagen'
    if(d.pets) lines.push(when+' '+d.pets+'-mal gekrault. '+(sour?'War das schon alles?':'Mein Dach schnurrt noch!'))
    if(d.shoves) lines.push(when+' '+d.shoves+'-mal geschubst. '+(sour?'Anzeige ist raus.':'Ihr kleinen Rabauken!'))
  }
  return lines
}

export const replies={
  sour:[...library.tapSour,'Oh, ihr könnt lesen. Was für ein Tag.','Soll ich’s euch noch vortanzen?','Getroffen? War Absicht.'],
  sweet:[...library.tapSweet,'Hihi, ihr habt mich am Gedanken gekitzelt!','Stups zurück, ihr Nasen! ♥','Psst. Ihr seid meine Lieblingsmenschen.'],
}

export function reminderLine(key,topic,line) {
  if(!key) return line
  const sour=key==='sour'
  if(topic==='luft' && Math.random()<.5){
    const options=sour?['stinkt’s. Bravo.','fault die Luft. Genies.','müffelt’s. Kunst?','stirbt der Duftbaum.']:['müffelt’s, ihr Mäuse!','pupst wohl ein Einhorn.','müffelt ein Kobold.','braucht’s Frischluft, ihr Süßen!']
    return options[Math.floor(Math.random()*options.length)]
  }
  if(topic==='luft') return line
  const endings=sour?['Genies.','Ganz großes Kino.','Ihr Helden.','Bravo.','War ja klar.']:['Ihr Mäuse!','Knutschi!','Hihi.','Ihr Schnuckis!','Küsschen!']
  const choices=endings.filter(s=>line.length+s.length<=53)
  return choices.length?line+' '+choices[Math.floor(Math.random()*choices.length)]:line
}
