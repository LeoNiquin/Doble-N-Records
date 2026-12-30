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

void addBundlesUnder(const fs::path& root, std::set<std::string>& paths,
                    std::vector<std::string>& warnings) {
    std::error_code ec;
    const auto status = fs::status(root, ec);
    if (ec) {
        warnings.push_back("No se puede acceder a la carpeta '" + root.string() +
                           "'. Windows informó: " + ec.message());
        return;
    }
    if (!fs::exists(status)) {
        warnings.push_back("La carpeta no existe: " + root.string());
        return;
    }
    if (!fs::is_directory(status)) {
        warnings.push_back("La ruta seleccionada no es una carpeta: " + root.string());
        return;
    }
    std::string rootExt = root.extension().string();
    std::transform(rootExt.begin(), rootExt.end(), rootExt.begin(),
                   [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
    if (rootExt == ".vst3") { paths.insert(root.string()); return; }

    fs::recursive_directory_iterator it(root, fs::directory_options::none, ec), end;
    if (ec) {
        warnings.push_back("Sin permiso para leer '" + root.string() +
                           "': " + ec.message());
        return;
    }
    for (; it != end; it.increment(ec)) {
        if (ec) {
            warnings.push_back("No se pudo leer una subcarpeta de '" + root.string() +
                               "': " + ec.message());
            ec.clear();
            continue;
        }
        const auto p = it->path();
        std::string ext = p.extension().string();
        std::transform(ext.begin(), ext.end(), ext.begin(),
                       [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
        if (ext == ".vst3") {
            paths.insert(p.string());
            std::error_code typeError;
            if (it->is_directory(typeError)) it.disable_recursion_pending();
            if (typeError) warnings.push_back("No se pudo comprobar '" + p.string() +
                                              "': " + typeError.message());
        }
    }
}
}

int main(int argc, char** argv) {
    using VST3::Hosting::Module;
    std::cout << "{\"type\":\"scan-start\"}\n";
    std::set<std::string> paths;
    std::vector<std::string> warnings;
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
        addBundlesUnder(base / "VST3", paths, warnings);
        addBundlesUnder(base / "Common" / "VST3", paths, warnings);
        addBundlesUnder(base / "Programs" / "Common" / "VST3", paths, warnings);
    }

    for (int i = 1; i < argc; ++i) addBundlesUnder(fs::path(argv[i]), paths, warnings);
    for (const auto& warning : warnings)
        std::cout << "{\"type\":\"scan-warning\",\"message\":\"" << escapeJson(warning) << "\"}\n";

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
