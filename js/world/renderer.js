/* WebGL2 world renderer: procedural ocean & terrain drawn from the signed-distance field and climate data.
   반실사풍 입체 전략 지도 — 지형은 색만이 아니라 높낮이·표면·식생 밀도·실루엣·그림자로 나눈다.
     · 높이: 저지대 구릉(지역마다 평탄/기복) + 산맥(기후 자료의 고도를 따라 이어지는 능선 — 등고선을 따르는 평행 능선 +
             능선형 잡음 + 가지 능선), 강을 따라 파인 골짜기, 해안 절벽
     · 생태: 기온·습도·고도·해안 거리로 사막(사구·자갈·암반) / 스텝 / 들판(평탄·건조 풀·흙) / 초원(구릉·푸른 풀·드문 나무) /
             숲(활엽·침엽·열대, 덩어리와 공터, 가장자리는 점점 성기게) / 툰드라(이끼·낮은 관목·남은 눈) / 암반 / 눈·빙상
     · 강: 강 거리장(geo 텍스처 B)을 따라 굽이치며 하류로 갈수록 넓어지고, 강변 식생·하구 모래톱
     · 바다: 연해(모래 바닥·암초가 비침) → 대륙붕 → 심해로 깊어지는 색, 너울·풍랑·잔물결이 서로 다른 크기와 빠르기,
             해안으로 밀려와 부서지는 포말(늘 켜진 외곽선이 아님), 찬 바다의 빙산·유빙·부빙
   육지·바다 경계와 빙산·유빙은 js/world/geo.js의 판정과 같은 식이다. 조정값은 G.FX. */
