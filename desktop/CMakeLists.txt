cmake_minimum_required(VERSION 3.25)
project(NiqStudioDesktop VERSION 0.3.0 LANGUAGES C CXX)

if(NOT WIN32)
  message(FATAL_ERROR "NIQ STUDIO AI desktop currently targets Windows 11.")
endif()

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

include(FetchContent)
FetchContent_Declare(
  miniaudio
  GIT_REPOSITORY https://github.com/mackron/miniaudio.git
  GIT_TAG 0.11.22
  GIT_SHALLOW TRUE
)
FetchContent_MakeAvailable(miniaudio)

set(SMTG_ENABLE_VST3_PLUGIN_EXAMPLES OFF CACHE BOOL "" FORCE)
set(SMTG_ENABLE_VST3_HOSTING_EXAMPLES OFF CACHE BOOL "" FORCE)
set(SMTG_ENABLE_VSTGUI_SUPPORT OFF CACHE BOOL "" FORCE)
FetchContent_Declare(
  vst3sdk
  GIT_REPOSITORY https://github.com/steinbergmedia/vst3sdk.git
  GIT_TAG v3.8.1_build_84
  GIT_SHALLOW FALSE
  GIT_SUBMODULES_RECURSE TRUE
)
FetchContent_MakeAvailable(vst3sdk)

# Use the public SDK submodule already pinned by vst3sdk FetchContent.
set(VST3_PUBLIC_SDK_DIR "${vst3sdk_SOURCE_DIR}/public.sdk")
if(NOT EXISTS "${VST3_PUBLIC_SDK_DIR}/source/vst/hosting/module_win32.cpp")
  message(FATAL_ERROR "The pinned VST3 SDK Windows module loader is missing.")
endif()

add_executable(niq-studio-audio src/main.cpp)
target_include_directories(niq-studio-audio PRIVATE "${miniaudio_SOURCE_DIR}")
target_compile_definitions(niq-studio-audio PRIVATE _CRT_SECURE_NO_WARNINGS)
if(MSVC)
  target_compile_options(niq-studio-audio PRIVATE /W4 /permissive-)
endif()
target_link_libraries(niq-studio-audio PRIVATE ole32 winmm)

add_executable(
  niq-vst3-host-test
  src/vst3_host_test.cpp
  "${VST3_PUBLIC_SDK_DIR}/source/vst/hosting/plugprovider.cpp"
  "${VST3_PUBLIC_SDK_DIR}/source/vst/hosting/module_win32.cpp"
)
target_link_libraries(niq-vst3-host-test PRIVATE sdk_hosting ole32)
if(MSVC)
  target_compile_options(niq-vst3-host-test PRIVATE /W4 /permissive-)
endif()

add_executable(
  niq-vst3-scan
  src/vst3_scan.cpp
  "${VST3_PUBLIC_SDK_DIR}/source/vst/hosting/module_win32.cpp"
)
target_link_libraries(niq-vst3-scan PRIVATE sdk_hosting ole32)
if(MSVC)
  target_compile_options(niq-vst3-scan PRIVATE /W4 /permissive-)
endif()
