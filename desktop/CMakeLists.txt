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

# The SDK's public.sdk gitlink is not materialized consistently by CMake's
# FetchContent on Windows runners. Clone the exact pinned source explicitly.
set(VST3_PUBLIC_SDK_DIR "\${CMAKE_BINARY_DIR}/vst3-public-sdk")
if(NOT EXISTS "\${VST3_PUBLIC_SDK_DIR}/source/vst/hosting/module_win32.cpp")
  execute_process(
    COMMAND git clone https://github.com/steinbergmedia/vst3_public_sdk.git "\${VST3_PUBLIC_SDK_DIR}"
    RESULT_VARIABLE VST3_CLONE_RESULT
    OUTPUT_QUIET
    ERROR_VARIABLE VST3_CLONE_ERROR
  )
  if(NOT VST3_CLONE_RESULT EQUAL 0)
    message(FATAL_ERROR "Could not clone Steinberg public VST3 SDK: \${VST3_CLONE_ERROR}")
  endif()
  execute_process(
    COMMAND git -C "\${VST3_PUBLIC_SDK_DIR}" checkout 586dc5e6c8012c3e4b01c79389375cbe96bdb1da
    RESULT_VARIABLE VST3_CHECKOUT_RESULT
    OUTPUT_QUIET
    ERROR_VARIABLE VST3_CHECKOUT_ERROR
  )
  if(NOT VST3_CHECKOUT_RESULT EQUAL 0)
    message(FATAL_ERROR "Could not pin Steinberg public VST3 SDK: \${VST3_CHECKOUT_ERROR}")
  endif()
endif()

add_executable(niq-studio-audio src/main.cpp)
target_include_directories(niq-studio-audio PRIVATE "\${miniaudio_SOURCE_DIR}")
target_compile_definitions(niq-studio-audio PRIVATE _CRT_SECURE_NO_WARNINGS)
if(MSVC)
  target_compile_options(niq-studio-audio PRIVATE /W4 /permissive-)
endif()
target_link_libraries(niq-studio-audio PRIVATE ole32 winmm)

add_executable(
  niq-vst3-scan
  src/vst3_scan.cpp
  "\${VST3_PUBLIC_SDK_DIR}/source/vst/hosting/module_win32.cpp"
)
target_link_libraries(niq-vst3-scan PRIVATE sdk_hosting ole32)
if(MSVC)
  target_compile_options(niq-vst3-scan PRIVATE /W4 /permissive-)
endif()