(function (G) {
  'use strict';

  var VS = '#version 300 es\n' +
    'in vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }';

  var HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uGeo;
uniform sampler2D uClim;
uniform sampler2D uTerrainDetail;
uniform sampler2D uHydro;
uniform sampler2D uCourse;
uniform highp sampler2DArray uTerrainPatches;
uniform vec4 uPatchRects[32];
uniform float uPatchLayers[32];
uniform vec3 uTreeLevels;
uniform vec3 uSnowLevels;
uniform vec2 uLatitudeBands;
uniform int uPatchCount;
uniform float uPatchSide;
uniform vec2 uDetailSize;
uniform vec4 uHydroRect;
uniform float uDetailOn;
uniform float uHydroOn;
uniform vec4 uCalendar; // 월, 일, 결빙 위도, 여분
uniform highp sampler2DArray uOcean;
uniform vec4 uOptics; // IOR, transmission, specular, roughness
uniform vec4 uAbsorption; // RGB 흡수 계수, 해안 거리로 추정한 수심 배율
uniform vec4 uOceanFlow; // Blender 법선 세기, 반복 크기, 흐름, 포말
uniform vec2 uOceanTime; // 장수, 재생 주기
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uZoom;
uniform float uLandZoom; // 무대 좌표의 지형 배율. 창 크기·화질과 무관하다.
uniform vec2 uForestZoom;
uniform vec4 uGrove, uShoulder, uHillHeight;
uniform vec4 uMapTone, uMarsh, uPolar, uFloeLook, uGlacier, uHeadland;
uniform vec3 uSunGrass, uSoftGrass, uHillMoss, uHillLight, uHillShade;
uniform float uTime;
uniform vec2 uWind;
uniform float uCloud;
uniform float uEdge;
uniform float uMode;
uniform float uDusk;
uniform float uStorm;
uniform float uQuality;
uniform vec2 uBattleOrigin; // 해전 한가운데의 세계 좌표
uniform float uBattleZoom;  // 해전 좌표와 세계 좌표를 잇는 CSS px/degree
uniform vec4 uT0;   // relief, mountain, forest, treeSize
uniform vec4 uT1;   // snowline, river, beach, detail
uniform vec4 uAlpineArea; // 경위도와 반경
uniform vec4 uAlpineElevations; // 초원 상한·암봉 시작·설선 하단·설선 상단
uniform vec3 uAlpineShape; // 골짜기 폭, 암릉 음영과 눈이 쌓이지 않는 암벽
uniform vec3 uAlpineMeadow, uAlpineRock, uAlpineSnow;
uniform vec4 uLandLook; // 잔기복, 암벽 경사 시작·끝, 얕은 수면 폭
uniform float uRiverBank;
uniform vec4 uShelfTint,uChannelTint,uBasinTint,uFreshRipple,uFreshBed,uFreshCurrent;
uniform vec4 uBroadRiver,uRiverReach,uRiverMotion,uRiverHigh,uRiverLow;
uniform vec3 uEstuaryMix;
uniform vec4 uLandProjection; // 고도 투영 배율·기준 고도·물가 완충 범위
uniform float uReliefCell;
uniform float uReliefMax;
uniform int uReliefIterations;
uniform int uNeighborRadius;
uniform int uNoiseOctaves;
uniform int uShadowSteps;
uniform int uTreeLayers;
uniform vec4 uInlandRects[4];
uniform int uInlandCount;
uniform float uInlandFeather;
uniform highp sampler2DArray uGround;
uniform vec3 uGroundLook; // 사용, 반복 거리, 재질 비중
uniform vec4 uPlainLook; // 풀결 크기, 평지 재질 비중, 강변 초지 폭, 강변 풀의 영향
uniform vec4 uGrassTone;
uniform vec4 uRiverEdge; // 둑에서 물속까지 이어지는 돌·반사·여울·모래톱
uniform vec4 uRiverSilt,uRiffles;
uniform vec4 uFieldLight; // 숲 바닥, 햇빛, 음지와 멀리 보이는 능선
uniform vec4 uUndergrowth;
uniform vec4 uSavannaBounds, uSavannaTint; // 아프리카 초원의 범위와 마른 풀빛
uniform vec4 uDryGrass, uGrassSwath, uSandDrift, uSandColor; // 초원과 사구의 빛, 풀 무리와 모래 능선
uniform vec4 uSeasonSnow; // 위도, 북반구 피복, 남반구 피복, 잡음 배율
uniform float uSnowFeather;
uniform vec4 uSnowDrift;
uniform vec4 uSnowPile; // 눈턱 너비와 높이, 바깥 접촉 그림자의 너비와 짙기
uniform vec3 uSnowGrain;
uniform vec4 uSnowDust; // 풀밭 눈가루가 보이는 계절 범위, 결 크기와 짙기
uniform vec4 uCoastSites[48];
uniform int uCoastCount;
uniform vec3 uCoastLook; // 모래 폭, 얕은 물 폭, 투명한 연안 범위
uniform vec4 uMicroSites[8];
uniform int uMicroCount;
uniform float uOasisGreen;
uniform vec3 uBiomeRelief; // 사구 높낮이, 급경사 적설의 시작·끝
uniform float uSandRipple;
uniform vec2 uDuneTexture;
uniform vec4 uW0;   // shelf, wave, whitecap, glint
uniform vec4 uW1;   // shallow rgb, foam
uniform vec4 uW2;   // deep rgb, cloud
uniform vec4 uW3;   // lagoon rgb, berg
uniform vec4 uW4;   // abyss rgb (가장 깊은 바다 색), rough (먼바다일수록 거칠어지는 정도)
uniform vec4 uW5;   // 큰 너울 청록 명암, 잔물결, 배경 물마루 선, 여분
uniform vec4 uWavePaint; // 너울의 빛, 부서지는 거품, 빙산 단면, 원경을 간략히 그릴지
uniform vec4 uBreakers; // 쇄파 시작 풍속, 포말 상한, 잔결의 기울기, 물마루 투과광
uniform vec4 uPackIce; // 유빙 간격의 기준 크기, 물길 폭, 피복률, 시작 위도
uniform vec4 uSurface; // 항해/해전 법선 세기, 파면 반사, 하늘빛
uniform vec4 uSheen;   // 반짝임 폭, 밝기 상한, 따뜻한 빛, 기본 지도 명암
uniform vec4 uCoastSurface; // 연안 법선·명암, 먼바다 명암, 전환 거리(해안 텍셀)
uniform vec3 uWaterSun;
uniform vec2 uCloudK;    // 구름 무늬의 자리 (카메라 이동·바람에 밀린 만큼 — 화면 한가운데 기준)
uniform vec2 uCloudDir;  // 구름이 흘러가는 방향 (= 바람이 부는 쪽, 단위 벡터)
uniform vec4 uCloudForm; // 구름 모양: 바람 방향으로 늘어남, 구름길(줄), 크기, 쌘구름(뭉게뭉게 솟은 정도)
out vec4 outColor;
const float TPD = 4096.0/360.0;
uniform vec4 uBeachSwash; // 밀려오는 주기, 차오르는 끝, 물러나는 끝, 해변 너비
uniform vec2 uTideFlat; // 간석지에서 큰 물이 드나드는 무대 시간과 최대 물막 너비 배수
float beachRun(vec2 ll){
  float phase=fract(uTime/uBeachSwash.x+.08*sin(radians(ll.x)*79.0+ll.y*.73)+.04*sin(ll.y*2.7-radians(ll.x)*51.0));
  return phase<uBeachSwash.y?smoothstep(0.0,uBeachSwash.y,phase):
    1.0-smoothstep(uBeachSwash.y,uBeachSwash.z,phase);
}
const vec3 SUN = vec3(-0.55, 0.50, 0.67);
const vec2 SUNXY = vec2(-0.7399, 0.6727);

uint hashu(ivec2 p){ uint h = (uint(p.x) * 0x27d4eb2du) ^ (uint(p.y) * 0x165667b1u);
  h ^= h >> 15u; h *= 0x85ebca6bu; h ^= h >> 13u; h *= 0xc2b2ae35u; h ^= h >> 16u; return h; }
float hash(ivec2 p){ return float(hashu(p)) * (1.0/4294967296.0); }
float vnoise(vec2 p){ vec2 i = floor(p); vec2 f = p - i; vec2 u = f*f*(3.0-2.0*f); ivec2 q = ivec2(i);
  float a = hash(q), b = hash(q+ivec2(1,0)), c = hash(q+ivec2(0,1)), d = hash(q+ivec2(1,1));
  return a + (b-a)*u.x + (c-a)*u.y + (a-b-c+d)*u.x*u.y; }
vec3 vnoised(vec2 p){ vec2 i = floor(p); vec2 f = p - i; vec2 u = f*f*(3.0-2.0*f); vec2 du = 6.0*f*(1.0-f); ivec2 q = ivec2(i);
  float a = hash(q), b = hash(q+ivec2(1,0)), c = hash(q+ivec2(0,1)), d = hash(q+ivec2(1,1));
  return vec3(a + (b-a)*u.x + (c-a)*u.y + (a-b-c+d)*u.x*u.y, du*(vec2(b-a, c-a) + (a-b-c+d)*u.yx)); }
const mat2 ROT = mat2(0.80, 0.60, -0.60, 0.80);
// 기울기 잡음(5차 보간): 값 잡음의 네모난 결이 드러나지 않는다 — 문턱값으로 가르는 무늬(숲 덩어리·사구 바다·눈 조각)에 쓴다
float gnoise(vec2 p){ vec2 i = floor(p); vec2 f = p - i; vec2 u = f*f*f*(f*(f*6.0 - 15.0) + 10.0); ivec2 q = ivec2(i);
  vec2 ga = vec2(hash(q), hash(q+ivec2(57,113)))*2.0 - 1.0, gb = vec2(hash(q+ivec2(1,0)), hash(q+ivec2(58,113)))*2.0 - 1.0;
  vec2 gc = vec2(hash(q+ivec2(0,1)), hash(q+ivec2(57,114)))*2.0 - 1.0, gd = vec2(hash(q+ivec2(1,1)), hash(q+ivec2(58,114)))*2.0 - 1.0;
  float a = dot(ga, f), b = dot(gb, f - vec2(1.0,0.0)), c = dot(gc, f - vec2(0.0,1.0)), d = dot(gd, f - vec2(1.0,1.0));
  return 0.5 + 0.75*mix(mix(a, b, u.x), mix(c, d, u.x), u.y); }
float fbm(vec2 p, int oct){ float s = 0.0, a = 0.5, n = 0.0; for(int i=0;i<min(oct,uNoiseOctaves);i++){ s += a*vnoise(p); n += a; p = ROT*p*2.03 + vec2(13.1,7.7); a *= 0.5; } return s/n; }
float gfbm(vec2 p, int oct){ float s = 0.0, a = 0.5, n = 0.0; for(int i=0;i<min(oct,uNoiseOctaves);i++){ s += a*gnoise(p); n += a; p = ROT*p*2.03 + vec2(13.1,7.7); a *= 0.5; } return s/n; }
vec3 fbmd(vec2 p, int oct){ vec3 s = vec3(0.0); float a = 0.5, n = 0.0; mat2 m = mat2(1.0); for(int i=0;i<min(oct,uNoiseOctaves);i++){ vec3 v = vnoised(m*p + vec2(float(i)*13.1, float(i)*7.7)); s += a*vec3(v.x, v.yz*m); n += a; m = ROT*m*2.03; a *= 0.5; } return s/n; }
// 보로노이: (가장 가까운 점까지, 두 번째까지, 가장 가까운 칸의 무작위 값)
// 가장 가까운 칸을 다 찾은 뒤 그 칸의 무늬 번호만 한 번 만든다.
vec3 voro(vec2 x){ vec2 n = floor(x); vec2 f = x - n; float f1 = 8.0, f2 = 8.0; ivec2 nearest = ivec2(n);
  for(int j=-uNeighborRadius;j<=uNeighborRadius;j++) for(int i=-uNeighborRadius;i<=uNeighborRadius;i++){ ivec2 c = ivec2(n) + ivec2(i,j);
    vec2 r = vec2(float(i), float(j)) + vec2(hash(c), hash(c+ivec2(37,17))) - f; float d = dot(r,r);
    if (d < f1) { f2 = f1; f1 = d; nearest = c; } else if (d < f2) f2 = d; }
  return vec3(sqrt(f1), sqrt(f2), hash(nearest+ivec2(11,91))); }
float dsmooth(float a, float b, float x){ float t = clamp((x-a)/(b-a), 0.0, 1.0); return 6.0*t*(1.0-t)/(b-a); }
float band(float x, float a, float b, float c, float d){ return smoothstep(a, b, x) * (1.0 - smoothstep(c, d, x)); }

float coastNoise(vec2 ll){ vec2 p = ll + vec2(180.0, 90.0);
  return (vnoise(p*3.0)-0.5)*1.1 + (vnoise(p*9.0+17.3)-0.5)*0.56 + (vnoise(p*27.0+41.7)-0.5)*0.26; }
vec2 uvOf(vec2 ll){ return vec2((ll.x + 180.0)/360.0, (90.0 - ll.y)/180.0); }
float sdfTex(vec4 g){ float sf = (g.r*255.0-128.0)/16.0; float sc = (g.g*255.0-128.0)/2.0; float w = smoothstep(6.0, 7.5, abs(sf)); return mix(sf, sc, w); }
float rivTex(vec4 g){ return (1.0 - g.b) * 8.0; }
float coarseHeight(vec2 ll){vec2 d=textureLod(uTerrainDetail,uvOf(ll),0.0).rg;return d.r*65280.0+d.g*255.0-12000.0;}
float realElevation(vec2 ll){
  vec4 d=textureLod(uTerrainDetail,uvOf(ll),0.0);float h=d.r*65280.0+d.g*255.0-12000.0;
  for(int i=0;i<uPatchCount;i++){vec4 r=uPatchRects[i];vec2 q=vec2((ll.x-r.x)/r.z,(r.y+r.w-ll.y)/r.w);
    if(any(lessThan(q,vec2(0.0)))||any(greaterThan(q,vec2(1.0))))continue;
    vec2 v=textureLod(uTerrainPatches,vec3(q,uPatchLayers[i]),0.0).rg;float fine=v.r*65280.0+v.g*255.0-12000.0;
    float edge=smoothstep(0.0,.08,min(min(q.x,q.y),min(1.0-q.x,1.0-q.y)));h=mix(h,fine,edge);break;
  }return h;
}
vec2 elevationStep(vec2 ll){
  vec2 coarse=vec2(360.0,180.0)/uDetailSize;
  for(int i=0;i<uPatchCount;i++){vec4 r=uPatchRects[i];vec2 q=vec2((ll.x-r.x)/r.z,(ll.y-r.y)/r.w);if(any(lessThan(q,vec2(0.0)))||any(greaterThan(q,vec2(1.0))))continue;float edge=smoothstep(0.0,.08,min(min(q.x,q.y),min(1.0-q.x,1.0-q.y)));return mix(coarse,r.zw/uPatchSide,edge);}
  return coarse;
}
vec4 biomeWeights(float b){return b==13.0?vec4(1,0,0,0):b==11.0?vec4(0,0,0,1):b>=1.0&&b<=6.0||b==14.0?vec4(0,1,0,0):vec4(0,0,1,0);}
vec4 biomeBlend(vec2 ll, out float snowBiome, out float savannaBiome, out float mangroveBiome, out float temperate, out vec2 wetPlain){
  vec2 p=uvOf(ll)*uDetailSize-.5;ivec2 c=ivec2(floor(p));vec2 t=fract(p);vec4 w=vec4(0.0);
  snowBiome=0.0;savannaBiome=0.0;mangroveBiome=0.0;temperate=0.0;wetPlain=vec2(0);
  for(int j=0;j<2;j++)for(int i=0;i<2;i++){
    ivec2 q=c+ivec2(i,j);q.x=(q.x+int(uDetailSize.x))%int(uDetailSize.x);q.y=clamp(q.y,0,int(uDetailSize.y)-1);
    float b=floor(texelFetch(uTerrainDetail,q,0).b*255.0+.5);
    float weight=(i==0?1.0-t.x:t.x)*(j==0?1.0-t.y:t.y);
    w+=biomeWeights(b)*weight;
    if(b==6.0||b==11.0)snowBiome+=weight;
    if(b==7.0||b==9.0)savannaBiome+=weight;
    if(b==14.0)mangroveBiome+=weight;
    if(b==4.0||b==5.0||b==12.0)temperate+=weight;
    if(b==1.0||b==2.0||b==14.0)wetPlain.x+=weight;
    if((b>=7.0&&b<=10.0)||b==12.0)wetPlain.y+=weight;
  }
  return w;
}
vec2 hydroUV(vec2 ll){
  float dx=mod(ll.x-uHydroRect.x+540.0,360.0)-180.0;
  return vec2(dx,ll.y-uHydroRect.y)/uHydroRect.zw;
}
vec4 hydroAt(vec2 ll){
  if(uHydroOn<.5)return vec4(4.0,0.0,0.0,0.0);
  vec2 uv=hydroUV(ll);
  if(any(lessThan(uv,vec2(0.0)))||any(greaterThan(uv,vec2(1.0))))return vec4(4.0,0.0,0.0,0.0);
  vec4 d=texture(uHydro,uv);float sd=(d.r*65280.0+d.g*255.0-32768.0)/8192.0;
  return vec4(sd,d.b,d.a,1.0);
}
float oasisDistance(vec2 ll){float best=4.0;for(int i=0;i<uMicroCount;i++){vec4 r=uMicroSites[i];vec2 d=vec2((mod(ll.x-r.x+540.0,360.0)-180.0)*cos(ll.y*.01745329252)/1.15,(ll.y-r.y)*1.2);best=min(best,length(d)-r.z);}return best;}
// 호수 판정과 오아시스 거리는 같은 지점의 물빛·물가·식생에도 쓴다.
float baseShore(vec2 ll,float base,out bool lakeBed,out float oasis){
  lakeBed=uDetailOn>.5&&textureLod(uTerrainDetail,uvOf(ll),0.0).a>96.0/255.0;
  oasis=uDetailOn>.5?oasisDistance(ll):4.0;
  if(!lakeBed)base+=coastNoise(ll);
  if(uDetailOn>.5)base=min(base,oasis*TPD);
  return base;
}
float joinedShore(float base,vec4 hyd){return hyd.y>.1?min(base,hyd.x*TPD):base;}
float terrainSdf(vec2 ll,float base){
  bool lakeBed; float oasis;
  return joinedShore(baseShore(ll,base,lakeBed,oasis),hydroAt(ll));
}
float terrainLift(vec2 ll){
  if(uDetailOn<.5)return 0.0;
  float s=terrainSdf(ll,sdfTex(textureLod(uGeo,uvOf(ll),0.0)))/TPD;
  if(s<=uLandProjection.z)return 0.0;
  vec2 q=floor(ll/uReliefCell)*uReliefCell,t=(ll-q)/uReliefCell;
  float h=mix(mix(coarseHeight(q),coarseHeight(q+vec2(uReliefCell,0)),t.x),mix(coarseHeight(q+vec2(0,uReliefCell)),coarseHeight(q+vec2(uReliefCell)),t.x),t.y);
  return min(uReliefMax,min(max(0.0,h-uLandProjection.y)*uLandProjection.x,max(0.0,s-uLandProjection.z)*uLandProjection.w));
}
vec2 groundCoordinate(vec2 screenLL){
  vec2 ll=screenLL;
  // 첫 높이를 다시 구하지 않고, 다음 위도가 완전히 같아지면 거기서 멈춘다.
  for(int i=0;i<uReliefIterations;i++){
    float lift=terrainLift(ll);
    if(i==0&&lift<=0.0)break;
    float y=mix(ll.y,screenLL.y-lift,.65);
    if(y==ll.y)break;
    ll.y=y;
  }
  return ll;
}
bool frozenRiver(vec2 ll){float m=ll.y<0.0?mod(uCalendar.x+5.0,12.0)+1.0:uCalendar.x;return abs(ll.y)>=uCalendar.z&&mod(floor(uCalendar.w/pow(2.0,m-1.0)),2.0)>.5;}
// 호숫가 자갈밭은 물에 잠길수록 윤곽이 사라진다.
vec3 gravel(vec2 p,float grain){
  vec3 v=voro(ROT*p*vec2(89.,108.)+.24*grain);
  float r=.12+.31*v.z;
  float stone=(1.-smoothstep(r*.64,r+.048,v.x))*smoothstep(0.,.11,v.y-v.x);
  float light=clamp(.62+.28*v.z+.53*(grain-.5)-.52*v.x,0.,1.);
  return vec3(stone,light,v.z);
}
// 강을 따라 잰 거리가 한 바퀴 돌아도 앞뒤의 물결이 끊어지지 않게 양 끝의 값을 이어 쓴다.
float currentNoise(float phase,float lane,int period){
  vec2 cell=vec2(fract(phase)*float(period),lane);
  ivec2 a=ivec2(floor(cell)),b=ivec2((a.x+1)%period,a.y);
  vec2 f=fract(cell);f=f*f*(3.-2.*f);
  return mix(mix(hash(a),hash(b),f.x),mix(hash(a+ivec2(0,1)),hash(b+ivec2(0,1)),f.x),f.y);
}
// 물길 중앙으로 갈수록 깊어지는 물빛. 둑에서 강심까지의 거리를 따라 길게 빛나는 결만 흘린다.
vec3 riverSurface(vec2 ll,vec2 p,float d,float flag,float height,float moisture,float nearView){
  vec2 uv=hydroUV(ll),arc=texture(uCourse,uv).rg*2.-1.;
  // 굽이에서 이웃한 두 선분의 위상이 상쇄돼도 얕은 물빛이 가느다란 틈처럼 끊기지 않게 한다.
  vec2 stride=1./vec2(textureSize(uCourse,0));
  float breadth=max(length(arc),max(length(texture(uCourse,uv+stride).rg*2.-1.),
                                    length(texture(uCourse,uv-stride).rg*2.-1.)));
  float wide=max(smoothstep(.61,.99,breadth),smoothstep(uBroadRiver.x,uBroadRiver.y,d));
  float upper=smoothstep(uRiverReach.z,uRiverReach.w,height)*(1.-.68*wide);
  float pool=gnoise(ROT*p*4.6),bend=gnoise(p*10.7+.58*pool);
  // 강의 경계는 그대로 두고 두 둑이 빛을 받는 방향만 다르게 정한다.
  vec2 sun=SUNXY*uRiverBank*.45;
  float light=smoothstep(-.015,.015,hydroAt(ll-sun).x-hydroAt(ll+sun).x);
  // 둑을 따라 번갈아 나타나는 자갈 여울과 깊게 팬 웅덩이. 수로 좌표는 옮기지 않는다.
  float bars=gnoise(ROT*p*18.+pool*2.4);
  float shoal=smoothstep(.27,.79,bars+.4*(bend-.5));
  float shelfWidth=mix(uRiverHigh.a,uRiverLow.a,wide)*(.22+.58*light+.34*bend+shoal*1.12);
  float shelf=1.-smoothstep(0.,shelfWidth,d);
  float lip=1.-smoothstep(0.,shelfWidth*uFreshCurrent.z,d);
  vec3 deep=mix(uRiverLow.rgb,uRiverHigh.rgb,upper);
  float dry=1.-smoothstep(.19,.55,moisture);
  float flood=smoothstep(.51,.56,flag)*(1.-upper);
  vec3 sediment=vec3(.30,.43,.37);
  deep=mix(deep,sediment,max(dry,flood)*uBasinTint.w);
  // 지류와 본류가 만날 때 강폭 자료의 이음매에서 갑자기 맑은 물로 바뀌지 않도록 한다.
  float load=mix(.81,1.,wide)*(1.-upper)*smoothstep(.47,.76,moisture)*(1.-smoothstep(14.,28.,abs(ll.y)));
  deep=mix(deep,uRiverSilt.rgb,load*uRiverSilt.w);
  vec3 edge=mix(uShelfTint.rgb,vec3(.54,.70,.55),max(dry,wide*(1.-upper))*smoothstep(.26,.78,pool));
  vec3 col=mix(deep,edge,shelf*uFreshCurrent.w*mix(.23,1.,light));
  col*=1.+.22*(pool-.5)+.085*(bend-.5)-lip*uFreshCurrent.y*(1.2-.54*light);
  float strand=smoothstep(.0,.004,d)*(1.-smoothstep(.18,1.,d/shelfWidth));
  col=mix(col,vec3(.46,.695,.604),strand*shoal*uRiverEdge.w);
  if(nearView<=.001)return col;
  // 세로는 굽이를 따라 잰 거리, 가로는 실제 둑까지 거리다. 두 속도를 섞어 경계에서 결이 늘어나지 않는다.
  float along=atan(arc.y,arc.x+1.e-7)/6.2831853+.024*(pool-.5);
  float clock=uTime*uFreshRipple.x/uFreshCurrent.x;
  float lane=d*uRiverMotion.w+(bend-.5)*uBroadRiver.w+pool*4.6+light*1.7;
  float downstream=along-clock*uRiverMotion.y;
  float upstream=along-clock*uRiverMotion.x;
  float curl=.38*sin(6.2831853*(along*3.-clock*3.+pool));
  float wash=currentNoise(downstream,lane*.62+curl,13);
  float rush=currentNoise(upstream,lane*.92+17.-curl,19);
  float motion=mix(wash,rush,upper);
  float middle=smoothstep(.0,.009,d);
  float shine=smoothstep(.57,.94,motion);
  // 잔결은 화면에서 두세 화소 이상으로 보일 때만 그린다. 가장 밝은 여울은 상류의 좁은 물길에 국한한다.
  float thread=0.;
  if(uWavePaint.w<.5&&uZoom>190.){
    float glint=currentNoise(along-clock,lane*2.28+.74*motion+9.,18);
    thread=smoothstep(.59,.94,glint)*smoothstep(.39,.77,motion)*smoothstep(190.,460.,uZoom);
  }
  // 돌의 윤곽과 물에 비친 어두운 수풀은 강바닥에 고정하고, 그 위로 휘는 빛만 흘린다.
  float ripple=(motion-.5)*uFreshRipple.z;
  if(d<shelfWidth*1.5){
    float flecks=gnoise(p*109.);
    vec3 pebble=gravel(p,flecks);
    vec3 rock=mix(vec3(.092,.179,.178),vec3(.79,.747,.546),pebble.y);
    float sand=shoal*strand*nearView;
    col=mix(col,rock,pebble.x*sand*uRiverEdge.x);
    float skirt=(1.-smoothstep(0.,1.5*shelfWidth,d))*(1.-shoal);
    float leaves=gnoise(ROT*p*37.+.51*flecks);
    col=mix(col,vec3(.029,.126,.127),skirt*uRiverEdge.y*nearView*(.63+leaves));
    col+=sand*.076*(flecks-.5);
  }
  float glow=(shine*mix(uRiverMotion.z,uFreshRipple.w,upper)+thread*mix(uBroadRiver.z,uFreshRipple.w,upper))*(.46+.83*bend);
  float visible=nearView*middle*smoothstep(.14,.48,length(arc));
  col+=vec3(.54,.93,1.)*ripple*visible;
  // 긴 반사광 사이에는 가늘게 휘는 하늘빛을 남긴다. 강 전체를 가로지르는 물마루는 그리지 않는다.
  float silk=1.-smoothstep(.01,.17,abs(fract(lane*.51+curl+.4*motion)-.5));
  glow+=silk*shine*mix(uBroadRiver.z,uFreshRipple.w,upper);
  // 짧고 끊어진 물마루가 자갈턱과 상류에만 나타난다. 큰 강 한가운데는 잔잔한 반사광만 보인다.
  float tongue=currentNoise(along-clock,lane*1.73+motion+curl,31);
  float lace=smoothstep(.42,.76,tongue)*smoothstep(.47,.73,motion);
  float riffle=(.18+.82*shoal)*(.29+.71*upper)*(.26+.74*strand);
  float crest=lace*riffle*uRiverEdge.z;
  // 물길 거리에 맞춰 휘는 짧은 파봉과 뒤따르는 어두운 골. 지류는 여울지고 큰 강은 길게 빛난다.
  if(uZoom>uRiffles.w){
    float drift=along-clock;
    float swirl=currentNoise(drift,lane*.36+.63*curl,9);
    float bow=fract(17.*drift+.35*curl+.44*motion+.79*swirl+.046*lane);
    float rib=1.-smoothstep(.008,.098,abs(bow-.51));
    float trough=1.-smoothstep(.012,.162,abs(bow-.34));
    float filaments=currentNoise(drift,lane*2.42+.74*curl+1.12*swirl,25);
    float runs=smoothstep(.37,.89,filaments+.38*(motion-.5));
    float foam=smoothstep(.57,.86,filaments)*smoothstep(.49,.81,tongue);
    float cut=smoothstep(uRiffles.w,410.,uZoom);
    glow+=cut*(uRiffles.x*runs*runs+uRiffles.y*rib*runs*(1.-.69*wide)+uRiffles.z*foam*riffle);
    col*=1.-uRiffles.x*trough*runs*cut*visible*(1.-.67*wide);
  }
  float highlight=smoothstep(.64,.9,tongue)*thread*uBroadRiver.z;
  return mix(col,vec3(.86,.973,.965),clamp((glow+crest+highlight)*visible*(1.-.3*load),0.,1.));
}
vec3 freshWater(vec2 ll,vec4 hyd,float shore,float coast,bool lake,float moisture){
  vec2 p=ll+vec2(180.0,90.0);
  float d=shore/TPD;
  float river=hyd.y>.15&&hyd.y<.69?1.-smoothstep(.0,uLandLook.w,hyd.x):0.;
  float still=lake?1.-river*smoothstep(-uLandLook.w,0.,coast/TPD):0.;
  float flowing=river*(1.-still);
  if(!lake&&frozenRiver(ll)){
    float crack=abs(vnoise(p*120.0)-.5);
    return mix(vec3(.57,.68,.68),vec3(.77,.81,.77),smoothstep(.02,.12,crack));
  }
  float nearView=smoothstep(90.,320.,uZoom);
  float height=uDetailOn>.5?coarseHeight(ll):0.;
  vec3 stream=vec3(0.);
  if(flowing>.0){
    stream=riverSurface(ll,p,d,hyd.y,height,moisture,nearView);
    if(flowing>=1.)return stream;
  }
  // 호수와 강어귀의 잔잔한 물은 물가까지의 거리만 따른다. 호수 한가운데 여울이 생기지 않는다.
  float pool=gnoise(ROT*p*6.3),bar=gnoise(p*19.+pool*1.8);
  float sand=gnoise(ROT*p*46.+bar);
  float bed=clamp(.52*pool+.32*bar+.16*sand,0.,1.);
  float reach=uLandLook.w*mix(uChannelTint.w,uShelfTint.w,still);
  float depth=d/max(.001,reach*clamp(1.+(bed-.5)*1.76+(sand-.5)*.23,.54,1.53));
  float shelf=1.-smoothstep(.03,1.05,depth);
  float silt=(1.-smoothstep(.19,.55,moisture))*uBasinTint.w;
  vec3 deep=mix(uChannelTint.rgb,uBasinTint.rgb,.39+.61*still);
  vec3 jade=mix(uChannelTint.rgb,uShelfTint.rgb,.12+.23*still+.12*smoothstep(uRiverReach.z,uRiverReach.w,height));
  vec3 color=mix(deep,jade,1.-smoothstep(.14,1.63,depth));
  // 강이 넓어져 호수가 되는 곳의 물빛을 맞춰 지형 자료의 직선 경계를 누그러뜨린다.
  float join=hyd.y>.15&&hyd.y<.69?1.-smoothstep(.0,reach,max(.0,hyd.x)):0.;
  color=mix(color,uShelfTint.rgb,shelf*(.16+.63*bar)*(1.-join));
  color=mix(color,mix(uRiverLow.rgb,uRiverHigh.rgb,smoothstep(uRiverReach.z,uRiverReach.w,height)),join*.69);
  color=mix(color,vec3(.19,.33,.25)+shelf*vec3(.33,.25,.14),silt);
  color*=.84+.22*pool+.10*bar+shelf*(sand-.5)*.26;
  float rim=1.-smoothstep(.0,uRiverBank*(.42+1.37*bar),d);
  float shadow=smoothstep(.32,.66,sand+.24*(bar-.5));
  color*=1.-rim*uFreshBed.x*(.28+1.15*shadow);
  float shoal=nearView*shelf*smoothstep(.33,.66,bar+.36*(sand-.5));
  if(shoal>.001){
    vec3 stone=gravel(p,vnoise(p*156.));
    vec3 wet=mix(vec3(.085,.17,.151),vec3(.68,.74,.56),stone.y);
    color=mix(color,wet,stone.x*shoal*uFreshBed.y*(.51+.49*rim));
  }
  vec2 q=p-vec2(.68,-.73)*uFreshRipple.y*uTime;
  float wave=gnoise(q*vec2(37.,123.)+.94*sand);
  float ripple=gnoise(ROT*q*vec2(41.,102.)+.73*wave);
  float fleck=smoothstep(.57,.81,wave)*smoothstep(.39,.72,ripple);
  color+=vec3(.04,.066,.07)*(wave-.5)*nearView;
  color=mix(color,vec3(.82,.965,.946),fleck*uFreshRipple.z*nearView*(.46+.54*shelf));
  return mix(color,stream,flowing);
}
// 해안의 성격 (모래사장·바위 해안·절벽): 육지와 바다가 같은 값을 쓴다
float coastType(vec2 p){ return fbm(p*1.25 + vec2(40.0, 13.0), 3); }
vec2 coastMood(vec2 ll){vec2 best=vec2(0.0);for(int i=0;i<uCoastCount;i++){vec4 r=uCoastSites[i];vec2 d=vec2((mod(ll.x-r.x+540.0,360.0)-180.0)*cos(ll.y*.01745329252),ll.y-r.y);float a=clamp(1.0-length(d)/r.z,0.0,1.0);a=a*a*(3.0-2.0*a);if(a>best.x)best=vec2(a,r.w);}return best;}

`;
  var LAND = `// ================================================================= 나무
// 숲 한 겹: 칸마다 나무 한 그루(밀도만큼 확률), 3x3 칸에서 가장 높은 수관을 고른다. 그림자는 해 반대쪽으로.
vec4 treeLayer(vec2 p, float dens, float cs, float conif, float trop, float sav, out float gsh){
  vec2 tp = p / cs; vec2 ti = floor(tp);
  float best = -1.0; vec3 col = vec3(0.0); gsh = 0.0; float ov = 0.0;
  for (int j=-uNeighborRadius;j<=uNeighborRadius;j++) for (int i=-uNeighborRadius;i<=uNeighborRadius;i++){
    ivec2 c = ivec2(ti) + ivec2(i,j);
    float k = hash(c+ivec2(3,29));
    if (k > dens) continue;
    float a = hash(c), b = hash(c+ivec2(17,3)), e = hash(c+ivec2(9,9));
    vec2 d = tp - (vec2(c) + 0.12 + 0.76*vec2(a,b));
    float isC = step(e, conif);
    float isS = step(fract(e*5.7), sav);
    float r = (0.34 + 0.24*fract(e*7.31)) * (0.78 + 0.5*clamp(dens,0.0,1.0)) * (isC > 0.5 ? 0.78 : 1.0) * (isS > 0.5 ? 1.25 : 1.0);
    float ht = r * (isC > 0.5 ? 1.5 : (isS > 0.5 ? 0.6 : 1.0));
    float sdist = length(d + SUNXY*ht*0.85);
    gsh = max(gsh, smoothstep(r, r*0.45, sdist));
    float dd = length(d);
    if (dd > r*1.25) continue;
    vec2 u1 = d/max(dd, 1e-4);
    vec2 u2 = vec2(u1.x*u1.x - u1.y*u1.y, 2.0*u1.x*u1.y); vec2 u4 = vec2(u2.x*u2.x - u2.y*u2.y, 2.0*u2.x*u2.y);
    vec2 u5 = vec2(u4.x*u1.x - u4.y*u1.y, u4.x*u1.y + u4.y*u1.x); vec2 u3 = vec2(u2.x*u1.x - u2.y*u1.y, u2.x*u1.y + u2.y*u1.x);
    float lob5 = dot(u5, vec2(cos(e*31.0), sin(e*31.0)));
    float lob3 = dot(u3, vec2(cos(e*20.0), sin(e*20.0)));
    float rr = isC > 0.5 ? r*(0.84 + 0.16*abs(lob3)) : r*(1.0 + 0.08*lob5);
    if (dd < rr) {
      float q = dd/rr;
      float top = ht * (isC > 0.5 ? (1.0 - q) : sqrt(max(0.0, 1.0 - q*q)));
      if (top > best) {
        ov = best > 0.0 ? 1.0 : ov;
        best = top;
        vec2 dn = d/max(dd, 1e-4);
        vec3 nn = isC > 0.5 ? normalize(vec3(dn*0.85, 0.52)) : normalize(vec3(d/rr*0.95, sqrt(max(0.05, 1.0 - q*q))));
        if (isC < 0.5) { vec2 bq = floor(tp*7.0); vec2 bmp = vec2(hash(ivec2(bq) + c), hash(ivec2(bq) + c + ivec2(5,3))) - 0.5; nn = normalize(nn + vec3(bmp*0.35, 0.0)); }
        float l = clamp(dot(nn, SUN), 0.0, 1.0);
        vec3 base = isC > 0.5 ? mix(vec3(0.075,0.145,0.10), vec3(0.13,0.215,0.135), a)
                              : mix(vec3(0.16,0.26,0.09), vec3(0.27,0.35,0.13), a);
        base = mix(base, mix(vec3(0.09,0.23,0.07), vec3(0.20,0.36,0.10), b), trop*(1.0 - isC));
        if (isS > 0.5) base = mix(vec3(0.30,0.33,0.15), vec3(0.40,0.40,0.20), b);
        base *= 0.86 + 0.28*fract(k*13.7);
        col = base * (0.42 + 0.92*l);
        col = mix(col*vec3(0.80,0.88,1.0), col, l);
      }
    }
  }
  if (best > 0.0) col *= 1.0 - 0.28*gsh*ov;
  return vec4(col, best > 0.0 ? 1.0 : 0.0);
}

// ================================================================= 육지
vec3 landCol(vec2 ll, vec2 p, float s, float rivD, float rivC, vec2 gS, vec2 gR, float pxT, float pxD, float oasis){
  vec2 uv = uvOf(ll);
  vec4 cl = textureLod(uClim, uv, 0.0);
  vec2 cu = vec2(1.0/1024.0, 0.0), cv = vec2(0.0, 1.0/512.0);
  float E = cl.b;
  float measured = uDetailOn>.5 ? max(0.0,realElevation(ll)) : 0.0;
  vec2 alpineLocal = ll - uAlpineArea.xy;
  float alpine = uDetailOn * (1.0 - smoothstep(.72, 1.0, length(alpineLocal / uAlpineArea.zw)));
  float alpineRidge = 0.0;
  float alpineValley = 0.0;
  float snowBiome=0.0, savannaBiome=0.0, mangroveBiome=0.0,temperate=0.0;
  vec2 wetPlain=vec2(0);
  vec4 bio=uDetailOn>.5 ? biomeBlend(ll,snowBiome,savannaBiome,mangroveBiome,temperate,wetPlain) : vec4(0.0);
  vec2 gE = vec2(textureLod(uClim, uv+cu, 0.0).b - textureLod(uClim, uv-cu, 0.0).b, textureLod(uClim, uv-cv, 0.0).b - textureLod(uClim, uv+cv, 0.0).b) / 0.7031;
  float lod = clamp((pxD - 40.0)/80.0, 0.0, 1.0) * uT1.w;
  float lat = ll.y;

  // ---------------- 높이 (h: 음영용 전체, hm: 산의 몫 — 설선·수목한계선에 쓴다)
  float hil = smoothstep(0.30, 0.72, gfbm(p*0.45 + vec2(9.1,3.7), 3));
  float flat_ = 1.0 - hil;
  vec3 hA = fbmd(p*1.6 + vec2(3.3,1.1), 4);
  float ha = 0.05 + 0.20*hil;
  float h = (hA.x - 0.5)*ha; vec2 g = hA.yz*1.6*ha;
  vec3 hB = fbmd(p*5.2 + vec2(8.1,2.9), 3);
  float hb = 0.012 + 0.035*hil;
  h += (hB.x - 0.5)*hb; g += hB.yz*5.2*hb;
  // 산맥: 고도 자료를 흐린 값(Eb)이 산맥 한가운데서 가장 높다 → 주능선이 산맥을 따라 이어지고,
  //       Eb의 등고선을 따르는 평행 능선 + 침식된 능선형 잡음(가지 능선과 골짜기) + 넓게 퍼진 산기슭(Ew)
  float hm = 0.0; vec2 gm = vec2(0.0); float ridge = 0.0;
  float Ew = textureLod(uClim, uv, 3.5).b;
  if(uDetailOn>.5){
    h*=uLandLook.x;g*=uLandLook.x;
    vec2 delta=elevationStep(ll);
    vec2 eg=vec2(realElevation(ll+vec2(delta.x,0.0))-realElevation(ll-vec2(delta.x,0.0)),realElevation(ll+vec2(0.0,delta.y))-realElevation(ll-vec2(0.0,delta.y)))/(2.0*delta)*.001;
    E=clamp(measured/6000.0,0.0,1.0);hm=measured*.00045*uT0.y;
    ridge=1.0-abs(2.0*gfbm(p*8.0,3)-1.0);
    h+=hm+(ridge-.5)*.025*smoothstep(400.0,2000.0,measured);g+=eg*.45*uT0.y;
  } else if (E > 0.004 || Ew > 0.01) {
    float Eb = textureLod(uClim, uv, 2.0).b;
    vec2 o2 = vec2(2.0/1024.0, 0.0), o2y = vec2(0.0, 2.0/512.0);
    vec2 gEb = vec2(textureLod(uClim, uv+o2, 2.0).b - textureLod(uClim, uv-o2, 2.0).b, textureLod(uClim, uv-o2y, 2.0).b - textureLod(uClim, uv+o2y, 2.0).b) / 1.4063;
    vec2 wq = vec2(fbm(p*0.8 + vec2(5.2,1.3), 2), fbm(p*0.8 + vec2(1.7,8.4), 2)) - 0.5;
    vec3 r = fbmd(p*2.1 + wq*1.3, 5);
    float rn = 2.0*r.x - 1.0; float r1 = 1.0 - abs(rn); ridge = r1*r1;
    vec2 dR = 2.0*r1*(-sign(rn))*2.0*r.yz*2.1;
    float K = 16.0; float cph = Eb*K + wq.x*3.0; float sc = sin(cph); float ca = 1.0 - abs(sc); float cr = ca*ca;
    vec2 dcr = 2.0*ca*(-sign(sc))*cos(cph)*K*gEb;
    float core = E*Eb;
    float B = 0.28 + 0.42*ridge + 0.30*cr;
    float F = (0.35 + 0.65*ridge)*0.30;
    hm = uT0.y*(core*B*1.7 + Ew*F);
    gm = uT0.y*((gE*Eb + E*gEb)*B*1.7 + core*(0.42*dR + 0.30*dcr)*1.7 + Ew*0.65*0.30*dR);
    h += hm; g += gm;
  }
  // 잔무늬
  vec3 hC = fbmd(p*16.0 + vec2(1.9,7.3), 3);
  float hc = (0.010 + 0.03*E + 0.008*hil)*(uDetailOn>.5?uLandLook.x:1.0);
  h += (hC.x - 0.5)*hc; g += hC.yz*16.0*hc;
  if (lod > 0.0) { vec3 hD = fbmd(p*55.0 + vec2(4.4,2.2), 2); float hd = 0.0035*lod*(1.0 + 2.0*E)*(uDetailOn>.5?uLandLook.x:1.0); h += (hD.x-0.5)*hd; g += hD.yz*55.0*hd; }
  // 강을 따라 파인 골짜기
  float vW = 1.8 + 3.5*E;
  float ev = exp(-rivD / vW);
  float vf = 1.0 - 0.6*ev;
  vec2 dvf = 0.6*ev/vW*gR*TPD;
  if(uDetailOn<.5){g = g*vf + h*dvf; h *= vf; hm *= vf;} // 실측 고도에는 골짜기가 이미 있으므로 다시 깎지 않는다.
  // 해안: 저지대는 낮게, 절벽 해안은 물가에서 가파르게 솟는다
  float ct = coastType(p);
  vec2 coast=coastMood(ll);
  float cliffK = smoothstep(0.60, 0.74, ct + E*0.6 + hil*0.12) * step(0.12, cl.r);
  if(uDetailOn>.5&&coast.x>0.0)cliffK*=mix(1.0,smoothstep(160.0,550.0,measured)*step(1.5,coast.y),coast.x);
  h += 0.03*smoothstep(0.0, 4.0, s) + cliffK*0.16*smoothstep(0.0, 0.8, s);
  g += gS*TPD*(0.03*dsmooth(0.0, 4.0, s) + cliffK*0.16*dsmooth(0.0, 0.8, s));

  // ---------------- 기후
  float T = cl.r + (fbm(p*1.1 + 31.0, 3) - 0.5)*0.08 - hm*0.30 - 0.35*cl.a - 0.18*smoothstep(55.0, 72.0, abs(lat));
  float M = cl.g + (fbm(p*1.7 + 71.0, 3) - 0.5)*0.28 + (fbm(p*6.5 + 3.0, 3) - 0.5)*0.14;
  M += 0.22*exp(-s/15.0)*smoothstep(0.62, 0.80, cl.r)*smoothstep(0.18, 0.32, cl.g);
  float wetR = exp(-rivD/1.1);
  M += 0.22*wetR*(1.0 - smoothstep(0.7, 0.9, M));
  float I = cl.a;
  float cold = smoothstep(0.30, 0.16, T);
  float wDes = smoothstep(0.27, 0.12, M) * (1.0 - cold);
  if(uDetailOn>.5)wDes=uMode<.5?bio.x:max(wDes,bio.x);

  // 사구: 바람에 직각인 굽이진 능선, 바람받이는 완만하고 바람그늘은 가파르다 (높이에 넣어 빛을 받게)
  float erg = 0.0;
  if (wDes > 0.01) {
    erg = smoothstep(0.44, 0.54, gfbm(p*0.17 + vec2(2.0, 9.0), 3) + (gfbm(p*0.9, 2) - 0.5)*0.12);
    vec2 wd = normalize(vec2(-0.85, lat > 0.0 ? -0.4 : 0.4)); vec2 wpd = vec2(-wd.y, wd.x);
    float DF = 9.0; // 같은 자리에 있는 사구 능선을 따라 확대한다.
    float x = dot(p, wd)*DF + (fbm(p*1.1 + 5.0, 2) - 0.5)*5.0 + sin(dot(p, wpd)*4.0)*0.35;
    float fx = fract(x);
    float mo = 0.55 + 0.45*sin(dot(p, wpd)*DF*0.8 + fbm(p*2.0, 2)*5.0);
    float up=clamp(fx/.7,0.0,1.0),down=clamp((1.0-fx)/.3,0.0,1.0);
    float prof = fx < 0.7 ? pow(up,1.65) : pow(down,.78);
    vec2 gd = wd*DF*(fx < 0.7 ? 1.65/.7*pow(max(.001,up),.65) : -.78/.3*pow(max(.025,down),-.22))*mo;
    float amp = 0.045*(9.0/DF)*0.8*erg*wDes*smoothstep(25.0, 45.0, pxD);
    if(uDetailOn>.5)amp*=uBiomeRelief.x;
    if(uDetailOn>.5&&uGroundLook.x>.5){
      vec2 uvDune=ll/uDuneTexture.x+vec2(gnoise(p*.7),gnoise(p*.7+vec2(17,9)))*.30;
      float scatter=vnoise(ll*1.33+8.0);
      uvDune+=vec2(.19*scatter,.39*vnoise(ll*.79-11.0));
      vec4 dune=textureLod(uGround,vec3(uvDune,6),0.0);
      vec4 dune2=textureLod(uGround,vec3(ROT*uvDune*.63+vec2(.41,.27),6),0.0);
      float weight=.23+.62*scatter;
      h+=mix(dune.a,dune2.a,weight)*amp;
      g-=mix(dune.rg*2.0-1.0,(dune2.rg*2.0-1.0)*ROT,weight)*uDuneTexture.y*erg*wDes;
    }
    else {h += prof*mo*amp; g += gd*amp;}
    if(uDetailOn>.5){float phase=dot(p,wd)*420.0+(gnoise(p*24.0)-.5)*5.0;float grain=smoothstep(120.0,450.0,pxD)*erg*wDes;g+=wd*cos(phase)*uSandRipple*3.0*grain;h+=sin(phase)*uSandRipple/420.0*grain;}
  }
  if (wDes > 0.01) { float hamH = smoothstep(0.60, 0.72, gfbm(p*0.6 + vec2(6.0, 1.0), 2)) * (1.0 - erg) * wDes; vec3 hh = fbmd(p*7.0 + 3.0, 3); h += (hh.x - 0.5)*0.05*hamH; g += hh.yz*7.0*0.05*hamH; }
  // 빙상 (그린란드·남극): 넓은 물결 모양 기복, 해안 가까이는 얼음이 없는 바위띠
  float iceSheet = smoothstep(0.74, 0.92, I + (hB.x - 0.5)*0.2) * smoothstep(0.8, 3.2, s + (hC.x - 0.5)*2.5);
  if (iceSheet > 0.01) { vec3 iu = fbmd(p*0.55 + 20.0, 3); g += iu.yz*0.55*4.0*iceSheet; h += (iu.x - 0.5)*0.3*iceSheet; }

  if (alpine > 0.0) {
    // 높은 암릉은 짧고 날카롭게, 골짜기 바닥은 넓고 매끈하게 그린다.
    float rockHeight = smoothstep(uAlpineElevations.y, uAlpineElevations.w, measured);
    vec2 strata = vec2(alpineLocal.x + .42*alpineLocal.y, alpineLocal.y - .42*alpineLocal.x);
    vec3 ribs = fbmd(strata * vec2(22.0, 12.0), 3);
    float crest = 1.0 - abs(2.0*ribs.x - 1.0);
    alpineRidge = crest*crest;
    float relief = alpine * rockHeight * uAlpineShape.y;
    g += vec2(22.0*ribs.y - .42*12.0*ribs.z, .42*22.0*ribs.y + 12.0*ribs.z)
      * (-4.0*sign(2.0*ribs.x-1.0)*crest*relief);
    h += alpineRidge * relief;
    float valleyAxis = .18*alpineLocal.y - .11*abs(alpineLocal.y);
    alpineValley = (1.0-smoothstep(.018,uAlpineShape.x,abs(alpineLocal.x-valleyAxis)))
      * (1.0-smoothstep(uAlpineElevations.x-180.0,uAlpineElevations.x+100.0,measured));
  }

  // ---------------- 빛
  vec3 n = normalize(vec3(-g*0.17*uT0.x, 1.0));
  float slope = length(g)*0.17;
  float dif = clamp(dot(n, SUN), 0.0, 1.0);
  // 큰 산맥이 드리우는 그림자 (해 쪽으로 몇 걸음 가며 높이를 어림한다)
  float msh = 0.0;
  if (Ew > 0.03) {
    // 고도를 읽는 긴 경로를 컴파일 때 다섯 벌로 펼치지 않도록 반복 횟수를 따로 전한다.
    for (int i=1;i<=uShadowSteps;i++){
      float t = float(i)*0.085;
      vec2 q = ll + SUNXY*t; vec2 uq = uvOf(q);
      float Eq = textureLod(uClim, uq, 0.0).b * textureLod(uClim, uq, 2.0).b;
      float rq = 1.0 - abs(2.0*fbm((q + vec2(180.0,90.0))*2.1, 2) - 1.0);
      float hq = uDetailOn>.5 ? max(0.0,realElevation(q))*.00045*uT0.y : uT0.y*Eq*(0.28 + 0.42*rq*rq + 0.15)*1.7;
      msh = max(msh, clamp((hq - hm - t*1.1)*5.0, 0.0, 1.0));
    }
  }

  msh *= 1.0 - alpine * (.24 + .48*alpineValley);

  // ---------------- 바탕 색 (생태별 무게)
  vec3 steppe = vec3(0.63,0.58,0.37), dryG = vec3(0.67,0.60,0.38), field = vec3(0.56,0.56,0.30), soil = vec3(0.50,0.41,0.29);
  vec3 grass = vec3(0.34,0.46,0.20), grass2 = vec3(0.42,0.52,0.24), meadow = vec3(0.30,0.42,0.19);
  vec3 tundra = vec3(0.42,0.45,0.34), tBrown = vec3(0.44,0.37,0.27), moss = vec3(0.33,0.43,0.26);
  vec3 floorC = vec3(0.17,0.21,0.11), rockC = vec3(0.47,0.44,0.41), snowC = vec3(0.95,0.96,0.99);

  float wSte = band(M, 0.12, 0.26, 0.36, 0.46) * (1.0 - cold*0.6);
  float wFld = band(M, 0.30, 0.42, 0.54, 0.64) * (0.35 + 0.65*flat_) * (1.0 - cold);
  float wGrs = smoothstep(0.40, 0.56, M) * (0.35 + 0.65*hil) * (1.0 - cold);
  float wTun = cold;
  float wsum = wDes + wSte + wFld + wGrs + wTun + 1e-3;

  // 사막: 모래 바다(사구) · 자갈 사막 · 검은 암반 대지
  vec3 dcol = vec3(0.80,0.66,0.46);
  if (wDes > 0.01) {
    float ham = smoothstep(0.60, 0.72, gfbm(p*0.6 + vec2(6.0, 1.0), 2)) * (1.0 - erg);
    vec3 sandC = mix(vec3(0.80,0.58,0.36), vec3(0.88,0.70,0.46), fbm(p*1.6 + 2.0, 3));
    vec2 wdr = normalize(vec2(-0.85, lat > 0.0 ? -0.4 : 0.4));
    float streak = fbm(vec2(dot(p, wdr)*1.5, dot(p, vec2(-wdr.y, wdr.x))*9.0), 3);   // 바람결 줄무늬
    vec3 regC = mix(vec3(0.78,0.67,0.51), vec3(0.70,0.60,0.46), streak) * (0.95 + 0.10*vnoise(p*90.0));
    vec3 hamC = mix(vec3(0.50,0.38,0.28), vec3(0.60,0.47,0.34), fbm(p*6.0, 3)) * (0.9 + 0.12*vnoise(p*40.0));
    dcol = mix(regC, sandC, erg);
    dcol = mix(dcol, hamC, ham*0.8);
  }
  // 스텝·들판: 건조한 풀, 드러난 흙, 황록색
  float pat = fbm(p*4.5 + vec2(3.0, 7.0), 3);
  vec3 scol = mix(steppe, dryG, pat) * (0.92 + 0.16*fbm(p*14.0, 2));
  vec3 fcol = mix(field, dryG, smoothstep(0.45, 0.7, pat));
  fcol = mix(fcol, soil, smoothstep(0.60, 0.78, fbm(p*7.0 + 5.0, 2))*0.6);
  fcol *= 0.93 + 0.14*vnoise(p*40.0);
  // 초원: 부드러운 녹색, 작은 색 변화
  vec3 gcol = mix(meadow, grass2, fbm(p*3.2 + 11.0, 3));
  gcol = mix(gcol, grass, fbm(p*11.0, 2)*0.6) * (0.94 + 0.12*vnoise(p*30.0));
  // 툰드라: 회녹색·갈색 낮은 식생과 이끼, 남은 눈, 작은 늪
  vec3 tcol = mix(tundra, tBrown, fbm(p*3.5 + 21.0, 3));
  tcol = mix(tcol, moss, smoothstep(0.52, 0.68, fbm(p*8.0 + 2.0, 3))*0.6);
  tcol *= 0.92 + 0.16*vnoise(p*70.0);
  if (wTun > 0.05 && uDetailOn<.5) {
    tcol = mix(tcol, vec3(0.55,0.53,0.40), smoothstep(0.5, 0.7, gfbm(p*2.2 + 13.0, 3))*0.5);    // 누런 지의류 벌판
    tcol = mix(tcol, vec3(0.34,0.40,0.28), smoothstep(0.55, 0.75, gfbm(p*4.0 + 31.0, 3))*0.55);   // 짙은 이끼·관목
    float spt = smoothstep(0.62, 0.78, gfbm(p*5.0 + 7.0, 3) + (0.16 - cl.r)*1.0);
    tcol = mix(tcol, vec3(0.88,0.90,0.93), spt*0.8);
    vec3 pv = voro(p*vec2(9.0, 14.0) + 3.0);
    float pond = step(pv.z, 0.22*(0.3 + flat_)) * smoothstep(0.34, 0.20, pv.x + (vnoise(p*30.0) - 0.5)*0.18);
    tcol = mix(tcol, vec3(0.19,0.27,0.32), pond*0.9);
  }

  vec3 col = (dcol*wDes + scol*wSte + fcol*wFld + gcol*wGrs + tcol*wTun) / wsum;

  // ---------------- 암반·돌산 (경사가 급하거나, 수목한계선 위이거나, 메마른 구릉)
  float snowl = 0.62 + 0.55*clamp(cl.r, 0.0, 1.0) + uT1.x;
  float treel = snowl - 0.22;
  if(uDetailOn>.5){snowl=(abs(ll.y)>uLatitudeBands.x?uSnowLevels.x:abs(ll.y)>uLatitudeBands.y?uSnowLevels.y:uSnowLevels.z)*.00045;treel=(abs(ll.y)>uLatitudeBands.x?uTreeLevels.x:abs(ll.y)>uLatitudeBands.y?uTreeLevels.y:uTreeLevels.z)*.00045;}
  float aridRock = smoothstep(0.30, 0.12, M) * smoothstep(0.58, 0.76, fbm(p*2.4 + 4.0, 3)) * (0.2 + hil) * (1.0 - erg);
  float wRock = max(max(smoothstep(0.95, 1.7, slope), smoothstep(treel, treel + 0.16, hm + 0.10*(ridge - 0.5))), aridRock*0.7);
  if(uDetailOn>.5)wRock=max(wRock,smoothstep(uLandLook.y,uLandLook.z,slope)*smoothstep(450.0,1200.0,measured));
  float hillRock=smoothstep(uShoulder.z,uShoulder.w,slope)*smoothstep(uHillHeight.x,uHillHeight.y,measured);
  if(uMode<.5)wRock=max(wRock,hillRock*temperate);
  // 수목한계선 바로 아래는 고산 초지 (밝은 풀빛)
  col = mix(col, vec3(0.44,0.50,0.28)*(0.9 + 0.2*fbm(p*9.0, 2)), smoothstep(treel - 0.14, treel - 0.02, hm)*(1.0 - smoothstep(treel, treel + 0.1, hm))*0.6*(1.0 - wDes));
  wRock = max(wRock, smoothstep(0.10, 0.35, hm)*0.5*smoothstep(0.35, 0.15, M));
  if (wRock > 0.01) {
    vec3 rv = voro(p*13.0);
    float crack = smoothstep(0.0, uDetailOn>.5?.025:.07, rv.y - rv.x);
    vec3 rc = mix(rockC, vec3(0.53,0.45,0.37), smoothstep(0.35, 0.15, M));
    rc *= (0.91 + 0.14*rv.z) * (0.88 + 0.12*crack);
    rc *= uDetailOn>.5 ? .93+.14*gnoise(p*vec2(65.0,19.0)+vec2(gnoise(p*18.0)*3.0)) : 0.95 + 0.05*sin(h*85.0 + fbm(p*6.0, 2)*4.0);
    if (lod > 0.0) { vec3 rv2 = voro(p*48.0); rc *= 1.0 - 0.16*lod*smoothstep(0.07, 0.0, rv2.y - rv2.x); rc *= 1.0 + 0.1*lod*(rv2.z - 0.5); }
    col = mix(col, rc, clamp(wRock, 0.0, 1.0));
  }

  // ---------------- 눈·빙상
  float sn = smoothstep(snowl, snowl + 0.10, hm + 0.22*(ridge - 0.5) + (hC.x - 0.5)*0.08 - slope*0.03);
  sn = max(sn, iceSheet);
  if(uDetailOn>.5&&iceSheet<.5)sn*=.30+.70*(1.0-smoothstep(uBiomeRelief.y,uBiomeRelief.z,slope));
  float driftDepth=-1.0;
  float dusting=0.0;
  vec2 driftSlope=vec2(0.0);
  if(snowBiome>.001&&abs(ll.y)>=uSeasonSnow.x){
    float cover=ll.y<0.0?uSeasonSnow.z:uSeasonSnow.y;
    // 낮은 곳에 눈이 남고 바람 방향으로 쌓인다. 적설량을 지형 칸 사이에서 잇는다.
    vec2 cell=p*uSeasonSnow.w+vec2(17,9),wind=ROT*cell*.63;
    vec2 warp=vec2(gnoise(wind),gnoise(wind+vec2(12.7,8.3)))-.5;
    vec3 bankShape=vnoised(cell+warp*uSnowDrift.x);
    vec2 stretch=vec2(1.42,3.25);
    vec3 windCrust=vnoised(ROT*cell*stretch+warp);
    float hollows=(.5-hA.x)*uSnowDrift.z;
    float north=smoothstep(uSeasonSnow.x,uSeasonSnow.x+1.0/uSeasonSnow.w,abs(ll.y));
    dusting=snowBiome*north*smoothstep(uSnowDust.x,uSnowDust.y,cover);
    float edge=1.0-cover+uSnowFeather*.30+(1.0-snowBiome*north)*uSnowDrift.w;
    driftDepth=bankShape.x+(windCrust.x-.5)*uSnowDrift.y+hollows-edge;
    driftSlope=bankShape.yz+(windCrust.yz*stretch)*ROT*uSnowDrift.y;
  }
  if (alpine > 0.0) {
    // 완만한 높은 골에 눈이 남고, 급한 벽과 능선 끝에는 암반이 드러난다.
    float drift = (gfbm(alpineLocal*31.0, 3)-.5)*260.0;
    float snowBank = smoothstep(uAlpineElevations.z,uAlpineElevations.w,measured+drift);
    float rockFace = smoothstep(.54,1.48,slope) * (.45+.55*alpineRidge);
    sn = mix(sn,max(sn,snowBank*(1.0-uAlpineShape.z*rockFace)*(1.0-.72*alpineValley)),alpine);
  }
  if (sn > 0.01) {
    vec3 sc2 = snowC * (0.97 + 0.05*fbm(p*9.0, 2));
    if (iceSheet > 0.3) { vec3 iv = voro(p*5.0 + 3.0); sc2 *= 1.0 - 0.07*smoothstep(0.05, 0.0, iv.y - iv.x)*smoothstep(4.5, 1.5, s); }
    col = mix(col, sc2, sn);
  }

  // ---------------- 해안 (모래사장·바위 해안·절벽·맹그로브)
  float cw = max(0.20, 1.6/pxT) * uT1.z;
  cw=max(cw,uCoastLook.x*TPD*coast.x);
  float rockyK = smoothstep(0.44, 0.58, ct) * (1.0 - cliffK);
  rockyK = max(rockyK, cold*0.6*(1.0 - cliffK));
  // 휴양지의 백사장에는 뒤에 그리는 바위 무늬가 모래를 덮지 않게 한다. 화산 해변에는 현무암을 남긴다.
  float sandySite=coast.y==5.0||coast.y==1.0?1.0:coast.y==2.0?.76:coast.y==3.0?.49:.25;
  rockyK*=1.0-coast.x*sandySite;
  float beachK = (1.0 - cliffK) * (1.0 - rockyK) * (1.0 - sn) * step(0.14, cl.r);
  beachK=mix(beachK,1.0-cliffK,coast.x*.9);
  float mangK = beachK * smoothstep(0.70, 0.80, cl.r) * smoothstep(0.58, 0.72, M) * smoothstep(0.45, 0.6, fbm(p*2.0 + 9.0, 2));
  // 해안 숲은 네 이웃 칸의 비율로 모래에 스민다. 작은 섬에도 반듯한 격자 자국이 생기지 않는다.
  beachK*=mix(1.0,.15,mangroveBiome);
  mangK=mix(mangK,1.0,mangroveBiome);
  float bw = cw * (0.7 + 0.9*fbm(p*4.0 + 1.0, 2));
  float beach = smoothstep(bw, bw*0.55, s) * beachK * (1.0 - mangK);
  if (beach > 0.001) {
    vec3 bs = mix(vec3(0.86,0.78,0.60), vec3(0.80,0.72,0.55), vnoise(p*30.0));
    vec3 resortSand=coast.y==5.0?vec3(.67,.48,.35):coast.y==4.0?vec3(.58,.55,.47):coast.y==3.0?vec3(.81,.75,.60):vec3(.91,.86,.73);
    float sandGrain=gnoise(p*170.0);
    float sandRib=sin(p.x*163.0+p.y*94.0+4.0*vnoise(p*23.0));
    bs=mix(bs,resortSand*(.96+.055*sandGrain+.018*sandRib),coast.x);
    bs = mix(bs, bs*vec3(0.80,0.80,0.82), smoothstep(bw*0.35, 0.0, s));
    col = mix(col, bs, beach*0.9);
  }
  float rockyShore = smoothstep(cw*1.3, cw*0.5, s) * rockyK;
  if (rockyShore > 0.001) { vec3 bv = voro(p*40.0); vec3 rs = vec3(0.46,0.44,0.42)*(0.75 + 0.4*bv.z)*(0.7 + 0.3*smoothstep(0.0,0.12,bv.y-bv.x)); col = mix(col, rs, rockyShore*0.85); }
  float cliffFace = smoothstep(cw*0.9, cw*0.25, s) * cliffK;
  if (cliffFace > 0.001) { vec3 cv2 = voro(p*30.0); vec3 cf = vec3(0.40,0.37,0.34)*(0.75 + 0.35*cv2.z); col = mix(col, cf, cliffFace*0.9); }
  float mangrove = smoothstep(cw*2.6, cw*0.4, s) * mangK;

  // ---------------- 강 (흐린 강줄기 rivC로 굽이치며 이어지고, 하류로 갈수록 넓어진다) · 강변 · 하구
  float rw = rivC;   // 강 한가운데까지의 거리(텍셀) — MAIN_LAND에서 흐린 강줄기의 기울기로 구한다
  float wR = uT1.y * (0.07 + 0.34*exp(-max(s, 0.0)/45.0) + 0.08*clamp(cl.g, 0.0, 1.0));
  wR = max(wR, 1.1/pxT);
  float riv = smoothstep(wR, wR*0.6, rw) * (1.0 - sn*0.8);
  float bank = smoothstep(wR*2.4, wR, rw) * (1.0 - riv);
  float delta = smoothstep(5.0, 1.0, s) * smoothstep(3.5, 0.8, rivD);
  vec4 sharedRiver=hydroAt(ll);
  if(uDetailOn>.5){
    // 실제 자료에 없는 물웅덩이·가짜 지류를 덧그리지 않는다.
    riv=0.0;delta=0.0;bank=sharedRiver.y>.1?(1.0-smoothstep(.015,.12,abs(sharedRiver.x))):0.0;
    vec3 forestGround=mix(vec3(.40,.435,.275),vec3(.49,.505,.32),gfbm(p*3.2+11.0,3));
    forestGround=mix(forestGround,vec3(.39,.34,.245),smoothstep(.56,.74,gfbm(p*9.0+21.0,2))*.38);
    vec3 habitat=dcol*bio.x+forestGround*bio.y+mix(gcol,scol,.45)*bio.z+tcol*bio.w;
    col=mix(col,habitat,.88*(1.0-sn)*(1.0-wRock)*(1.0-beach)*(1.0-rockyShore)*(1.0-cliffFace));
    col*=.97+.06*gnoise(p*150.0); // 작은 풀·흙 입자에 주기적인 격자 무늬를 쓰지 않는다.
    if(uGroundLook.x>.5){
      vec2 uvGround=ll/uGroundLook.y;
      vec3 surface=texture(uGround,vec3(uvGround,4)).rgb*bio.x+texture(uGround,vec3(uvGround,1)).rgb*bio.w+texture(uGround,vec3(uvGround,0)).rgb*(bio.y+bio.z);
      if(mangroveBiome>0.0)surface=mix(surface,texture(uGround,vec3(uvGround,5)).rgb,.4*mangroveBiome);
      surface=mix(surface,texture(uGround,vec3(uvGround,3)).rgb,wRock);
      float litter=bio.y*smoothstep(.38,.72,gfbm(p*5.0+11.0,2))*.36;surface=mix(surface,texture(uGround,vec3(uvGround,2)).rgb,litter);
      float landMask=(1.0-sn)*(1.0-beach)*(1.0-rockyShore)*(1.0-cliffFace);
      col=mix(col,surface,uGroundLook.z*landMask);
      float openPlain=bio.z*(1.0-wRock)*(1.0-smoothstep(.13,.47,slope))*landMask;
      if(openPlain>.005){
        // 같은 강 거리장에서 출발하며 젖은 풀밭, 마른 풀, 드러난 흙으로 부드럽게 잇는다.
        float floodplain=sharedRiver.y>.1 ? 1.0-smoothstep(uRiverBank,uPlainLook.z,max(0.0,sharedRiver.x)) : 0.0;
        float moisture=clamp(M+floodplain*uPlainLook.w,0.0,1.0);
        float grassAmount=clamp(.54+(pat-.5)*.20+(moisture-.39)*.38,.35,.90);
        vec2 uvPlain=ROT*ll/uPlainLook.x;
        vec3 dry=texture(uGround,vec3(uvPlain,8)).rgb;
        vec3 green=texture(uGround,vec3(uvPlain,7)).rgb;
        vec3 earth=texture(uGround,vec3(uvPlain*.78,9)).rgb;
        vec3 grassColor=mix(dry,green,smoothstep(.20,.65,moisture));
        // 강가의 푸른 띠와 낮은 땅의 흙빛을 남기고, 열린 건조 초지에는 짚빛 풀결을 잇는다.
        vec2 edge=min(ll-uSavannaBounds.xy,uSavannaBounds.zw-ll);
        float straw=savannaBiome*smoothstep(0.0,1.0,min(edge.x,edge.y))*(1.0-floodplain)*uSavannaTint.a;
        grassColor=mix(grassColor,dry*uSavannaTint.rgb,straw);
        grassAmount=mix(grassAmount,1.0,straw*pat);
        vec3 ground=mix(earth,grassColor,grassAmount)*(.98+.067*hB.x);
        col=mix(col,ground,openPlain*uPlainLook.y);
      }
    }
  }

  if (alpine > 0.0) {
    float alpineRock = smoothstep(uAlpineElevations.y-180.0,uAlpineElevations.w,measured)
      * (.38+.62*smoothstep(.20,.93,slope));
    float scree = gnoise(p*vec2(71.0,44.0));
    vec3 stone = uAlpineRock * (.78+.22*scree+.19*alpineRidge);
    col = mix(col,stone,alpine*alpineRock*(1.0-sn));
    float meadow = alpineValley * (.82+.18*(1.0-smoothstep(.38,1.0,slope)));
    col = mix(col,uAlpineMeadow*(.84+.28*gfbm(p*29.0,3)),alpine*meadow*(1.0-sn));
    vec3 firn = mix(uAlpineSnow*vec3(.74,.84,.93),uAlpineSnow,.45+.55*dif);
    col = mix(col,firn,alpine*sn*.88);
  }

  // ---------------- 숲 밀도 (덩어리·공터·가장자리 점점 성기게)
  float fb = smoothstep(0.50, 0.72, M) * smoothstep(0.18, 0.30, T);
  fb += 0.30*exp(-rivD/0.8)*smoothstep(0.10, 0.35, M) * smoothstep(0.15, 0.3, T);
  fb += 0.40*exp(-rivD/0.45)*smoothstep(0.30, 0.12, M) * smoothstep(0.45, 0.6, T);   // 사막 강가의 야자·관목
  float clump = gfbm(p*1.05 + vec2(11.0, 4.0), 3);
  float dens = fb * smoothstep(0.32, 0.60, clump + (fb - 0.6)*0.35);
  dens *= smoothstep(0.20, 0.46, gfbm(p*5.5 + vec2(2.0, 8.0), 2) + 0.1);
  dens *= 1.0 - smoothstep(treel - 0.08, treel + 0.02, hm);
  dens *= (1.0 - wRock*0.9) * (1.0 - sn) * (1.0 - beach) * (1.0 - rockyShore) * (1.0 - cliffFace) * (1.0 - riv) * (1.0 - wDes*0.9*(1.0 - exp(-rivD/0.5)));
  // 초원·사바나의 드문 나무
  float sparse = wGrs*0.05 + wFld*0.012 + band(M, 0.22, 0.34, 0.5, 0.6)*smoothstep(0.62, 0.74, T)*0.10;
  dens = max(dens, sparse*(1.0 - wRock)*(1.0 - sn)*(1.0 - riv));
  if(uDetailOn>.5){
    dens=bio.y*(.48+.38*smoothstep(.25,.65,clump))+bio.z*.12*smoothstep(.35,.7,clump)+bio.x*.08*bank;
    dens*=1.0-smoothstep(treel-.12,treel+.05,hm);dens*=1.0-beach;
    // 온대 산자락. 가까운 나무와 같은 위치에 숲 그늘을 두고, 암벽과 초지까지 잇는다.
    if(temperate>0.0 && uMode<.5){
      float broad=vnoise(ll*2.0+vec2(11,4)), small=vnoise(ll*7.0+vec2(2,8));
      float upland=smoothstep(uHillHeight.x,uHillHeight.y,coarseHeight(ll));
      float stand=smoothstep(uGrove.x,uGrove.y,mix(broad,small,uGrove.z)+mix(-uHillHeight.w,uHillHeight.z,upland));
      float foothill=smoothstep(uShoulder.x,uShoulder.y,slope);
      float glade=(1.0-stand)*(1.0-.22*foothill-.54*upland);
      float mask=temperate*(1.0-sn)*(1.0-beach)*(1.0-rockyShore)*(1.0-cliffFace);
      float grassLight=clamp(.11+.61*glade+.76*(pat-.5)+.36*(hB.x-.5)-.36*(broad-.5)-.56*bank,0.0,1.0);
      vec3 fieldColor=mix(uSoftGrass,uSunGrass,grassLight);
      vec3 pasture=mix(fieldColor,uHillMoss,stand*.65+foothill*.065+upland*.18);
      float blades=gnoise(ROT*p*vec2(98.0,172.0));
      pasture*=.86+.24*hC.x+.33*(blades-.5)+.10*vnoise(p*48.0);
      col=mix(col,pasture,mask*(1.0-wRock)*.79);
      float stone=mask*wRock;
      if(stone>.01){
        // 햇빛 받는 면은 따뜻한 돌빛, 반대쪽은 회청색. 실제 고도가 만든 굴곡에 잔결을 보탠다.
        vec2 seam=vec2(p.x+p.y*.32,p.y-p.x*.32);
        float veins=gnoise(seam*vec2(103.0,37.0)+5.0*hC.x);
        float facets=.72*veins+.28*blades;
        vec3 mineral=mix(uHillShade,uHillLight,smoothstep(.07,.94,.22+dif*.43+.81*(facets-.5)));
        mineral*=.97+.50*(facets-.5)+.24*(ridge-.5);
        float lichen=(1.0-smoothstep(uShoulder.z,uShoulder.w,slope))*(1.0-smoothstep(treel-.16,treel+.1,hm));
        mineral=mix(mineral,uHillMoss,lichen*smoothstep(.35,.68,small+.42*(facets-.5))*.72);
        col=mix(col,mineral,stone*.68);
      }
      // 멀리서도 가까이서도 같은 빈터를 남긴다. 급한 암벽 위에는 숲 무늬를 덮지 않는다.
      float woodland=stand*mix(uGrove.w,1.0,bio.y)*(1.0-wRock)*(1.0-smoothstep(treel-.12,treel+.05,hm));
      dens=mix(dens,woodland*(1.0-sn)*(1.0-beach),temperate);
      float shadow=mask*(.40+.60*wRock);
      msh*=1.0-.61*shadow;
      dif=mix(dif,.27+.49*dif+.24*blades,shadow);
    }
  }
  dens = clamp(dens*uT0.z, 0.0, 1.0);
  float conif = clamp(smoothstep(0.44, 0.30, T) + smoothstep(treel - 0.30, treel - 0.10, hm)*0.8, 0.0, 1.0);
  float trop = smoothstep(0.66, 0.78, T) * smoothstep(0.55, 0.7, M);
  if(uDetailOn>.5){conif=.35+.25*smoothstep(48.0,64.0,abs(ll.y));trop=.20*(1.0-smoothstep(20.0,35.0,abs(ll.y)));}
  float patchF = gfbm(p*1.4 + 17.0, 3);
  float sav = smoothstep(0.62, 0.74, T) * smoothstep(0.55, 0.40, M);
  col = mix(col, floorC*(0.85 + 0.3*fbm(p*20.0,2)), smoothstep(0.40, 0.95, dens)*(uDetailOn>.5?.12:.8));

  // 강변 (젖은 흙과 푸른 풀), 메마른 땅을 흐르는 강의 녹지
  col = mix(col, vec3(0.32,0.40,0.20), bank*0.55);
  if(uDetailOn>.5){float green=(1.0-smoothstep(0.0,uOasisGreen,oasis))*(1.0-sn);col=mix(col,vec3(.35,.41,.23)*(.94+.12*gnoise(p*50.0)),green);}
  if(uDetailOn>.5){
    float shoreD=min(s/TPD,sharedRiver.y>.1?max(sharedRiver.x,0.0):4.0);
    float inlandBank=sharedRiver.y>.1?1.0:step(1.5,measured);
    float grain=gnoise(p*95.0),bankWidth=uRiverBank*mix(.66,1.35,gnoise(p*48.0));
    float wetSoil=(1.0-smoothstep(.002,bankWidth,shoreD))*inlandBank*(1.0-sn);
    vec3 bankColor=mix(vec3(.34,.32,.24),vec3(.57,.55,.40),smoothstep(0.0,bankWidth,shoreD));
    if(wetSoil>.001){
      float reeds=smoothstep(.31,.65,gnoise(p*19.+gnoise(ROT*p*6.3)*1.8));
      bankColor=mix(bankColor,vec3(.19,.31,.128)+.18*grain,(1.-reeds)*uFreshBed.z);
      if(sharedRiver.y>.15&&sharedRiver.y<.69){
        // 물속과 같은 좌표의 자갈을 드러내고, 조약돌 사이에만 짙은 젖은 흙을 남긴다.
        float bars=gnoise(ROT*p*18.+gnoise(ROT*p*4.6)*2.4);
        vec3 pebble=gravel(p,gnoise(p*109.));
        vec3 dry=mix(vec3(.23,.22,.185),vec3(.89,.81,.626),pebble.y);
        bankColor=mix(bankColor,dry,pebble.x*lod*uRiverEdge.x);
        col=mix(col,bankColor,wetSoil*(.44+.51*bars));
      }else{
        vec3 pebble=gravel(p,vnoise(p*156.));
        bankColor=mix(bankColor,vec3(.79,.74,.60)*pebble.y,reeds*pebble.x*uFreshBed.w*lod);
        col=mix(col,bankColor*(.81+.39*grain),wetSoil*.78);
      }
    }
  }
  // 메마른 땅의 강: 넓게 번진 녹색 띠가 아니라, 강가를 따라 끊겼다 이어지는 좁은 경작지·풀밭
  float oas = smoothstep(1.35, 0.25, rivD) * smoothstep(0.35, 0.12, cl.g);
  if (oas > 0.001) {
    float oP = smoothstep(0.34, 0.60, gfbm(p*7.0 + 3.0, 2) + 0.28*smoothstep(0.9, 0.2, rivD));
    vec3 oc = mix(vec3(0.36,0.45,0.20), vec3(0.50,0.50,0.28), vnoise(p*26.0));
    col = mix(col, oc, oas*oP*0.62);
  }

  // ---------------- 빛 입히기
  col *= mix(.50 + .70*dif, .74 + .36*dif, alpine*sn);
  col = mix(col, col*vec3(0.82,0.89,1.08), (1.0 - dif)*0.40);
  col *= 1.0 - mix(.45,.24,alpine*sn)*msh;

  if(driftDepth>-.2||dusting>.001){
    // 눈빛으로 밑바탕을 흐리지 않고, 쌓인 눈의 옆면과 발치 그림자를 따로 그린다.
    vec3 crust=vnoised(ROT*p*uSnowGrain.x);
    float detail=smoothstep(.9,2.3,uZoom/uSnowGrain.x);
    float broken=1.0-smoothstep(0.0,uSnowPile.x,abs(driftDepth));
    driftDepth+=(crust.x-.5)*detail*broken*uSnowGrain.z;
    float aa=clamp(length(driftSlope)*uSeasonSnow.w/uZoom,.006,.18);
    float pile=smoothstep(-aa,aa,driftDepth);
    float bankFloor=sharedRiver.y>.1?smoothstep(0.0,uRiverBank,sharedRiver.x):1.0;
    float snowLand=(1.0-iceSheet)*(1.0-beach)*(1.0-rockyShore)*(1.0-cliffFace)*bankFloor;
    if(dusting>.001&&pile<.999){
      // 풀 사이에 조금씩 남은 눈가루. 결은 바람 방향을 따라 성기게 이어진다.
      vec2 windGrain=ROT*p*vec2(1.0,3.0)*uSnowDust.z;
      float flecks=gnoise(windGrain)+detail*(crust.x-.5)*.62;
      float powderMask=smoothstep(.49,.81,flecks)*(1.0-pile)*dusting*snowLand;
      col=mix(col,vec3(.80,.86,.89)*(1.0-.45*msh),powderMask*uSnowDust.w);
    }
    float rim=smoothstep(-uSnowPile.z,0.0,driftDepth)*(1.0-pile);
    float shade=smoothstep(-.35,.6,dot(driftSlope,SUNXY));
    col*=1.0-rim*shade*uSnowPile.w*snowLand;
    if(pile>.001){
      float bankRise=dsmooth(0.0,uSnowPile.x,driftDepth)*uSnowPile.y;
      vec2 tilt=g*.10+driftSlope*bankRise+(crust.yz*ROT)*detail*uSnowGrain.y;
      float sun=clamp(dot(normalize(vec3(-tilt,1.0)),SUN),0.0,1.0);
      float packed=smoothstep(0.0,uSnowPile.x,driftDepth);
      vec3 cap=mix(vec3(.81,.87,.92),snowC,.55+.45*packed);
      vec3 powder=mix(vec3(.64,.72,.80),cap,smoothstep(.07,.83,sun));
      powder+=(crust.x-.5)*detail*uSnowGrain.y;
      col=mix(col,powder*(1.0-.45*msh),pile*snowLand);
    }
  }

  // ---------------- 나무 (가까울수록 한 그루씩, 멀면 수관 무늬로)
  float tsz = 0.046*uT0.w;
  float tpx = tsz*pxD;
  if (dens > 0.004) {
    vec3 cn = fbmd(p*26.0, 3); float lc = clamp(dot(normalize(vec3(-cn.yz*0.9, 1.0)), SUN), 0.0, 1.0);
    vec3 canopy = mix(mix(vec3(0.17,0.27,0.10), vec3(0.09,0.17,0.11), conif), vec3(0.12,0.28,0.09), trop) * (0.55 + 0.8*lc) * (0.55 + 0.75*dif) * (1.0 - 0.45*msh);
    canopy *= 0.85 + 0.3*fbm(p*9.0 + 7.0, 2);
    canopy *= 1.0+(patchF-.5)*.10; // 같은 지역 숲은 작은 명암 차이만 둔다    // 빛깔이 다른 숲 무리
    vec3 farC = mix(col, canopy, smoothstep(0.1, 0.8, dens));
    // 같은 나무 계산을 한 곳에서만 한다. 먼 숲, 확대 시 두 겹, 탐험 시 한 겹은 종전과 같다.
    bool nearTrees = tpx >= 2.4 && uQuality > 0.3 && uDetailOn<.5;
    if (nearTrees || (uDetailOn>.5 && uMode>=.5)) {
      float fine = nearTrees ? smoothstep(11.0, 16.0, tpx) : 0.0;
      float gsh = 0.0;
      vec4 tl = vec4(0.0);
      for (int layer=0;layer<uTreeLayers;layer++){
        if (layer>0 && fine<=0.0) break;
        float shade;
        vec4 tree=treeLayer(layer==0?p:p+vec2(0.37,0.61),dens,
          nearTrees?(layer==0?tsz:tsz*0.42):.085,conif,trop,sav,shade);
        if (layer==0) { tl=tree; gsh=shade; }
        else { tl=mix(tl,tree,fine); gsh=mix(gsh,shade,fine); }
      }
      if (nearTrees) {
        vec3 near = mix(col*(1.0 - 0.55*gsh), tl.rgb*(1.0 - 0.45*msh), tl.a);
        col = mix(near, farC, smoothstep(4.0, 2.4, tpx));
      } else {
        vec3 grouped=mix(col*(1.0-gsh*.25),tl.rgb*(1.0-.30*msh),tl.a);
        col=mix(grouped,col,smoothstep(105.0,235.0,pxD));
      }
    } else if(uDetailOn>.5) {
      col=mix(col,farC,mix(.82,.18,smoothstep(uForestZoom.x,uForestZoom.y,pxD)));
    } else col = farC;
  }
  // 맹그로브 (열대 해안의 짙은 숲 띠)
  if (mangrove > 0.001&&uDetailOn<.5) { vec3 mv = voro(p*60.0); vec3 mc = vec3(0.12,0.24,0.10)*(0.7 + 0.5*mv.z)*(0.8 + 0.3*dif); col = mix(col, mc, mangrove*0.85); }

  // ---------------- 강물 · 하구 삼각주
  if (riv > 0.001) {
    float mud = smoothstep(0.35, 0.15, cl.g) * 0.28 + trop*0.35;
    vec3 rc2 = mix(vec3(0.20,0.38,0.46), vec3(0.34,0.38,0.32), mud);
    rc2 *= 0.80 + 0.20*smoothstep(0.15, 0.7, riv);   // 물가 쪽은 얕고 어둡게
    rc2 *= 0.92 + 0.14*vnoise(p*50.0 + vec2(uTime*0.4, 0.0));
    rc2 += vec3(0.05,0.06,0.06)*smoothstep(0.4, 1.0, dif);
    col = mix(col, rc2, riv*0.95);
  }
  if (delta > 0.01) {
    float ch = abs(fbm(p*22.0 + 4.0, 3) - 0.5);
    float chan = smoothstep(0.05, 0.02, ch) * delta;
    col = mix(col, mix(vec3(0.33,0.43,0.20), vec3(0.42,0.46,0.26), fbm(p*9.0, 2)), delta*0.65*(1.0 - riv));
    col = mix(col, vec3(0.24,0.40,0.44), chan*0.75);
  }
  col *= 1.0 - cliffFace*0.25*(1.0 - dif);
  // 화면 효과는 뭍을 그릴 때만 쓴다. 강의 폭, 통행 자료, 실제 해안선은 건드리지 않는다.
  if(uMode<.5&&uDetailOn>.5){
    float field=vnoise(ll*2.4+vec2(4,-23));
    float fiber=gnoise(ROT*p*vec2(43.0,157.0));
    float detail=smoothstep(58.0,205.0,pxD);
    float fleck=(fiber-.50)*detail,shores=(1.0-beach)*(1.0-cliffFace)*(1.0-rockyShore);
    float dryLand=shores*(1.0-sn)*(1.0-wRock);
    float bankD=min(s/TPD,sharedRiver.y>.1?max(0.0,sharedRiver.x):4.0);
    // 작은 물길에서 멀어지며 사초·습지·숲 바닥이 연속적으로 이어진다.
    if(wetPlain.x>.001&&measured<uMarsh.y+100.0){
      float t=vnoise(ll*3.0+vec2(17,-9))*.66+vnoise(ll*9.0+vec2(3,11))*.34;
      float marsh=(1.0-smoothstep(uMarsh.x,uMarsh.y,coarseHeight(ll)))*
        (t+.22*(1.0-smoothstep(.02,uMarsh.z,bankD)));
      float mixDepth=marsh+.19*(hC.x-.50)+.102*fleck+.10*(gnoise(p*19.0)-.5);
      float reeds=smoothstep(.43,.60,mixDepth),bog=smoothstep(.60,.74,mixDepth);
      float still=smoothstep(.66,.78,mixDepth+.16*(gnoise(p*34.0)-.5));
      float bankEdge=smoothstep(.006,.038,bankD);
      vec3 silt=mix(vec3(.25,.32,.17),vec3(.38,.40,.22),field);
      vec3 sedge=mix(silt,vec3(.40,.46,.24),reeds)*(1.0+.31*fleck+.24*(t-.5));
      vec3 water=mix(vec3(.21,.29,.20),vec3(.22,.38,.36),still);
      float reflection=gnoise(ll*vec2(26.0,164.0)+hC.x*2.0);
      water+=vec3(.16,.20,.18)*smoothstep(.68,.94,reflection)*detail;
      vec3 flood=mix(sedge,water,bog);
      col=mix(col,flood*(.85+.18*dif),wetPlain.x*dryLand*bankEdge*mix(.32,uMarsh.w,reeds));
    }
    if(wetPlain.y>.001){
      // 마른 풀과 뜯긴 맨땅, 골짜기의 싱그러운 풀과 바람에 누운 이삭.
      float bed=gfbm(ROT*ll*vec2(1.6,3.1),2);
      float waterline=1.0-smoothstep(.035,.48,bankD);
      // 완만한 초지에서는 큰 색 흐름만 남기고, 촘촘한 명암은 이삭에만 둔다.
      float cover=.5+uGrassTone.x*(smoothstep(.13,.87,field*.56+bed*.44)-.5);
      cover+=waterline*.27*uGrassTone.z;
      float green=smoothstep(.18,.86,M*.59+cover*.55+waterline*.22*uGrassTone.z+.12*(pat-.5)+.08);
      vec3 gold=mix(vec3(.65,.54,.32),vec3(.76,.67,.40),bed);
      vec3 grassBed=mix(gold,mix(vec3(.49,.54,.30),vec3(.31,.42,.20),cover),green);
      float trail=smoothstep(.63,.82,bed+fleck*.11)*(1.0-cover)*uGrassTone.x;
      grassBed=mix(grassBed,vec3(.61,.47,.32),trail);
      float straw=gnoise(ROT*p*vec2(83,224)+hC.x*3.0);
      grassBed*=.84+.23*dif+.30*uGrassTone.x*(bed-.5)+uGrassTone.y*(.44*fleck+.32*(straw-.5)*detail);
      // 동아프리카의 초지에는 낮게 뜯긴 자리, 짙은 풀 무리, 볕에 익은 긴 이삭이 번갈아 이어진다.
      vec2 limitDist=min(ll-uSavannaBounds.xy,uSavannaBounds.zw-ll);
      float prairie=savannaBiome*smoothstep(.0,1.,min(limitDist.x,limitDist.y));
      if(prairie>.001){
        vec2 blades=vec2(ll.x-.31*ll.y,ll.y+.17*ll.x);
        blades.y+=.12*(hA.x-.5)+.034*(hB.x-.5);
        float tuft=gnoise(blades*vec2(12.,42.)+hC.x*.94);
        float ribbon=gfbm(blades*vec2(2.1,6.6),2);
        float tuftLight=gnoise((blades+tuft*.004)*vec2(64.,228.));
        float lush=smoothstep(uGrassSwath.x,uGrassSwath.y,bed*.43+field*.35+ribbon*.22+
                  .18*(tuft-.50)+waterline*uGrassSwath.z);
        float tall=smoothstep(.27,.81,ribbon*.56+tuft*.44+.27*(bed-.5));
        vec3 dry=mix(uDryGrass.rgb*vec3(.85,.75,.76),uDryGrass.rgb*(1.13+.08*tuft),tall);
        vec3 meadow=mix(dry,grassBed*vec3(1.08,1.01,.86),lush);
        float seed=smoothstep(.60,.82,tuftLight+.14*tuft)*tall;
        meadow*=.842+.21*dif+.22*(hB.x-.5)+.13*(ribbon-.5)+uGrassSwath.w*detail*(seed*.78+fleck+.44*(tuftLight-.5));
        grassBed=mix(grassBed,meadow,prairie*uDryGrass.w);
      }
      // 바위 사이로 마른 풀이 이어져 초지의 낮은 구릉이 잿빛 띠로 끊기지 않게 한다.
      float flank=prairie*wRock*(1.-smoothstep(1650.,2790.,measured))*.69;
      col=mix(col,grassBed,wetPlain.y*(dryLand+shores*(1.-sn)*flank)*uGrassTone.w);
    }
    if(bio.x>.001){
      // 바람결에 쌓인 모래와 낮은 곳의 갈라진 소금 땅.
      float pan=smoothstep(.46,.77,field+.42*(hB.x-.5));
      vec2 axis=ROT*ll+vec2(hA.x,hB.x)*.07;
      float ripples=sin(axis.y*195.0+gnoise(p*9.0)*6.0+vnoise(ll*7.0)*8.0)*.014*detail;
      vec3 fault=voro(axis*19.0+vnoise(p*7.0)*.34);
      float crack=(1.0-smoothstep(.0,.076,fault.y-fault.x))*pan*detail;
      vec3 rock=mix(vec3(.80,.662,.445),vec3(.661,.49,.32),pan);
      rock*=.94+fleck*.15+ripples+.12*(ridge-.50)+.19*(dif-.55)-crack*.19;
      // 수로의 거리 그림이 끝나기 전에 둑의 영향을 지우고 넓은 전이는 초지와 사막의 경계를 따른다.
      float edge=smoothstep(.027,.122,bankD)*smoothstep(.04,.25,oasis)*smoothstep(.18,.94,bio.x);
      col=mix(col,rock,bio.x*edge*shores*(.14+.40*pan)*(1.0-sn));
      col+=bio.x*edge*(.65*ripples+.047*fleck);
      // 사막의 모래등. 길고 완만한 바람받이에 밝은 선이 생기고 바람이 넘어가는 짧은 비탈은 그늘진다.
      float wind=bio.x*edge*dryLand*smoothstep(49.,180.,pxD)*(1.-smoothstep(1050.,2070.,measured));
      if(wind>.001){
        vec2 sand=vec2(ll.x+.36*ll.y,ll.y-.36*ll.x);
        float flow=gnoise(sand*vec2(1.33,2.1));
        float belt=vnoise(ll*1.92+4.2);
        float shelf=smoothstep(uSandDrift.x,uSandDrift.y,.59*flow+.41*belt+.28*(field-.5));
        float bend=gnoise(sand*vec2(3.1,4.5));
        float phase=sand.y*uSandDrift.z+flow*1.68+bend*.54+.073*sin(sand.x*18.+field*6.);
        float face=fract(phase);
        float hill=smoothstep(.02,.66,face)*(1.-smoothstep(.66,.98,face));
        float lee=smoothstep(.64,.683,face)*(1.-smoothstep(.70,.97,face));
        float rim=smoothstep(.48,.633,face)*(1.-smoothstep(.635,.67,face));
        float grooves=sin(phase*52.+bend*17.+hC.x*2.7)*.026*smoothstep(174.,456.,pxD)*(1.-lee);
        vec3 drift=uSandColor.rgb*(.83+.17*hill+.16*rim+.17*(dif-.6)+.13*(flow-.5)+.085*fleck+grooves);
        drift=mix(drift,drift*vec3(.77,.59,.49),lee);
        col=mix(col,drift,wind*(uSandDrift.w+shelf*uSandColor.w)*(1.-.46*pan));
      }
    }
    float polar=smoothstep(uPolar.x,uPolar.x+2.0,abs(lat))*(lat<0.0?1.0:smoothstep(uPolar.y-.14,uPolar.y+.14,I));
    if(bio.w>.001&&polar<.99){
      vec3 rim=voro(ROT*p*9.0+vec2(hB.x,hC.x)*.92);
      float hummock=smoothstep(.0,.23,rim.y-rim.x);
      float thaw=1.0-(lat<0.0?uSeasonSnow.z:uSeasonSnow.y);
      float wet=smoothstep(.52,.84,field+.35*(hB.x-.5)+.094*(1.0-hummock))*thaw;
      vec3 bog=mix(vec3(.53,.36,.25),vec3(.505,.49,.264),smoothstep(.29,.59,pat+.20*fleck));
      bog=mix(bog,vec3(.20,.33,.31),wet);
      bog*=.71+.31*dif+.24*fleck+.16*hummock;
      bog=mix(bog,vec3(.57,.51,.40),thaw*detail*(1.0-hummock)*.39);
      col=mix(col,bog,bio.w*(1.0-polar)*dryLand*.58*(1.0-smoothstep(.0,.22,driftDepth)));
    }
    // 암벽의 결은 주능선에서 내려오며 맞닿고 눈은 평평한 홈에 더 오래 남는다.
    float high=smoothstep(.58,.97,hm/max(.1,snowl));
    if(high>.0&&polar<.99){
      float scar=gnoise(ROT*ll*vec2(82.0,24.0)+hC.x*2.6);
      float bankSnow=smoothstep(.52,.94,high+.35*(ridge-.55)+.31*(scar-.5)-.22*min(1.0,slope));
      vec3 granite=mix(vec3(.263,.295,.33),vec3(.62,.58,.53),.63*dif+.37*scar);
      vec3 frost=mix(vec3(.55,.64,.72),vec3(.92,.945,.97),clamp(.77*dif+.19*scar+.15*ridge,0.0,1.0));
      vec3 face=mix(granite,frost,max(bankSnow,sn*.84));
      col=mix(col,face*(.93+.20*fleck+.17*(ridge-.45)),high*(1.0-polar)*shores*.60);
    }
    if(polar>.001){
      // 바람에 깎인 눈줄기와 그 아래 푸른 얼음. 봉우리에는 노출된 어두운 돌이 남는다.
      vec2 axis=vec2(.92*ll.x-.40*ll.y,.40*ll.x+.92*ll.y)+vec2(.18*hA.x,.104*hB.x);
      float flute=gnoise(axis*vec2(2.7,13.0));
      float bank=smoothstep(.12,.62,slope);
      float skirt=1.0-smoothstep(.0,uGlacier.x,bankD);
      vec3 crevasse=voro(axis*vec2(2.12,6.4)+hB.x*.36+hC.x*.15);
      float flaw=crevasse.y-crevasse.x;
      float crack=(1.0-smoothstep(.008,.060,flaw))*smoothstep(.57,.84,field+.18*fleck);
      // 빙상 안쪽은 넓은 돔이다. 두꺼운 얼음 아래의 낮은 분지는 잔결만 차분해진다.
      float basin=(1.0-bank)*smoothstep(1400.0,2900.0,measured)*smoothstep(.53,.79,hA.x);
      float roll=(.16*(flute-.5)+.105*(hB.x-.5)+.08*fleck)*(1.0-.76*basin);
      float lit=clamp(.62*dif+.28+roll+.23*(hA.x-.5),.0,1.0);
      vec3 cap=mix(vec3(.49,.62,.81),vec3(.974,.986,1.0),lit);
      cap+=.028*(gnoise(axis*vec2(11.0,68.0))-.5)*detail;
      cap=mix(cap,vec3(.25,.49,.69),crack*(uGlacier.y*bank+.34*skirt));
      float bare=smoothstep(.42,1.06,slope+.31*(ridge-.5)+.20*fleck);
      cap=mix(cap,vec3(.30,.36,.44)*(.84+.46*dif),bare*.92);
      // 빙벽은 해안선 안쪽을 따라 이어진다. 가파른 피오르에서는 바위와 얼음의 경계를 드러낸다.
      float grooves=gnoise(ll*vec2(69.0,12.0)+hC.x*.65);
      float lip=uGlacier.z*(.57+.78*field+.32*(grooves-.5))*clamp(.60+.76*gS.y,.17,1.0);
      float wall=1.0-smoothstep(.86*lip,lip,bankD);
      vec3 blue=mix(vec3(.20,.43,.60),vec3(.72,.87,.96),.45*grooves+.37*dif+.18*ridge);
      cap=mix(cap,blue,wall*(1.0-.71*bare));
      col=mix(col,cap,polar*.95);
    }
    // 현무암 기둥과 풍화된 절벽 위의 숲. 강과 호수, 모래사장과 항로는 그대로 둔다.
    // 천천히 이어지는 호숫가에 바다의 수직 절벽이 끼어들지 않게 물 쪽 지형도 본다.
    float lakeEdge=0.;
    if(bankD<uHeadland.x*2.0){
      vec2 towardLake=ll-uHeadland.x*gS/max(.1,length(gS));
      lakeEdge=smoothstep(.08,.55,textureLod(uTerrainDetail,uvOf(towardLake),0.).a);
    }
    if(bankD<uHeadland.x*2.0&&sharedRiver.y<.1&&coast.y!=1.0&&coast.y!=5.0&&polar<.9&&bio.x<.5){
      float volcanic=coast.y==4.0?smoothstep(.01,.34,coast.x):0.;
      float escarpment=max(cliffK,smoothstep(68.,330.,measured)*smoothstep(.14,.48,slope));
      float wall=max(volcanic,escarpment)*(1.0-sn)*(1.0-polar)*(1.0-mangroveBiome);
      float cliffHeight=uHeadland.x*(.55+.51*field+.32*gS.y+.19*(ridge-.5));
      float vertical=clamp(bankD/max(.008,cliffHeight),0.0,1.5);
      vec2 strata=ll*vec2(uHeadland.y,16.0)+.28*hC.x;
      float flutes=gnoise(strata)+.30*gnoise(strata*vec2(3.1,1.6));
      float split=smoothstep(.30,.41,flutes);
      float beds=sin((bankD+.008*hB.x)*uHeadland.z+.54*flutes);
      vec3 wallTone=mix(vec3(.556,.475,.39),vec3(.302,.29,.28),volcanic);
      wallTone*=.42+.54*flutes+.21*split+.09*beds+.21*dif+.19*fleck;
      float ledge=smoothstep(.80,1.08,vertical+.17*fleck);
      vec3 trees=mix(vec3(.147,.204,.106),vec3(.369,.425,.17),.5+fleck);
      wallTone=mix(wallTone,trees,ledge*(1.0-uHeadland.w+fleck*.52));
      col=mix(col,wallTone,wall*(1.0-smoothstep(1.03,1.48,vertical))*.93*(1.-lakeEdge));
    }
    float bankFade=max(lakeEdge,sharedRiver.y>.1&&sharedRiver.y<.69?1.:0.)*(1.-sn);
    if(bankFade>.001&&bankD<uRiverBank*1.8){
      float rim=vnoise(ROT*p*23.+hC.x);
      float rimCover=1.-smoothstep(.0,uRiverBank*(.61+rim),bankD);
      vec3 edgeColor=mix(vec3(.35,.33,.24),vec3(.17,.246,.111),smoothstep(.16,.74,rim));
      col=mix(col,edgeColor*(.83+.35*hC.x+.34*fleck),rimCover*bankFade*.32);
    }
    // 큰 군락 안의 찬 그늘과 햇볕을 받은 빈터. 위도·경도에 묶어 카메라를 따라가지 않는다.
    float canopyNoise=gnoise(ROT*p*5.3+field*1.9);
    float hollow=smoothstep(.36,.79,canopyNoise+.33*(hB.x-.5));
    float glade=(1.-hollow)*smoothstep(.28,.72,field+.28*(canopyNoise-.5));
    float grove=clamp(dens*1.5,0.,1.);
    float dry=shores*(1.-sn)*(1.-polar)*(1.-smoothstep(.02,.4,driftDepth));
    float landLight=dry*(1.-wRock)*(1.-bio.x);
    float moss=landLight*grove*uFieldLight.x;
    col=mix(col,vec3(.083,.195,.128),moss*(.64+.36*hollow));
    col*=1.+landLight*(uFieldLight.y*glade*vec3(1.,.93,.61)-uFieldLight.z*hollow*vec3(1.,.76,.31));
    // 바람을 따라 누운 풀과 사이사이 볕이 닿는 이삭. 흙과 같은 판에 한 번만 그린다.
    float bladeCover=landLight*(1.-beach)*(1.-rockyShore)*smoothstep(uUndergrowth.x,uUndergrowth.y,uLandZoom);
    if(bladeCover>.01){
      vec2 stems=vec2(p.x+.36*p.y,p.y)*vec2(178.,53.)+vec2(3.7*hC.x,canopyNoise);
      float blade=gnoise(stems),patches=smoothstep(.21,.71,hC.x+.38*(hollow-.5));
      float tips=smoothstep(.69,.92,blade)*patches*(1.-.74*grove);
      col*=1.+(blade-.5)*uUndergrowth.z*bladeCover*(.42+.79*patches);
      col+=vec3(1.,.89,.54)*tips*uUndergrowth.w*bladeCover;
    }
    float rockShade=shores*max(wRock,high)*(1.-polar)*uFieldLight.w;
    col=mix(col,vec3(.25,.337,.46),rockShade*(1.-dif));
    vec3 grey=vec3(dot(col,vec3(.25,.64,.11)));
    col=mix(grey,col,uMapTone.x);
    col=(col-uMapTone.z)*uMapTone.y+uMapTone.z;
    col-=max(col-.76,vec3(0.0))*uMapTone.w;
  }
  return col;
}

`;
  var WATER = `// ================================================================= 빙산·유빙 (찬 바다에서만)
// Geo.packIceField와 같은 유빙 경계. 얼음판 사이로 열린 바다가 이어진다.
float packIceField(vec2 ll,vec2 p,float ice){
  if(abs(ll.y)<uPackIce.w)return -1.0;
  if(ll.y < -55.0)ice=smoothstep(-57.0,-67.0,ll.y+(vnoise(p*.5+3.0)-.5)*7.0);
  float density=smoothstep(.50,.95,ice+(vnoise(p*1.2)-.5)*.25);
  if(density<=0.0)return -1.0;
  vec2 warped=p*uPackIce.x+(vec2(vnoise(p*.8),vnoise(p*.8+vec2(37,17)))-.5)*.32;
  vec3 cell=voro(warped);
  if(cell.z>density*uPackIce.z)return -1.0;
  return (cell.y-cell.x-uPackIce.y)/(2.0*uPackIce.x);
}
vec4 bergs(vec2 p, float dens, out float skirt, out float shadow, out float ring){
  // 탁상 빙산(모서리 둥근 긴 네모, 평평한 윗면과 깎아지른 옆면)과 뾰족 빙산(들쭉날쭉한 덩어리). 모양 식은 Geo.berg와 같다
  skirt = 0.0; shadow = 0.0; ring = 0.0;
  const float CB = 0.45;
  vec2 ci = floor(p / CB);
  vec4 res = vec4(0.0);
  float bestH = -1.0;
  for (int j=-uNeighborRadius;j<=uNeighborRadius;j++) for (int i=-uNeighborRadius;i<=uNeighborRadius;i++){
    ivec2 c = ivec2(ci) + ivec2(i,j);
    float iceMargin=dens*.40-hash(c+ivec2(5,5));
    if (iceMargin<.0) continue;
    vec2 ctr = (vec2(c) + 0.2 + 0.6*vec2(hash(c+ivec2(13,1)), hash(c+ivec2(1,13)))) * CB;
    float hr = hash(c + ivec2(19,7));
    float R = CB*(0.09 + 0.22*hr*hr);
    vec2 d = p - ctr; float dd = length(d);
    if (dd > R*1.9) continue;
    float id = hash(c + ivec2(2,77));
    float tab = step(0.45, id);
    float a0 = id*6.2832, ca = cos(a0), sa = sin(a0);
    vec2 q = vec2(ca*d.x + sa*d.y, -sa*d.x + ca*d.y);
    float asp = 1.0 + 1.2*fract(id*7.7);
    vec2 dir = d / max(dd, 1e-5);
    float sd;   // 1 = 가장자리
    if (tab > 0.5) { vec2 a = abs(q)/R*vec2(1.0, asp); a = a*a; sd = pow(dot(a, a), 0.25); }
    else sd = dd / (R*(0.62 + 0.38*vnoise(dir*3.0 + vec2(id*13.1, hr*7.3))));
    // 따뜻한 물과 닿아 잘린 쪽에도 얇은 단면을 낸다. 빙산이 있는 범위는 그대로다.
    float melt=smoothstep(.0,.026,iceMargin);
    skirt = max(skirt, smoothstep(1.7, 0.95, sd)*melt);
    ring = max(ring, smoothstep(1.13, 1.0, sd) * step(1.0, sd)*melt);
    vec2 ds = d - SUNXY*R*0.5; float dds = length(ds);
    float sds = tab > 0.5 ? pow(dot(pow(abs(vec2(ca*ds.x + sa*ds.y, -sa*ds.x + ca*ds.y))/R*vec2(1.0, asp), vec2(4.0)), vec2(1.0)), 0.25) : dds/(R*0.85);
    shadow = max(shadow, smoothstep(1.02, 0.9, sds) * step(1.0, sd)*melt);
    if (sd < 1.0) {
      vec3 nn; float top;
      if (tab > 0.5) {
        float edge = smoothstep(0.80, 0.98, sd);
        vec2 gq = sign(q)*pow(abs(q)/R*vec2(1.0, asp), vec2(3.0))*vec2(1.0, asp);
        vec2 gw = normalize(vec2(ca*gq.x - sa*gq.y, sa*gq.x + ca*gq.y) + 1e-5);
        nn = normalize(mix(vec3(0.0,0.0,1.0), vec3(gw*0.9, 0.3), edge));
        top = 1.0 - edge*0.3;
        nn = normalize(nn + vec3((vnoise(q/R*6.0 + id*9.0) - 0.5)*0.12*(1.0 - edge)));
      } else {
        vec2 bmp = vec2(vnoise(d/R*5.0 + id*9.0), vnoise(d/R*5.0 + id*9.0 + 7.0)) - 0.5;
        nn = normalize(vec3(dir*(0.5 + 0.45*sd) + bmp*0.7, 0.55)); top = 1.0 - sd;
      }
      if (top > bestH) {
        bestH = top;
        float l = clamp(dot(nn, SUN), 0.0, 1.0);
        // 원래 빙산의 경계 안에서 바람에 부서진 윗면과 그늘진 수직 단면을 구분한다.
        float breakage=vnoise(q/R*5.2+id*21.0);
        float face=tab>.5?smoothstep(.71,.83,sd-d.y/R*.39+(breakage-.5)*.21):
          smoothstep(.51,.82,sd-d.y/R*.22+(breakage-.5)*.34);
        face=max(face,1.-smoothstep(.03,.64,melt));
        vec3 c2=mix(vec3(.60,.74,.85),vec3(.965,.979,1.0),l);
        vec3 pane=mix(vec3(.16,.43,.60),vec3(.52,.77,.86),l*.65+breakage*.35);
        if(tab>.5){c2=vec3(.86,.924,.968)+.056*breakage;pane+=.11*(vnoise(d/R*vec2(22.0,3.0))-.5);}
        // 얼음 위에 쌓인 눈과 물가의 푸른 층. 빙산의 윤곽과 항해 판정은 그대로 둔다.
        float grain=vnoise(d/R*12.0+id*3.0);
        float fracture=abs(breakage-.49+(grain-.5)*.17);
        float split=1.0-smoothstep(.008,.049,fracture);
        float rim=4.0*face*(1.0-face);
        float detail=uWavePaint.z*smoothstep(3.0,17.0,R*uZoom);
        pane=mix(pane,vec3(.065,.446,.61),smoothstep(.71,1.0,sd)*detail*.69);
        c2=mix(c2,pane,.94*face);
        c2=c2*(.92+.11*grain)+detail*(vec3(.14,.18,.16)*rim-
           vec3(.26,.15,.09)*split*(.35+.65*face));
        res = vec4(c2, 1.0);
      }
    }
  }
  return res;
}

// 지도 위 수면의 공통 조명. 큰 파도의 높이는 G.Waves와 공유하고 미세한 법선만 빛에 더한다.
// Blender Ocean 평가 메시의 법선·foam 속성. 세계 좌표/바람 방향에 붙이고 밉맵으로 잔결의 깜빡임을 막는다.
vec3 oceanDetail(vec2 p, vec2 wd, float px, float t){
  if(px<=65.0)return vec3(0.0);
  vec2 wp = vec2(-wd.y,wd.x);
  vec2 uv = vec2(dot(p,wd),dot(p,wp))*uOceanFlow.y - vec2(t*uOceanFlow.z,t*uOceanFlow.z*.23);
  float phase = mod(t/max(.1,uOceanTime.y),1.0)*uOceanTime.x;
  float a = floor(phase), b = mod(a+1.0,uOceanTime.x);
  float blend = fract(phase); blend = blend*blend*(3.0-2.0*blend);
  vec3 data = mix(texture(uOcean,vec3(uv,a)).rgb,texture(uOcean,vec3(uv,b)).rgb,blend);
  vec2 g = (data.rg*2.0-1.0)*uOceanFlow.x;
  float visible = smoothstep(65.0,340.0,px);
  return vec3((wd*g.x+wp*g.y)*visible,data.b*visible);
}
vec2 waterRipples(vec2 p, vec2 wd, float px, float t, float wind){
  vec2 wp = vec2(-wd.y, wd.x);
  vec2 q = vec2(dot(p, wd), dot(p, wp));
  vec2 g = vec2(0.0);
  float a = smoothstep(4.0, 12.0, px / 13.0);
  float b = smoothstep(4.0, 12.0, px / 29.0);
  if (a > 0.0) {
    vec3 r = fbmd(q*vec2(13.0, 7.0) - vec2(t*.12, t*.045),2);
    g += r.yz*vec2(1.0, .54)*a;
  }
  if (b > 0.0 && (uWavePaint.w<.5 || px>300.0)) {
    vec3 r = fbmd(q*vec2(17.0, 29.0) + vec2(t*.075, -t*.17) + 37.0,2);
    g += r.yz*vec2(.59, 1.0)*b*.56;
  }
  return (wd*g.x + wp*g.y)*(.26 + .20*wind)*uW5.y;
}
vec3 waterLight(vec3 col, vec2 slope, float height){
  vec3 n = normalize(vec3(-slope, 1.0));
  vec3 sun = normalize(uWaterSun);
  // 평행 투영 지도에서도 넓은 반사가 읽히도록 시선을 완만하게 보정한다. 파면은 세계 좌표에 고정된다.
  vec2 screen = (gl_FragCoord.xy - uRes*.5) / max(uRes.x, uRes.y);
  vec3 eye = normalize(vec3(.18 + screen.x*.48, -.48 + screen.y*.30, .84));
  float nv = clamp(dot(n, eye), 0.0, 1.0);
  float nl = max(dot(n, sun), 0.0);
  float weather = clamp(uCloud*.65 + uStorm*.48, 0.0, .94);
  col *= .68 + .42*nl;
  col *= 1.0 - .16*clamp(-height, 0.0, 1.0)*uW5.x;
  col += vec3(.012,.080,.088)*clamp(height,0.0,1.0)*uW5.x*(.45+.55*nl);
  // 하늘 반사: 비스듬하게 보이는 파면일수록 반사가 강해진다(프레넬).
  vec3 reflected = reflect(-eye,n);
  float skyH = smoothstep(-.12,.88,reflected.z);
  vec3 sky = mix(vec3(.57,.69,.76),vec3(.15,.35,.53),skyH);
  sky = mix(sky,vec3(.38,.45,.51),weather*.7);
  float f0 = pow((uOptics.x-1.0)/(uOptics.x+1.0),2.0)*uOptics.z*2.0;
  float fresnel = f0 + (1.0-f0)*pow(1.0-nv,5.0);
  col = mix(col,sky,clamp(uSurface.w*(.14+fresnel*.86),0.0,.65));
  // 넓은 은빛 어깨 위의 반짝임: 같은 파면 기울기에 따라 끊어지며 부드럽게 밝기를 제한한다.
  float nh = max(dot(n,normalize(sun+eye)),0.0);
  // GGX 반사. 먼 화면의 작은 법선은 반사 폭에 포함해 점 깜빡임을 억제한다.
  float roughness = clamp(uOptics.w + weather*.10 + length(fwidth(slope))*.3,.09,.7);
  float alpha = roughness*roughness, a2 = alpha*alpha;
  float denom = nh*nh*(a2-1.0)+1.0;
  float D = a2/(3.141593*denom*denom);
  float k = (roughness+1.0)*(roughness+1.0)/8.0;
  float Gv = nv/(nv*(1.0-k)+k), Gl = nl/(nl*(1.0-k)+k);
  float fh = f0+(1.0-f0)*pow(1.0-max(dot(eye,normalize(sun+eye)),0.0),5.0);
  float broad = pow(nh,mix(18.0,48.0,uSheen.x));
  float energy = (broad*.24 + D*Gv*Gl*fh/max(.08,4.0*nv))*uSurface.z*uW0.w*(1.0-weather);
  float limit = max(.001,uSheen.y);
  float shine = limit*(1.0-exp(-energy/limit));
  vec3 light = mix(vec3(.91,.96,1.0),vec3(1.0,.67,.32),uSheen.z);
  col += light*shine;
  return col;
}

// ================================================================= 바다
vec3 waterCol(vec2 ll, vec2 p, float d, vec2 gS, float rivD, vec4 cl, float pxT, float pxD, float battle){
  float t = uTime;
  float shelf = uW0.x * (2.0 + 6.5*fbm(p*0.33 + vec2(17.0,5.0), 2));
  float z = d / shelf;
  vec3 lag = uW3.rgb, sha = uW1.rgb, deep = uW2.rgb;
  vec3 mid = mix(sha, deep, 0.5);
  vec3 col = mix(lag, sha, smoothstep(0.02, 0.35, z));
  col = mix(col, mid, smoothstep(0.35, 1.3, z));
  col = mix(col, deep, smoothstep(1.2, 4.0, z));
  // 심해: 뭍에서 멀어질수록(해안까지 6→56텍셀, 약 0.5°→5°) 점점 더 어둡고 짙은 남색으로. 큰 너울 그늘이 얼룩진다
  float abyss = smoothstep(6.0, 56.0, d) * (1.0 - battle);
  col = mix(col, uW4.rgb, abyss);
  // Beer–Lambert: 긴 광로일수록 붉은빛부터 흡수된다. 기존 에메랄드→남색의 색 단계는 유지한다.
  float opticalDepth = max(.02,z*uAbsorption.w);
  vec3 transmittance = exp(-uAbsorption.rgb*opticalDepth);
  col = mix(col,col*transmittance + uW4.rgb*(1.0-transmittance),.32);
  col *= 1.0 - 0.07*abyss*smoothstep(0.35, 0.75, fbm(p*0.21 + vec2(40.0 - t*0.003, 7.0), 2));
  float Tw = cl.r;
  col = mix(col, col*vec3(0.84,0.95,0.98) + vec3(0.0,0.015,0.02), smoothstep(0.32, 0.12, Tw));
  col = mix(col, col*vec3(0.90,1.07,1.05), smoothstep(0.70, 0.86, Tw)*exp(-z*1.2));
  col *= 0.95 + 0.10*fbm(p*0.55 + vec2(t*0.004, 0.0), 2);
  // 먼바다에서 해안 바위와 모래밭의 무늬를 다시 계산하지 않는다.
  float ct = d<3.0 || z<1.64 ? coastType(p) : 0.0;
  float rockyC = smoothstep(0.44, 0.58, ct);
  vec2 beachMood=d<uCoastLook.z*TPD||d<3.0?coastMood(ll):vec2(0.0);rockyC*=1.0-beachMood.x*.65;
  // 얕은 물의 바닥 투과량. 굴절 위치는 수면 기울기를 구한 뒤 정한다.
  float vis = exp(-z*2.4) * (1.0 - battle);
  // 강어귀의 흙탕물
  float plume = exp(-rivD/2.4) * exp(-d/3.5) * (1.0 - battle);
  col = mix(col, vec3(0.36,0.41,0.33), plume*0.5);
  if(beachMood.x>0.0){
    float distance=d/TPD,shallow=1.0-smoothstep(uCoastLook.y,uCoastLook.z,distance);
    vec3 sandBed=beachMood.y==4.0?vec3(.45,.49,.40):vec3(.72,.76,.58);
    vec3 transparentShore=mix(sandBed,vec3(.12,.55,.59),smoothstep(0.0,uCoastLook.y,distance));
    transparentShore=mix(transparentShore,vec3(.045,.29,.42),smoothstep(uCoastLook.y,uCoastLook.z,distance));
    if(beachMood.y==5.0)transparentShore=mix(vec3(.56,.42,.30),vec3(.22,.39,.40),smoothstep(0.0,uCoastLook.z,distance));
    col=mix(col,transparentShore,beachMood.x*shallow*.78);
    vis=max(vis,shallow*beachMood.x*.72);
  }

  // ---------------- 물결: 너울 2 + 풍랑 5 + 잔물결 (세상 기준 크기, 멀면 흐려진다)
  float wstr = clamp(length(uWind), 0.0, 1.0); vec2 wd = normalize(uWind + vec2(1e-4, 0.0)); vec2 wp = vec2(-wd.y, wd.x);
  float nearC = exp(-d/5.0) * (1.0 - battle);
  float rough = uW4.w * smoothstep(6.0, 56.0, d) * (1.0 - battle);   // 먼바다일수록 물결이 높다 (G.Waves.sea와 같은 식)
  vec2 grad = vec2(0.0); float hs = 0.0; float swellH = 0.0; float crest = 0.0;
  float nW1 = vnoise(p*1.3 + 5.0), nW2 = vnoise(p*0.9 + 3.1);
  for (int i=0;i<7;i++){
    float fi = float(i);
    float lam = (i < 2 ? (0.62 - fi*0.22) : (0.17 / (1.0 + (fi - 2.0)*0.42))) * uW0.y;
    float lf = smoothstep(3.0, 10.0, lam*pxD);
    if (lf <= 0.0) break; // 뒤의 파장은 더 짧아 화면에 나타나지 않는다.
    float spr = i < 2 ? (fi*0.45 - 0.25) : ((fi - 4.0)*0.45 + 0.1);
    vec2 dir = normalize(wd*cos(spr) + wp*sin(spr));
    // 절대 세계 좌표에 곱하는 방향·파장은 고정한다. 해안 거리로 바꾸면 위상이 압축되어 모아레가 생긴다.
    // 연안의 약한 너울은 아래 amp에서 반영하며 해안 쇄파는 별도로 그린다(G.Waves.sea와 같은 식).
    float k = 6.2832/lam;
    float omega = 0.020*sqrt(lam/0.5)*k*(i < 2 ? 1.0 : 1.3);
    float amp = lam*(i < 2 ? (0.07 + 0.05*wstr) : (0.05 + 0.10*wstr)) * (i < 2 ? (1.0 - 0.5*nearC) : 1.0) * (1.0 + rough*(i < 2 ? 0.35 : 0.55));
    float xp = dot(p, dir)*k;
    float env = 0.55 + 0.45*sin(xp/6.5 - omega/6.5*t + fi*2.1 + nW1*(4.0 + fi));
    float ph = xp - omega*t + fi*1.7 + nW2*(2.5 - fi*0.2) + nW1*fi*0.3;
    float hsi = amp*env*sin(ph)*lf;
    hs += hsi;
    if (i < 2) swellH += hsi;
    grad += amp*env*k*dir*cos(ph)*lf;
    if (i >= 2) crest = max(crest, env*smoothstep(0.80, 1.0, sin(ph))*lf);
  }
  // 별도 등고선을 없애고 실제 너울 높이와 경사에서 물의 부피를 읽는다.
  float offshore = smoothstep(2.0,max(3.0,uCoastSurface.w),d);
  vec3 ocean = oceanDetail(p,wd,pxD,t);
  vec2 slope = (grad*uSurface.x*(1.0 + rough*.18) + waterRipples(p,wd,pxD,t,wstr) + ocean.xy) * mix(uCoastSurface.x,1.0,offshore);
  // 가까이서는 짧은 교차파가 긴 너울을 비스듬히 지난다. 법선과 포말만 쓰고 선체를 띄우는 높이는 건드리지 않는다.
  float closeSea=smoothstep(125.,510.,pxD)*offshore;
  vec3 chop=vec3(0.);
  float grain=.5;
  if(closeSea>0. && uWavePaint.w<.5){
    vec2 crossWind=wd*.8+wp*.6;
    chop=oceanDetail(p*5.2+ocean.xy*.36,crossWind,pxD,t*1.41);
    // 물마루를 따라 길게 늘어지는 잔결
    vec2 streak=vec2(dot(p,wd)-t*.009,dot(p,wp))*vec2(165.,76.);
    vec3 facets=vnoised(streak+ocean.xy*3.+chop.xy*5.);
    grain=facets.x;
    slope+=(chop.xy*1.6+(wd*facets.y+wp*facets.z*.46)*.085)*closeSea*(.45+wstr)*uBreakers.z;
  }
  if (vis > .02) {
    // 물의 굴절률과 수면 법선으로 해저를 읽는 위치를 휘게 한다.
    vec3 ray = refract(vec3(0.0,0.0,-1.0),normalize(vec3(-slope,1.0)),1.0/uOptics.x);
    vec2 bedP = p + ray.xy/max(.1,-ray.z)*min(opticalDepth,4.0)*.075;
    vec3 bv = voro(bedP*14.0);
    float rockBed = rockyC*smoothstep(.42,.12,bv.x)*smoothstep(.3,.6,fbm(bedP*5.0,2));
    float weed = smoothstep(.58,.72,fbm(bedP*6.0+30.0,3))*step(.35,Tw)*(1.0-rockyC);
    float rip = .5+.5*sin(fbm(bedP*14.0,2)*26.0);
    vec3 bed = col*vec3(1.10,1.07,.94)*(.93+.14*rip);
    bed = mix(bed,bed*vec3(.58,.64,.66),rockBed*.75);
    bed = mix(bed,bed*vec3(.70,.84,.70),weed*.45);
    if(pxD>110.0 && (uWavePaint.w<.5||pxD>300.0)){
      float caustic = pow(max(0.0,1.0-abs(sin(dot(bedP,wd)*85.0+t*.32+fbm(bedP*18.0,2)*5.0))),10.0);
      bed += vec3(.18,.26,.20)*caustic*smoothstep(110.0,450.0,pxD)*.24;
    }
    col = mix(col,bed*exp(-uAbsorption.rgb*opticalDepth*.35),vis*uOptics.y);
  }
  // 연안은 예전의 맑은 청록 물빛을 유지한다. 확대해도 반사광이 거친 능선처럼 솟지 않는다.
  float detail = mix(uSheen.w,1.0,smoothstep(110.0,300.0,pxD)) * mix(uCoastSurface.y,uCoastSurface.z,offshore);
  col = mix(col,waterLight(col,slope,swellH/max(.025,.085*uW0.y)),detail);

  // 같은 높이와 기울기로 바람받이의 맑은 물빛과 너울 뒤의 그늘을 낸다. 고정된 선을 덧그리지 않는다.
  float waveLight=uWavePaint.x*smoothstep(28.0,135.0,pxD)*smoothstep(.28,5.0,d);
  float back=dot(grad,wd);
  float lip=smoothstep(.016,.104,hs)*smoothstep(-.35,1.20,-back);
  // 파장 하나의 마루를 따라가면 직선들이 격자로 겹친다. 잔물결이 너울에 얹힌 높이를 쓴다.
  float breaking=hs-swellH*.72;
  float shine=lip*(.37+.63*nW1)+.25*smoothstep(.006,.058,breaking)*smoothstep(-.4,.6,-back);
  col*=1.0-.14*waveLight*smoothstep(.0,.09,-hs);
  col+=waveLight*vec3(.046,.173,.164)*shine*(1.0-.42*uStorm);

  // 물마루의 앞쪽은 얇아 푸른빛을 통과시키고, 뒤쪽은 흰 거품이 잘게 풀린다.
  // 큰 파도와 작은 파도가 겹치는 곳만 부서진다. 바람이 약해지면 수면에 빛만 남는다.
  float face = smoothstep(.003,.067,breaking)*smoothstep(-.25,1.9,-back);
  float glow = uBreakers.w*waveLight*offshore*(.5+.5*wstr);
  col += vec3(.032,.137,.139)*glow*face*(.55+lip+.46*ocean.z);
  float flicker=smoothstep(.47,1.,grain*.69+chop.z*.64+ocean.z*.25);
  col+=vec3(.095,.158,.17)*glow*closeSea*flicker*(.32+face+.4*crest);
  col *= 1.0-.15*glow*smoothstep(.24,2.,back);
  float fresh = max(wstr, uStorm);
  if (fresh>uBreakers.x && pxD>48. && breaking>.012 && offshore>0.) {
    vec2 cq=vec2(dot(p,wp),dot(p,wd))-vec2(.0015,.013)*t;
    float seg=vnoise(cq*vec2(12.,6.)+nW2+ocean.xy);
    float fine=vnoise(cq*vec2(57.,86.)+nW1*4.+ocean.xy*3.);
    float foam=(ocean.z+chop.z*closeSea)*uOceanFlow.w;
    float ridge=smoothstep(.012,.063,breaking)*(.45+.55*crest);
    float gust=smoothstep(uBreakers.x,1.,fresh)*smoothstep(48.,170.,pxD);
    float edge=1.-smoothstep(.03,1.25,abs(back+fine*.72-.11+chop.x*3.));
    float lace=smoothstep(.52,1.10,seg*.42+fine*.47+foam*.7+chop.x+grain*.23);
    float caps=gust*offshore*ridge*uW0.z*uW5.z*(.09+lace*uWavePaint.y*3.35);
    caps*=.28+edge*1.48+face*.51;
    caps*=mix(1.,.12+1.55*flicker+.34*grain,closeSea);
    col=mix(col,mix(vec3(.36,.74,.78),vec3(.92,.99,1.),edge),min(caps,uBreakers.y));
  }

  // ---------------- 해안 포말: 밀려와 부서지는 물결 (늘 켜진 외곽선이 아니다)
  if (battle < 0.5 && d < 3.0) {
    float lineOK = smoothstep(1.2, 3.5, pxT);
    float ph2 = d*5.0 + t*0.85 + fbm(p*5.0, 2)*3.5;
    float bnd = smoothstep(0.80, 1.0, sin(ph2)) * smoothstep(clamp(24.0/max(pxT, 1.0), 0.45, 1.05), 0.22, d) * smoothstep(0.02, 0.15, d);
    float gaps = smoothstep(0.38, 0.62, fbm(p*8.0 + vec2(t*0.05, -t*0.04), 2));
    float sw = smoothstep(0.24, 0.03, d) * (0.35 + 0.65*(0.5 + 0.5*sin(t*1.05 + fbm(p*12.0, 2)*9.0))) * smoothstep(0.30, 0.60, fbm(p*16.0 + t*0.07, 2));
    float spray = rockyC * smoothstep(0.40, 0.02, d) * smoothstep(0.6, 0.85, vnoise(p*34.0 + vec2(t*0.5, -t*0.3)));
    float comb=smoothstep(.24,.73,gaps*.55+ocean.z*.84+.21*nW1);
    float foam = (bnd*(gaps+uWavePaint.y*comb)*(0.55 + 0.35*(1.0 - rockyC)) + sw*0.75 + spray*0.8) * lineOK;
    foam*=mix(1.0,1.0-smoothstep(.02,.18,d),beachMood.x*.85);
    foam *= .70 + .30*smoothstep(.06,.6,ocean.z + gaps*.32);
    foam += (1.0 - lineOK) * smoothstep(0.7, 0.0, d) * 0.22 * (0.6 + 0.4*gaps);
    // 모래와 맞닿은 본래 수면의 거품도 해변 물막과 함께 걷힌다. 먼 바다의 너울은 계속 간다.
    float swashBand=(1.0-smoothstep(.35,1.25,d))*smoothstep(45.0,125.0,uLandZoom);
    float sandy=max((1.0-smoothstep(.44,.58,ct))*smoothstep(.14,.25,cl.r),beachMood.x);
    foam*=mix(1.0,smoothstep(.0,.55,beachRun(ll)),swashBand*sandy);
    // 절벽 아래 물은 그늘
    col *= 1.0 - 0.18*smoothstep(0.8, 0.0, d)*smoothstep(0.6, 0.75, ct);
    col = mix(col, vec3(0.93,0.96,0.96), clamp(foam*uW1.w, 0.0, 0.9));
  }

  // ---------------- 빙산·유빙·부빙 (찬 바다에서만)
  float Iw = cl.a;
  float IwB = ll.y < -55.0 ? smoothstep(-57.0, -67.0, ll.y) : Iw;
  float coldW = smoothstep(0.52, 0.30, Tw);
  float bergD = (smoothstep(0.02, 0.30, IwB) + 0.3*smoothstep(62.0, 70.0, abs(ll.y))) * coldW * uW3.w * (1.0 - battle);
  float iceEdge=battle<.5 ? packIceField(ll,p,Iw) : -1.0;
  if(battle<.5&&coldW>.0&&abs(ll.y)>uPackIce.w){
    float cool=smoothstep(uPackIce.w,uPackIce.w+12.0,abs(ll.y))*coldW;
    col=mix(col,col*vec3(.66,.67,.85)+vec3(.024,.042,.091),cool*.89);
  }
  if(iceEdge>-.024){
    vec3 top=mix(vec3(.76,.85,.91),vec3(.95,.97,.99),fbm(p*14.0,3));
    top*=.93+.07*vnoise(p*38.0);
    vec3 ice=mix(vec3(.58,.75,.83),top,smoothstep(.004,.042,iceEdge));
    // 유빙의 실제 경계 안쪽에만 쪼개진 윗면과 푸른 단면을 그린다.
    if(iceEdge>0.0){
      vec3 plate=voro(p*10.5+vec2(vnoise(p*4.0),vnoise(p*6.0))*.27);
      float gap=plate.y-plate.x;
      float thaw=1.0-(ll.y<0.0?uSeasonSnow.z:uSeasonSnow.y);
      float cut=1.0-smoothstep(.009,.042+.046*thaw,gap);
      float shelf=smoothstep(.006,.035,iceEdge+(.5-plate.z)*.019);
      ice=mix(vec3(uFloeLook.x,uFloeLook.y+.18,uFloeLook.z),ice,shelf);
      ice=mix(ice,vec3(.30,.54,.66),cut*(.13+.23*plate.z+.16*thaw));
      ice=mix(ice,vec3(.30,.59,.70),uGlacier.w*thaw*smoothstep(.44,.75,vnoise(p*7.5)));
      ice*=1.0+uFloeLook.w*(plate.z-.50);
    }
    col=mix(col,vec3(.12,.34,.44),.28*smoothstep(-.024,0.0,iceEdge));
    col=mix(col,ice,smoothstep(0.0,.009,iceEdge));
  }
  if (bergD > 0.01) {
    float sk, shd, rg;
    vec4 b = bergs(p, bergD, sk, shd, rg);
    float keel=sk*sk*(.72+.28*nW1);
    col = mix(col, vec3(0.27,0.76,0.81), mix(sk,keel,uWavePaint.z)*.56*(1.0 - b.a));
    col *= 1.0 - 0.28*shd*(1.0 - b.a);
    col = mix(col, vec3(0.92,0.96,0.97), rg*(0.45 + 0.25*sin(t*1.4 + p.x*40.0))*(1.0 - b.a));
    col = mix(col, b.rgb, b.a);
    // 작은 얼음 조각
    if (pxD > 45.0) {
      vec3 fv = voro(p*9.0 + 50.0);
      float chipEdge=fv.x+(vnoise(p*60.0)-.5)*.15;
      float bit=step(fv.z,bergD*.08)*(1.-smoothstep(.18,.225,chipEdge));
      vec3 chip=mix(vec3(.23,.57,.71),vec3(.93,.97,1.0),1.-smoothstep(.10,.185,chipEdge));
      col = mix(col, chip, bit*0.9);
    }
  }
  return col;
}

// ================================================================= 해전 바다: 배 몇 척이 한눈에 들어오는 가까운 먼바다
// q = 해전 좌표(100px 단위, 위가 +), pxU = 한 단위의 화면 px. 너울 2 + 풍랑 6 + 잔물결, 물빛 얼룩, 물마루를 비치는 빛, 부서지는 물마루와 바람에 끌리는 거품 줄
vec3 battleSea(vec2 q, float pxU, float coastD){
  float t = uTime;
  float wstr = clamp(length(uWind), 0.0, 1.0); vec2 wd = normalize(uWind + vec2(1e-4, 0.0)); vec2 wp = vec2(-wd.y, wd.x);
  vec3 deep = mix(uW2.rgb, uW4.rgb, 0.34);
  vec3 col = deep;
  vec2 grad = vec2(0.0); float hs = 0.0, crest = 0.0;
  float n1 = vnoise(q*0.11 + 3.0), n2 = vnoise(q*0.07 + 11.0);
  for (int i = 0; i < 8; i++){
    float fi = float(i);
    float lam = (i < 2 ? (7.5 - fi*2.6) : (2.2 / (1.0 + (fi - 2.0)*0.55))) * uW0.y;
    float lf = smoothstep(4.0, 14.0, lam*pxU);
    if (lf <= 0.0) break;
    float spr = i < 2 ? (fi*0.5 - 0.2) : sin(fi*2.3)*0.75;
    vec2 dir = normalize(wd*cos(spr) + wp*sin(spr));
    float k = 6.2832/lam;
    float omega = sqrt(9.8*k/33.0)*0.65;                 // 1단위 ≈ 33m: 긴 물결일수록 빠르다(분산), 화면에서 서두르지 않게 조금 늦춤
    float steep = i < 2 ? 0.05 + 0.03*wstr : 0.03 + 0.07*wstr;
    float amp = steep/k;
    float xp = dot(q, dir)*k;
    float env = 0.55 + 0.45*sin(xp*0.17 - omega*0.17*t + fi*2.1 + n1*(3.0 + fi));
    float ph = xp - omega*t + fi*1.7 + n2*(3.0 - fi*0.25);
    hs += amp*env*sin(ph)*lf;
    grad += amp*env*k*dir*cos(ph)*lf;
    if (i >= 2 && i <= 6) crest = max(crest, env*smoothstep(0.84, 1.0, sin(ph))*lf);
  }
  float offshore = smoothstep(2.0,max(3.0,uCoastSurface.w),coastD);
  vec2 slope = grad*uSurface.y;
  // 해전의 선체 주변에는 더 작은 결을 얹는다. 수면을 확대할수록 단계 없이 선명해진다.
  vec3 ocean = oceanDetail(q/4.0,wd,pxU*4.0,t);
  slope += waterRipples(q/4.0,wd,pxU*4.0,t,wstr) + ocean.xy;
  slope *= mix(uCoastSurface.x,1.0,offshore);
  col = mix(col,waterLight(col,slope,hs*9.0),mix(uCoastSurface.y,uCoastSurface.z,offshore));
  float breakGate = smoothstep(.52,.76,vnoise(q*.8 - wd*t*.08));
  float caps = smoothstep(.76,.96,crest)*breakGate*smoothstep(.68,1.0,wstr)*uW0.z*uW5.z*(1.0+ocean.z*uOceanFlow.w);
  col = mix(col,vec3(.62,.84,.84),clamp(caps*.35,0.0,.18)*mix(.25,1.0,offshore));
  return col;
}

// ================================================================= 구름
/* 바람을 따라 흐르는 구름. 무늬는 바람 방향(along)·가로(across) 좌표에서 만들어
   바람 쪽으로 길게 늘이고(uCloudForm.x), 무역풍 바다에서는 바람과 나란한 구름길(줄)을 세운다(.y).
   좌표는 화면 한가운데(uCenter) 기준 + uCloudK — 바다 위에 붙어 있다가 바람만큼 흘러간다(js/scenes/sea.js cloudStep). */
float clouds(vec2 ll, float extra, out vec2 cg){
  vec2 d = uCloudDir, n = vec2(-d.y, d.x);
  vec2 q = vec2(mod(ll.x - uCenter.x + 540.0, 360.0) - 180.0, ll.y - uCenter.y);
  float sc = max(uCloudForm.z, 0.2), str = max(uCloudForm.x, 1.0);
  vec2 r = vec2(dot(q, d)*sc/str, dot(q, n)*sc) + uCloudK;
  vec3 c = fbmd((r + vec2(180.0,90.0))*0.9, 5); cg = c.yz;
  float v = c.x;
  if (uCloudForm.y > 0.001) {                                                     // 구름길: 바람과 나란한 줄 (줄 사이는 맑다)
    float row = sin(r.y*5.2 + (vnoise(r*0.7) - 0.5)*3.2);
    v += row*0.16*uCloudForm.y;
  }
  float cover = 0.78 - uCloud*0.30 - extra*0.40;
  return smoothstep(cover, cover + 0.16 - 0.08*uCloudForm.w, v);
}

`;
  var MAIN_LAND = `// ================================================================= 육지 캐시 패스: 화면보다 넓은 판에 육지만 그려 둔다 (알파 = 육지 비율)
void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 ll = uCenter + (frag - uRes*0.5) / uZoom;
  ll.x = mod(ll.x + 180.0, 360.0) - 180.0;
  ll.y = clamp(ll.y, -89.9, 89.9);
  ll=groundCoordinate(ll);
  vec2 p = ll + vec2(180.0, 90.0);
  vec2 uv = uvOf(ll);
  float pxT = uZoom / TPD, pxD = uLandZoom;
  vec4 g0 = texture(uGeo, uv);
  float s = sdfTex(g0);
  bool lakeBed; float oasis;
  float sn = joinedShore(baseShore(ll,s,lakeBed,oasis),hydroAt(ll));
  float aa = 0.75 / max(pxT, 0.5);
  if (sn <= -aa) { outColor = vec4(0.0); return; }
  vec2 du = vec2(1.0/4096.0, 0.0), dv = vec2(0.0, 1.0/2048.0);
  vec4 gx1 = texture(uGeo, uv + du), gx0 = texture(uGeo, uv - du), gy1 = texture(uGeo, uv - dv), gy0 = texture(uGeo, uv + dv);
  float rivD = rivTex(g0);
  vec2 wv = vec2(vnoise(p*26.0 + 5.0), vnoise(p*26.0 + 17.0)) - 0.5;
  // 흐린 강줄기 c ≈ c0·exp(-x²/2σ²) 에서 x = σ²·|∇c|/c — 줄기가 가늘든 굵든(봉우리 높이와 상관없이) 한가운데가 0
  float rivC = 9.0;
  if (rivD < 3.0) {
    vec2 uvr = uvOf(ll + wv*0.45/TPD), hx = vec2(0.5/4096.0, 0.0), hy = vec2(0.0, 0.5/2048.0);
    float c0 = texture(uGeo, uvr).a;
    vec2 gc = vec2(texture(uGeo, uvr + hx).a - texture(uGeo, uvr - hx).a, texture(uGeo, uvr - hy).a - texture(uGeo, uvr + hy).a);
    rivC = c0 > 0.03 ? 0.95*length(gc)/c0 : 9.0;
  }
  vec2 gS = vec2(sdfTex(gx1) - sdfTex(gx0), sdfTex(gy1) - sdfTex(gy0)) * 0.5;
  vec2 gR = vec2(rivTex(gx1) - rivTex(gx0), rivTex(gy1) - rivTex(gy0)) * 0.5;
  vec3 col = landCol(ll, p, max(sn, 0.0), rivD, rivC, gS, gR, pxD / TPD, pxD, oasis);
  outColor = vec4(col, smoothstep(-aa, aa, sn));
}
`;
  var MAIN_COMP = `// ================================================================= 화면 패스: 바다는 매 장면 새로, 육지는 캐시에서
uniform sampler2D uCache;
uniform vec2 uCacheC;
uniform float uCacheZ;
uniform vec2 uCacheSize;
vec3 wetBeach(vec3 scene,vec2 ll,vec2 p,float distance,float zoom){
  float run=beachRun(ll);
  if(run<=0.0||uBeachSwash.w<=0.0)return scene;
  vec2 mood=coastMood(ll);
  vec4 climate=texture(uClim,uvOf(ll));
  float sand=max((1.0-smoothstep(.44,.58,coastType(p)))*smoothstep(.14,.25,climate.r),mood.x);
  float reach=uBeachSwash.w*mix(.27,1.0,mood.x)*mix(.55,1.0,sand);
  if(mood.y==5.0){
    float tide=.5-.5*cos(uTime*6.2831853/uTideFlat.x);
    reach*=mix(1.0,mix(.65,uTideFlat.y,tide),mood.x);
  }
  if(distance < -reach*2.3 || distance > reach*1.16 || sand<.02)return scene;
  float grain=vnoise(p*155.0+vec2(0.,-uTime*.28));
  float inlet=vnoise(p*34.0+vec2(uTime*.12,0.));
  float front=reach*(mix(-1.15,1.0,run)+(.21*inlet+.07*grain-.14)*run);
  float depth=(front-distance)/reach;
  float face=smoothstep(-.10,.09,depth),join=smoothstep(-2.3,-.64,distance/reach);
  float opacity=smoothstep(0.,.24,run)*sand*join*smoothstep(45.,125.,zoom);
  if(face*opacity<=.001)return scene;
  // 낮은 물막은 원래 수면·모래 색을 비치게 하고, 앞자락에서만 물거품 망이 흰빛으로 부서진다.
  float glint=pow(.5+.5*sin(depth*28.0+inlet*7.0+uTime),8.0)*grain;
  vec3 film=mix(scene*.80,uW1.rgb+vec3(.18,.20,.11),.42)+glint*.085;
  vec3 cell=voro(p*106.0+vec2(inlet*1.4,uTime*.32-depth*.9));
  float lace=(1.0-smoothstep(.018,.20,cell.y-cell.x))*smoothstep(.28,.65,inlet);
  float cap=(1.0-smoothstep(.035,.24,abs(depth-.085)))*(.42+.49*grain);
  float foam=cap+.42*lace*(1.0-smoothstep(.18,.96,depth));
  return mix(scene,mix(film,vec3(.91,.96,.94),clamp(foam,0.0,.92)),opacity*face);
}
void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 ll = uCenter + (frag - uRes*0.5) / uZoom;
  ll.x = mod(ll.x + 180.0, 360.0) - 180.0;
  ll.y = clamp(ll.y, -89.9, 89.9);
  vec2 p = ll + vec2(180.0, 90.0);
  vec2 uv = uvOf(ll);
  float pxT = uZoom / TPD;
  float pxD = uZoom;
  vec3 col;
  float battle = step(0.5, uMode);
  if (battle > 0.5) {
    vec2 q = vec2(mod(ll.x - uBattleOrigin.x + 540.0, 360.0) - 180.0, ll.y - uBattleOrigin.y) * uBattleZoom / 100.0;
    // 해전이 벌어진 실제 세계 좌표의 섬·대륙을 같은 확대율로 올린다.
    vec4 g0 = texture(uGeo, uv);
    float s = sdfTex(g0), sn = terrainSdf(ll,s), aa = 0.75 / max(pxT, 0.5);
    col = battleSea(q, uZoom / uCacheZ * 100.0, max(-sn,0.0));
    vec4 land = vec4(0.0);
    if (sn > -aa) {
      float dx = mod(ll.x - uCacheC.x + 540.0, 360.0) - 180.0;
      vec2 cp = vec2(uCacheSize.x*0.5 + dx*uCacheZ, uCacheSize.y*0.5 + (ll.y - uCacheC.y)*uCacheZ);
      land = texture(uCache, cp / uCacheSize);
    }
    // 연안: 파면 명암을 낮춘 뒤 해안에서 떨어진 거리(화면 CSS px)에 따라 청록 물빛을 더하고,
    // 하얀 쇄파는 해안선에 붙은 얇은 띠와 밀려드는 물결 줄 몇 가닥뿐 (넓게 하얗게 칠하면 안개처럼 보인다 — QA 2026-10-15)
    float dc = max(-sn, 0.0) * uBattleZoom / TPD;
    float wet = 1.0 - land.a;
    float shall = (1.0 - smoothstep(0.0, 230.0, dc)) * wet;
    vec3 teal = uW1.rgb*vec3(0.70,0.98,0.98);
    col = mix(col, col*0.62 + teal*0.62, shall*0.62);
    float lag = (1.0 - smoothstep(0.0, 70.0, dc)) * wet;
    col = mix(col, col*0.55 + uW1.rgb*vec3(0.95,1.15,1.10)*0.66, lag*0.38);
    float brokenN = smoothstep(0.30, 0.72, fbm(q*0.9 + vec2(uTime*0.05, -uTime*0.03), 3));
    float roll = fract(dc/30.0 + uTime*0.30);
    float rollers = smoothstep(0.84, 0.94, roll) * (1.0 - smoothstep(0.94, 1.0, roll)) * smoothstep(10.0, 22.0, dc) * (1.0 - smoothstep(26.0, 64.0, dc)) * brokenN * brokenN;
    float edge = (1.0 - smoothstep(4.0, 22.0, dc)) * (0.55 + 0.45*brokenN);
    float surf = max(edge, rollers*0.8) * wet;
    col = mix(col, vec3(0.90,0.95,0.94), clamp(surf*uW1.a*0.72, 0.0, 0.72));
    col = mix(col, land.rgb, land.a);
  } else {
    vec4 g0 = texture(uGeo, uv);
    float s = sdfTex(g0);
    vec4 hyd=hydroAt(ll);
    bool lakeBed; float oasis;
    float coast=baseShore(ll,s,lakeBed,oasis),sn=joinedShore(coast,hyd);
    float aa = 0.75 / max(pxT, 0.5);
    vec4 land = vec4(0.0);
    if (sn > -aa) {
      float dx = mod(ll.x - uCacheC.x + 540.0, 360.0) - 180.0;
      vec2 cp = vec2(uCacheSize.x*0.5 + dx*uCacheZ, uCacheSize.y*0.5 + (ll.y - uCacheC.y)*uCacheZ);
      land = texture(uCache, cp / uCacheSize);
    }
    if (land.a < 0.998) {
      vec2 du = vec2(1.0/4096.0, 0.0), dv = vec2(0.0, 1.0/2048.0);
      vec4 gx1 = texture(uGeo, uv + du), gx0 = texture(uGeo, uv - du), gy1 = texture(uGeo, uv - dv), gy0 = texture(uGeo, uv + dv);
      vec2 gS = vec2(sdfTex(gx1) - sdfTex(gx0), sdfTex(gy1) - sdfTex(gy0)) * 0.5;
      vec4 cl = texture(uClim, uv);
      bool lake=lakeBed||oasis<=0.0;
      float inland=0.0;if(uDetailOn>.5)for(int i=0;i<uInlandCount;i++){vec4 r=uInlandRects[i];float edge=min(min(ll.x-r.x,r.z-ll.x),min(ll.y-r.y,r.w-ll.y));inland=max(inland,smoothstep(0.0,uInlandFeather,edge));}
      // 바다 위의 강 끝은 해안과 수로에서 멀어질수록 본래 바닷빛과 잔물결로 이어진다.
      float waterBlend=smoothstep(-uEstuaryMix.x,uEstuaryMix.x*.65,coast/TPD);
      float river=hyd.y>.15&&hyd.y<.69?(1.0-smoothstep(0.0,uEstuaryMix.y,hyd.x))*waterBlend*mix(uEstuaryMix.z,1.0,waterBlend):0.0;
      float freshMix=lake?1.0:max(inland,river);
      vec3 cw=vec3(0.0);
      float seaSdf=coast>=0.0||hyd.y>.70?sn:coast;
      if(freshMix<1.0)cw=waterCol(ll,p,max(-seaSdf,0.0),gS,rivTex(g0),cl,pxT,pxD,0.0);
      if(freshMix>0.0)cw=mix(cw,freshWater(ll,hyd,max(-sn,0.0),coast,lake,cl.g),freshMix);
      col = mix(cw, land.rgb, land.a);
    } else col = land.rgb;
    if(uLandZoom>45.0 && abs(coast)<uBeachSwash.w*uTideFlat.y*2.3*TPD && abs(sn-coast)<.012*TPD &&
       !lakeBed && oasis>.18){
      col=wetBeach(col,ll,p,coast/TPD,uLandZoom);
    }
  }
  // 구름 그림자와 구름 (화면 가장자리에 짙고, 배가 있는 가운데는 맑게)
  vec2 sc = frag / uRes; float edge = min(min(sc.x, 1.0 - sc.x)*1.5, min(sc.y, 1.0 - sc.y));
  float eb = (1.0 - smoothstep(0.0, 0.16, edge)) * uEdge * 0.55;
  float clear = smoothstep(0.30, 0.08, length((sc - 0.5)*vec2(1.6, 1.0)));
  float camt = uW2.w * (1.0 - battle*0.7);
  vec2 cg; float cs = clouds(ll + vec2(0.35, -0.3), eb - clear*0.6, cg);
  col *= 1.0 - cs*0.22*camt;
  float cd = clouds(ll, eb - clear*0.6, cg);
  vec3 cn = normalize(vec3(-cg*0.9, 1.0)); float lc = clamp(dot(cn, SUN), 0.0, 1.0);
  vec3 ccol = mix(vec3(0.66,0.69,0.75), vec3(1.0,0.985,0.95), 0.35 + 0.65*lc);
  col = mix(col, ccol, cd*0.88*camt);
  col = mix(col, col*vec3(0.55,0.6,0.7), uStorm*0.7);
  col = mix(col, col*vec3(0.62,0.55,0.75), uDusk*0.6);
  col = pow(max(col, 0.0), vec3(0.95)) * vec3(1.03, 1.0, 0.95);
  vec2 vc = sc - 0.5; float vig = smoothstep(0.95, 0.35, length(vc*vec2(1.25, 1.0)));
  col *= 0.82 + 0.18*vig;
  outColor = vec4(col, 1.0);
}
`;
  var FS_LAND = HEAD + LAND + MAIN_LAND;
  var FS_MAIN = HEAD + WATER + MAIN_COMP;

  var WEATHER_LENS_VS = `#version 300 es
