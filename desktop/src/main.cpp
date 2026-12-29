#ifndef NOMINMAX
#define NOMINMAX
#endif
#define MINIAUDIO_IMPLEMENTATION
#include "miniaudio.h"

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <iostream>
#include <limits>
#include <string>
#include <vector>

namespace {
struct AudioState {
    std::atomic<float> peak{0.0f};
    std::atomic<bool> clipping{false};
    float gain = 1.0f;
};

void data_callback(ma_device* device, void* output, const void* input, ma_uint32 frame_count) {
    auto* state = static_cast<AudioState*>(device->pUserData);
    auto* out = static_cast<float*>(output);
    const auto* in = static_cast<const float*>(input);
    const ma_uint32 channels = device->playback.channels;
    float peak = 0.0f;

    if (!out || !in) return;
    const ma_uint64 sample_count = static_cast<ma_uint64>(frame_count) * channels;
    for (ma_uint64 i = 0; i < sample_count; ++i) {
        const float sample = in[i] * state->gain;
        peak = std::max(peak, std::fabs(sample));
        out[i] = std::clamp(sample, -1.0f, 1.0f);
    }
    state->peak.store(peak, std::memory_order_relaxed);
    if (peak >= 1.0f) state->clipping.store(true, std::memory_order_relaxed);
}

int choose_device(const char* label, const ma_device_info* devices, ma_uint32 count) {
    if (count == 0) {
        std::cout << "No se encontraron dispositivos de " << label << ".\n";
        return -1;
    }
    std::cout << "\nDispositivos de " << label << ":\n";
    for (ma_uint32 i = 0; i < count; ++i) {
        std::cout << "  [" << i << "] " << devices[i].name << "\n";
    }
    std::cout << "Elige el numero de " << label << ": ";
    int choice = -1;
    if (!(std::cin >> choice) || choice < 0 || static_cast<ma_uint32>(choice) >= count) {
        std::cin.clear();
        std::cin.ignore(std::numeric_limits<std::streamsize>::max(), '\n');
        return -1;
    }
    return choice;
}
}

int main() {
    ma_context context;
    ma_context_config context_config = ma_context_config_init();
    if (ma_context_init(nullptr, 0, &context_config, &context) != MA_SUCCESS) {
        std::cerr << "No se pudo iniciar el sistema de audio de Windows.\n";
        return 1;
    }

    ma_device_info* playback_devices = nullptr;
    ma_device_info* capture_devices = nullptr;
    ma_uint32 playback_count = 0, capture_count = 0;
    if (ma_context_get_devices(&context, &playback_devices, &playback_count,
                               &capture_devices, &capture_count) != MA_SUCCESS) {
        std::cerr << "No se pudieron enumerar los dispositivos de audio.\n";
        ma_context_uninit(&context);
        return 1;
    }

    std::cout << "Estudio de Grabaciones Doble N Records - Motor de audio nativo (prototipo)\n";
    const int input_index = choose_device("entrada / microfono", capture_devices, capture_count);
    const int output_index = choose_device("salida / audifonos", playback_devices, playback_count);
    if (input_index < 0 || output_index < 0) {
        std::cerr << "Seleccion de dispositivo no valida. Se cierra sin iniciar audio.\n";
        ma_context_uninit(&context);
        return 2;
    }

    AudioState state;
    ma_device_config config = ma_device_config_init(ma_device_type_duplex);
    config.capture.pDeviceID = &capture_devices[input_index].id;
    config.capture.format = ma_format_f32;
    config.capture.channels = 2;
    config.playback.pDeviceID = &playback_devices[output_index].id;
    config.playback.format = ma_format_f32;
    config.playback.channels = 2;
    config.sampleRate = 48000;
    config.periodSizeInFrames = 256;
    config.dataCallback = data_callback;
    config.pUserData = &state;

    ma_device device;
    if (ma_device_init(&context, &config, &device) != MA_SUCCESS) {
        std::cerr << "No se pudo abrir entrada y salida. Revisa permisos y dispositivos.\n";
        ma_context_uninit(&context);
        return 3;
    }

    std::cout << "\nMotor listo: " << device.sampleRate << " Hz, "
              << device.playback.channels << " canales, bloque de 256 muestras.\n";
    std::cout << "ATENCION: el prototipo hace monitoreo directo del microfono. "
                 "Usa audifonos para evitar acople.\n";
    std::cout << "Presiona ENTER para iniciar el paso de audio; otra vez ENTER para detener.\n";
    std::cin.ignore(std::numeric_limits<std::streamsize>::max(), '\n');
    std::cin.get();

    if (ma_device_start(&device) != MA_SUCCESS) {
        std::cerr << "No se pudo iniciar el dispositivo de audio.\n";
        ma_device_uninit(&device);
        ma_context_uninit(&context);
        return 4;
    }

    std::cout << "Audio activo. Presiona ENTER para detener.\n";
    std::cin.get();
    ma_device_stop(&device);
    std::cout << "Pico observado: " << state.peak.load() << " | "
              << (state.clipping.load() ? "Se detecto clipping." : "Sin clipping detectado.")
              << "\n";

    ma_device_uninit(&device);
    ma_context_uninit(&context);
    return 0;
}
