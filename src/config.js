// Nur öffentliche Konfiguration. Hier NIEMALS Token oder Passwörter eintragen.
// Beispiel-IDs durch echte IDs aus Entwicklerwerkzeuge → Zustände ersetzen.
const room = (id,name,floor,box,overrides={}) => ({
  id,name,floor,box, // x, y, Breite, Höhe in Prozent der Etage
  temp:'sensor.'+id+'_temperatur', humidity:'sensor.'+id+'_feuchte', co2:'sensor.'+id+'_co2',
  contacts:['binary_sensor.'+id+'_fenster'],
  lights:['light.'+id], cover:'cover.'+id, climate:'climate.'+id,
  extras:['switch.'+id,'media_player.sonos_'+id], ...overrides
})
const C = {
  demo:false, leistungsmodus:false, ueberschuss_schwelle_w:2000, startbildschirm:'puls',
  rooms:[
    room('wohnzimmer','Wohnzimmer',0,[0,0,57,68],{lights:['light.decke','light.stehlampe','light.tv_stripe','light.fado'],extras:['fan.lueftung','switch.wohnzimmer','media_player.sonos_wohnzimmer']}),
    room('kueche','Küche',0,[57,0,43,34]),
    room('esszimmer','Esszimmer',0,[57,34,43,34]),
    room('carla','Carla',1,[0,0,50,50]),
    room('alwin','Alwin',1,[50,0,50,50]),
    room('schlafzimmer','Schlafzimmer',1,[0,50,100,50]),
    room('garten','Garten',0,[0,68,100,32],{outside:true,cover:null,climate:null,contacts:[],extras:['switch.garten']})
  ],
  names:{'light.decke':'Decke','light.stehlampe':'Stehlampe','light.tv_stripe':'TV Stripe','light.fado':'Fado'},
  colors:{'light.decke':'#ffd27a','light.stehlampe':'#ffaf45','light.fado':'#ff626f'},
  locks:['lock.haustuer'], door:'binary_sensor.haustuer', garage:'binary_sensor.garage', entranceRoom:'wohnzimmer',
  alarm:'alarm_control_panel.haus', person:'person.alex', hall:'light.flur',
  weather:'weather.home', sun:'sun.sun', next:'input_datetime.gute_nacht',
  automation:{time:'22:30',title:'Gute Nacht',description:'Rollos ab · Licht aus · Lüftung low'},
  water:'sensor.wasser_l_min', waterLimit:10, carLimit:20,
  fan:'fan.lueftung', stages:['LOW','1','2','MAX'], timer:'timer.lueftung',
  circuits:['sensor.stromkreis_eg','sensor.stromkreis_og'],
  scenes:{'Gute Nacht':'scene.gute_nacht','Film':'scene.film','Essen':'scene.essen','Ich gehe':'script.ich_gehe'},
  // Leistungen W oder kW. Netz positiv bei Bezug, Akku positiv beim Laden.
  solar:'sensor.pv_leistung', house:'sensor.hausverbrauch', battery:'sensor.akku_ladestand',
  charge:'sensor.akku_leistung', grid:'sensor.netzleistung', car:'sensor.tesla_battery', ev:'sensor.tesla_ladeleistung',
  gridSign:1, chargeSign:1, buy:0.32, sell:0.081, suggestion:'Spülmaschine starten',
  // Recorder-Summen in kWh. Reihenfolge Erzeugung, Einspeisung, Bezug.
  meters:['sensor.erzeugung','sensor.einspeisung','sensor.netzbezug'], firstYear:2020
}
export default C

C.palette = {
  puls:['#FF8A4C','#7A5CFF','#2EC4B6'], raeume:['#FFB347','#E0607E','#6A5CFF'],
  energie:['#FFC94D','#2E8BFF','#2EC4B6'], scenes:['#664adc','#a94fc0','#df872f','#168888'],
  light:'#FFD27A',gold:'#FFB347',heat:'#FF9B6A',power:'#7FD1FF',good:'#7EF0B0',warn:'#FF8A7A',music:'#A78BFA'
}
