#include <public.sdk/source/vst/hosting/module.h>

#include <algorithm>
#include <cctype>
#include <cstdlib>
#include <filesystem>
#include <iostream>
#include <set>
#include <string>
#include <vector>

namespace fs = std::filesystem;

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

void addBundlesUnder(const fs::path& root, std::set<std::string>& paths) {
    std::error_code ec;
    if (!fs::exists(root, ec) || !fs::is_directory(root, ec)) return;
    std::string rootExt = root.extension().string();
    std::transform(rootExt.begin(), rootExt.end(), rootExt.begin(),
                   [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
    if (rootExt == ".vst3") { paths.insert(root.string()); return; }
    fs::recursive_directory_iterator it(root, fs::directory_options::skip_permission_denied, ec), end;
    for (; it != end; it.increment(ec)) {
        if (ec) { ec.clear(); continue; }
        const auto p = it->path();
        std::string ext = p.extension().string();
        std::transform(ext.begin(), ext.end(), ext.begin(),
                       [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
        if (ext == ".vst3") {
            paths.insert(p.string());
            if (it->is_directory(ec)) it.disable_recursion_pending();
        }
    }
}
}

int main(int argc, char** argv) {
    using VST3::Hosting::Module;
    std::cout << "{\"type\":\"scan-start\"}\n";
    std::set<std::string> paths;
    for (const auto& path : Module::getModulePaths()) paths.insert(path);

    const char* roots[] = {
        std::getenv("CommonProgramW6432"),
        std::getenv("CommonProgramFiles"),
        std::getenv("ProgramFiles"),
        std::getenv("LOCALAPPDATA"),
        std::getenv("APPDATA")
    };
    for (const char* root : roots) {
        if (!root || !*root) continue;
        fs::path base(root);
        addBundlesUnder(base / "VST3", paths);
        addBundlesUnder(base / "Common" / "VST3", paths);
        addBundlesUnder(base / "Programs" / "Common" / "VST3", paths);
    }

    for (int i = 1; i < argc; ++i) addBundlesUnder(fs::path(argv[i]), paths);

    std::size_t modulesSeen = 0;
    std::size_t effectsFound = 0;
    std::size_t modulesFailed = 0;
    for (const auto& path : paths) {
        ++modulesSeen;
        std::string error;
        auto module = Module::create(path, error);
        if (!module) {
            ++modulesFailed;
            std::cout << "{\"type\":\"scan-warning\",\"message\":\"No se pudo abrir " << escapeJson(path)
                      << ": " << escapeJson(error) << "\"}\n";
            continue;
        }
        for (const auto& info : module->getFactory().classInfos()) {
            if (info.category() != "Audio Module Class") continue;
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
              << ",\"effectsFound\":" << effectsFound
              << ",\"modulesFailed\":" << modulesFailed << "}\n";
    return 0;
}
