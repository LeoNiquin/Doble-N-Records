#ifndef NOMINMAX
#define NOMINMAX
#endif
#define MINIAUDIO_IMPLEMENTATION
#include "miniaudio.h"

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <iostream>
#include <limits>
#include <string>
#include <thread>
#include <vector>

namespace {
struct AudioState {
    std::atomic<float> peak{0.0f};
    std::atomic<bool> clipping{false};
    ma_uint32 captureChannels = 1;
    ma_uint32 playbackChannels = 2;
    float gain = 1.0f;
};

void data_callback(ma_device* device, void* output, const void* input, ma_uint32 frame_count) {
    auto* state = static_cast<AudioState*>(device->pUserData);
    auto* out = static_cast<float*>(output);
    const auto* in = static_cast<const float*>(input);
    if (!out) return;

    const ma_uint64 outputSamples = static_cast<ma_uint64>(frame_count) * state->playbackChannels;
    if (!in) {
        std::fill(out, out + outputSamples, 0.0f);
        return;
    }

    float peak = 0.0f;
    for (ma_uint32 frame = 0; frame < frame_count; ++frame) {
        for (ma_uint32 channel = 0; channel < state->playbackChannels; ++channel) {
            const ma_uint32 sourceChannel = std::min(channel, state->captureChannels - 1);
            const ma_uint64 inputIndex = static_cast<ma_uint64>(frame) * state->captureChannels + sourceChannel;
            const ma_uint64 outputIndex = static_cast<ma_uint64>(frame) * state->playbackChannels + channel;
            const float sample = in[inputIndex] * state->gain;
            peak = std::max(peak, std::fabs(sample));
            out[outputIndex] = std::clamp(sample, -1.0f, 1.0f);
        }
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
        std::cout << "  [" << i << "] " << devices[i].name
                  << " (" << devices[i].maxChannels << " canales max.)\n";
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
    ma_result result = ma_context_init(nullptr, 0, &context_config, &context);
    if (result != MA_SUCCESS) {
        std::cerr << "No se pudo iniciar el audio de Windows: " << ma_result_description(result) << "\n";
        return 1;
    }

    ma_device_info* playback_devices = nullptr;
    ma_device_info* capture_devices = nullptr;
    ma_uint32 playback_count = 0, capture_count = 0;
    result = ma_context_get_devices(&context, &playback_devices, &playback_count,
                                   &capture_devices, &capture_count);
    if (result != MA_SUCCESS) {
        std::cerr << "No se pudieron enumerar los dispositivos: " << ma_result_description(result) << "\n";
        ma_context_uninit(&context);
        return 1;
    }

    std::cout << "Estudio de Grabaciones Doble N Records - Prueba de audio nativo\n";
    const int input_index = choose_device("entrada / microfono", capture_devices, capture_count);
    const int output_index = choose_device("salida / audifonos", playback_devices, playback_count);
    if (input_index < 0 || output_index < 0) {
        std::cerr << "Seleccion de dispositivo no valida.\n";
        ma_context_uninit(&context);
        return 2;
    }

    AudioState state;
    state.captureChannels = std::max<ma_uint32>(1, std::min<ma_uint32>(2, capture_devices[input_index].maxChannels));
    state.playbackChannels = std::max<ma_uint32>(1, std::min<ma_uint32>(2, playback_devices[output_index].maxChannels));

    ma_device_config config = ma_device_config_init(ma_device_type_duplex);
    config.capture.pDeviceID = &capture_devices[input_index].id;
    config.capture.format = ma_format_f32;
    config.capture.channels = state.captureChannels;
    config.playback.pDeviceID = &playback_devices[output_index].id;
    config.playback.format = ma_format_f32;
    config.playback.channels = state.playbackChannels;
    config.sampleRate = 48000;
    config.periodSizeInFrames = 256;
    config.dataCallback = data_callback;
    config.pUserData = &state;

    ma_device device;
    result = ma_device_init(&context, &config, &device);
    if (result != MA_SUCCESS) {
        std::cerr << "No se pudo abrir el audio: " << ma_result_description(result)
                  << ". Revisa permisos, microfono y salida seleccionados.\n";
        ma_context_uninit(&context);
        return 3;
    }

    std::cout << "\nDispositivos preparados: " << device.sampleRate << " Hz; entrada "
              << state.captureChannels << " canal(es), salida " << state.playbackChannels << " canal(es).\n";
    std::cout << "Usa audifonos. Habla cerca del microfono y presiona ENTER para iniciar.\n";
    std::string line;
    std::getline(std::cin, line);

    result = ma_device_start(&device);
    if (result != MA_SUCCESS) {
        std::cerr << "No se pudo iniciar el audio: " << ma_result_description(result) << "\n";
        ma_device_uninit(&device);
        ma_context_uninit(&context);
        return 4;
    }

    std::atomic<bool> monitoring{true};
    std::thread meter([&]() {
        while (monitoring.load()) {
            const float level = state.peak.exchange(0.0f);
            const int bars = static_cast<int>(std::clamp(level * 30.0f, 0.0f, 30.0f));
            std::cout << "\rEntrada: [" << std::string(bars, '#') << std::string(30 - bars, ' ')
                      << "] " << static_cast<int>(level * 100.0f) << "%   " << std::flush;
            std::this_thread::sleep_for(std::chrono::milliseconds(150));
        }
    });

    std::cout << "Audio activo. Habla para ver el medidor. Presiona ENTER para detener.\n";
    std::getline(std::cin, line);
    monitoring.store(false);
    meter.join();
    ma_device_stop(&device);
    std::cout << "\nPrueba terminada. " << (state.clipping.load() ? "Se detecto saturacion." : "Sin saturacion detectada.") << "\n";

    ma_device_uninit(&device);
    ma_context_uninit(&context);
    return 0;
}
