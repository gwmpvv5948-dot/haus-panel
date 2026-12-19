// Each line follows the room prefix. Ventilation advice is added separately.
export const airLines = `
kann man die Luft schon schneiden.
kaut man die Luft schon.
braucht die Luft eine Dusche.
ist die Luft echt durch.
hat die Luft Feierabend.
steht die Luft Schlange.
wird die Luft langsam zum Pudding.
gibt’s Luft in Scheiben.
fehlt nur noch Senf zur Luft.
ist die Luft schön bissfest.

lässt sich die Luft schon stapeln.
braucht die Luft ein Haltbarkeitsdatum.
ist die Luft gut abgehangen.
wird der Mief im Fass gereift.
hat die Luft ordentlich Patina.
hat die Luft Sammlerwert.
kann die Luft bald in Rente.
stammt die Luft aus dem letzten Jahr.
gibt’s Vintage-Luft. Sehr exklusiv.
wird die Luft schon vererbt.

hat die Frische gekündigt.
ist Frischluft wohl kostenpflichtig.
gilt Frische als Sonderausstattung.
hat die Luft den Test geschwänzt.
ist die Luftqualität eine Frechheit.
wäre frische Luft fast revolutionär.
ist die Luft für die Tonne.
gibt’s für die Luft eine glatte Sechs.
ist die Luft ein Trauerspiel.
ist selbst der Mief enttäuscht.

braucht die Luft einen Abschleppdienst.
parkt die Luft im Halteverbot.
sitzt die Luft im Stau.
kommt die Luft nicht vom Fleck.
hat die Luft Wurzeln geschlagen.
klebt die Luft an der Tapete.
ist die Luft festgetackert.
hat die Luft Betonfüße.
ist die Luft wohl ein Einbaumöbel.
liegt die Luft wie ein nasser Sack.

könnte man die Luft würfeln.
ist die Luft cremig gerührt.
wird aus Luft bald Wackelpeter.
fehlt zur Suppe nur die Einlage.
gibt’s Luft zum Löffeln.
hat die Luft Kruste.
ist die Luft fast streichfähig.
braucht man zur Luft Besteck.
ist die Luft heute al dente.
wird Luft am Stück serviert.

ruft die Luft nach ihrer Mama.
winkt die Luft mit der weißen Fahne.
braucht die Luft eine Kur.
hat die Luft Augenringe.
hängt die Luft in den Seilen.
ist die Luft urlaubsreif.
ist die Luft völlig erledigt.
ächzt die Luft lauter als mein Gebälk.
braucht die Luft eine Umarmung.
ist die Luft völlig von der Rolle.

will sogar die Tapete raus.
rümpft mein Fenster die Nase.
hält der Teppich die Luft an.
möchte die Türklinke ausziehen.
fällt mein Luftsensor vom Glauben ab.
bettelt die Zimmerdecke um Gnade.
hat mein Putz die Nase voll.
verlangt die Fußleiste Nasenklammern.
fragt der Boden nach Frischluft.
würde sogar ein Stinktier meckern.

packt der Mief seine Koffer aus.
hat der Mief einen eigenen Schlüssel.
zahlt die dicke Luft bald Miete.
gründet der Mief eine WG.
klebt ein Namensschild am Mief.
fühlt sich die dicke Luft zu wohl.
besetzt der Mief die besten Plätze.
will der Mief das Zimmer übernehmen.
hat der Mief Hausrecht beantragt.
gibt der Mief schon den Ton an.

könnte man Luftschlösser mauern.
ist die Luft schwerer als mein Dach.
braucht die Luft einen Gabelstapler.
kann man Luft zu Kugeln rollen.
kriegt die Luft langsam Ecken.
ließe sich die Luft glatt bügeln.
kann man in der Luft sitzen.
ist die Luft zum Anfassen nah.
hat die Luft Schuhgröße 48.
braucht man für die Luft eine Schaufel.

ist die Luft ein schlechter Witz.
hat die Frische heute frei.
ist gute Luft wohl ein Gerücht.
wäre jeder Windhauch ein Promi.
braucht die Luft ein Update.
ist die Luft im Schlafmodus.
hat die Luft den Rückwärtsgang drin.
übt die Luft schon fürs Museum.
ist die Luft reif für den Austausch.
hätte ich gern eine neue Portion Luft.
`.trim().split(/\n+/)

export function airThought({airRoom,personalRoom,canVent}, line) {
  const room=airRoom?.trim()
  const where=!room?'Hier':personalRoom?'Bei '+room:
    /^Küche$/i.test(room)?'In der '+room:
    /^(Bad|Flur|Keller|Büro|Wohn- & Esszimmer|.*zimmer)$/i.test(room)?'Im '+room:room+' – hier'
  const text=where+' '+line
  if(text.length>60) return room+' – dicke Luft!'
  return canVent && text.length<=47 ? text+' Fenster auf!' : text
}
