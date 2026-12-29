#include "public.sdk/source/vst/hosting/hostclasses.h"
#include "public.sdk/source/vst/hosting/module.h"
#include "public.sdk/source/vst/hosting/plugprovider.h"
#include "public.sdk/source/vst/hosting/processdata.h"
#include "pluginterfaces/vst/ivstaudioprocessor.h"
#include "pluginterfaces/vst/ivstcomponent.h"\n#include "pluginterfaces/vst/ivstprocesscontext.h"

#include <algorithm>
#include <cmath>
#include <iostream>
#include <memory>
#include <string>
#include <vector>

using namespace Steinberg;
using namespace Steinberg::Vst;

int main(int argc, char** argv) {
    if (argc < 3) {
        std::cerr << "Uso: niq-vst3-host-test <ruta.vst3> <class-id>\n";
        return 2;
    }

    const std::string modulePath = argv[1];
    const std::string wantedId = argv[2];
    auto host = owned(new HostApplication());
    PluginContextFactory::instance().setPluginContext(host);

    std::string error;
    auto module = VST3::Hosting::Module::create(modulePath, error);
    if (!module) {
        std::cerr << "No se pudo abrir el modulo VST3: " << error << "\n";
        return 3;
    }

    const auto factory = module->getFactory();
    VST3::Hosting::ClassInfo selected;
    bool found = false;
    for (const auto& info : factory.classInfos()) {
        if (info.category() == kVstAudioEffectClass && info.ID().toString() == wantedId) {
            selected = info;
            found = true;
            break;
        }
    }
    if (!found) {
        std::cerr << "No se encontro la clase de efecto solicitada en el modulo.\n";
        return 4;
    }

    auto provider = owned(new PlugProvider(factory, selected, true));
    if (!provider->initialize()) {
        std::cerr << "El plugin no pudo inicializarse con el host VST3.\n";
        return 5;
    }
    IPtr<IComponent> component = provider->getComponentPtr();
    if (!component) {
        std::cerr << "El plugin no entrego IComponent.\n";
        return 6;
    }
    IPtr<IAudioProcessor> processor = U::cast<IAudioProcessor>(component);
    if (!processor) {
        std::cerr << "El plugin no implementa IAudioProcessor.\n";
        return 7;
    }

    const int32 inputBuses = component->getBusCount(kAudio, kInput);
    const int32 outputBuses = component->getBusCount(kAudio, kOutput);
    if (inputBuses < 1 || outputBuses < 1) {
        std::cerr << "El plugin no tiene buses de audio de entrada y salida.\\n";
        return 9;
    }
    component->activateBus(kAudio, kInput, 0, true);
    component->activateBus(kAudio, kOutput, 0, true);

    HostProcessData data;
    if (!data.prepare(*component, 128, kSample32)) {
        std::cerr << "No se pudieron preparar los buffers de audio VST3.\\n";
        return 10;
    }
    data.processMode = kRealtime;
    data.symbolicSampleSize = kSample32;
    data.numSamples = 128;
    data.inputParameterChanges = nullptr;
    data.outputParameterChanges = nullptr;
    data.inputEvents = nullptr;
    data.outputEvents = nullptr;

    ProcessSetup setup {};
    setup.processMode = kRealtime;
    setup.symbolicSampleSize = kSample32;
    setup.maxSamplesPerBlock = 128;
    setup.sampleRate = 48000.0;
    if (processor->setupProcessing(setup) != kResultOk) {
        data.unprepare();
        std::cerr << "El plugin rechazo setupProcessing.\\n";
        return 11;
    }
    if (component->setActive(true) != kResultOk) {
        data.unprepare();
        std::cerr << "No se pudo activar el componente VST3.\\n";
        return 12;
    }
    if (processor->setProcessing(true) != kResultOk) {
        component->setActive(false);
        data.unprepare();
        std::cerr << "No se pudo iniciar el procesamiento VST3.\\n";
        return 13;
    }

    std::vector<std::vector<Sample32>> inputs;
    std::vector<std::vector<Sample32>> outputs;
    for (int32 b = 0; b < data.numInputs; ++b) {
        for (int32 c = 0; c < data.inputs[b].numChannels; ++c) {
            inputs.emplace_back(128, 0.0f);
            auto& buffer = inputs.back();
            for (std::size_t n = 0; n < buffer.size(); ++n)
                buffer[n] = 0.08f * std::sin(2.0 * 3.141592653589793 * 440.0 * static_cast<double>(n) / 48000.0);
            data.inputs[b].channelBuffers32[c] = buffer.data();
        }
    }
    for (int32 b = 0; b < data.numOutputs; ++b) {
        for (int32 c = 0; c < data.outputs[b].numChannels; ++c) {
            outputs.emplace_back(128, 0.0f);
            data.outputs[b].channelBuffers32[c] = outputs.back().data();
        }
    }

    const tresult processResult = processor->process(data);
    processor->setProcessing(false);
    component->setActive(false);
    data.unprepare();

    if (processResult != kResultOk) {
        std::cerr << "El plugin fue cargado, pero fallo su llamada process().\n";
        return 13;
    }
    std::cout << "{\"ok\":true,\"name\":\"" << selected.name()
              << "\",\"vendor\":\"" << selected.vendor()
              << "\",\"inputBuses\":" << inputBuses
              << ",\"outputBuses\":" << outputBuses
              << ",\"processedFrames\":128}\n";
    return 0;
}