layout(location=0) in vec4 aPos;
layout(location=1) in vec4 aWater;
uniform vec2 uViewSize;
const vec2 corners[6]=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(-1,1),vec2(-1,1),vec2(1,-1),vec2(1,1));
out vec2 vLocal;
flat out vec4 vWater;
flat out vec2 vSize;
void main(){
  vLocal=corners[gl_VertexID]*1.12;
  vWater=aWater; vSize=aPos.zw;
  float s=sin(aWater.y), c=cos(aWater.y);
  vec2 p=aPos.xy+mat2(c,s,-s,c)*(vLocal*vSize);
  gl_Position=vec4(p*(vec2(2.0,-2.0)/uViewSize)+vec2(-1,1),0,1);
}`;
  var WEATHER_LENS_FS = `#version 300 es
precision highp float;
uniform sampler2D uBackdrop;
uniform vec2 uFrame, uViewSize;
in vec2 vLocal;
flat in vec4 vWater;
flat in vec2 vSize;
out vec4 outColor;
void main(){
  float angle=atan(vLocal.y,vLocal.x+1e-6);
  float contour=1.0+min(vWater.z,.14)*(sin(angle*5.0+vWater.w)*.67+sin(angle*8.0-vWater.w)*.33);
  vec2 p=vLocal/contour;
  float radius=length(p);
  float edge=1.0-smoothstep(.89,1.0,radius);
  if(edge<=0.0)discard;
  vec2 uv=gl_FragCoord.xy/uFrame;
  // 눈은 여기저기에서 빛을 흩어 놓아, 붙은 자리의 지도 윤곽을 부드럽게 흐린다.
  if(vWater.z>=.20){
    vec2 offset=(5.4/uViewSize)*(1.0-radius*.46);
    vec3 frost=texture(uBackdrop,uv).rgb*.30;
    frost+=texture(uBackdrop,uv+offset*vec2(1,-.84)).rgb*.24;
    frost+=texture(uBackdrop,uv+offset*vec2(-1,-.52)).rgb*.23;
    frost+=texture(uBackdrop,uv+offset*vec2(0,1)).rgb*.23;
    outColor=vec4(mix(frost,vec3(.83,.91,.96),.22),edge*vWater.x);
    return;
  }
  float s=sin(vWater.y), c=cos(vWater.y);
  vec2 bend=mat2(c,s,-s,c)*(p*min(vSize,vec2(26.0,32.0))*(.16+.62*radius));
  vec3 color=texture(uBackdrop,uv+bend*(vec2(1.0,-1.0)/uViewSize)).rgb;
  float rim=smoothstep(.68,.93,radius), light=dot(p,vec2(-.57,-.82));
  color*=1.0-.24*rim*smoothstep(.05,.9,-light);
  color=mix(color,vec3(.81,.91,.96),.23*rim*smoothstep(.53,.86,light));
  outColor=vec4(color,edge*vWater.x);
}`;

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    return sh;
  }

  function link(gl, vertex, source) {
    var prog = gl.createProgram();
    var fragment = compile(gl, gl.FRAGMENT_SHADER, source);
    gl.attachShader(prog, vertex); gl.attachShader(prog, fragment);
    gl.deleteShader(fragment);
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    return prog;
  }
  function linkPrograms(gl) {
    var vertex = compile(gl, gl.VERTEX_SHADER, VS);
    var main = link(gl, vertex, FS_MAIN), land = link(gl, vertex, FS_LAND);
    gl.deleteShader(vertex);
    var hydroVertex = compile(gl, gl.VERTEX_SHADER, HYDRO_VS);
    var hydro = link(gl, hydroVertex, HYDRO_FS);
    gl.deleteShader(hydroVertex);
    var weatherVertex = compile(gl, gl.VERTEX_SHADER, WEATHER_LENS_VS);
    var weather = link(gl, weatherVertex, WEATHER_LENS_FS);
    gl.deleteShader(weatherVertex);
    return [main, land, hydro, weather];
  }
  function checkLinked(gl, program) {
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    var logs = gl.getAttachedShaders(program).map(function (shader) { return gl.getShaderInfoLog(shader); }).filter(Boolean);
    throw new Error('지도 셰이더 연결 실패: ' + [gl.getProgramInfoLog(program)].concat(logs).join('\n'));
  }
  var UNIFORMS = ['uGeo', 'uClim', 'uRes', 'uCenter', 'uZoom', 'uTime', 'uWind', 'uCloud', 'uEdge', 'uMode', 'uDusk', 'uStorm', 'uQuality', 'uBattleOrigin', 'uBattleZoom', 'uSurface', 'uSheen', 'uCoastSurface', 'uWaterSun',
    'uT0', 'uT1', 'uLandZoom', 'uForestZoom', 'uGrove', 'uShoulder', 'uHillHeight', 'uSunGrass', 'uSoftGrass', 'uHillMoss', 'uHillLight', 'uHillShade', 'uLandLook', 'uRiverBank', 'uEstuaryMix', 'uLandProjection', 'uReliefCell', 'uReliefMax', 'uW0', 'uW1', 'uW2', 'uW3', 'uW4', 'uW5', 'uCache', 'uCacheC', 'uCacheZ', 'uCacheSize', 'uCloudK', 'uCloudDir', 'uCloudForm'];

  UNIFORMS = UNIFORMS.concat(['uOcean', 'uOptics', 'uAbsorption', 'uOceanFlow', 'uOceanTime','uTerrainDetail','uDetailSize','uDetailOn','uHydro','uHydroRect','uHydroOn','uCalendar','uTerrainPatches','uPatchRects[0]','uPatchLayers[0]','uTreeLevels','uSnowLevels','uLatitudeBands','uPatchCount','uPatchSide','uInlandRects[0]','uInlandCount','uInlandFeather','uGround','uGroundLook','uPlainLook','uSavannaBounds','uSavannaTint','uDryGrass','uGrassSwath','uSandDrift','uSandColor','uSeasonSnow','uSnowFeather']);

  UNIFORMS=UNIFORMS.concat(['uAlpineArea','uAlpineElevations','uAlpineShape','uAlpineMeadow','uAlpineRock','uAlpineSnow']);
  UNIFORMS=UNIFORMS.concat(['uCoastSites[0]','uCoastCount','uCoastLook','uMicroSites[0]','uMicroCount','uOasisGreen','uBiomeRelief','uSandRipple','uDuneTexture','uReliefIterations','uNeighborRadius','uNoiseOctaves','uPackIce','uWavePaint','uBreakers']);
  UNIFORMS.push('uBeachSwash','uTideFlat','uMapTone','uMarsh','uPolar','uFloeLook','uGlacier','uHeadland');
  UNIFORMS.push('uShelfTint','uChannelTint','uBasinTint','uFreshRipple','uFreshBed','uGrassTone','uFreshCurrent','uCourse','uBroadRiver',
    'uRiverReach','uRiverMotion','uRiverHigh','uRiverLow','uRiverEdge','uRiverSilt','uRiffles','uFieldLight','uUndergrowth');
  UNIFORMS.push('uShadowSteps','uTreeLayers','uSnowDrift','uSnowPile','uSnowGrain','uSnowDust');

  /* 두 패스:
     · 지역 해안은 기존 해안 거리·포말 위에 물빛과 모래 폭만 조정한다. 세계 좌표·파도 식은 유지한다.
     · 육지 캐시 — 무거운 육지(높이·생태·나무·강)는 화면보다 1.45배 넓은 판에 그려 두고, 카메라가 그 판 안에 있는 동안 다시 쓴다.
       배가 움직여 여유의 40%를 쓰면 진행 방향으로 앞선 새 판을 한 장면에 1/4씩 뒤에서 그려 두었다가 바꿔 끼운다(끊김 없이).
       확대가 바뀌거나 판 밖으로 나가면 그 자리에서 한 번에 다시 그린다.
     · 화면 — 바다(물결·포말·빙산)는 매 장면 새로 그리고, 육지는 캐시에서 읽어 섞은 뒤 구름·색보정 */
  var pendingCompiles = new WeakMap(), owners = new WeakMap();
  function context(canvas) {
    var gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    // 표지에서 미리 컴파일할 때부터 복구를 허용한다. 아직 Renderer가 없을 때도 장치를 잃을 수 있다.
    if (gl && !owners.has(canvas)) {
      owners.set(canvas, null);
      canvas.addEventListener('webglcontextlost', function (e) {
        e.preventDefault();
        var pending = pendingCompiles.get(canvas), renderer = owners.get(canvas);
        if (pending) { pending.lost = true; pendingCompiles.delete(canvas); }
        if (renderer) { renderer.lost = true; renderer.stats.lost++; }
      });
      canvas.addEventListener('webglcontextrestored', function () {
        var renderer = owners.get(canvas);
        if (!renderer) return;
        try { renderer._init(); renderer.lost = false; }
        catch (err) { console.warn('[지도] 그리기 장치를 되살리지 못했습니다: ' + err.message); }
      });
    }
    return gl;
  }
  function Renderer(canvas) {
    this.canvas = canvas;
    var gl = context(canvas);
    if (!gl) throw new Error('WebGL2 not available');
    this.gl = gl;
    this.lost = gl.isContextLost();
    this.caches = [null, null];
    this.stats = { full: 0, strips: 0, swaps: 0, lost: 0 };
    var pending = pendingCompiles.get(canvas);
    pendingCompiles.delete(canvas);
    owners.set(canvas, this);
    if (this.lost) return;   // 복구 이벤트가 처음부터 다시 준비한다.
    try { this._init(pending && pending.gl === gl && !pending.lost ? pending.programs : null); }
    catch (err) {
      if (!gl.isContextLost()) { owners.set(canvas, null); throw err; }
      this.lost = true;
    }
  }
  // 이미 교체한 캔버스가 늦게 복구돼도 전 세계 지도와 수로를 한 벌 더 올리지 않는다.
  Renderer.prototype.detach = function () { owners.set(this.canvas, null); };
  /** 그래픽 가속 없이 소프트웨어로 그리는가 (SwiftShader·llvmpipe 등) — 셰이더 컴파일이 수 분 걸릴 수 있다 (QA 2026-12-05) */
  Renderer.softwareGL = function (canvas) {
    try {
      var gl = context(canvas); if (!gl) return null;
      var info = gl.getExtension('WEBGL_debug_renderer_info');
      var name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
      return /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/i.test(name) ? name : '';
    } catch (e) { return null; }
  };
  /** 지도 파일을 읽는 동안 GPU에 바다·육지·수로 프로그램을 같이 맡긴다. */
  Renderer.compileAhead = function (canvas) {
    var queued = pendingCompiles.get(canvas);
    if (queued && !queued.lost) return queued.ready;
    var gl = context(canvas), ext = gl && !gl.isContextLost() && gl.getExtension('KHR_parallel_shader_compile');
    if (!ext) return null;
    var pending = { gl: gl, programs: linkPrograms(gl), lost: false };
    gl.flush();
    pending.ready = new Promise(function (resolve) {
      function poll() {
        pending.lost = pending.lost || gl.isContextLost();
        if (pending.lost || pending.programs.every(function (program) { return gl.getProgramParameter(program, ext.COMPLETION_STATUS_KHR); })) return resolve();
        setTimeout(poll, 32);
      }
      setTimeout(poll, 0);
    });
    pendingCompiles.set(canvas, pending);
    return pending.ready;
  };
  /** 셰이더·꼭짓점·텍스처를 만든다 (처음 한 번, 그리고 컨텍스트를 돌려받았을 때) */
  Renderer.prototype._init = function (programs) {
    var gl = this.gl;
    programs = programs || linkPrograms(gl);
    try { programs.forEach(function (program) { checkLinked(gl, program); }); }
    catch (err) { programs.forEach(function (program) { gl.deleteProgram(program); }); throw err; }
    this.progMain = programs[0]; this.progLand = programs[1]; this.hydroProgram = programs[2]; this.weatherProgram = programs[3];
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.vao = vao;
    function locs(prog) { var o = {}; UNIFORMS.forEach(function (n) { o[n] = gl.getUniformLocation(prog, n); }); return o; }
    this.uM = locs(this.progMain); this.uL = locs(this.progLand);
    this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.caches = [null, null];     // [앞(쓰는 중), 뒤(그리는 중)]
    this.job = null;
    this._activeHydro=null;this._warmed=false;this._vel=[0,0];this.hydroVAO=null;this.hydroBuffer=null;
    this._lastView = null;
    this._weatherOptics = null;
    this._uploadTextures();
  };

  Renderer.prototype._uploadTextures = function () {
    var gl = this.gl, sz = G.Geo.size();
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    var tg = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tg);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sz.W, sz.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, G.Geo.geoTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var tc = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tc);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sz.CW, sz.CH, 0, gl.RGBA, gl.UNSIGNED_BYTE, G.Geo.climateTexture());
    gl.generateMipmap(gl.TEXTURE_2D);   // 흐린 고도(산맥의 등줄기)를 textureLod로 읽는다
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.texGeo = tg; this.texClim = tc;
    var td=gl.createTexture(),ds=G.Terrain&&G.Terrain.size(),raw=ds?G.Terrain.texture():new Uint8Array([46,224,0,0]);
    gl.bindTexture(gl.TEXTURE_2D,td);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,ds?ds.W:1,ds?ds.H:1,0,gl.RGBA,gl.UNSIGNED_BYTE,raw);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);this.texDetail=td;
    var patches=G.Terrain&&G.Terrain.patches(),pt=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,pt);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RG8,patches?patches.side:1,patches?patches.side:1,patches?patches.areas.length:1,0,gl.RG,gl.UNSIGNED_BYTE,patches?patches.raw:new Uint8Array([46,224]));
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);this.texPatches=pt;
    var ground=G.TerrainMaterials&&G.TerrainMaterials.build(),gt=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,gt);gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,ground?ground.side:1,ground?ground.side:1,ground?ground.layers:1,0,gl.RGBA,gl.UNSIGNED_BYTE,ground?ground.raw:new Uint8Array([128,128,128,255]));gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);this.texGround=gt;
    this.emptyHydro=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.emptyHydro);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,0,0]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    // 자료를 JS에 넣어 file://·단일 파일판에서도 비동기 요청 없이 읽는다.
    var baked = G.OceanBaked, pixels = new Uint8Array([128,128,0,255]), side = 1, frames = 1;
    if (baked) {
      var raw = atob(baked.data); pixels = new Uint8Array(raw.length);
      for (var i = 0; i < raw.length; i++) pixels[i] = raw.charCodeAt(i);
      side = baked.size; frames = baked.frames;
    }
    var ocean = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, ocean);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, side, side, frames, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    this.texOcean = ocean;
  };

  function fxv(o, k, d) { return o && o[k] != null ? o[k] : d; }
  // 선분마다 사각형 한 장을 그리고 깊이 검사로 가장 가까운 수로만 남긴다.
  // rgba8 포장은 CPU 판과 같고 별도 부동소수 확장 기능을 요구하지 않는다.
  var HYDRO_VS=`#version 300 es
