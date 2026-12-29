#include "public.sdk/source/vst/hosting/hostclasses.h"
#include "public.sdk/source/vst/hosting/module.h"
#include "public.sdk/source/vst/hosting/plugprovider.h"
#include "public.sdk/source/vst/hosting/processdata.h"
#include "pluginterfaces/vst/ivstaudioprocessor.h"
#include "pluginterfaces/vst/ivstcomponent.h"

#include <algorithm>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <string>
#include <vector>
#include <cstring>
#include <cmath>

using namespace Steinberg;
using namespace Steinberg::Vst;

struct Wav { int rate=0, channels=0, bits=0; std::vector<float> samples; };

static uint16_t u16(const unsigned char* p){ return uint16_t(p[0] | (p[1]<<8)); }
static uint32_t u32(const unsigned char* p){ return uint32_t(p[0] | (p[1]<<8) | (p[2]<<16) | (p[3]<<24)); }

static bool readWav(const std::string& path, Wav& w) {
 std::ifstream f(path,std::ios::binary); if(!f) return false;
 unsigned char h[12]; if(!f.read((char*)h,12) || std::memcmp(h,"RIFF",4) || std::memcmp(h+8,"WAVE",4)) return false;
 uint16_t format=0; std::vector<unsigned char> pcm;
 while(f) {
  unsigned char ch[8]; if(!f.read((char*)ch,8)) break;
  uint32_t n=u32(ch+4); if(n>512u*1024u*1024u) return false;
  std::vector<unsigned char> b(n); if(n && !f.read((char*)b.data(),n)) return false;
  if(!std::memcmp(ch,"fmt ",4) && n>=16){format=u16(b.data());w.channels=u16(b.data()+2);w.rate=(int)u32(b.data()+4);w.bits=u16(b.data()+14);}
  if(!std::memcmp(ch,"data",4)) pcm=std::move(b);
  if(n&1) f.seekg(1,std::ios::cur);
 }
 if(format!=1 || (w.bits!=16 && w.bits!=24 && w.bits!=32) || w.channels<1 || w.channels>2 || w.rate<8000 || pcm.empty()) return false;
 const int bytes=w.bits/8; const size_t count=pcm.size()/bytes; w.samples.resize(count);
 for(size_t i=0;i<count;i++){
  const unsigned char* p=pcm.data()+i*bytes; int32_t v=0;
  if(bytes==2) v=(int16_t)u16(p);
  else if(bytes==3){ v=(int32_t)(p[0]|(p[1]<<8)|(p[2]<<16)); if(v&0x800000)v|=~0xffffff; }
  else v=(int32_t)u32(p);
  w.samples[i]=float(double(v)/(bytes==2?32768.0:bytes==3?8388608.0:2147483648.0));
 }
 return true;
}
static bool writeWav(const std::string& path,const Wav& w) {
 std::ofstream f(path,std::ios::binary); if(!f)return false;
 // Mantener la salida del VST3 en PCM de 24 bits: evita reducir a 16 bits
 // cada inserto de la cadena y conserva mejor el margen dinámico de la voz.
 constexpr uint32_t bytesPerSample=3;
 const uint32_t bytes=(uint32_t)(w.samples.size()*bytesPerSample), rate=(uint32_t)w.rate;
 f.write("RIFF",4); uint32_t size=36+bytes; f.write((char*)&size,4); f.write("WAVEfmt ",8);
 uint32_t fmtSize=16; uint16_t format=1,ch=(uint16_t)w.channels,bits=24,align=ch*bytesPerSample; uint32_t byteRate=rate*align;
 f.write((char*)&fmtSize,4); f.write((char*)&format,2); f.write((char*)&ch,2); f.write((char*)&rate,4); f.write((char*)&byteRate,4); f.write((char*)&align,2); f.write((char*)&bits,2);
 f.write("data",4); f.write((char*)&bytes,4);
 for(float x:w.samples){
  const int32_t v=(int32_t)std::lrint((double)std::clamp(x,-1.0f,0.99999988f)*8388608.0);
  const unsigned char packed[3]={static_cast<unsigned char>(v&0xff),static_cast<unsigned char>((v>>8)&0xff),static_cast<unsigned char>((v>>16)&0xff)};
  f.write(reinterpret_cast<const char*>(packed),3);
 }
 return bool(f);
}
int main(int argc,char** argv){
 if(argc!=5){std::cerr<<"Uso: niq-vst3-process <plugin.vst3> <class-id> <entrada.wav> <salida.wav>\n";return 2;}
 Wav wav; if(!readWav(argv[3],wav)){std::cerr<<"WAV no compatible: se requiere PCM 16/24/32-bit mono o stereo.\n";return 3;}
 auto host=owned(new HostApplication()); PluginContextFactory::instance().setPluginContext(host);
 std::string error; auto module=VST3::Hosting::Module::create(argv[1],error); if(!module){std::cerr<<error;return 4;}
 VST3::Hosting::ClassInfo selected; bool found=false;
 for(const auto& ci:module->getFactory().classInfos()) if(ci.category()==kVstAudioEffectClass && ci.ID().toString()==argv[2]){selected=ci;found=true;break;}
 if(!found){std::cerr<<"Clase VST3 no encontrada.";return 5;}
 auto provider=owned(new PlugProvider(module->getFactory(),selected,true)); if(!provider->initialize()){std::cerr<<"No se pudo inicializar el VST3.";return 6;}
 IPtr<IComponent> component=provider->getComponentPtr(); IPtr<IAudioProcessor> processor=U::cast<IAudioProcessor>(component);
 if(!component||!processor||component->getBusCount(kAudio,kInput)<1||component->getBusCount(kAudio,kOutput)<1){std::cerr<<"VST3 sin buses de audio compatibles.";return 7;}
 component->activateBus(kAudio,kInput,0,true); component->activateBus(kAudio,kOutput,0,true);
 BusInfo inInfo{}; BusInfo outInfo{};
 if(component->getBusInfo(kAudio,kInput,0,inInfo)!=kResultOk || component->getBusInfo(kAudio,kOutput,0,outInfo)!=kResultOk){std::cerr<<"No se pudo consultar la configuracion de buses.";return 8;}
 if(inInfo.channelCount!=wav.channels){std::cerr<<"El plugin espera una cantidad de canales distinta al WAV.";return 8;}
 if(outInfo.channelCount<1||outInfo.channelCount>2){std::cerr<<"El plugin requiere una salida mono/stereo compatible.";return 8;}
 HostProcessData data; const int32 block=512;
 if(!data.prepare(*component,block,kSample32)){std::cerr<<"No se pudieron preparar buffers.";return 9;}
 if(data.numInputs<1||data.numOutputs<1||data.inputs[0].numChannels!=wav.channels||data.outputs[0].numChannels!=outInfo.channelCount){data.unprepare();std::cerr<<"Configuracion de canales no compatible.";return 9;}
 ProcessSetup setup{};setup.processMode=kOffline;setup.symbolicSampleSize=kSample32;setup.maxSamplesPerBlock=block;setup.sampleRate=wav.rate;
 if(processor->setupProcessing(setup)!=kResultOk||component->setActive(true)!=kResultOk||processor->setProcessing(true)!=kResultOk){data.unprepare();std::cerr<<"El plugin rechazo la configuracion de proceso.";return 10;}
 const int outChannels=outInfo.channelCount; Wav result;result.rate=wav.rate;result.channels=outChannels;result.bits=16;
 const size_t frames=wav.samples.size()/wav.channels; result.samples.resize(frames*outChannels);
 for(size_t pos=0;pos<frames;pos+=block){
  int32 n=(int32)std::min<size_t>(block,frames-pos); data.numSamples=n; data.processMode=kOffline; data.symbolicSampleSize=kSample32; data.inputParameterChanges=nullptr; data.outputParameterChanges=nullptr; data.inputEvents=nullptr; data.outputEvents=nullptr;
  for(int c=0;c<wav.channels && c<data.inputs[0].numChannels;c++) for(int32 i=0;i<n;i++) data.inputs[0].channelBuffers32[c][i]=wav.samples[(pos+i)*wav.channels+c];
  for(int c=0;c<data.outputs[0].numChannels;c++) std::fill(data.outputs[0].channelBuffers32[c],data.outputs[0].channelBuffers32[c]+n,0.0f);
  if(processor->process(data)!=kResultOk){processor->setProcessing(false);component->setActive(false);data.unprepare();std::cerr<<"El VST3 fallo al procesar audio.";return 11;}
  for(int c=0;c<outChannels;c++) for(int32 i=0;i<n;i++) result.samples[(pos+i)*outChannels+c]=data.outputs[0].channelBuffers32[c][i];
 }
 processor->setProcessing(false);component->setActive(false);data.unprepare();
 if(!writeWav(argv[4],result)){std::cerr<<"No se pudo escribir WAV de salida.";return 12;}
 std::cout<<"{\"ok\":true,\"name\":\""<<selected.name()<<"\",\"frames\":"<<frames<<",\"sampleRate\":"<<wav.rate<<"}\n";
 return 0;
}