import {tone} from './hut-tone.js'

const pending='input_boolean.wama_abstellen_ausstehend'
const endTime='input_datetime.wama_programmende'
const horizon=8*3600000
const phase=row=>row?.state?.split('.').pop().toLowerCase()
const changed=row=>Date.parse(row?.last_changed||row?.last_updated)
function doorId(id){
  if(id?.endsWith('_bsh_common_status_operationstate'))
    return id.replace(/^sensor\./,'binary_sensor.').replace(/operationstate$/,'doorstate')
}
export const taskHelpers={
  spuelen:'input_text.huettchen_spuelen_quittiert',
  waschen:'input_text.huettchen_waschen_quittiert',
}
export function acknowledged(m,k,stamp){
  return !!stamp && m.S?.entities?.[taskHelpers[k]]?.state===String(stamp)
}
export async function dismissTask(host,m,k,stamp){
  if(m.machines?.[k]?.finished!==stamp || acknowledged(m,k,stamp))return
  const entity_id=taskHelpers[k]
  try{
    if(!m.S.online || !host.hass?.states?.[entity_id] || host.hass.states[entity_id].state==='unavailable')throw Error()
    await host.hass.callService('input_text','set_value',{entity_id,value:String(stamp)})
    if(m.machines?.[k]?.finished===stamp)markTask(m,k,true)
  }catch{
    if(m.machines?.[k]?.finished===stamp)m.machines[k].nextReminder=0
    try{localStorage.removeItem(storageKey(k))}catch{}
    host.toast?.('Bestätigung nicht gespeichert. Die Erinnerung erscheint erneut.')
  }
}
export const completionSensors=p=>[...Object.values(taskHelpers),pending,endTime,doorId(p.spuelen?.id)]

export function dishwasherEnd(rows,doors,now){
  let last,finished
  for(const row of rows){
    const state=phase(row)
    if(state===last)continue
    if(state==='finished'||(state==='ready' && last==='run'))finished=changed(row)
    else if(state!=='ready')finished=null
    last=state
  }
  if(!finished || now-finished>horizon || doors.some(r=>r.state==='on' && changed(r)>=finished))return
  return finished
}

export function updateCompletions(host){
  const {m,hass}=host,states=hass.states
  const w=m.machines.waschen,d=m.machines.spuelen
  if(w && states[pending] && w.config.id==='sensor.tasmota_wama_plug_energy_power'){
    const stamp=states[endTime]?.attributes?.timestamp*1000 || changed(states[pending])
    if(states[pending].state==='on' && Number.isFinite(stamp)){
      if(w.resetAt!==stamp){
        w.active=false
        w.since=null
        w.resetAt=stamp
      }
      w.finished=w.active?null:stamp
    }else w.finished=null
  }
  if(!d)return
  const id=d.config.id,door=doorId(id),row=states[id],contact=states[door]
  if(!door)return
  const state=phase(row),now=Date.now(),stamp=changed(row)
  if((d.lastPhase==='run' && state==='ready') || (state==='finished' && d.lastPhase!==state))d.finished=stamp
  if(!['finished','ready'].includes(state)||contact?.state==='on'||
    (contact?.state==='off' && changed(contact)>d.finished))d.finished=null
  const query=[stamp,changed(contact)].join('/')

  const cold=!d.lastPhase||now-d.checked>90000
  if(cold)d.query=null
  d.lastPhase=state
  d.checked=now
  if(d.query===query)return
  d.query=query
  if(!cold || state!=='ready' || contact?.state==='on'||now-stamp>horizon||!hass.callApi)return
  const from=new Date(now-horizon).toISOString()
  hass.callApi('GET','history/period/'+from+'?filter_entity_id='+encodeURIComponent([id,door].join(','))+'&no_attributes')
    .then(groups=>{
      if(host.m!==m || m.machines.spuelen!==d || d.query!==query)return
      const rows=key=>groups.find(g=>g[0]?.entity_id===key)||[]
      d.finished=dishwasherEnd(rows(id),rows(door),Date.now())
      host.queue()
    }).catch(()=>{}) // A Ready state by itself does not prove a completed program.
}

