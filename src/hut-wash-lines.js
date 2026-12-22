import {tone} from './hut-tone.js'

const lines=s=>s.trim().split('\n')
export const washLines={
  spuelen:{
    sour:lines(`
Ihr habt gegessen. Ich hab den Salat.
Wer hat den Käse hier festgeschweißt?
Ein Teller pro Erbse. Sehr effizient.
Der Topf war mal silbern. Vermute ich.
Der Schwamm hat gekündigt. Verständlich.
Ich schrubbe schon. Esst bitte auswärts.
Die Pfanne weicht ein. Ich verhärte.
Ihr kocht. Ich beseitige die Beweise.
Der Löffel klebt. Ihr auch. Am Sofa.
Mein Traumjob. Gleich nach Abfluss.
Der Auflauf hat hier Wurzeln geschlagen.
Teller leer. Spüle voll. Mist.
Noch ein Glas? Habt ihr alle Besuch?
Ihr wart satt. Ich bin’s jetzt auch.
Selbst der Schmutz lässt sich bitten.
Das ist kein Rand. Das ist eine Kruste.
Wie schön. Der Senf ist jetzt Beton.
`),
    neutral:lines(`
Die Gabel zählt schon wieder ihre Zinken.
Ein Schluck für mich? Ach, Spülwasser.
Der kleine Teller will ganz nach oben.
Den Rest nenne ich mal Patina.
Ich poliere jetzt die Rückseite. Luxus.
Die Tasse hat noch Lippenstift drauf.
Wieso hat der Topf zwei Ohren?
Ich spüle heute in der Tonart Dur.
Der Schneebesen sucht den Winter.
Ein Deckel fehlt. Fragt die Schublade.
Der Löffel zeigt mich kopfüber.
Tassen nach Größe oder nach Drama?
Die Nudelsiebe laufen ständig aus.
Das Messer liegt hier nur so rum.
Der Teller dreht sich. Ich auch gleich.
Wer hat den Teelöffel im Glas geparkt?
`),
    sweet:lines(`
Guckt mal, der Teller kann strahlen!
Meine Tassen haben heute Schaumfrisuren.
Einmal Glanz mit extra Glitzer, bitte!
Die Gabel kitzelt den Schwamm!
Ich hab euch ein Herz blank geputzt.
Tellerdisco! Ich leg die Scheiben auf.
Ihr seid meine Lieblingstassen.
Der Topf singt Bass. Ich pfeif dazu.
Küsschen für den kleinen Espressobecher!
Der Schwamm und ich sind jetzt per Du.
Hui, eine Untertasse! Wo ist das Ufo?
Ich seh mein Dach im Suppenlöffel!
Der Teller ist sauber. Kuchen drauf?
Blubb! Das war mein Spülsolo.
Ich mag euch sogar mit Soßenflecken.
Die Schüssel grinst. War wohl lecker!
Löffelchen? Ich hab gleich zwölf!
`)
  },
  waschen:{
    sour:lines(`
Zum Glück hab ich keine Nase. Socken!
Die Hose steht alleine. Respekt.
Wer hat die Wiese mit nach Hause gebracht?
Ihr tragt’s einmal. Ich trag die Folgen.
Einzelne Socke sucht fähigere Familie.
Das war weiß. Ich hab Zeugen.
Ihr nennt das Sport. Ich nenn’s Geruch.
Die Flecken wohnen jetzt wohl hier.
Ich wasche. Ihr macht euch aus dem Staub.
Nur das Brett hat hier Waschbrettbauch.
Schön. Ein Taschentuch in jedem Fach.
Eure Socken brauchen Einzelhaft.
Noch ein Handtuch? War das letzte nass?
Der Korb ist wieder voll. Doppelmist.
Ich hätte gern mal einen Schonwaschgang.
Der Kragen gibt auf. Ich gleich mit.
Diese Unterhose weiß zu viel.
`),
    neutral:lines(`
Zwei Socken rein. Eine geht auf Reisen.
Ich sortiere nach Geruch. Geht schneller.
Wo ist denn bei dem Shirt vorne?
Die Hosentasche zahlt heute bar.
Das Handtuch hängt schon wieder durch.
Das Etikett sagt Handwäsche. Na gut.
Ich übe ein Solo auf dem Waschbrett.
Die Wäscheleine hat heute gut zu tragen.
Eine rote Socke hätte da eine Farbidee.
Den Ärmel kenne ich doch von irgendwo.
Ich lege die Falten erst mal in Wasser.
Der Zuber macht jetzt kleine Wellen.
Wer zieht eigentlich die Bettdecke an?
Der Pulli ist wohl eher was für mich.
Buntwäsche. Jetzt auch die weißen Sachen.
Eine Klammer hält hier alles zusammen.
`),
    sweet:lines(`
Socken ahoi! Der Zuber sticht in See.
Ich hab der Socke Schwimmen beigebracht!
Einmal Kuschelweich für meine Chaoten!
Zwei gleiche Socken! Wir heiraten!
Heute gibt’s Schaumparty im Ärmel.
Das Shirt winkt mir mit beiden Armen!
Ich wasch euch den Montag aus der Hose.
Die kleine Socke darf aufs Sprungbrett.
Ein Herz für eure schiefen Streifen!
Ich spiel Luftgitarre auf dem Waschbrett.
Hui, der Schlüppi segelt nach Süden!
Frische Bettwäsche! Ich komm kuscheln.
Die Socken halten Händchen. Äh, Füßchen.
Der Pulli kriegt eine Schaummütze!
Waschtag ist Planschtag für die Jeans.
Ihr riecht bald wieder zum Verlieben!
Wer will ein Handtuch direkt vom Dach?
`)
  }
}

export function washKey(scene,score){
  if(Object.hasOwn(washLines,scene))return scene+'-'+(tone(score)||'neutral')
}
export const washPools=Object.fromEntries(Object.entries(washLines).flatMap(([scene,groups])=>
  Object.entries(groups).map(([mood,items])=>[scene+'-'+mood,items])))
