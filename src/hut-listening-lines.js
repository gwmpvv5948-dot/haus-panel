// One complete bubble per entry. Keep each mood in its own shuffle deck.
const lines = text => text.trim().split(/[|\n]/)
export const audioLines = {
  lauschen: lines(`
Psst, ich hör mit. Rein beruflich.|Mein Dach spitzt die Ohren.|Ich hätte da eine Anschlussfrage.|Wann bin ich als Gast dran?|Die Folge kommt auf meine Hörliste.
Wo stehen die Links zur Folge?|Ich nicke mal fachkundig.|Braucht der Podcast noch eine Hausmeinung?|Ich bin der stille Gast im Studio.|Moment, ich notier das auf der Tapete.
Gibt’s davon auch eine Folge über Häuser?|Wer von denen hat jetzt recht?|Mein Ohr hat gerade etwas dazugelernt.|Ich warte noch auf die steile These.|So klingt also ein guter Gesprächseinstieg.
`),
  lauschenSour: lines(`
Reden können sie. Ihr ja auch.|Ich höre nur zu, weil ich nicht weg kann.|Die Einleitung hat schon drei Geburtstage.|Zwei Mikros, ein halber Gedanke.|Ich vermisse den Punkt am Satzende.
Gab’s die Meinung gratis zum Mikro?|Das hätte auf einen Bierdeckel gepasst.|Der rote Faden hat aufgelegt.|Schön, wie alle gleichzeitig zuhören.|Ich glaub, die Frage ist inzwischen verjährt.
Wer schneidet mir das auf acht Sekunden?|Meine Wand führt kürzere Selbstgespräche.|Die Pause war der stärkste Beitrag.|Kommt zur Sache. Ich altere.|Die Abschweifung hat jetzt einen eigenen Podcast.
Hiermit kündige ich mein Ohrenabo.|Ich geb der Folge zwei müde Augen.
`),
  lauschenSweet: lines(`
Ein Podcast zum Einkuscheln!|Ich abonniere dieses Kichern.|Mein Ohr hat einen neuen Lieblingsgast.|Wir gründen auch einen Podcast, ja?|Ich bring das Mikro, ihr bringt Kekse.
Unser Podcast hieße Dach und Krach.|Ich lach schon vor der Pointe mit.|Mein Ohr sitzt in der ersten Reihe.|Ich will auch so ein flauschiges Mikro.|Nehmt mich bitte mit in die nächste Folge!
Ich hab eine Frage für die Bonusrunde!|Oh, das erzähl ich gleich dem Keller.|Mit euch hör ich sogar den Abspann.|Ich drück mit der Nase auf Folgen.|Mein Giebel gibt fünf Sternchen.
Ich mach die Titelmelodie mit der Klingel.|Die nächste Folge hören wir im Kuschelhaufen.|Ich schick dem Studio ein Luftküsschen.
`),
  radio: lines(`
Ich höre mit einem Dachziegel zu.|Radio an, Alltag aus.|Ob die mich auch grüßen?|Hier spricht der Hausfunk!|Wer moderiert eigentlich die Frühstückspause?
Mein Schornstein spielt Antenne.|Ich lausche auf meiner Hausfrequenz.|Ob gleich mein Wunschlied kommt?|Ich melde freie Fahrt im Flur.|Der Empfang reicht bis in die Fugen.
Mal hören, wer gleich anruft.|Ich wäre gut im Verkehrsfunk fürs Treppenhaus.|Wann darf ich ans Studiotelefon?|Ich nicke direkt ins Sendegebiet.|Das Radio hat heute Besuch im Ohr.
`),
  radioSour: lines(`
Die reden ja noch mehr als ihr.|Ich wünsche mir drei Minuten Stille.|Ist die Musik im Stau stecken geblieben?|Mein Wunschlied heißt Sendepause.|Für diesen Wortbeitrag fehlt mir ein Ohrstöpsel.
Mein Radio hat offenbar einen Plauderschaden.|Der Regler mit dem Minus wäre jetzt nett.|Ich warte auf Musik. Seit dem Rohbau.|Die Moderation findet den Ausgang nicht.|Ich nicke nur, damit es schneller geht.
Musik wäre eine hübsche Programmidee.|Ich schalte innerlich auf Meeresrauschen.|Ohr auf Empfang, Geduld im Funkloch.|Selbst die Staumeldung kommt schneller voran.|Hier spricht der Hausfunk. Es reicht.
Mein Tanzbein reicht Beschwerde ein.|Wann wird der Moderator endlich abmoderiert?
`),
  radioSweet: lines(`
Ich grüße alle, die gerade in mir wohnen!|Mein Ohr funkt Herzchen ins Studio.|Ich wünsch euch ein Lied mit ganz viel Bass.|Die Antenne kitzelt mich am Schornstein.|Hallo Radio, hier ist dein Fan mit Dach!
Ich winke, obwohl mich keiner sieht.|Der nächste Song gehört euch, versprochen!|Ich schick einen Gruß an die Küche.|Wer singt mit mir den Sendernamen?|Ich halte das Tanzbein schon mal warm.
Wir machen eine Wohnzimmerhitparade!|Ich gewinne bestimmt beim Geräuscheraten.|Mein Ohr macht eine kleine La-Ola.|Wenn die mich anrufen, klingelt das Haus!|Ich übe schon meine Radiostimme.
Eure Stimmen wären mein Lieblingssender.|Liebe Grüße aus der Kuschelzentrale!|Mein Wunschkonzert fängt mit euch an.
`),
  ansage: lines(`
Huch, wer spricht denn da?|War das für mich?|Durchsage bis ins Dach verstanden!|Ich höre, Hausleitung!|Mein Ohr ist auf Empfang.
Wo ist die Taste zum Zurückreden?|Wer hat das Haus zum Sprechen gebracht?|Moment, ich halte das Ohr näher ran.|Ich bin ganz Ohr. Offensichtlich.|Die Hauspost kommt jetzt mündlich.
Hat jemand meinen Namen gesagt?|Ich lausche mal ganz offiziell.|Durchsage für Gleis Wohnzimmer?|Die Wände hören heute mit.|Mein Ohr hat sich zum Dienst gemeldet.
`),
  ansageSour: lines(`
Noch jemand, der hier das Sagen hat.|Ja, ja. Die Wände haben Ohren.|Ein Haus, zwölf Chefs.|Mein Ohr ist kein Briefkasten.|Hätte das keine Postkarte sein können?
Ich notiere das unter ferner liefen.|Wer hat hier den Lautsprecher zum Chef ernannt?|Mein Ohr hatte gerade Pause.|Ich verlange die Ansage als Gedicht.|Der Ton macht die Hausordnung.
Ist das jetzt eine Dienstbesprechung?|Ich bin für Ansagen mit Vorwarnung.|Gibt’s auch Durchsagen zum Ausschlafen?|Ich hör euch sogar durch die Dämmung.|Mein Ohr stellt eine Überstundenrechnung.
Ich hätte gern ein Wörtchen mit der Stimme.|Jetzt redet schon das Inventar.
`),
  ansageSweet: lines(`
Juhu, Post fürs Ohr!|Hallo Stimme, ich bin’s, das Haus!|Mein Ohr salutiert.|Das war ein kleiner Gruß aus der Box.|Ich hab extra mein großes Ohr ausgepackt.
Darf ich mit einem Klingeln antworten?|Ich funke ein freundliches Piep zurück.|Ich spiel heute den kleinen Hausboten.|Einmal Ohrenspitzen für die ganze Familie!|Mein Ohr macht Männchen.
Ich hör zu und halte sogar die Luft an.|Hier ist die Zentrale für liebe Grüße.|Ich leihe euch gern mein Riesenohr.|Wer spricht da so schön durch meine Wände?|Ich mach ein Herzchen hinter die Ansage.
Meine Locken lauschen mit.|Ein freundliches Hallo an den Lautsprecher!|Habt ihr gesehen, wie schnell mein Ohr da war?
`),
  meldung: lines(`
Ich bleib heute lieber zu Hause.|Gibt’s auch gute Nachrichten?|Die Welt passt in so kleine Boxen.|Ich muss das kurz sacken lassen.|Mein Ohr ist auf dem neuesten Stand.
Ich falte schon mal die unsichtbare Zeitung.|Was gibt’s Neues vor der Haustür?|Ich lausche mit ernster Fassade.|Mein Dach denkt gerade nach.|Ich warte noch auf den Wetterbericht.
Ob unser Viertel heute vorkommt?|Darf ich mal auf die Weltkarte schauen?|Ich sortiere gerade die Schlagzeilen.|Für die nächste Meldung sitz ich gerade.|Mein Schornstein spielt Nachrichtenturm.
`),
  meldungSour: lines(`
Reicht euer Chaos nicht schon?|Genug Welt für heute.|Kann die Welt kurz vor die Tür gehen?|Ich brauche Urlaub von den Schlagzeilen.|Mein Optimismus holt gerade seine Jacke.
Die Welt bräuchte mal eine Hausordnung.|Ich wollte eigentlich nur das Wetter hören.|Und wer räumt das alles wieder auf?|Meine Stirnfalten bekommen einen Anbau.|Die Welt hat offenbar auch Montag.
Ich hätte gern Nachrichten mit Rückgaberecht.|Sogar mein Keller seufzt.|Mein Dach hat jetzt mehr Fragen als vorher.|Gibt’s die Welt auch in einer ruhigen Version?|Ich bin für eine Eilmeldung über Ruhe.
Wer hat da draußen eigentlich den Schlüssel?|Ich hätte die Kurzfassung der Kurzfassung gern.
`),
  meldungSweet: lines(`
Meine gute Nachricht seid ihr!|Ich hab eine Eilmeldung. Kuschelzeit!|Ich drück der Welt beide Däumchen.|Gleich berichte ich live vom Sofa.|Ich schicke etwas Glück durch die Antenne.
Neu im Hausfunk! Ihr seid mir wichtig.|Mein Ohr möchte Weltreporter werden.|Ich mal der Welt ein kleines Herz.|Ich hätte noch eine Meldung aus dem Keksfach.|Das Wetter präsentiere ich mit den Locken.
Ich winke allen Zeitzonen zu.|Wir gründen die Redaktion für gute Laune.|Hüttchen hört zu und landet im Lokalteil.|Ich führe gleich ein Interview mit der Sonne.|Für euch übernehme ich die Spätschicht.
Mein Dach sendet Friedensküsschen.|Nach den Nachrichten gibt’s eine Umarmung.|Unsere Titelseite bekommt ein Familienfoto.
`),
  buch: lines(`
Psst! Ich will wissen, wie es ausgeht.|Noch ein Kapitel, bitte.|Ich sehe die Geschichte schon vor mir.|Vorlesen ist Kuscheln für die Ohren.|Wie setzt man ein Lesezeichen ins Ohr?
Ich hab da einen Verdacht.|Würde ich in dieser Geschichte vorkommen?|Mein Kopfkino hat gerade geöffnet.|Der Erzähler sitzt gefühlt im Wohnzimmer.|Moment, ich blättere im Kopf zurück.
Ich bin schon zwei Sätze weiter am Rätseln.|Die nächste Seite raschelt gar nicht.|Ich höre zwischen den Zeilen.|Wer spielt mich in der Verfilmung?|Ich reserviere mir den Epilog.
`),
  buchSour: lines(`
Kein Spoiler, sonst knarrt die Treppe.|Endlich mal jemand mit Handlung.|Ich hoffe, die Tür hat eine bessere Rolle.|Die Hauptfigur braucht dringend einen Plan.|Mir reicht das Drama im eigenen Flur.
Ist der rote Faden noch im ersten Kapitel?|Wer jetzt das Ende verrät, schläft im Vorwort.|Ich hab schon kürzere Bauanträge gehört.|Mein Ohr verlangt eine Lesepause.|Gibt’s ein Kapitel ohne dumme Entscheidungen?
Das hätte ich anders geschrieben. Natürlich.|Ich kündige dem Bösewicht den Mietvertrag.|Ich hör schon die nächste Fehlentscheidung.|Die Nebenfigur hat mehr Grips als alle hier.|Wie viele Kapitel hat dieser Satz?
Bitte den Erzähler kurz zum Luftholen schicken.|Ich wette, am Ende war’s wieder der Butler.
`),
  buchSweet: lines(`
Ich kuschle mich zwischen zwei Kapitel.|Mein Ohr trägt schon einen Schlafanzug.|Ich hätte gern eine Rolle als Zauberhaus.|Wollen wir uns ein Happy End ausdenken?|Mein Kopfkino serviert Popcorn!
Ich reise mit und bleibe trotzdem hier.|Ich bin der Drache mit Solardach.|Ich hab ein Lesezeichen aus Sternenstaub.|Die Geschichte kitzelt hinterm Ohr.|Lesen wir noch bis zum nächsten Kissen?
Ich mal euch das Abenteuer auf die Tapete.|Ich möchte den Helden zum Kakao einladen.|Mein Ohr hat sich in die Stimme verliebt.|Wir verstecken uns zusammen im nächsten Satz.|Für euch spiel ich die knarrende Burgtür.
Mein Lieblingskapitel ist das mit uns.|Ich kuschle die Pointe noch ein bisschen.|Mit euch hör ich bis zum letzten Wort.
`),
  reklame: lines(`
Nein, ich brauche keine Zahnzusatzversicherung.|Hat jemand die Werbung bestellt?|Ich kauf nichts. Außer Keksen.|Mein Warenkorb bleibt leer.|Passt das überhaupt durch die Haustür?
Gibt’s das auch in Dachziegelrot?|Ich vergleiche erst mal die Versandkosten.|Der Ohrwurm war wohl gratis dabei.|Nur heute? Ich frag morgen noch mal.|Ich suche noch den Haken am Angebot.
Wer liest mir das Kleingedruckte vor?|Wie viele Treuepunkte hat ein Haus?|Ich hab gar keine Hosentasche fürs Wechselgeld.|Darf ich die Gratisprobe behalten?|Ich schau nur. Ganz bestimmt.
`),
  reklameSour: lines(`
Kauft euch lieber einen Ausschalter.|Oh toll. Betreutes Geldausgeben.|Das Angebot kann mich mal am Giebel.|Ich spare hundert Prozent und kaufe nichts.|Meine Begeisterung ist leider ausverkauft.
Den Werbespruch möchte ich umtauschen.|Gratis dazu gibt’s mein Augenrollen.|Wer hat meine Ohren vermietet?|Nur solange mein Geduldsfaden reicht.|Ich beantrage Schadensersatz für den Ohrwurm.
Ich brauche dringend weniger Kaufempfehlungen.|Die größte Ersparnis wäre eine Sendepause.|Mein Kaufinteresse liegt unterm Estrich.|Kann man Reklame unfrei zurückschicken?|Das Kleingedruckte klingt ehrlicher.
Die verkaufen auch Sand am Strand.|Schon wieder das beste Ding aller Zeiten?
`),
  reklameSweet: lines(`
Zwei Kekse zum Preis von einem? Ich komme!|Ich verschenke heute Gratisumarmungen.|Werbung kann ich auch. Nehmt mehr Kuschelzeit!|Mein Werbejingle geht dingdong!|Darf ich das Paket auspacken?
Ich bestell euch einen Sack voll Glück.|Gibt’s das auch mit Glitzer und Schleife?|Ich bin das Haus aus der Kuschelwerbung.|Mein Sonderangebot ist ein Kuss aufs Dach.|Ich sammle Treueherzen statt Punkte.
Ich singe den Jingle leider schon mit.|Die Verpackung wird mein neues Spielhaus.|Mein Ohr hat einen Rabattcode für Quatsch.|Ich hätte gern die Familienpackung Freude.|Wir drehen einen Werbespot für euer Sofa!
Bei jedem Stups gibt’s ein Grinsen gratis.|Ich tausche drei Coupons gegen eine Waffel.|Euch würd ich sogar zum Vollpreis nehmen.
`),
}

export function audioKey(scene,voice) {
  return scene + (voice==='sour'?'Sour':voice==='sweet'?'Sweet':'')
}
