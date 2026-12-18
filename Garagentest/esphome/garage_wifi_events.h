#pragma once
#include <esp_event.h>
#include <esp_wifi.h>
#include <esp_timer.h>
#include <freertos/FreeRTOS.h>
#include <freertos/queue.h>
#include <cstdio>
#include <cstring>

// Use the same reason strings as ESPHome's ESP-IDF WiFi component.
namespace esphome::wifi {
const char *get_disconnect_reason_str(uint8_t reason);
}

namespace garage_wifi {
struct Drop {
  uint32_t seq;
  int64_t us;
  uint8_t reason;
  int8_t rssi;
  uint8_t ap[6];
};
inline QueueHandle_t drops = nullptr;
inline uint32_t sequence = 0;

// ESP-IDF event task: only copy the event. Publish from ESPHome's main loop.
inline void capture(void *, esp_event_base_t, int32_t, void *data) {
  const auto *event = static_cast<const wifi_event_sta_disconnected_t *>(data);
  Drop d{++sequence, esp_timer_get_time(), event->reason, event->rssi, {}};
  std::memcpy(d.ap, event->bssid, sizeof(d.ap));
  if (xQueueSend(drops, &d, 0) != pdTRUE) {
    Drop oldest{};
    xQueueReceive(drops, &oldest, 0);
    xQueueSend(drops, &d, 0);
  }
}

inline void start() {
  drops = xQueueCreate(16, sizeof(Drop));
  if (!drops) {
    ESP_LOGE("garage", "Kein Speicher fuer WLAN-Ereignisse");
    return;
  }
  const auto result = esp_event_handler_register(WIFI_EVENT, WIFI_EVENT_STA_DISCONNECTED, capture, nullptr);
  if (result != ESP_OK) {
    ESP_LOGE("garage", "WLAN-Diagnose fehlgeschlagen: %s", esp_err_to_name(result));
    vQueueDelete(drops);
    drops = nullptr;
  }
}

template<typename Sensor> void report(Sensor *sensor) {
  if (!drops) {
    sensor->publish_state("Diagnosefehler");
    return;
  }
  Drop d{};
  if (xQueueReceive(drops, &d, 0) != pdTRUE) {
    if (!sensor->has_state()) sensor->publish_state("Keine Trennung seit Start");
    return;
  }
  char line[220];
  std::snprintf(line, sizeof(line),
    "#%u | Start +%lld ms | Code %u: %s | RSSI %d dBm | AP %02X:%02X:%02X:%02X:%02X:%02X",
    unsigned(d.seq), static_cast<long long>(d.us / 1000), unsigned(d.reason),
    esphome::wifi::get_disconnect_reason_str(d.reason), int(d.rssi),
    d.ap[0], d.ap[1], d.ap[2], d.ap[3], d.ap[4], d.ap[5]);
  ESP_LOGW("garage", "%s", line);
  sensor->publish_state(line);
}
}  // namespace garage_wifi
