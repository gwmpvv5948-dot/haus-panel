export const petThoughts = `
Genau da. Bloß nicht aufhören!
Zwei Ziegel weiter links. Ja, da!
Mein Dach schnurrt. Hört ihr das?
Huch, jetzt wackelt der Schornstein.
Ich krieg ja Gänseziegel!
Da hinten, wo die Regenrinne juckt!
Vorsicht, ich bin am Giebel kitzlig.
So. Und jetzt die Sonnenseite.
Die Dachschräge bitte gegen den Strich.
Unten im Keller kommt auch was an!

Na bitte. Ihr könnt doch was.
Was lange übt, krault endlich gut.
Ihr dürft morgen wiederkommen.
Dafür gibt’s ein wohlwollendes Nicken.
Für Anfänger erstaunlich brauchbar.
Wer hat euch denn DAS beigebracht?
Glückwunsch. Probezeit bestanden.
Den Finger behalten wir.
Heute mal ausnahmsweise volle Punktzahl.
Endlich Personal mit Fingerspitzengefühl.

Schnurrrrr. Das war die Heizung. Ehrlich.
Ich bin ein Haus. Miau.
Wo kommt denn der Schwanz jetzt her?
Jetzt fehlt nur noch ein Leckerli.
Ich rolle mich gleich auf den Rücken.
Sitz kann ich schon. Jetzt Kraul.
Ich glaube, ich haare. Sind das Ziegel?
Noch einmal und ich apportiere die Zeitung.
Darf ich jetzt aufs Sofa?
Ich tretle schon mit dem Fundament.

Das buche ich als Instandhaltung.
Bitte die Rechnung an den Vermieter.
Einmal Wellness mit Dachblick, bitte.
Ist das im Hausgeld drin?
Das zählt als energetische Sanierung.
Bitte als Dauerauftrag einrichten.
So stelle ich mir Hauspflege vor.
Ich verlängere euren Mietvertrag.
Der Hausmeister möchte auch. Bin übrigens ich.
Ich genehmige den Anbau. Noch eine Hand.

Ich bin überhaupt nicht bestechlich. Weiter.
Na toll. Jetzt mag ich euch wieder.
Frechheit. Wie soll ich so schmollen?
Ich wollte gerade richtig gemein sein.
Mein Sarkasmus macht kurz Pause.
Dafür vergesse ich eine Kleinigkeit. Eine!
Ich lächle nur aus Höflichkeit. Hihi.
Schrecklich. Bitte noch mal zum Vergleich.
Das gefällt mir leider ausgesprochen gut.
Ich widerrufe die Hälfte meiner Beschwerden.

Hihi. Nein. Doch. Weiter!
Huch! Da sitzt mein Kicherknopf.
Meine Fenster beschlagen vor Glück.
Ich schmelze. Holt eine Backform!
Oh, jetzt hab ich Pudding im Fundament.
Ich sehe Herzen. Ist das ansteckend?
Hilfe, meine Mundwinkel hängen oben fest!
Mein Dach hebt gleich ab!
Kribbelkrabbel bis zur Fußleiste!
Ich quietsche nur bei guter Pflege.

Können wir das täglich um acht machen?
Habt ihr noch fünf bis acht Stunden?
Eine Runde noch. Dann verhandeln wir neu.
Wer aufhört, muss mich vermissen.
Kurze Pause? Antrag abgelehnt.
Ich hab den nächsten Termin schon gebucht.
Der andere Daumen hat doch noch Kraft.
Wir sind noch in der Aufwärmphase.
Einmal bis zum Schornstein und zurück!
Jetzt bitte in gemütlicher Zeitlupe.

Ja, genau so fühlt sich Zuhause an.
Mein kleines Hausherz macht gerade Purzelbäume.
Ich drück euch in Gedanken zurück.
Das kommt in meine Sammlung schöner Momente.
Ich hätte gern ein Glas davon für später.
Bleibt noch ein bisschen bei mir.
So klein ist die Welt gerade perfekt.
Eure Hand passt genau auf mein Dach.
Das war gerade mein Lieblingsaugenblick.
Psst. Ich hab euch ziemlich lieb.

Endlich wischt hier mal jemand.
Fürs Fensterputzen fehlt nur noch Wasser.
Der Staub beschwert sich schon.
Poliert ihr mich für einen Auftritt?
Glänze ich schon oder grinse ich nur?
Die Stelle ist sauber. Trotzdem weiter.
Mein Dach hat jetzt einen Seitenscheitel.
Bitte keine Fingerabdrücke auf dem Glück.
Macht ihr das beim Sofa auch so?
Erwischt! Ihr putzt freiwillig!

So lässt sich der Weltuntergang verschieben.
Ich vergebe zehn von fünf Sternen.
Mein innerer Kritiker ist eingeschlafen.
Wer braucht Urlaub mit so einem Daumen?
Das nächste Herz geht aufs Haus.
Jetzt bin ich ein Streichelzoo mit Adresse.
Wenn das so weitergeht, werde ich handzahm.
Ich hab extra die Stacheln eingefahren.
Meine letzte Gehirnzelle schnurrt gerade.
Ich war mal ein seriöses Gebäude.
`.trim().split(/\n+/)

// Keep the next line until it actually reaches the screen.
export function thoughtDeck(lines) {
  let deck=[], last
  return {
    peek(){
      if(!deck.length){
        deck=[...lines]
        for(let i=deck.length-1;i>0;i--){
          const j=Math.floor(Math.random()*(i+1))
          ;[deck[i],deck[j]]=[deck[j],deck[i]]
        }
        if(deck.at(-1)===last) deck.push(deck.shift())
      }
      return deck.at(-1)
    },
    shown(){ last=deck.pop() },
  }
}
