cmake_minimum_required(VERSION 3.21)
project(NiqStudioDesktop VERSION 0.1.0 LANGUAGES C CXX)

if(NOT WIN32)
  message(FATAL_ERROR "NIQ STUDIO AI desktop MVP currently targets Windows 11.")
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
FetchContent_GetProperties(miniaudio)
if(NOT miniaudio_POPULATED)
  FetchContent_Populate(miniaudio)
endif()

add_executable(niq-studio-audio src/main.cpp)
target_include_directories(niq-studio-audio PRIVATE "${miniaudio_SOURCE_DIR}")
target_compile_definitions(niq-studio-audio PRIVATE _CRT_SECURE_NO_WARNINGS)
if(MSVC)
  target_compile_options(niq-studio-audio PRIVATE /W4 /permissive-)
endif()
target_link_libraries(niq-studio-audio PRIVATE ole32 winmm)
