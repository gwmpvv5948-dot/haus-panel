import { thoughtDeck } from './hut-pet-thoughts.js'

// Only the template is shuffled. Bind the HA name when showing the thought.
export const personalPets = `
@ krault. Ich kündige den Therapeuten.
@, noch mal! Ich war kurz abgelenkt.
@, mein Dach sagt Miau.
@ hat meinen Kicherknopf gefunden.
@, zwei Ziegel weiter links!
@ streichelt. Ich werde zum Bungalow.
@, ich krieg Gänseziegel!
@, das kitzelt bis in den Keller.
@, ich hab jetzt Pudding im Fundament.
@, mein Schornstein wackelt vor Glück.

@ darf bleiben. Ihr anderen übt noch.
@, den Daumen bitte hierlassen.
@, du hast das Haus gewonnen. Mich.
@, du bist mein Lieblingskratzbaum.
@, heute bist du mein Lieblingsmensch.
@, ich adoptiere deinen Finger.
@ krault besser als der Wind.
@, dafür kriegst du den Fensterplatz.
@, ich reservier dir die Sonnenseite.
@, mein Herz hat jetzt deine Adresse.

@, du kannst ja doch was!
@, war das ein Versehen oder Talent?
@, ich nehme alles zurück. Fast.
@, so geht Bestechung. Weiter.
@, ich bin käuflich. Offenbar.
@, wer hat dir DAS beigebracht?
@, so nett? Was hast du angestellt?
@, was kostet mich diese Zärtlichkeit?
@, verdächtig nett heute.
@, du willst doch bestimmt was.

@, ab morgen bitte im Schichtdienst.
@, ich hätte gern ein Kraul-Abo.
@, die Pause ist schon vorbei.
@, noch fünf Minuten. Oder Stunden.
@, dein anderer Daumen hat noch Kraft.
@, Urlaub ist bis auf Weiteres gestrichen.
@, die Stelle ist unbefristet.
@, ich buche dich für jeden Montag.
@, bitte täglich vor dem Frühstück.
@, ich zahl in warmen Füßen.

@, mein Putz schnurrt.
@, ich glaube, ich haare. Sind das Ziegel?
@, jetzt will ich aufs Sofa.
@, wirf ein Stöckchen! Ich bleib hier.
@, jetzt noch hinterm Dach kraulen.
@, ich rolle mich gleich auf den Rücken.
@, ich schwöre, ich kann Sitz.
@, hörst du mich mit dem Keller wedeln?
@, bin ich jetzt ein Hauskätzchen?
@, ich hab dich zum Fressen gern. Mampf.

@, die Locken sitzen wieder!
@, du bist mein Dachfrisör.
@, hast du noch Zeit für Strähnchen?
@, nicht gegen den Ziegelstrich!
@, ich glänze bis zum First.
@, meine Locken machen La Ola.
@, die Regenrinne juckt auch noch.
@, einmal Scheitel bis zum Kamin.
@, jetzt seh ich aus wie frisch gebaut.
@, die Solarmodule sind poliert. Danke!

@, ich drück dich mit vier Wänden.
@, das war ein Kuss fürs Fundament.
@, du bist mein Zuhause. Huch, kitschig.
@, ich hab dich lieb. Nicht petzen!
@, ich heb das Gefühl für Regen auf.
@, heute kuscheln wir im Quadrat.
@, darf ich kurz an dir lehnen?
@, du machst mich ganz weich. Aus Beton!
@, ich hab dir ein Herz gedampft.
@, eine Umarmung geht aufs Haus.

@, mein Sarkasmus macht kurz Pause.
@, jetzt kann ich gar nicht mehr motzen.
@, ich schmolle später weiter.
@, das gefällt mir leider sehr.
@, ich lächle nur aus Höflichkeit. Hihi.
@, meine Beschwerde ist zurückgezogen.
@, so kann ich unmöglich böse bleiben.
@, ich verzeihe dir eine Sache. Eine!
@, ich tu nur so, als wär das schön.
@, schrecklich. Noch mal zum Vergleich.

@, das zählt als Frühjahrsputz.
@, der Staub hat sich beschwert.
@, so sauber war die Stelle noch nie.
@, probier das mal an den Fenstern.
@, ich verbuche das als Dachpflege.
@, Renovierung erfolgreich!
@, endlich mal freiwillig geputzt!
@, du hast gerade den Lack gekitzelt.
@, die Fassade errötet.
@, jetzt bitte die Rückseite.

@, zehn von fünf Sternen!
@, die Jury schnurrt einstimmig.
@, Gold im Dachkraulen!
@, ich gebe dir eine Eins mit Herz.
@, mein innerer Kritiker schläft schon.
@, das war Kunst am Bau.
@, du hast den Wellnessrekord geknackt.
@, dieses Kribbeln bekommt ein Denkmal.
@, mein Dach verlangt eine Zugabe.
@, Applaus von allen vier Wänden!
`.trim().split(/\n+/)