const storageKey=k=>'haus:finished:'+k
export function dueTask(m,now=Date.now()){
  return ['spuelen','waschen'].find(k=>{
    const s=m.machines?.[k]
    if(!s?.finished || acknowledged(m,k,s.finished) || s.active || now-s.finished>horizon || s.finished>now)return false
    if(s.remindedFor!==s.finished){s.nextReminder=0;s.remindedFor=s.finished}
    try{
      const data=JSON.parse(localStorage.getItem(storageKey(k)))
      if(data?.stamp===s.finished)s.nextReminder=data.next
    }catch{}
    return s.nextReminder<=now
  })
}
export function markTask(m,k,dismiss=false){
  const s=m.machines[k]
  const next=dismiss?s.finished+horizon+1:Date.now()+15*60000
  s.nextReminder=next
  s.remindedFor=s.finished
  try{localStorage.setItem(storageKey(k),JSON.stringify({stamp:s.finished,next}))}catch{}
}

export function finishedKey(task,score){return task+'Done'+(tone(score)||'neutral')}
export const finishedLines={
  spuelenDonesour:[
    'Ich hab die Teller gefragt. Keiner kann laufen.',
    'Spüler ausräumen. Ja, auch den unteren Korb.',
    'Tassen raus. Wir eröffnen hier kein Museum.',
    'Der Spüler ist fertig. Ihr offenbar auch.',
    'Das Besteck liegt noch. Ihr habt was gemeinsam.',
    'Gabeln raus. Die haben genug im Korb gesessen.',
    'Spüler leer machen. Soll ich ’ne Einladung malen?',
    'Die Töpfe zahlen keine Miete. Raus mit denen.',
    'Ihr sucht Tassen? Der Spüler hätte da welche.',
    'Ihr diskutiert länger, als Ausräumen dauert.',
    'Die Teller warten. Ich auch. Mist.',
    'Ich hab gespült. Ihr habt Arme. Ausräumen!',
    'Teller sauber. Sofa verlassen. Ausräumen!',
    'Die Spülmaschine ist kein Schrank. Raus damit!',
    'Der Abwasch ist fertig. Eure Ausreden auch?',
    'Geschirr raus. Ich zähl bis drei. Eins. Drei.',
    'Spüler fertig. Räumt ihn aus, ihr Sitzprofis.'
  ],
  spuelenDoneneutral:[
    'Endstation Küche. Alle Teller bitte aussteigen.',
    'Der Spüler hätte gern wieder Platz für Neues.',
    'Wer bringt den einsamen Deckel zum Topf?',
    'Sauberes Geschirr abzugeben. Nur Selbstabholer.',
    'Die Löffel sind durch. Ab in die Schublade.',
    'Wer nimmt die Gläser mit auf dem Weg nach oben?',
    'Kurze Umfrage. Wer räumt den Spüler aus?',
    'Im Spüler stapelt sich blankes Porzellan.',
    'Der Besteckkorb bittet um Entlastung.',
    'Wer holt den letzten Löffel aus dem Spüler?',
    'Teller suchen Schrank. Taxi bitte!',
    'Spüler fertig. Wer spielt heute Tassen-Tetris?',
    'Die Gabeln wollen zurück in ihre Schublade.',
    'Geschirr sauber. Wer übernimmt den Umzug?',
    'Spüler fertig. Zeit für den Besteckumzug!',
    'Die Tassen möchten abgeholt werden.'
  ],
  spuelenDonesweet:[
    'Die Tassen wollen kuscheln. Ab ins Regal!',
    'Spüler leer in einem Lied? Ich sing extra lang!',
    'Gläser glänzen! Wer stellt sie ins Rampenlicht?',
    'Wer ausräumt, kriegt mein schönstes Dachgrinsen!',
    'Holt die Löffel raus! Ich seh mich so gern drin.',
    'Die Becher sind frisch gebadet. Ab nach Hause!',
    'Wetten, ihr räumt schneller aus, als ich pfeife?',
    'Huhu! Im Spüler wartet euer Lieblingsbecher!',
    'Rettet die kleine Gabel aus dem großen Korb!',
    'Alle Teller an Bord? Dann ab in den Schrank!',
    'Der Spüler ist fertig! Gruppenknuddeln danach?',
    'Tellerchen blank! Ab ins Schränkchen!',
    'Wer räumt den Spüler aus? Ich pfeif dazu!',
    'Ab nach Hause, kleine Gabeln! Schublade links?',
    'Spüler fertig! Wer trägt die Tassen heim?',
    'Teamwork! Ich spüle, ihr räumt aus. Küsschen!',
    'Tellerparade! Bitte einmal Richtung Schrank!'
  ],
  waschenDonesour:[
    'Die Wäsche liegt nass. Ihr liegt trocken. Toll.',
    'Wäsche aufhängen. Das Sofa läuft euch nicht weg.',
    'Die Trommel ist kein Feuchtbiotop. Wäsche raus!',
    'Ihr wollt weniger Falten? Hängt die Wäsche auf.',
    'Der Wäscheständer schafft das allein nicht.',
    'Noch länger drin und die Socken bilden ’nen Rat.',
    'Die Wäsche wartet. Soll sie erst klingeln?',
    'Nasse Handtücher suchen Erwachsene. Irgendwer?',
    'Wäsche raus, bevor sie wieder rein muss.',
    'Das war der Schleudergang. Jetzt seid ihr dran.',
    'Ich würde die Wäsche aufhängen. Mir fehlt Höhe.',
    'Wäsche aufhängen. Sie müffelt auch ohne Hilfe.',
    'Die Wäsche ist fertig. Der Stuhl zählt nicht.',
    'Aufhängen! Die Wäsche. Nicht die Laune.',
    'Wäsche raus. Oder züchtet ihr wieder Käse?',
    'Die Wäsche will an die Luft. Bewegt euch.',
    'Wäsche aufhängen! Ich hab nur kurze Arme.'
  ],
  waschenDoneneutral:[
    'Die Wäsche ist fertig. Wer angelt die Socken?',
    'Frisch aus der Trommel aufs Seil, bitte.',
    'Die Hemden hätten gern etwas Abstand beim Trocknen.',
    'Wer verteilt die nassen Sachen auf die Leinen?',
    'Wäsche raus. Die letzte Socke klebt gern oben.',
    'Die Maschine schweigt. Die Leine ruft.',
    'Für die feuchte Ladung ist ein Ständer frei.',
    'Wer hängt heute die kurzen Hosen hoch?',
    'Die Trommel hat Feierabend. Holt die Wäsche ab.',
    'Einmal ausschütteln und aufhängen, bitte.',
    'Wäsche fertig. Wer hat Dienst an der Leine?',
    'Die Socken wollen an die frische Luft.',
    'Trommel leer machen. Leine voll machen.',
    'Wäsche fertig. Bitte zum Trocknen aufhängen.',
    'Die Jeans wartet auf ihren Platz an der Leine.',
    'Die Klammern langweilen sich. Wäsche raus!'
  ],
  waschenDonesweet:[
    'Die Wäsche will Sonne tanken. Ich kenn das!',
    'Wer hängt mit mir ab? Die Wäsche hoffentlich!',
    'Hosen hoch! Die frisch gewaschenen, meine ich.',
    'Zeit für die große Sockenparade auf der Leine!',
    'Wäsche raus! Ich mach den Wind dazu. Pffff!',
    'Ein Hoch auf euch! Und auf die Wäsche. Höher!',
    'Wer hängt die Handtücher auf? Ich jubel leise!',
    'Die Wäsche will fliegen lernen. Klammern dran!',
    'Hängt die Pullis auf! Ich zähl die Ärmel.',
    'Ab an die Leine, ihr duftenden kleinen Lumpen!',
    'Wäsche aufhängen zählt als Sport. Dach drauf!',
    'Wäsche fertig! Lasst die Schlüppis fliegen!',
    'Socken an die Leine! Immer schön paarweise.',
    'Wäsche aufhängen? Ich reich euch die Klammern!',
    'Frisch gewaschen! Ab auf die Wäscheschaukel!',
    'Hängt die Shirts auf, dann winken sie mir!',
    'Wäsche fertig! Wer hängt die Kuschelsachen auf?'
  ]
}
