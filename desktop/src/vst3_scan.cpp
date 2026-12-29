#include <public.sdk/source/vst/hosting/module.h>
#include <pluginterfaces/vst/ivstcomponent.h>

#include <iostream>
#include <string>

namespace {
std::string escapeJson(const std::string& value) {
    std::string out;
    out.reserve(value.size() + 8);
    for (const unsigned char ch : value) {
        switch (ch) {
            case '\\': out += "\\\\"; break;
            case '"': out += "\\\""; break;
            case '\n': out += "\\n"; break;
            case '\r': out += "\\r"; break;
            case '\t': out += "\\t"; break;
            default: if (ch >= 0x20) out += static_cast<char>(ch); break;
        }
    }
    return out;
}
}

int main() {
    using namespace Steinberg;
    using VST3::Hosting::Module;
    std::cout << "{\"type\":\"scan-start\"}\n";
    std::size_t modulesSeen = 0;
    std::size_t effectsFound = 0;

    for (const auto& path : Module::getModulePaths()) {
        ++modulesSeen;
        std::string error;
        auto module = Module::create(path, error);
        if (!module) {
            std::cerr << "VST3 scan skipped: " << path << " (" << error << ")\n";
            continue;
        }
        for (const auto& info : module->getFactory().classInfos()) {
            if (info.category() != kVstAudioEffectClass) continue;
            ++effectsFound;
            std::cout << "{\"type\":\"plugin\",\"path\":\"" << escapeJson(path)
                      << "\",\"name\":\"" << escapeJson(info.name())
                      << "\",\"vendor\":\"" << escapeJson(info.vendor())
                      << "\",\"version\":\"" << escapeJson(info.version())
                      << "\",\"classId\":\"" << escapeJson(info.ID().toString())
                      << "\"}\n";
        }
    }
    std::cout << "{\"type\":\"scan-complete\",\"modulesSeen\":" << modulesSeen
              << ",\"effectsFound\":" << effectsFound << "}\n";
    return 0;
}