precision highp float;
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 aSegment;
layout(location=2) in vec4 aShape;
layout(location=3) in vec2 aCourse;
flat out vec2 vCourse;
uniform vec4 uRect;uniform float uSide;
flat out vec4 vSegment;flat out vec4 vShape;
void main(){
  float rad=max(aShape.x,aShape.y)+.20+max(uRect.z,uRect.w)/uSide*3.0;
  float coslat=max(.12,cos(max(abs(aSegment.y+uRect.y),abs(aSegment.w+uRect.y))*.01745329252));
  vec2 pad=vec2(rad/coslat,rad),lo=min(aSegment.xy,aSegment.zw)-pad,hi=max(aSegment.xy,aSegment.zw)+pad;
  gl_Position=vec4(mix(lo,hi,aCorner)/uRect.zw*2.0-1.0,0,1);vSegment=aSegment;vShape=aShape;
  vCourse=aCourse;
}`;
  var HYDRO_FS=`#version 300 es
precision highp float;
uniform vec4 uRect;uniform float uSide;
flat in vec4 vSegment;flat in vec4 vShape;
flat in vec2 vCourse;
uniform float uRepeat;
uniform vec2 uWidths;
layout(location=0) out vec4 outColor;
layout(location=1) out vec2 outCourse;
void main(){
  vec2 p=gl_FragCoord.xy/uSide*uRect.zw;float co=max(.12,cos((uRect.y+p.y)*.01745329252));
  vec2 scale=vec2(co,1),v=(vSegment.zw-vSegment.xy)*scale,a=(p-vSegment.xy)*scale;
  float t=clamp(dot(a,v)/dot(v,v),0.0,1.0),d=length(a-v*t)-mix(vShape.x,vShape.y,t);
  float n=clamp(floor(32768.0+d*8192.0+.5),0.0,65535.0);
  gl_FragDepth=clamp((d+4.0)/8.0,0.0,1.0);
  outColor=vec4(floor(n/256.0),mod(n,256.0),vShape.z,floor(vShape.w*255.0+.5))/255.0;
  // 원 위에 두면 한 바퀴가 넘어갈 때도 이웃 픽셀 사이를 바로 보간할 수 있다.
  float angle=mix(vCourse.x,vCourse.y,t)*6.2831853/uRepeat;
  // 방향을 저장한 두 채널만으로 강폭까지 전달한다. 통행과 맞춘 거리·깊이 채널은 건드리지 않는다.
  float width=smoothstep(uWidths.x,uWidths.y,mix(vShape.x,vShape.y,t));
  outCourse=.5+(.30+.20*width)*vec2(cos(angle),sin(angle));
}`;
  function freeHydro(gl,h){
    if(!h)return;
    gl.deleteTexture(h.tex);gl.deleteTexture(h.course);gl.deleteFramebuffer(h.fbo);gl.deleteRenderbuffer(h.depth);
  }
  Renderer.prototype._renderHydro=function(c){
    var gl=this.gl,f=G.FX.terrainWorld,side=f.atlasSide||768,pad=(f.reliefMax||0)*2,batch=G.Hydro.rasterSegments(c.lon,c.lat,c.w/c.zoom+pad,c.h/c.zoom+pad,true);
    if(!this.hydroVAO){
      var prog=this.hydroProgram;this.hydroUniform={rect:gl.getUniformLocation(prog,'uRect'),side:gl.getUniformLocation(prog,'uSide')};this.hydroVAO=gl.createVertexArray();gl.bindVertexArray(this.hydroVAO);
      var corners=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,corners);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,0,1,1,0,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
      this.hydroBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.hydroBuffer);
      this.hydroUniform.repeat=gl.getUniformLocation(prog,'uRepeat');
      this.hydroUniform.widths=gl.getUniformLocation(prog,'uWidths');
      for(var i=1;i<=3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===3?2:4,gl.FLOAT,false,40,(i-1)*16);gl.vertexAttribDivisor(i,1);}
    }
    var h=hydroTarget(gl,c,side);
    gl.bindFramebuffer(gl.FRAMEBUFFER,h.fbo);gl.viewport(0,0,side,side);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.depthMask(true);gl.clearDepth(1);gl.clearColor(1,1,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.hydroProgram);gl.uniform1f(this.hydroUniform.repeat,f.fresh.current[0]);
    gl.uniform2f(this.hydroUniform.widths,f.fresh.reach[0],f.fresh.reach[1]);
    gl.bindVertexArray(this.hydroVAO);gl.bindBuffer(gl.ARRAY_BUFFER,this.hydroBuffer);gl.bufferData(gl.ARRAY_BUFFER,batch.data,gl.DYNAMIC_DRAW);gl.uniform4fv(this.hydroUniform.rect,batch.rect);gl.uniform1f(this.hydroUniform.side,side);gl.drawArraysInstanced(gl.TRIANGLES,0,6,batch.count);gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    h.rect=batch.rect;c.hydroReady=true;this.stats.hydroSegments=batch.count;this.stats.hydroBackend='GPU';
  };
  function hydroTarget(gl,c,side){
    var h=c.hydro;
    if(!h||h.side!==side){
      freeHydro(gl,h);
      h=c.hydro={tex:gl.createTexture(),fbo:gl.createFramebuffer(),depth:gl.createRenderbuffer(),side:side};gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,h.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,side,side,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,h.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,h.tex,0);gl.bindRenderbuffer(gl.RENDERBUFFER,h.depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,side,side);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,h.depth);
      h.course=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,h.course);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,side,side,0,gl.RG,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,h.course,0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
        freeHydro(gl,h);c.hydro=null;
        throw new Error('수로 거리장 프레임버퍼를 만들 수 없습니다.');
      }
    }
    return h;
  }
  // 첫 항해 중에 뒤쪽 지도의 수로 판을 검사하면 앞서 맡긴 그림까지 기다린다.
  // 출항 준비가 끝날 때 같은 크기의 빈 판만 마련한다. 수로 자체는 실제 이동 위치에서 그린다.
  Renderer.prototype.prepareSeaSpare=function(){
    var front=this.caches[0],gl=this.gl;
    if(this.lost||gl.isContextLost()||this.job||!front||!front.ready||!front.hydro)return;
    var back=this._backCache(front.w,front.h);
    try { hydroTarget(gl,back,front.hydro.side); }
    finally { gl.bindFramebuffer(gl.FRAMEBUFFER,null); }
  };
  Renderer.prototype._common = function (u, view, W, H, zoom) {
    var gl = this.gl,ds=G.Terrain&&G.Terrain.size(),hyd=this._activeHydro;
    // 고정 반복을 드라이버가 펼쳐 큰 셰이더를 만드는 것을 피한다. 계산 순서와 횟수는 같다.
    gl.uniform1i(u.uReliefIterations,12);gl.uniform1i(u.uNeighborRadius,1);gl.uniform1i(u.uNoiseOctaves,6);
    gl.uniform1i(u.uShadowSteps,5);gl.uniform1i(u.uTreeLayers,2);
    gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,this.texDetail);gl.uniform1i(u.uTerrainDetail,4);
    // 셰이더의 배열 크기만큼 한 번만 마련하고, 이번 화면에 쓴 앞부분만 넘긴다.
    var areas = this._areaData || (this._areaData = {
      rects: new Float32Array(32 * 4), layers: new Float32Array(32),
      coast: new Float32Array(48 * 4), micro: new Float32Array(8 * 4), inland: new Float32Array(4 * 4)
    });
    var patches = G.Terrain && G.Terrain.patches(), count = 0, i;
    if (patches) for (i = 0; i < patches.areas.length && count < areas.layers.length; i++) {
      var r = patches.areas[i].rect, mx = r[0] + r[2] / 2, my = r[1] + r[3] / 2;
      if (Math.abs(wrap(mx - view.lon)) < r[2] / 2 + W / zoom * .65 && Math.abs(my - view.lat) < r[3] / 2 + H / zoom * .65) {
        areas.rects.set(r, count * 4);
        areas.layers[count++] = i;
      }
    }
    gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.texPatches);gl.uniform1i(u.uTerrainPatches,6);gl.uniform1i(u.uPatchCount,count);gl.uniform1f(u.uPatchSide,patches?patches.side:1);
    if (count) {
      gl.uniform4fv(u['uPatchRects[0]'], areas.rects, 0, count * 4);
      gl.uniform1fv(u['uPatchLayers[0]'], areas.layers, 0, count);
    }
    gl.uniform2f(u.uDetailSize,ds?ds.W:1,ds?ds.H:1);gl.uniform1f(u.uDetailOn,ds&&(!G.FX.terrainWorld||G.FX.terrainWorld.enabled)?1:0);
    gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,hyd?hyd.tex:this.emptyHydro);gl.uniform1i(u.uHydro,5);gl.uniform1f(u.uHydroOn,hyd?1:0);
    gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,hyd?hyd.course:this.emptyHydro);gl.uniform1i(u.uCourse,8);
    var hr=hyd?hyd.rect:[0,0,360,180];gl.uniform4f(u.uHydroRect,hr[0],hr[1],hr[2],hr[3]);
    var calendar=G.Game&&G.Game.state&&G.Game.state.date||{m:5,d:15},winter=G.BALANCE.waterways.winterMonths.reduce(function(mask,m){return mask+Math.pow(2,m-1);},0);gl.uniform4f(u.uCalendar,calendar.m,calendar.d,G.BALANCE.waterways.freezeLatitude,winter);
    var levels=G.BALANCE.terrainLevels;gl.uniform3fv(u.uTreeLevels,levels.tree);gl.uniform3fv(u.uSnowLevels,levels.snow);gl.uniform2f(u.uLatitudeBands,levels.latNorth,levels.latTemperate);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texGeo); gl.uniform1i(u.uGeo, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.texClim); gl.uniform1i(u.uClim, 1);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texOcean); gl.uniform1i(u.uOcean, 3);
    gl.uniform2f(u.uRes, W, H);
    gl.uniform1f(u.uZoom, zoom);
    gl.uniform1f(u.uLandZoom,view.zoom);
    gl.uniform1f(u.uQuality, view.quality == null ? 1 : view.quality);
    var FX = G.FX || {}, T = FX.terrain, Wt = FX.water;
    var peak=G.Terrain&&G.Terrain.formationFor('matterhorn'), alpine=FX.alpineLandscape;
    if(peak&&alpine){
      gl.uniform4f(u.uAlpineArea,peak.lon,peak.lat,alpine.radius[0],alpine.radius[1]);
      gl.uniform4f(u.uAlpineElevations,alpine.meadowCeiling,alpine.rockFrom,alpine.snowFrom,alpine.snowTo);
      gl.uniform3f(u.uAlpineShape,alpine.valleyWidth,alpine.ridgeRelief,alpine.bareFaces);
      gl.uniform3fv(u.uAlpineMeadow,alpine.meadow);gl.uniform3fv(u.uAlpineRock,alpine.limestone);gl.uniform3fv(u.uAlpineSnow,alpine.snow);
    }else gl.uniform4f(u.uAlpineArea,0,100,1,1);
    var bg=FX.terrainBiomes||{};gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.texGround);gl.uniform1i(u.uGround,7);gl.uniform3f(u.uGroundLook,G.TerrainMaterials?1:0,bg.tileDegrees||.72,bg.materialBlend||.42);
    var hill=bg.foothills;
    if(bg.regions){
      gl.uniform4fv(u.uMapTone,bg.regions.color);
      gl.uniform4fv(u.uMarsh,bg.regions.marsh);
      gl.uniform4fv(u.uPolar,bg.regions.frost);
      gl.uniform4fv(u.uFloeLook,bg.regions.pack);
      gl.uniform4fv(u.uGlacier,bg.regions.glacier);
      gl.uniform4fv(u.uHeadland,bg.regions.headland);
    }
    if(hill&&u.uGrove){
      gl.uniform4f(u.uGrove,hill.grove[0],hill.grove[1],hill.patchMix,hill.scrub);
      gl.uniform4fv(u.uShoulder,hill.shoulder);
      gl.uniform4f(u.uHillHeight,hill.elevation[0],hill.elevation[1],hill.upland,hill.lowland);
      gl.uniform3fv(u.uSunGrass,hill.sunGrass);gl.uniform3fv(u.uSoftGrass,hill.softGrass);
      gl.uniform3fv(u.uHillMoss,hill.moss);gl.uniform3fv(u.uHillLight,hill.cliffLight);gl.uniform3fv(u.uHillShade,hill.cliffShade);
    }
    var plains=bg.plains;
    if(plains)gl.uniform4f(u.uPlainLook,plains.tileDegrees,plains.materialBlend,plains.bankReach,plains.bankGrass);
    else gl.uniform4f(u.uPlainLook,1,0,1,0);
    if(plains)gl.uniform4fv(u.uGrassTone,plains.grassTone);
    var savanna=bg.vegetation&&bg.vegetation.savanna;
    if(savanna){
      gl.uniform4fv(u.uSavannaBounds,savanna.bounds);gl.uniform4fv(u.uSavannaTint,savanna.groundTint);
      gl.uniform4fv(u.uDryGrass,savanna.dryGrass);gl.uniform4fv(u.uGrassSwath,savanna.swath);
      gl.uniform4fv(u.uSandDrift,bg.regions.dunes.drift);gl.uniform4fv(u.uSandColor,bg.regions.dunes.sun);
    }
    var snowRock=bg.snowRockSlope||[.65,1.55];gl.uniform3f(u.uBiomeRelief,bg.duneRelief||3.4,snowRock[0],snowRock[1]);
    gl.uniform1f(u.uSandRipple,bg.sandRipple||.035);
    gl.uniform2f(u.uDuneTexture,bg.duneTileDegrees||.85,bg.duneNormal||3.0);
    var seasonSnow=G.BALANCE.terrainLevels.seasonalSnow;gl.uniform4f(u.uSeasonSnow,seasonSnow.latitude,seasonSnow.cover[calendar.m-1],seasonSnow.cover[(calendar.m+5)%12],seasonSnow.scale);gl.uniform1f(u.uSnowFeather,seasonSnow.feather);
    var snowDrift=bg.snowDrift;
    gl.uniform4f(u.uSnowDrift,snowDrift.warp,snowDrift.edgeDetail,snowDrift.basin,snowDrift.biomeFade);
    gl.uniform4f(u.uSnowPile,snowDrift.pileWidth,snowDrift.pileHeight,snowDrift.contactWidth,snowDrift.contactShade);
    gl.uniform3f(u.uSnowGrain,snowDrift.grainScale,snowDrift.grainStrength,snowDrift.edgeGrain);
    gl.uniform4f(u.uSnowDust,snowDrift.dustSeason[0],snowDrift.dustSeason[1],snowDrift.dustScale,snowDrift.dustOpacity);
    var coastal = G.Terrain ? G.Terrain.coastSites() : [], cs = areas.coast;
    var cosLat = Math.max(.2, Math.cos(view.lat * Math.PI / 180)), p, used = 0;
    for (i = 0; i < coastal.length && used < cs.length; i++) {
      p = coastal[i];
      if (Math.abs(p.lat - view.lat) < H / zoom + p.radius && Math.abs(wrap(p.lon - view.lon)) * cosLat < W / zoom + p.radius) {
        cs[used++] = p.lon; cs[used++] = p.lat; cs[used++] = p.radius; cs[used++] = p.type;
      }
    }
    gl.uniform1i(u.uCoastCount, used / 4);
    if (used) gl.uniform4fv(u['uCoastSites[0]'], cs, 0, used);
    var cfx=FX.terrainCoast||{};gl.uniform3f(u.uCoastLook,cfx.beachDegrees||.085,cfx.shallowDegrees||.22,cfx.clearDegrees||.85);
    var titleSurf=FX.title.sand.surf,cycle=titleSurf.rise+titleSurf.retreat+titleSurf.rest;
    gl.uniform4f(u.uBeachSwash,cfx.swashSeconds,titleSurf.rise/cycle,(titleSurf.rise+titleSurf.retreat)/cycle,cfx.swashDegrees);
    gl.uniform2f(u.uTideFlat,cfx.tideSeconds,cfx.tideReach);
    var micro = G.Terrain ? G.Terrain.microSites() : [], mc = areas.micro;
    used = 0;
    for (i = 0; i < micro.length && used < mc.length; i++) {
      p = micro[i];
      mc[used++] = p.lon; mc[used++] = p.lat; mc[used++] = p.radius; mc[used++] = p.freshRadius;
    }
    gl.uniform1i(u.uMicroCount, used / 4);
    if (used) gl.uniform4fv(u['uMicroSites[0]'], mc, 0, used);
    gl.uniform1f(u.uOasisGreen,G.BALANCE.terrainLevels.oasisGreen);
    var op = Wt && Wt.optics, absorption = fxv(op, 'absorption', [.24,.065,.028]), baked = G.OceanBaked;
    gl.uniform4f(u.uOptics, fxv(op,'ior',1.333), fxv(op,'transmission',.76), fxv(op,'specular',.5), fxv(op,'roughness',.22));
    gl.uniform4f(u.uAbsorption, absorption[0], absorption[1], absorption[2], fxv(op,'depth',3.2));
    gl.uniform4f(u.uOceanFlow, baked ? fxv(op,'bump',.30) : 0, fxv(op,'tile',1.6), fxv(op,'drift',.018), fxv(op,'foam',.55));
    gl.uniform2f(u.uOceanTime, baked ? baked.frames : 1, baked ? baked.seconds : 4);
    var sh = fxv(Wt, 'shallow', [0.10, 0.47, 0.55]), dp = fxv(Wt, 'deep', [0.04, 0.165, 0.32]), lg = fxv(Wt, 'lagoon', [0.30, 0.66, 0.63]), ab = fxv(Wt, 'abyss', [0.016, 0.075, 0.19]);
    gl.uniform4f(u.uT0, fxv(T, 'relief', 1), fxv(T, 'mountain', 1), fxv(T, 'forest', 1), fxv(T, 'treeSize', 1));
    gl.uniform4f(u.uT1, fxv(T, 'snowline', 0), fxv(T, 'river', 1), fxv(T, 'beach', 1), fxv(T, 'detail', 1));
    var landLook=FX.terrainWorld||{},rockSlope=landLook.rockSlope||[.26,.74];gl.uniform4f(u.uLandLook,fxv(landLook,'groundBump',.14),rockSlope[0],rockSlope[1],fxv(landLook,'riverShallows',.045));gl.uniform1f(u.uRiverBank,fxv(landLook,'riverBank',.034));
    gl.uniform3fv(u.uEstuaryMix,landLook.estuaryMix||[.14,.075,.47]);
    var fresh=landLook.fresh;
    gl.uniform4fv(u.uShelfTint,fresh.shelf);
    gl.uniform4fv(u.uChannelTint,fresh.channel);
    gl.uniform4fv(u.uBasinTint,fresh.basin);
    gl.uniform4fv(u.uFreshRipple,fresh.ripple);
    gl.uniform4fv(u.uFreshCurrent,fresh.current);
    gl.uniform4fv(u.uBroadRiver,fresh.broad);
    gl.uniform4fv(u.uRiverReach,fresh.reach);
    gl.uniform4fv(u.uRiverMotion,fresh.motion);
    gl.uniform4fv(u.uRiverHigh,fresh.high);
    gl.uniform4fv(u.uRiverLow,fresh.low);
    gl.uniform4fv(u.uFreshBed,fresh.bed);
    gl.uniform4fv(u.uRiverEdge,fresh.surface);
    gl.uniform4fv(u.uRiverSilt,fresh.silt);
    gl.uniform4fv(u.uRiffles,fresh.riffles);
    gl.uniform4fv(u.uFieldLight,FX.terrainBiomes.foothills.daylight);
    gl.uniform4fv(u.uUndergrowth,FX.terrainBiomes.foothills.undergrowth);
    gl.uniform4f(u.uLandProjection,fxv(landLook,'reliefLift',.000025),fxv(landLook,'reliefBase',250),fxv(landLook,'reliefShoreStart',.06),fxv(landLook,'reliefShoreSlope',.60));gl.uniform1f(u.uReliefCell,fxv(landLook,'reliefCell',.35));gl.uniform1f(u.uReliefMax,fxv(landLook,'reliefMax',.075));
    var inland = landLook.inlandWaterRegions || [];
    count = Math.min(areas.inland.length / 4, inland.length);
    for (i = 0; i < count; i++) areas.inland.set(inland[i], i * 4);
    gl.uniform1i(u.uInlandCount, count);
    if (count) gl.uniform4fv(u['uInlandRects[0]'], areas.inland, 0, count * 4);
    gl.uniform1f(u.uInlandFeather,landLook.inlandWaterFeather||.24);
    gl.uniform4f(u.uW0, fxv(Wt, 'shelf', 1), fxv(Wt, 'wave', 1), fxv(Wt, 'whitecap', 1), fxv(Wt, 'glint', 1));
    gl.uniform4f(u.uW1, sh[0], sh[1], sh[2], fxv(Wt, 'foam', 1));
    gl.uniform4f(u.uW2, dp[0], dp[1], dp[2], fxv(Wt, 'cloud', 0.8) * (view.cloudOpacity == null ? 1 : view.cloudOpacity));
    gl.uniform4f(u.uW3, lg[0], lg[1], lg[2], fxv(Wt, 'berg', 1));
    var pack=Wt&&Wt.packIce;
    if(pack)gl.uniform4f(u.uPackIce,pack.scale,pack.gap,pack.fill,pack.latitude);
    else gl.uniform4f(u.uPackIce,1,0,0,91);
    if (u.uW4) gl.uniform4f(u.uW4, ab[0], ab[1], ab[2], fxv(Wt, 'rough', 1));
    if (u.uW5) gl.uniform4f(u.uW5, fxv(Wt, 'flow', 0.74), fxv(Wt, 'ripple', 0.52), fxv(Wt, 'crest', 0.56), 0);
    if(u.uWavePaint)gl.uniform4f(u.uWavePaint,Wt.swellLight,Wt.crestLace,Wt.iceFace,
      !view.mode&&G.Game&&(G.Game.sceneryBusy||G.Game.fxLite)?1:0);
    var br=Wt.breakers;
    if(u.uBreakers && br)gl.uniform4f(u.uBreakers,br.wind,br.cap,br.ripple,br.scatter);
    var sf = Wt && Wt.surface, light = G.WaterLight(view);
    gl.uniform4f(u.uSurface, fxv(sf,'seaNormal',.22), fxv(sf,'battleNormal',1.5), fxv(sf,'reflection',.30), fxv(sf,'sky',.30));
    gl.uniform4f(u.uCoastSurface, fxv(sf,'coastNormal',.35), fxv(sf,'coastDetail',.14), fxv(sf,'openDetail',.70), fxv(sf,'coastFade',24));
    gl.uniform4f(u.uSheen, fxv(sf,'gloss',.18), view.mode ? fxv(sf,'battleGlint',.12) : fxv(sf,'maxGlint',.16), light.warmth, fxv(sf,'mapDetail',.30));
    gl.uniform3f(u.uWaterSun, light.sun[0], light.sun[1], light.sun[2]);
  };
  function wrap(d) { d = (d + 180) % 360; if (d < 0) d += 360; return d - 180; }
  /** 캐시 판 하나 (텍스처 + 프레임버퍼) */
  Renderer.prototype._newCache = function (w, h) {
    var gl = this.gl, tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex: tex, fbo: fbo, w: w, h: h, ready: false };
  };
  /** 판 c의 [y0, y1) 줄만 육지 패스로 그린다 */
  Renderer.prototype._renderStrip = function (c, view, y0, y1) {
    var gl = this.gl, u = this.uL;
    if(G.Hydro&&G.Hydro.ready&&!c.hydroReady){
      var start=performance.now();this._renderHydro(c);this.stats.hydroBuilds=(this.stats.hydroBuilds||0)+1;this.stats.hydroMs=(this.stats.hydroMs||0)+performance.now()-start;
    }
    this._activeHydro=c.hydro;
    gl.bindFramebuffer(gl.FRAMEBUFFER, c.fbo);
    gl.viewport(0, 0, c.w, c.h);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y0, c.w, y1 - y0);
    gl.useProgram(this.progLand);
    gl.bindVertexArray(this.vao);
    this._common(u, view, c.w, c.h, c.zoom);
    gl.uniform2f(u.uForestZoom, G.FX.terrainWorld.farZoom, G.FX.terrainWorld.nearZoom);
    gl.uniform1f(u.uMode, view.mode || 0);
    gl.uniform2f(u.uCenter, c.lon, c.lat);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  /** 판 c가 이 화면을 덮는가 — 세상 좌표(°)로 따진다. 확대가 조금 달라도(ZOOM_KEEP 배 안) 늘이거나 줄여서 쓴다 */
  function seasonKey(){var d=G.Game&&G.Game.state&&G.Game.state.date;return d?d.m+':'+(d.d<=G.BALANCE.waterways.floodDays?1:0):'';}
  // 지형 조정값은 중첩된 숫자와 배열까지 바로 반영한다. 같을 때는 긴 문자열을 다시 만들지 않는다.
  var terrainStyle, styleVersion = 0;
  function sameStyle(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a)) {
      if (!Array.isArray(b) || a.length !== b.length) return false;
      for (var i = 0; i < a.length; i++) if (!sameStyle(a[i], b[i])) return false;
      return true;
    }
    if (Array.isArray(b)) return false;
    for (var k in a) if (!sameStyle(a[k], b[k])) return false;
    for (var old in b) if (!(old in a)) return false;
    return true;
  }
  function cacheKey(view, canvasWidth) {
    var fx = G.FX || {};
    if (!terrainStyle || !sameStyle(fx.terrain, terrainStyle.terrain) || !sameStyle(fx.terrainWorld, terrainStyle.world) ||
        !sameStyle(fx.terrainBiomes, terrainStyle.biomes) || !sameStyle(fx.terrainCoast, terrainStyle.coast)) {
      terrainStyle = JSON.parse(JSON.stringify({ terrain: fx.terrain, world: fx.terrainWorld,
        biomes: fx.terrainBiomes, coast: fx.terrainCoast }));
      styleVersion++;
    }
    return styleVersion + '|' + (view.quality == null ? 1 : view.quality) + '|' + (view.mode || 0) + '|' + canvasWidth/(view.cssWidth || canvasWidth) + '|' + seasonKey();
  }
  var ZOOM_KEEP = 2;
  Renderer.prototype._covers = function (c, lon, lat, zoom, W, H, key, slack) {
    if (!c || !c.ready || c.key !== key) return false;
    var r = zoom / c.zoom; if (r > ZOOM_KEEP || r < 1 / ZOOM_KEEP) return false;
    var dx = Math.abs(wrap(lon - c.lon)), dy = Math.abs(lat - c.lat);
    return dx + W / 2 / zoom <= (c.w / 2 - slack) / c.zoom && dy + H / 2 / zoom <= (c.h / 2 - slack) / c.zoom;
  };
  /** 뒤에서 판을 몇 줄로 나눠 그릴지: 판이 클수록 잘게 (한 장면에 무거운 육지 패스를 조금씩) */
  function stripsFor(cw, ch) { return Math.max(4, Math.min(10, Math.round(cw * ch / 450000))); }
  function freeCache(gl, c) {
    if (!c) return;
    gl.deleteTexture(c.tex); gl.deleteFramebuffer(c.fbo); freeHydro(gl, c.hydro);
  }
  // 항구에서는 바로 쓸 앞판 하나만 남긴다. 빗방울의 화면 복사본도 다음 비가 올 때 다시 만든다.
  Renderer.prototype.releaseSpare = function () {
    if (this.lost || this.gl.isContextLost()) return;
    freeCache(this.gl, this.caches[1]);
    this.caches[1] = null; this.job = null;
    var wet = this._weatherOptics;
    if (wet) {
      this.gl.deleteTexture(wet.tex); this.gl.deleteBuffer(wet.buffer); this.gl.deleteVertexArray(wet.vao);
      this._weatherOptics = null;
    }
  };
  Renderer.prototype._backCache = function (w, h) {
    var bk = this.caches[1];
    if (bk && bk.w === w && bk.h === h) return bk;
    freeCache(this.gl, bk);
    this.job = null;
    return this.caches[1] = this._newCache(w, h);
  };
  Renderer.prototype._ensureCache = function (view, W, H, zoom) {
    var self = this, key = cacheKey(view,W);
    var cw = Math.min(this.maxTex, Math.ceil(W * 1.45)), ch = Math.min(this.maxTex, Math.ceil(H * 1.45));
    // 카메라가 움직이는 빠르기 (화면 px/장면, 부드럽게)
    var lv = this._lastView, vx = 0, vy = 0;
    if (lv && lv.zoom === zoom) { vx = wrap(view.lon - lv.lon) * zoom; vy = (view.lat - lv.lat) * zoom; }
    this._vel = this._vel || [0, 0];
    this._vel[0] = this._vel[0] * 0.9 + vx * 0.1; this._vel[1] = this._vel[1] * 0.9 + vy * 0.1;
    this._zoomStill = lv && lv.zoom === zoom ? (this._zoomStill || 0) + 1 : 0;   // 확대가 몇 장면째 그대로인가
    this._lastView = { lon: view.lon, lat: view.lat, zoom: zoom };
    var mX = (cw - W) / 2, mY = (ch - H) / 2;
    function plan(c) {   // 새 판의 가운데: 지금 카메라에서 진행 방향으로 여유의 절반까지 앞서
      var lx = Math.max(-mX * 0.5, Math.min(mX * 0.5, self._vel[0] * 40)), ly = Math.max(-mY * 0.5, Math.min(mY * 0.5, self._vel[1] * 40));
      c.lon = wrap(view.lon + lx / zoom); c.lat = view.lat + ly / zoom; c.zoom = zoom; c.key = key; c.ready = false; c.hydroReady=false;
    }
    var front = this.caches[0], back = this.caches[1], j = this.job;
    if (j && (back.w !== cw || back.h !== ch)) this.job = j = null;
    // 날짜만 넘겼다면 기존 그림 위에서 새 계절을 여러 프레임에 걸쳐 그린다.
    var seasonChanged = front && front.ready && front.key !== key &&
      front.key.slice(0, front.key.lastIndexOf('|')) === key.slice(0, key.lastIndexOf('|'));
    if (!this._covers(front, view.lon, view.lat, zoom, W, H, seasonChanged ? front.key : key, 1)) {
      // 뒤에서 그리던 판이 이 자리를 덮으면 마저 그려 쓰고, 아니면 여기서 한 번에 새로 그린다
      if (j && back.zoom === zoom && back.key === key) {
        back.ready = true; var okBack = this._covers(back, view.lon, view.lat, zoom, W, H, key, 1); back.ready = false;
        if (okBack) { for (var k = j.i; k < j.n; k++) this._renderStrip(back, view, Math.floor(k * ch / j.n), Math.floor((k + 1) * ch / j.n)); back.ready = true; this.job = null; this.caches = [back, front]; this.stats.swaps++; return this.caches[0]; }
      }
      // 단번에 다시 그릴 때는 기존 판을 그대로 쓴다. 두 번째 판은 이동 중에 여러 장면으로 나눠 그릴 때 필요하다.
      if (!back && front && front.w === cw && front.h === ch) { back = front; front = null; }
      else back = this._backCache(cw, ch);
      plan(back);
      this._renderStrip(back, view, 0, ch); back.ready = true; this.job = null;
      this.caches = [back, front]; this.stats.full++;
      return this.caches[0];
    }
    // 그리는 사이 확대가 또 바뀌었으면 멈췄다가 확대가 가라앉으면 새로
    if (j && (j.prewarm || back.zoom !== zoom || back.key !== key)) { this.job = j = null; }
    if (j) {
      this._renderStrip(back, view, Math.floor(j.i * ch / j.n), Math.floor((j.i + 1) * ch / j.n)); j.i++; this.stats.strips++;
      if (j.i >= j.n) { back.ready = true; this.job = null; this.caches = [back, front]; this.stats.swaps++; }
    } else {
      // 확대·해상도가 바뀐 판(늘여 쓰는 중)은 확대가 멈추면 새로, 아니면 여유의 40%를 쓰면 진행 방향으로 앞선 판을
      var stale = front.zoom !== zoom || front.w !== cw || front.h !== ch;
      var used = Math.max(Math.abs(wrap(view.lon - front.lon)) * zoom / Math.max(1, mX), Math.abs(view.lat - front.lat) * zoom / Math.max(1, mY));
      if (seasonChanged || (stale && this._zoomStill >= 3) || (!stale && used > 0.4)) {
        plan(this._backCache(cw, ch)); this.job = { i: 0, n: stripsFor(cw, ch) };
      }
    }
    return this.caches[0];
  };
  Renderer.prototype.prepared = function (view, key) {
    var cv = this.canvas, zoom = view.zoom * (cv.width / (view.cssWidth || cv.width)), front = this.caches[0];
    return !this.lost && front && front.zoom === zoom && this._covers(front, view.lon, view.lat, zoom, cv.width, cv.height, key || cacheKey(view,cv.width), 1);
  };
  /** 이 기기에서 지도 화소 100만 개를 그리는 시간(ms)을 잰다 (js/core/perf.js).
      화면 가운데의 두 넓이만 실제 합성 셰이더로 그리고 한 화소를 읽어 끝날 때까지 기다린다. 두 넓이의 차이로 호출 자체의 시간을 뺀다.
      불러오는 그림 뒤에서, 그 자리의 육지 판이 준비된 다음에만 부른다. 육지 판은 건드리지 않는다. */
  Renderer.prototype.fillCost = function (view, opt) {
    var gl = this.gl, c = this.canvas, self = this;
    if (this.lost || gl.isContextLost() || !view || !this.caches[0]) return null;
    opt = opt || {};
    var big = opt.large || [768, 432], small = opt.small || [160, 90];
    var bw = Math.min(c.width, big[0]), bh = Math.min(c.height, big[1]), sw = Math.min(bw, small[0]), sh = Math.min(bh, small[1]);
    if (bw * bh <= sw * sh * 2) return null;
    var px = new Uint8Array(4), chunkMs = opt.chunkMs || 12, maxFrames = opt.maxFrames || 48;
    function run(w, h, frames) {
      gl.scissor((c.width - w) >> 1, (c.height - h) >> 1, w, h);
      var t = performance.now();
      for (var i = 0; i < frames; i++) self.draw(view);
      gl.readPixels(c.width >> 1, c.height >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return (performance.now() - t) / frames;
    }
    var large = Infinity, little = Infinity, frames = 2;
    this._ensureCache = function () { return this.caches[0]; };   // 재는 동안 육지 판을 새로 그리지 않는다
    gl.enable(gl.SCISSOR_TEST);
    try {
      // 쉬고 있던 그래픽 장치는 처음 수백 ms 동안 느린 절전 상태로 그린다(실측: RTX 3050이 약 0.3초 동안 6배 느림).
      // 일을 계속 주면서 시간이 더 줄지 않을 때까지 기다린 뒤의 값을 쓴다.
      var start = performance.now(), recent = [], warmMs = opt.warmMs || 450, maxMs = opt.maxMs || 1400, elapsed = 0, steady = false;
      while (elapsed < maxMs && !(elapsed >= warmMs && steady)) {
        var ms = run(bw, bh, frames);
        large = Math.min(large, ms);
        recent.push(ms); if (recent.length > 3) recent.shift();
        steady = recent.length === 3 && Math.max(recent[0], recent[1], recent[2]) <= large * (opt.steady || 1.12);
        frames = Math.max(1, Math.min(maxFrames, Math.ceil(chunkMs / Math.max(0.05, large))));
        elapsed = performance.now() - start;
      }
      for (var r = 0; r < (opt.rounds || 3); r++) {
        little = Math.min(little, run(sw, sh, frames));
        large = Math.min(large, run(bw, bh, frames));
      }
    } finally {
      gl.disable(gl.SCISSOR_TEST);
      delete this._ensureCache;
    }
    var cost = (large - little) / ((bw * bh - sw * sh) / 1e6);
    return cost > 0 && isFinite(cost) ? cost : null;
  };
  /** 셰이더를 미리 컴파일·연결해 둔다 — 아주 작은 판에 육지·바다 패스를 한 번씩 그린다 (불러오는 동안, 첫 바다 장면이 멈칫하지 않게) */
  Renderer.prototype.warmShaders = function () {
    var gl = this.gl; if (this.lost || gl.isContextLost() || this._warmed) return;
    var c = this._newCache(8, 8); c.lon = 0; c.lat = 30; c.zoom = 8; c.key = 'warm';
    var v = { lon: 0, lat: 30, zoom: 8, time: 0, wind: [0.5, 0.3], quality: 1 };
    this._renderStrip(c, v, 0, 8);
    gl.bindFramebuffer(gl.FRAMEBUFFER, c.fbo); gl.viewport(0, 0, 8, 8);
    gl.useProgram(this.progMain); gl.bindVertexArray(this.vao); this._common(this.uM, v, 8, 8, 8);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    freeCache(gl,c);this._activeHydro=null;
    this._warmed = true;
  };
  /** 이 화면(view — draw 와 같은 모양)을 덮는 육지 판을 미리 그려 둔다. step 이면 한 번에 한 줄씩(부를 때마다) — 다 되면 true.
      바다·탐험 장면이 그리고 있지 않을 때만 부른다 (도시·타이틀·불러오기 중) */
  Renderer.prototype.prewarm = function (view, step) {
    var gl = this.gl, cv = this.canvas; if (this.lost || gl.isContextLost()) return true;
    var W = cv.width, H = cv.height, zoom = view.zoom * (W / (view.cssWidth || W)), key = cacheKey(view,W);
    if (this.prepared(view, key)) return true;
    var cw = Math.min(this.maxTex, Math.ceil(W * 1.45)), ch = Math.min(this.maxTex, Math.ceil(H * 1.45));
    var bk = this._backCache(cw, ch);
    var pw = this.job;
    if (!pw || bk.lon !== view.lon || bk.lat !== view.lat || bk.zoom !== zoom || bk.key !== key) {
      bk.lon = view.lon; bk.lat = view.lat; bk.zoom = zoom; bk.key = key; bk.ready = false; bk.hydroReady=false;
      pw = this.job = { prewarm: true, i: 0, n: step ? stripsFor(cw, ch) * 2 : 1 };
    }
    var until = step ? pw.i + 1 : pw.n;
    for (; pw.i < until; pw.i++) this._renderStrip(bk, view, Math.floor(pw.i * ch / pw.n), Math.floor((pw.i + 1) * ch / pw.n));
    if (pw.i < pw.n) return false;
    bk.ready = true; this.caches = [bk, this.caches[0]]; this.job = null; this._lastView = { lon: view.lon, lat: view.lat, zoom: zoom };
    return true;
  };
  /** 화면과 입력을 갱신하면서 앞서 맡긴 GPU 작업이 끝나기를 기다린다. */
  Renderer.prototype.finish = function () {
    var gl = this.gl; if (this.lost || gl.isContextLost()) return Promise.resolve();
    var fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), stats = this.stats, generation = stats.lost;
    if (!fence) return Promise.resolve();
    gl.flush();
    return new Promise(function (resolve) {
      function poll() {
        if (gl.isContextLost() || generation !== stats.lost) return resolve();
        if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) { setTimeout(poll, 16); return; }
        gl.deleteSync(fence); resolve();
      }
      setTimeout(poll, 0);
    });
  };
  /** 캐시를 버린다 (조정값을 바꾼 뒤 등) */
  Renderer.prototype.invalidate = function () { this.caches.forEach(function (c) { if (c) c.ready = false; }); this.job = null; this._lastView=null;this._vel=[0,0];this._zoomStill=0;if(G.Terrain&&G.Terrain.invalidateProjection)G.Terrain.invalidateProjection(); };

  /** view: {lon, lat, zoom(px/deg in CSS px), time, wind:[x,y], cloud, edge, mode, dusk, storm, quality, cssWidth} */
  Renderer.prototype.draw = function (view) {
    var gl = this.gl, c = this.canvas, u = this.uM;
    if (this.lost || gl.isContextLost()) return;   // 컨텍스트를 돌려받을 때까지 기다린다
    var pxScale = c.width / (view.cssWidth || c.width), zoom = view.zoom * pxScale;
    // 해전도 실제 세계의 해안선을 보여 주므로 육지 캐시를 쓴다.
    var cache = this._ensureCache(view, c.width, c.height, zoom);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, c.width, c.height);
    gl.useProgram(this.progMain);
    gl.bindVertexArray(this.vao);
    this._activeHydro=cache&&cache.hydro;
    this._common(u, view, c.width, c.height, zoom);
    gl.uniform2f(u.uCenter, view.lon, view.lat);
    gl.uniform1f(u.uTime, view.time || 0);
    var w = view.wind || [0.5, 0.3];
    gl.uniform2f(u.uWind, w[0], w[1]);
    gl.uniform1f(u.uCloud, view.cloud == null ? 0.35 : view.cloud);
    gl.uniform1f(u.uEdge, view.edge == null ? 0.8 : view.edge);
    gl.uniform1f(u.uMode, view.mode || 0);
    gl.uniform1f(u.uDusk, view.dusk || 0);
    gl.uniform1f(u.uStorm, view.storm || 0);
    var bo = view.origin || [view.lon, view.lat];
    if (u.uBattleOrigin) gl.uniform2f(u.uBattleOrigin, bo[0], bo[1]);
    if (u.uBattleZoom) gl.uniform1f(u.uBattleZoom, view.battleZoom || view.zoom);
    // 구름: 항해 화면은 바람 방향·모양·자리를 직접 준다(view.clouds). 다른 화면은 예전처럼 바람 쪽으로 천천히 흐르는 둥근 구름
    var cl = view.clouds;
    if (cl) { gl.uniform2f(u.uCloudK, cl.k[0], cl.k[1]); gl.uniform2f(u.uCloudDir, cl.dir[0], cl.dir[1]); gl.uniform4f(u.uCloudForm, cl.form[0], cl.form[1], cl.form[2], cl.form[3]); }
    else {
      var wl = Math.hypot(w[0], w[1]) || 1, dx = w[0] / wl, dy = w[1] / wl, tt = (view.time || 0) * 0.0167;
      var ax = view.lon - w[0] * tt, ay = view.lat - w[1] * tt;      // 둥근 구름(늘이지 않음)을 바람 쪽으로 흘린다
      gl.uniform2f(u.uCloudK, ax * dx + ay * dy, -ax * dy + ay * dx); gl.uniform2f(u.uCloudDir, dx, dy); gl.uniform4f(u.uCloudForm, 1, 0, 1, 0);
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, cache ? cache.tex : null); gl.uniform1i(u.uCache, 2);
    if (cache) { gl.uniform2f(u.uCacheC, cache.lon, cache.lat); gl.uniform1f(u.uCacheZ, cache.zoom); gl.uniform2f(u.uCacheSize, cache.w, cache.h); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  /** 지금 그린 지도 색을 GPU 안에서 복사하고 눈이 붙은 부분과 물방울을 그린다. */
  Renderer.prototype.weatherLenses = function (data, count) {
    var gl=this.gl, w=this.canvas.width, h=this.canvas.height;
    if(!count||this.lost||gl.isContextLost())return false;
    var wet=this._weatherOptics;
    if(!wet){
      var program=this.weatherProgram;
      wet=this._weatherOptics={program:program,vao:gl.createVertexArray(),buffer:gl.createBuffer(),tex:gl.createTexture(),
        viewSize:gl.getUniformLocation(program,'uViewSize'),frame:gl.getUniformLocation(program,'uFrame'),backdrop:gl.getUniformLocation(program,'uBackdrop')};
      gl.bindVertexArray(wet.vao);gl.bindBuffer(gl.ARRAY_BUFFER,wet.buffer);
      for(var i=0;i<2;i++){
        gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16);gl.vertexAttribDivisor(i,1);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,wet.tex);
    if(wet.w!==w||wet.h!==h){
      wet.w=w;wet.h=h;
      // 지도 캔버스는 알파 채널이 없는 RGB 버퍼다. 같은 색 형식으로 복사한다.
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,w,h,0,gl.RGB,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    }
    gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);
    gl.useProgram(wet.program);gl.bindVertexArray(wet.vao);gl.bindBuffer(gl.ARRAY_BUFFER,wet.buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,count*8),gl.DYNAMIC_DRAW);
    gl.uniform1i(wet.backdrop,0);gl.uniform2f(wet.frame,w,h);
    gl.uniform2f(wet.viewSize,G.Viewport.width,G.Viewport.height);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLES,0,6,count);
    gl.disable(gl.BLEND);
    return true;
  };

  // 수면과 3D 선박이 같은 빛 방향·색을 사용한다. 시간 진행 규칙과는 독립된 연출값이다.
  G.WaterLight = function (weather) {
    var w = weather || {}, f = G.FX && G.FX.water && G.FX.water.surface || {};
    return { sun: f.sun || [-.55,.50,.67], warmth: Math.max(0,Math.min(1,Math.max(f.warmth || 0,w.dusk || 0))) };
  };
  G.WorldRenderer = Renderer;
  var bootCanvas = document.querySelector('#world[data-precompile]');
  if (bootCanvas) Renderer.compileAhead(bootCanvas);
})(window.G = window.G || {});
