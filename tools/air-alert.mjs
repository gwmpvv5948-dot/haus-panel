// Feed the resolved airBindings array as JSON on stdin. Keep household IDs local.
import { readFileSync } from 'node:fs'
const bindings = JSON.parse(readFileSync(0,'utf8'))
if (!Array.isArray(bindings) || !bindings.length) throw Error('Keine Sensoren zugeordnet')
const entries = bindings.map(({ sensors, limit, key }) => {
  if (!Array.isArray(sensors) || !sensors.length ||
      !sensors.every(id => /^sensor\.[a-z0-9_]+$/.test(id)) ||
      !Number.isFinite(limit)) throw Error('Ungültige Sensorzuordnung')
  return JSON.stringify([sensors,limit,key === 'co2' ? 1 : 0])
})
console.log(`template:
  - binary_sensor:
      - name: Haus OPS Luftqualitaet kritisch
        unique_id: haus_ops_luftqualitaet_kritisch
        delay_on: "00:30:00"
        state: >-
          {% set result = namespace(critical=false, valid=false) %}
          {% for ids, limit, inclusive in [${entries.join(', ')}] %}
            {% for id in ids %}
              {% set value = states(id) %}
              {% if is_number(value) %}
                {% set result.valid = true %}
                {% set result.critical = result.critical or value | float > limit or (inclusive == 1 and value | float == limit) %}
                {% break %}
              {% endif %}
            {% endfor %}
          {% endfor %}
          {{ result.critical if result.valid else this.state == 'on' }}
alert:
  haus_ops_luftqualitaet_gelb:
    name: Kritische Luftqualität
    entity_id: binary_sensor.haus_ops_luftqualitaet_kritisch
    state: "on"
    repeat: 30
    can_acknowledge: true
    notifiers: []`)