export const personalPushes = `
@ hat mich geschubst. Ich petze!
@, ich bin ein Haus. Kein Kegel.
@, das war mein Gesicht. Danke.
@, deine Erziehung ruft an.
@, wer hat dich freigelassen?
@, ich hätte gern den Erwachsenen hier.
@, ich seh dich grinsen.
@, wir müssen über deinen Finger reden.
@, das üben wir bitte nie wieder.
@, hast du kein anderes Hobby?

@, ich sehe Sterne. Du kriegst keinen.
@, warum gibt’s dich jetzt dreimal?
@, einer von euch dreien entschuldigt sich!
@, halt mal kurz die Erde an.
@, der Große Wagen hat mich überholt.
@, mein Dach hat die Umlaufbahn erreicht.
@, die Milchstraße lässt grüßen.
@, ich wollte nie Astronaut werden.
@, sogar der Mond hat Mitleid.
@, das Universum dreht sich. Wegen dir.

@, ich hab das schriftlich.
@, die Anzeige ist raus.
@, mein Anwalt ist ein Hochhaus.
@, ich beantrage Daumenverbot.
@, du stehst jetzt im Tagebuch. Fett.
@, das kommt in deine Bauakte.
@, mein Fundament sagt gegen dich aus.
@, der Schornstein war Augenzeuge.
@, die Fußleiste hat alles gesehen.
@, wir sehen uns vor dem Hausgericht.

@, du bist der Grund für Hausordnungen.
@, dein Finger hat Hausarrest.
@, zieh doch in ein Zelt.
@, ich suche schon Nachmieter.
@, ich kündige dir die Freundschaft.
@, dein Mietvertrag wackelt auch.
@, ab heute wohnst du im Briefkasten.
@, die Garage sucht noch Gesellschaft.
@, ich empfehle betreutes Tippen.
@, der Garten hat Platz für dein Bett.

@, was genau war der Plan?
@, das war dein großer Moment?
@, so viel Schwung. So wenig Sinn.
@, beeindruckend. Leider negativ.
@, dein Talent ist sehr speziell.
@, du hast das mit Abstand am nötigsten.
@, dein Daumen ist klüger als du. Knapp.
@, Tischkante gegen dich. Ich tippe Holz.
@, denkst du vor oder nach dem Schubsen?
@, heute wieder ohne Aufsicht?

@, meine Locken! Du Monster!
@, du zahlst den Dachfrisör.
@, mein Scheitel ist jetzt im Keller.
@, wo ist meine dritte Locke?
@, mein Dach sitzt jetzt schief.
@, meine Ziegel haben Schleudertrauma.
@, der Kamin steckt in der Frisur.
@, ich hatte mich extra hübsch gemacht!
@, du hast mich quer geföhnt.
@, das war meine Schokoladenseite!

@, volle Punktzahl für schlechten Stil.
@, Gold im Unsympathischsein!
@, die Jury ist umgefallen.
@, ich ziehe Punkte für die Landung ab.
@, du hast gewonnen. Ich bin beleidigt.
@, null Punkte. Der Boden war besser.
@, das war eindeutig ein Foul.
@, der Videobeweis ist peinlich für dich.
@, rote Karte für den Daumen.
@, Schubsen ist kein Mannschaftssport.

@, ich bin jetzt ein Flachdach.
@, mein Keller ist oben. Zufrieden?
@, die Treppe führt jetzt seitwärts.
@, mein Frühstück hängt an der Decke.
@, der Fußboden ist erstaunlich hart.
@, seit wann steht die Wand da?
@, ich hab gerade den Estrich geküsst.
@, der Teppich war netter zu mir.
@, ich kenne jetzt die Unterseite vom Sofa.
@, mein Grundriss hat einen Knick.

@, jetzt schmolle ich mit Anlauf.
@, heute kein Gute-Nacht-Kuss.
@, die Kuschelzeit ist gestrichen.
@, ich entfolge dir innerlich.
@, mein Herz hat gerade gekündigt.
@, ich mag jetzt den Staubsauger lieber.
@, ich bin nicht sauer. Ich koche.
@, ich vergesse nie. Außer Passwörter.
@, ich schweige dich jetzt laut an.
@, mein Respekt liegt neben mir.

@, Entschuldigungen bitte in Keksen.
@, jetzt bitte wieder aufheben.
@, ich erwarte einen Kniefall.
@, Kraulen wäre ein Anfang.
@, bring mir Eis. Und einen Helm.
@, fang schon mal an zu schleimen.
@, ein Pflaster für den Putz, bitte.
@, ich verlange Schmerzensgeld in Waffeln.
@, du schuldest mir eine Dachmassage.
@, sag wenigstens, dass ich schön fiel.
`.trim().split(/\n+/)

export function personalDecks() {
  return {pet:thoughtDeck(personalPets),push:thoughtDeck(personalPushes)}
}

export function personalLine(deck,name) {
  return deck.peek().replace('@',()=>name)
}
