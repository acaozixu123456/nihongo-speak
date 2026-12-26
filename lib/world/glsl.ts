// The light of the world, shared by everything drawn in it: the way the river winds, the sky, the haze things
// fade into. The far world is always the colour of the sky behind it, so nothing has an end.

// ---- The way ----
export const way = { bend: 1 }; // how much it winds; uBend for the shaders
export const wayX = (z: number) => way.bend * (13 * Math.sin(z * 0.0141 + 0.4) + 8 * Math.sin(z * 0.0233 + 2.1));
export const wayD = (z: number) => way.bend * (0.1833 * Math.cos(z * 0.0141 + 0.4) + 0.1864 * Math.cos(z * 0.0233 + 2.1));

// Everything about a season's light, as a run of vec4s; two seasons are held at once, one on each side of the doors.
export const PAL_N = 15;
// A sum that has no answer (the root of less than nothing) leaves one pixel that is no number, and the glow would
// spread it into a great black square. Told by its bits, which no compiler reasons away.
const SOUND = /* glsl */ `vec3 sound(vec3 c){ uvec3 b=floatBitsToUint(c)&0x7fffffffu; return min(any(greaterThan(b,uvec3(0x7f800000u)))?vec3(0.):c,vec3(6e4)); }`;
export const COMMON = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform vec4 P[${PAL_N * 2}];
uniform float uDoor, uT, uBend;
#define ZEN(i) P[i]
#define MID(i) P[i+1]
#define LOW(i) P[i+2]
#define GLOW(i) P[i+3]
#define SUN(i) P[i+4]
#define DISC(i) P[i+5]
#define CLIT(i) P[i+6]
#define CDRK(i) P[i+7]
#define ASKY(i) P[i+8]
#define AGND(i) P[i+9]
#define KEY(i) P[i+10]
#define DEEP(i) P[i+11]
#define LAMP(i) P[i+12]
#define GRADE(i) P[i+13]
#define AIR(i) P[i+14]
float wayX(float z){ return uBend*(13.*sin(z*.0141+.4)+8.*sin(z*.0233+2.1)); }
float wayD(float z){ return uBend*(.1833*cos(z*.0141+.4)+.1864*cos(z*.0233+2.1)); }
uniform float uSplit; uniform vec4 uGap[2]; uniform float uGapOn; uniform vec2 uRes;
#define SD(p,q) ((q.x-p.x)*(f.y-p.y)-(q.y-p.y)*(f.x-p.x))
bool inGap(vec2 fc){ if(uGapOn<.5) return false; vec2 f=fc/uRes*2.-1.; vec2 a=uGap[0].xy,b=uGap[0].zw,c=uGap[1].xy,e=uGap[1].zw; float s1=SD(a,b),s2=SD(b,c),s3=SD(c,e),s4=SD(e,a); return (s1>0.&&s2>0.&&s3>0.&&s4>0.)||(s1<0.&&s2<0.&&s3<0.&&s4<0.); }
float sq(float x){ return x*x; }
// 言灵. uVoid: up to the first everything has folded itself away, up to the second it stands again.
uniform vec2 uVoid; uniform vec4 uBow;
float gone(float s){ return clamp((uVoid.x-s)/75.,0.,1.)*clamp((s-uVoid.y)/30.,0.,1.); }
// The lights go out before it.
float dark(float s){ return clamp((uVoid.x+80.-s)/12.,0.,1.)*clamp((s-uVoid.y)/30.,0.,1.); }
// uBow: how far it has come, how deep, whether all lean one way (1), away before us (2) or each towards the river (0). Their feet stay where they are.
vec3 bowed(vec3 w){ if(uBow.y==0.) return w; float s=-w.z, x=w.x-wayX(w.z), y=max(w.y,0.), k=uBow.y*smoothstep(0.,34.,uBow.x-s); float a=k*(.30+.06*sin(s*.23+x*.4)); if(uBow.z>1.5) return w+vec3(0.,-(1.-cos(a))*y,-sin(a)*y); float d=mix(-x/(abs(x)+2.),1.,uBow.z); return w+vec3(d*sin(a)*y,-(1.-cos(a))*y,0.); }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
// 〜ば. Within a ring on the water it is another country: whatever is seen in it there stands in the light of the second one.
uniform vec4 uIf, uIfL; uniform vec3 uIfC;
float ring(vec2 p){ float q=distance(p,uIf.xy); return q+(vn(p*vec2(.2,.34)+7.)-.5)*min(12.,q*.35)-uIf.z; }
int side(vec3 w){ if(-w.z>uDoor) return ${PAL_N}; if(uIf.z>0.&&ring(uIfC.y<0.?mix(uIfC.xz,w.xz,uIfC.y/(uIfC.y-max(w.y,0.))):w.xz)<0.) return ${PAL_N}; return 0; }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
// The part of the sky kept as a picture: 170 degrees wide, from just under the horizon to straight up. Behind one's back it is
// the same once more, the other way round, so that it closes without a seam, and drawn out of shape, so that nobody sees that.
const float AZ=2.967, EL0=-.21, EL1=1.5708;
vec2 skyUV(vec3 d){ float el=asin(clamp(d.y,-1.,1.)), az=atan(d.x,-d.z); if(abs(az)<=AZ*.5) return vec2(az/AZ+.5,(el-EL0)/(EL1-EL0));
  float k=(3.14159265-abs(az))/(3.14159265-AZ*.5), w=sin(k*3.14159265); return vec2(.5+.5*sign(az)*(k-.24*w), min((max(el,0.)*(1.+4.7*k*k*(1.-k))+min(el,0.)-EL0)/(EL1-EL0),.998)); }
vec3 skyDir(vec2 uv){ float az=(uv.x-.5)*AZ, el=mix(EL0,EL1,uv.y); return vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)); }
`;
export const HAZE = /* glsl */ `
uniform sampler2D uSkyA, uSkyB;
uniform vec3 uCam;
vec3 hazeOf(int i, vec3 d){ vec2 uv=skyUV(normalize(vec3(d.x,max(d.y,.015),d.z))); return i==0?textureLod(uSkyA,uv,4.2).rgb:textureLod(uSkyB,uv,4.2).rgb; }
// How much of the air is in between: thick over the water, thin above it.
// How far out of focus something so far off is. uFocus: how far off it is sharp, how much around that, how soon it is lost after
// it, and whether any of that is wanted.
uniform vec4 uFocus;
float blurry(float d){ return uFocus.w>0.?clamp((abs(d-uFocus.x)-uFocus.y)/uFocus.z,0.,1.):1.; }
float airOf(int i, vec3 w, float dist){
  float den=ASKY(i).a, hf=AIR(i).x;
  float y0=max(uCam.y,0.), y1=max(w.y,0.);
  float m=(exp(-y0*hf)+exp(-y1*hf)+2.*exp(-(y0+y1)*.5*hf))*.25;
  return 1.-exp(-pow(max(dist*den*m,0.),1.25));
}
vec3 hazed(vec3 c, vec3 w){ int i=side(w); vec3 v=w-uCam; float d=length(v); float a=airOf(i,w,d); return mix(c,hazeOf(i,v/d),a); }
`;

// ---- The sky ----
export const SKY_BAKE = /* glsl */ `
in vec2 vUv; out vec4 o;
uniform int uPal;
vec3 grad(int i, vec3 d){
  float h=d.y;
  vec3 c=mix(LOW(i).rgb,MID(i).rgb,smoothstep(-.02,.26,h));
  c=mix(c,ZEN(i).rgb,smoothstep(.14,.82,h));
  float s=max(dot(d,SUN(i).xyz),0.);
  c+=GLOW(i).rgb*(pow(s,GLOW(i).a)*.9+pow(s,GLOW(i).a*7.)*.8);
  // The glow lies along the horizon too.
  float az=max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(SUN(i).x,0.,SUN(i).z))),0.);
  c+=GLOW(i).rgb*pow(az,5.)*exp(-abs(h)*9.)*.55;
  return c;
}
void main(){
  int i=uPal; vec3 d=skyDir(vUv);
  vec3 c=grad(i,d);
  float h=max(d.y,0.);
  // The milky way, a band across the sky.
  float mw=MID(i).a;
  if(mw>0.){
    vec3 ax=normalize(vec3(.62,.38,.68)); float q=dot(d,ax);
    vec2 p=vec2(dot(d,normalize(cross(ax,vec3(0,1,0)))),dot(d,cross(ax,normalize(cross(ax,vec3(0,1,0))))));
    float n=fbm(p*3.2+3.), m=fbm(p*8.+9.);
    float band=exp(-sq(q*3.4+(n-.5)*.7));
    float dust=smoothstep(.42,.72,fbm(p*5.+n*2.)+.18*exp(-q*q*60.));
    vec3 g=mix(vec3(.22,.30,.62),vec3(.95,.62,.72),smoothstep(.35,.75,n))*band*(.35+m);
    g+=vec3(1.,.82,.62)*exp(-sq(q*7.))*band*.55*m;
    c+=g*(1.-dust*.82)*mw*smoothstep(.02,.35,h);
  }
  // Clouds: long bands low down, broken ones above, lit from where the light is.
  float amt=LOW(i).a;
  if(amt>0.){
    vec2 p=d.xz/(h+.16)*vec2(.85,1.7)*CDRK(i).a+vec2(uT*.004,0.);
    vec2 w=vec2(fbm(p*.7+2.),fbm(p*.7+8.));
    float n=fbm(p+w*1.4);
    vec2 to=normalize(SUN(i).xz+vec2(1e-4))*.22;
    float n2=fbm(p+w*1.4+to*vec2(1.,1.));
    float den=smoothstep(1.-amt,1.24-amt*.6,n)*smoothstep(.015,.16,h);
    float lit=clamp((n-n2)*2.6+.42,0.,1.);
    float s=max(dot(d,SUN(i).xyz),0.);
    vec3 cc=mix(CDRK(i).rgb,CLIT(i).rgb,lit);
    cc+=GLOW(i).rgb*pow(s,10.)*(1.-den*.75)*1.6;
    c=mix(c,cc,den*CLIT(i).a);
  }
  o=vec4(max(c,0.),1.);
}`;
export const SKY_VERT = /* glsl */ `out vec3 vD; uniform mat4 uInv; void main(){ gl_Position=vec4(position.xy,.99999,1.); vec4 a=uInv*vec4(position.xy,1.,1.); vec4 b=uInv*vec4(position.xy,-1.,1.); vD=a.xyz/a.w-b.xyz/b.w; }`;
export const SKY_FRAG = /* glsl */ `
in vec3 vD; out vec4 o;
uniform sampler2D uSkyA, uSkyB; uniform float uHush, uClip;
const vec4 SEAS[14]=vec4[14](vec4(-.26,.52,.3,.27),vec4(.27,.46,.19,.18),vec4(.44,.14,.23,.19),vec4(.79,.3,.075,.11),vec4(.74,-.08,.13,.2),vec4(.54,-.27,.1,.1),vec4(-.7,.26,.2,.36),vec4(-.6,-.06,.27,.2),vec4(-.6,-.42,.11,.11),vec4(-.24,-.34,.2,.16),vec4(-.36,-.1,.2,.14),vec4(.06,.21,.1,.08),vec4(-.05,.8,.34,.05),vec4(.62,.03,.14,.12));
const vec3 SPOTS[5]=vec3[5](vec3(-.32,.16,.05),vec3(-.6,.13,.032),vec3(-.67,.4,.03),vec3(.55,-.62,.04),vec3(.18,-.42,.03));
float disc(vec3 d, int i, inout vec3 c){
  float r=SUN(i).a; if(r<=0.) return 0.;
  vec3 s=SUN(i).xyz; float a=acos(clamp(dot(d,s),-1.,1.))/r;
  float aa=fwidth(a)*1.2;
  float in1=1.-smoothstep(1.-aa,1.+aa,a);
  if(DISC(i).a>.5){
    // The moon as it is: its seas where they lie, which are the rabbit at its mortar, and the bright rays of Tycho.
    vec3 x=normalize(cross(s,vec3(0,1,0))), y=cross(x,s); vec2 p=vec2(dot(d,x),dot(d,y))/r;
    float z=sqrt(max(1.-dot(p,p),0.)), sea=0., cr=0.;
    if(in1>0.){
      vec2 q=mat2(.955,.296,-.296,.955)*p; vec2 w=q+(vec2(fbm(q*2.7+4.7),fbm(q*2.7+11.3))-.5)*.3+(vec2(vn(q*17.),vn(q*17.+9.))-.5)*.05; float n=fbm(q*8.+2.);
      // Where one lies near the next they run together.
      for(int k=0;k<14;k++){ vec4 a2=SEAS[k]; vec2 g=(w-a2.xy)/a2.zw; sea+=exp(-dot(g,g)*1.5); }
      sea=smoothstep(.16,.52,sea+(n-.5)*.5)*(.62+.38*smoothstep(.3,1.1,sea))*(.8+.4*n);
      vec2 t=q-vec2(-.1,-.69); float l=length(t), an=atan(t.x,t.y);
      cr=smoothstep(.055,.02,l)*.3+exp(-l*9.)*.14+smoothstep(.62,.99,vn(vec2(an*4.6,1.5))*.72+vn(vec2(an*12.,7.))*.38)*exp(-l*2.6)*smoothstep(.03,.1,l)*.34*(.3+n*1.3);
      for(int k=0;k<5;k++){ vec3 b2=SPOTS[k]; float e=length(q-b2.xy)/b2.z; cr+=(smoothstep(1.,.3,e)*.4+exp(-e*.9)*.2*(.4+n)); }
      cr+=(n-.5)*.34*(1.-sea);
    }
    // In spring it stands in the haze: soft, and its foot already lost in it.
    float dim=clamp((1.-DISC(i).a)*2.5,0.,1.); cr*=1.-dim*.85;
    vec3 m=DISC(i).rgb*(1.-sea*mix(.4,.28,dim)+cr*.5)*(.8+.2*z);
    c=mix(c,m,in1*(1.-dim*(.10+.62*smoothstep(.35,-1.,p.y))));
  } else c=mix(c,DISC(i).rgb,in1);
  c+=DISC(i).rgb*(exp(-max(a-1.,0.)*1.1)*.10+exp(-max(a-1.,0.)*.28)*.045)*(1.-in1);
  return in1;
}
float stars(vec3 d, float amt){
  if(amt<=0.||d.y<0.) return 0.; float s=0.;
  float az=atan(d.x,-d.z); if(abs(az)>1.5708) az=sign(az)*(3.14159265-abs(az));
  vec2 uv=vec2(az*cos(asin(min(d.y,1.))*.8),asin(min(d.y,1.)));
  for(int k=0;k<3;k++){ float f=26.+float(k)*31.; vec2 g=uv*f+float(k)*17.; vec2 id=floor(g); vec2 r=h22(id+float(k)*9.);
    if(r.x<.42){ vec2 q=fract(g)-(.2+.6*h22(id+5.)); float m=pow(r.y,5.)*1.6+.12; float tw=.65+.35*sin(uT*(1.5+r.y*4.)+r.x*40.); float px=fwidth(g.x); s+=m*tw*smoothstep(px*(1.3+m),0.,length(q))*(1.2-float(k)*.3); } }
  return s*amt*smoothstep(.03,.3,d.y);
}
void main(){
  vec3 d=normalize(vD); int i=0;
  // Inside the open doors it is already the next season.
  if(inGap(gl_FragCoord.xy)) i=${PAL_N};
  if(uIf.z>0.&&uIfC.y<0.&&d.y>0.&&ring(uIfC.xz-d.xz*uIfC.y/d.y)<0.) i=${PAL_N};
  // The sky turns after the land, from the horizon up.
  if(uIf.z>0.&&uIfC.y>=0.&&d.y+(vn(d.xz*5.)-.5)*.14<(uIf.z-40.)/300.*1.35-.06) i=${PAL_N};
  vec3 e=vec3(d.x,abs(d.y),d.z);
  vec2 uv=skyUV(e);
  vec3 c=i==0?textureLod(uSkyA,uv,0.).rgb:textureLod(uSkyB,uv,0.).rgb;
  float lum=dot(c,vec3(.3,.5,.2));
  c+=vec3(.86,.93,1.1)*stars(e,ZEN(i).a)*exp(-lum*7.)*(1.-uClip*(.62+.38*smoothstep(.15,.45,e.y))); // few of them in the water, where each is a streak, and straight down none
  // While towers stand, what shines behind them steps back: their windows are the brightest thing there is.
  vec3 was=c; disc(e,i,c); float by=max(dot(e,SUN(i).xyz),0.);
  c=was*(1.-uHush*.34*pow(by,9.))+(c-was)*(1.-uHush*.62);
  o=vec4(c,1.-uClip); // in the mirror one can tell by it where there is nothing but sky
}`;

// ---- Paper ----
export const PAPER_VERT = /* glsl */ `
in vec3 piv; in vec4 nor; in vec4 col; in vec4 aux;
uniform float uOff, uFront, uSpan, uWind, uStill; uniform vec4 uFree, uClear[4]; uniform vec4 uSight[2], uPeak, uWay; uniform float uOpen;
// Of what stands close before the glass: how far off its place it still is, how far it is raised, above which height it comes
// from overhead (what is at the sides comes from there, the rest from below), and how much it waves.
uniform vec4 uCome;
// Between the glass and the towers' windows. g: where the glass waits, its x, which way it looks, how far off they are.
bool inSight(vec4 g,float s,float x,float r){ float d=s-g.x; if(d<2.||d>g.w+20.) return false; float k=g.w/d; return abs((x-g.y-g.z*d)*k)<14.+r*k*(r>7.?1.5:1.); }
// On the line that is flown to a window, through it and out again. uWay: along, from and to; across, from and to.
bool onWay(float s,float x){ return s>uWay.x&&s<uWay.y&&x>uWay.z&&x<uWay.w; }
out vec3 vW; out vec3 vN; out vec4 vC; out vec4 vA; out vec3 vL; out float vK; out float vS;
void main(){
  vec3 p=position, q=piv; q.z+=uOff; float f=nor.w*127./32.; bool land=f>1.5&&f<2.5; bool still=f>2.5;
  float z=land?q.z+p.z:q.z; float s=-z;
  float r=h21(piv.xz*3.1+7.);
  float k0=uStill>.5?1.:clamp((uFront-s)/uSpan,0.,1.);
  float land0=k0*k0*(3.-2.*k0), away=uStill<.5?gone(s):0.;
  float t=clamp(((uFront-s)/uSpan-.25-r*.8)*1.1,0.,1.); if(still||uStill>.5) t=1.; else if(!land&&abs(s-uDoor)<5.5) t=0.;
  if(!land&&!still&&uStill<.5) for(int k=0;k<4;k++){ vec4 c=uClear[k]; if(c.w<=0.) continue; if((abs(piv.x)<.6&&s>c.x&&s<c.y)||(abs(piv.x)<14.4&&s>c.z-9.5&&s<c.z+14.)||(abs(piv.x)>9.&&abs(piv.x)<14.6&&abs(s-c.x-25.)<5.)||(abs(piv.x)>5.&&abs(piv.x)<9.4&&s>c.z&&s<c.z+62.)||(k<2&&fract(f)>.1&&inSight(uSight[k&1],s,piv.x+wayX(q.z),floor(fract(f)*8.+.5)*2.5))) t*=1.-c.w; }
  // Nothing stands where a mountain comes up. uPeak: where along the way, how far to the sides, how far along, how much.
  if(!land&&!still&&uStill<.5&&uPeak.w>0.){ vec2 d=vec2(piv.x,s-uPeak.x)/uPeak.yz; if(dot(d,d)<1.) t*=1.-uPeak.w; }
  if(!land&&!still&&uStill<.5&&uOpen>0.&&onWay(s,piv.x)) t*=1.-uOpen;
  if(!still) t*=1.-clamp(away*(1.3+r*.5)-r*.5,0.,1.);
  float b=t-1.; float e=1.+2.4*b*b*b+1.4*b*b;
  vec3 n=nor.xyz;
  if(land){ p.y*=mix(.05,1.,land0); if(away>0.) p.y=mix(p.y,-2.5,away*away);
    // And the bank there goes down into the river, so that it is water we come in over.
    if(uOpen>0.&&uStill<.5){ float x=q.x+p.x; p.y=mix(p.y,min(p.y,-1.5),uOpen*smoothstep(0.,2.5,x-uWay.z)*smoothstep(0.,2.5,uWay.w-x)*smoothstep(0.,8.,s-uWay.x)*smoothstep(0.,16.,uWay.y-s)); } }
  else {
    q.y*=still?1.:mix(.05,1.,land0)*(1.-away*away);
    if(t<1.){
      if(f<.5){ float a=(1.-e)*1.5; float c=cos(a),d=sin(a); p=vec3(p.x,p.y*c+p.z*d,-p.y*d+p.z*c)*smoothstep(0.,.12,t); }
      else { float a=(1.-e)*1.5; float c=cos(a),d=sin(a); p.xz=mat2(c,d,-d,c)*p.xz*mix(.2,1.,e); p.y*=e; p*=step(.001,t); }
    }
    p.xz+=vec2(sin(uT*1.1+piv.x*.4+position.x*.7+position.y*.5),cos(uT*.9+piv.z*.4+position.z*.7))*aux.z*uWind*.55;
  }
  vec3 w;
  if(uFree.w>.5) w=position+piv+uFree.xyz;
  else if(land){ w=q+p; float m=wayD(w.z); w.x+=wayX(w.z); n=normalize(vec3(n.x,n.y,n.z-m*n.x)); }
  else { float m=uFree.y>.5?uFree.z:wayD(q.z); float l=inversesqrt(1.+m*m); vec2 X=vec2(1.,-m)*l, Z=vec2(m,1.)*l;
    // What stands by a line of its own is turned to it whole, not thing by thing.
    if(uFree.y>.5){ w=vec3(wayX(uOff)+uFree.x,q.y+p.y+uCome.y,uOff)+vec3(X*piv.x+Z*piv.z,0.).xzy; w.y+=sin(uT*3.1-abs(position.x)*1.9+piv.y*3.)*aux.z*uCome.w;
      if(uCome.x>0.){ vec2 o=piv.y>uCome.z?vec2(0.,1.):abs(piv.x)>.8?vec2(sign(piv.x),0.):vec2(0.,-1.); w.xz+=X*o.x*uCome.x; w.y+=o.y*uCome.x; } }
    else w=vec3(q.x+wayX(q.z)+uFree.x,q.y+p.y,q.z);
    w.xz+=X*p.x+Z*p.z; n=vec3(X*n.x+Z*n.z,n.y).xzy; }
  if(uStill<.5&&uFree.w<.5&&uFree.y<.5&&!land&&!still) w=bowed(w);
  vW=w; vN=n; vC=col; vA=aux; vL=position+piv; vK=land?land0:t; vS=uFront-s;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
export const PAPER_FRAG = /* glsl */ `
in vec3 vW; in vec3 vN; in vec4 vC; in vec4 vA; in vec3 vL; in float vK; in float vS; out vec4 o;
uniform vec4 uFree, uDye; uniform sampler2D uPaper; uniform float uClip, uStill, uThin, uSide, uVeil, uHush, uRip, uMoonlit; uniform vec4 uStar, uStarC, uBurst, uBurstC; uniform vec3 uWave;
void main(){
  if(uClip>.5&&vW.y<-.02) discard;
  int i=side(vW);
  // What is painted far behind belongs to one side of the doors or the other.
  if(uSide>.5){ bool g=inGap(gl_FragCoord.xy); if(uSide<1.5){ if(g) discard; i=0; } else { if(!g) discard; i=${PAL_N}; } }
  vec3 v=uCam-vW; float dist=length(v); v/=dist;
  vec3 n=normalize(vN); bool leaf=vA.z>.02; if(!leaf&&dot(n,v)<0.) n=-n;
  vec3 base=vC.rgb*vC.rgb;
  if(i>0&&uIf.z>0.&&-vW.z<uDoor){ float g=dot(base,vec3(.3,.55,.15)); base=mix(base,uIfL.rgb*(.3+g*1.5),max(leaf?1.:0.,smoothstep(.15,.6,n.y)*uIfL.a)); }
  // The grain of the sheet, and the light caught on its folded edges.
  vec3 an=abs(n); vec2 g=an.y>.6?vL.xz:vec2(vL.x+vL.z,vL.y);
  float fib=texture(uPaper,g*.21).r; base*=.86+fib*.3;
  float ed;
  { vec2 q=vA.xy*255.; if(q.x<127.){ vec2 u=q/110.; vec2 fw=fwidth(u)+1e-5; vec2 a=min(u,1.-u)/fw; ed=min(a.x,a.y); }
    else { vec2 u=(q-145.)/110.; float w=1.-u.x-u.y; ed=min(min(u.x/(fwidth(u.x)+1e-5),u.y/(fwidth(u.y)+1e-5)),w/(fwidth(w)+1e-5)); } }
  float edge=(1.-smoothstep(.2,1.5,ed))*exp(-dist*.018);
  if(uRip>0.) edge*=.3; if(vC.a>.93) edge=0.;
  if(!leaf) base*=1.+edge*.42;
  // Not yet opened: a blank sheet in the dusk.
  float open=uFree.y>.5?1.:smoothstep(.2,.9,vK);
  float grey=dot(base,vec3(.3,.55,.15)); base=mix(vec3(.34,.37,.46)*(.35+grey*1.1),base,open);
  // Not yet dyed: all in white paper, but for what lies within the ring that spreads. uDye: its middle, how far it has come, whether there is any;
  // above 1 it is the feast at the end, where those with colours are lit and the white ones go back into the night.
  float raw=0., ring=0., feast=clamp(uDye.w-1.,0.,1.); vec3 own=base;
  if(uDye.w>.5){ float q=length(vW.xz-uDye.xy)+(fib-.5)*2.6+1.1*sin(vW.x*1.7+vW.y*2.1)*sin(vW.z*1.9-vW.y*1.3)-uDye.z; raw=smoothstep(-.35,.35,q); ring=uDye.z>0.?exp(-abs(q)*1.5):0.;
    base=mix(base,vec3(.80,.77,.76)*(.68+.34*sqrt(dot(base/(leaf?1.:1.+edge*.42),vec3(.3,.55,.15))))*(.9+.2*fib+edge*.08),raw); }
  float up=n.y*.5+.5;
  vec3 L=SUN(i).xyz; float nl=dot(n,L);
  float wrap=leaf?smoothstep(-.7,1.,nl):smoothstep(-.25,1.,nl);
  vec3 amb=mix(AGND(i).rgb,ASKY(i).rgb,up);
  vec3 c=base*(amb+KEY(i).rgb*wrap);
  // White paper is white by night too: it keeps what light there is.
  // And what has its colours is not to lose them again in the dark: it stands there as if by lamplight.
  if(uDye.w>.5) c=base*max(amb+KEY(i).rgb*wrap,mix(vec3(.98,.87,.88)*(.42+.58*wrap)*(.72+.28*up),vec3(.47,.51,.80)*(.5+.62*wrap)*(1.-.3*feast),raw))*(1.+.5*feast*(1.-raw));
  // Below 1 the white ones wait in the dark for their turn.
  c*=1.-raw*.66*(1.-smoothstep(.5,.96,uDye.w));
  // From below the lanterns along the way colour it, so that it is paper at night, not stone.
  c+=raw*base*vec3(1.,.52,.24)*AIR(i).y*.55*exp(-max(vW.y-.4,0.)*.42)*(1.15-.6*up)*(1.-feast);
  // The ring of lanterns round it lights its shore and what stands there from below.
  c+=feast*(1.-raw)*base*vec3(1.,.56,.24)*exp(-max(vW.y-.4,0.)*.3)*(1.3-.7*up);
  // Light through thin paper.
  if(leaf) c+=base*KEY(i).rgb*pow(max(dot(-v,L),0.),3.)*.9;
  float lamp=vA.w*vA.w*open, off=uStill<.5?1.-dark(-vW.z):1.; lamp*=off;
  c+=base*LAMP(i).rgb*lamp*3.4;
  c+=(own*2.1+vec3(.34,.2,.07))*ring*1.25;
  float em=vC.a*off*(1.-raw); float fl=uStill>.5?1.:.93+.07*sin(uT*7.+vL.x*3.)*sin(uT*4.3+vL.z);
  c+=vC.rgb*vC.rgb*em*em*AIR(i).y*fl*smoothstep(.6,1.,vK);
  // Fuji by night: the moon hangs behind it, but it is painted as if it came round the side, one flank silver, the other gone into the blue.
  if(uMoonlit>0.){ vec3 M=normalize(vec3(L.x>0.?.86:-.86,.5,.42)); float q=dot(n,M), s=smoothstep(-.12,.8,q), sn=smoothstep(.28,.3,em); vec3 cool=ASKY(i).rgb*.55+DEEP(i).rgb*.8, moon=KEY(i).rgb*1.05+ASKY(i).rgb*.35;
    c=mix(c,mix(vec3(.16,.19,.34),vec3(.92,.95,1.),sn)*(.92+.16*fib)*mix(cool,moon*mix(1.,1.25,sn),s*s*(3.-2.*s)*mix(.55,1.,sn)+.06),uMoonlit); }
  // On what hangs over the water plays the light that it throws back.
  if(uRip>0.&&n.y<-.2){ float q=sin(vW.x*1.5+uT*.9+2.2*sin(vW.z*1.3-uT*.7))*sin(vW.z*1.9-uT*.8+2.2*sin(vW.x*1.1+uT*.5)); float ca=1.-abs(q); ca*=ca; c+=(base*.55+.02)*LAMP(i).rgb*ca*uRip*smoothstep(-.2,-.75,n.y); }
  vec3 e=uStar.xyz-vW; float d2=dot(e,e); float sd=sqrt(d2);
  c+=base*uStarC.rgb*uStar.w/(1.+d2*.055)*(leaf?.75:.35+.65*max(dot(n,e/sd),0.));
  e=uBurst.xyz-vW; d2=dot(e,e); sd=sqrt(d2);
  c+=base*uBurstC.rgb*uBurst.w/(1.+d2*.008)*(leaf?.75:.3+.7*max(dot(n,e/sd),0.))*(1.-.8*raw);
  float fr=pow(max(1.-abs(dot(n,v)),0.),4.); 
  if(!leaf) c+=hazeOf(i,reflect(-v,n))*fr*KEY(i).a*(.35+.65*up)*.6;
  // The wave of light that opens the world runs along the ground.
  float wv=exp(-abs(vS-9.)*.14)*step(uStill,.5); c+=uWave*wv*(.25+base*2.2+edge*.9);
  float a=airOf(i,vW,dist*uThin*(1.-.3*raw));
  c=mix(c,hazeOf(i,-v),max(a,uVeil*uHush));
  o=vec4(c,blurry(dist));
}`;

// ---- Halos round the lamps ----
export const HALO_VERT = /* glsl */ `
in vec4 at; in vec4 tint; in vec3 of; uniform float uOff, uFront, uSpan; uniform vec3 uCam; uniform vec4 uClear[4]; out vec2 vQ; out vec3 vC; out vec3 vW; uniform vec4 uSight[2], uPeak, uWay; uniform float uOpen;
// Between the glass and the towers' windows. g: where the glass waits, its x, which way it looks, how far off they are.
bool inSight(vec4 g,float s,float x,float r){ float d=s-g.x; if(d<2.||d>g.w+20.) return false; float k=g.w/d; return abs((x-g.y-g.z*d)*k)<14.+r*k*(r>7.?1.5:1.); }
// On the line that is flown to a window, through it and out again. uWay: along, from and to; across, from and to.
bool onWay(float s,float x){ return s>uWay.x&&s<uWay.y&&x>uWay.z&&x<uWay.w; }
void main(){ vec3 q=at.xyz; q.z+=uOff; float s=-q.z; float m=wayD(q.z); q.x+=wayX(q.z);
  float on=smoothstep(uSpan*.9,uSpan*1.5,uFront-s);
  // It goes out with the thing it hangs on.
  float S=-(of.y+uOff), px=of.x;
  for(int k=0;k<4;k++){ vec4 c=uClear[k]; if(c.w<=0.) continue; if((abs(px)<.6&&S>c.x&&S<c.y)||(abs(px)<14.4&&S>c.z-9.5&&S<c.z+14.)||(abs(px)>9.&&abs(px)<14.6&&abs(S-c.x-25.)<5.)||(abs(px)>5.&&abs(px)<9.4&&S>c.z&&S<c.z+62.)||(k<2&&of.z>.5&&inSight(uSight[k&1],S,px+wayX(of.y+uOff),of.z*2.5))) on*=1.-c.w; }
  if(uPeak.w>0.){ vec2 d=vec2(px,S-uPeak.x)/uPeak.yz; if(dot(d,d)<1.) on*=1.-uPeak.w; } if(uOpen>0.&&onWay(S,px)) on*=1.-uOpen;
  on*=1.-dark(S); q=bowed(q);
  vQ=position.xy; vW=q;
  vC=tint.rgb*on*(.92+.08*sin(uT*6.+at.x*4.+at.z));
  vec4 v=viewMatrix*vec4(q,1.); float d=-v.z; float r=at.w*(1.+d*.006)*step(.01,on); v.xy+=position.xy*r; v.z+=.6; gl_Position=projectionMatrix*v; vC*=smoothstep(1.5,7.,d); }`;
export const HALO_FRAG = /* glsl */ `
in vec2 vQ; in vec3 vC; in vec3 vW; out vec4 o; uniform float uClip;
void main(){ if(uClip>.5&&vW.y<0.) discard; float r=length(vQ); if(r>1.) discard; float a=pow(max(1.-r,0.),2.6)*.5+pow(max(1.-r*3.2,0.),2.)*.7;
  int i=side(vW); float d=distance(vW,uCam); a*=1.-airOf(i,vW,d)*.75; o=vec4(vC*a*AIR(i).z,0.); }`;

// ---- Water ----
export const WATER_VERT = /* glsl */ `out vec3 vW; uniform vec3 uCam; void main(){ vec3 p=position; p.xz+=uCam.xz; p.y=0.; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const WATER_FRAG = /* glsl */ `
uniform float uZoom;
${SOUND}
in vec3 vW; out vec4 o; uniform sampler2D uMirror, uWaves; uniform vec4 uRip[10], uLift[3]; uniform vec4 uStar, uStarC, uBurst, uBurstC; uniform vec4 uWake; uniform float uRiver, uFlood;
// The river of heaven: threads of light drawn out along the way, and stars that lie at different depths below.
vec3 starry(int i,vec2 p,vec3 v,vec2 n,float dist,float k){
  vec2 q=vec2(p.x,p.y-uT*1.5)+n*1.6; float core=exp(-sq(p.x*.17+(vn(vec2(p.y*.035,3.))-.5)*1.1));
  float a=fbm(vec2(q.x*.42+vn(vec2(q.x*.2,q.y*.05))*2.4,q.y*.075)), b=fbm(vec2(q.x*1.15+a*2.8,q.y*.16+7.));
  vec3 lo=DEEP(i).rgb*.8, hi=k>.75?vec3(.10,.17,.62):vec3(.95,.42,.34), mi=k>.75?vec3(.44,.22,.72):vec3(1.,.62,.36), wh=k>.75?vec3(.95,.86,1.05):vec3(1.25,.98,.66);
  vec3 c=lo+hi*smoothstep(.28,.72,a)*(.34+.5*core); c+=mi*pow(smoothstep(.40,.86,b),2.)*(.25+1.1*core); c+=wh*pow(smoothstep(.50,.92,a*.45+b*.62),3.)*core*1.5;
  float st=0.; for(int l=0;l<3;l++){ float f=1.5+float(l)*1.25, dp=.5+float(l)*1.4; vec2 u=(q-v.xz/max(v.y,.16)*dp*.6)*f*vec2(1.,.62)+float(l)*17.; vec2 id=floor(u), r=h22(id); if(r.x>.42) continue; vec2 e=(fract(u)-(.25+.5*h22(id+3.)))/vec2(1.,.62); float m=(.03+.10*pow(r.y,5.))*(1.+dist*.03); float d=length(e); st+=(smoothstep(m,m*.2,d)+exp(-d*d/(m*m)*.35)*.18)*(.5+2.4*r.y*r.y)*(.55+.45*sin(uT*(1.+r.y*3.)+r.x*40.)); }
  return c+wh*st*(k>.75?1.:.45)*exp(-dist*.022); }
void main(){
  // When the doors open, the light of the country behind them runs over the water towards us, ripple by ripple.
  float run=uFlood>0.?uFlood+(vn(vW.xz*vec2(.16,.3)+3.)-.5)*min(uFlood,14.)+(vn(vW.xz*vec2(1.3,3.7))-.5)*min(uFlood,7.):0.;
  int i=-vW.z>uDoor-max(run,0.)?${PAL_N}:0; bool ran=i>0&&-vW.z<uDoor;
  // What might be, seen in the water: it spreads from where we are, and draws in again.
  float rim=0., rg=0.; if(uIf.z>0.&&i==0){ rg=ring(vW.xz); if(rg<0.) i=${PAL_N}; rim=exp(-sq(rg/(.35+uIf.z*.012)))*uIf.w; }
  vec3 v=uCam-vW; float dist=length(v); v/=dist;
  float w=wayX(vW.z);
  // Three sheets of ripples drifting over each other; far off they flatten into a mirror.
  vec2 p=vec2(vW.x-w*.0,vW.z);
  vec2 n=texture(uWaves,p*.031+vec2(uT*.006,uT*.012)).xy-.5;
  n+=(texture(uWaves,p*.083+vec2(-uT*.013,uT*.021)).xy-.5)*.8;
  n+=(texture(uWaves,p*.24+vec2(uT*.02,uT*.045)).xy-.5)*.55*exp(-dist*.02);
  n*=AIR(i).w;
  // Above the clouds it is not water that flows there but light, and quicker.
  float sky=AGND(i).a*uRiver, in1=i>0&&AGND(0).a<=0.?smoothstep(0.,16.,-vW.z-uDoor):1.; if(sky>0.) n+=(texture(uWaves,vec2((vW.x-w)*.11,vW.z*.027-uT*.05)).xy-.5)*.35*sky*exp(-dist*.012);
  float foam=0.;
  for(int k=0;k<10;k++){ vec4 r=uRip[k]; if(r.w<=0.) continue; vec2 d=vW.xz-r.xy; float l=length(d)+1e-3; float R=r.z*3.4; float q=(l-R)*2.2; float a=r.w*exp(-q*q*.35)*exp(-r.z*1.15); n+=d/l*sin(q*2.6)*a*.55; foam+=a*max(sin(q*2.6),0.)*.12; }
  // Under something held up in the air: rings run out from its foot, and the light that holds it lies on them.
  vec3 held=vec3(0.);
  for(int k=0;k<3;k++){ vec4 r=uLift[k]; if(r.w<=0.) continue; vec2 d=vW.xz-r.xy; float l=length(d)+1e-3,x=l/r.z; if(x>3.4) continue; float g=exp(-x*x*.42)*r.w, ph=l*(9./r.z)-uT*2.1, s=sin(ph); n+=d/l*s*g*smoothstep(0.,.25,x)*.2; float cr=pow(max(s,0.),7.); held+=vec3(1.,.70,.36)*g*(cr*.42*smoothstep(.12,.4,x)+.10*exp(-x*x*3.)); }
  // The line drawn on the water by something flying just over it.
  if(uWake.w>0.){ float bz=vW.z-uWake.y; if(bz>0.&&bz<34.){ float cx=uWake.x+(wayX(vW.z)-wayX(uWake.y)); float x=abs(vW.x-cx); float arm=.25+bz*.21; float g=exp(-sq((x-arm)*(2.6-bz*.05)))*exp(-bz*.085)*uWake.w; n.x+=sign(vW.x-cx)*g*sin(bz*2.4-x*3.)*.9; n.y+=g*.4; foam+=g*.14; } }
  if(uIf.w>0.&&uIf.z>0.&&rg<4.){ vec2 d=normalize(vW.xz-uIf.xy+1e-3); n+=d*uIf.w*sin(rg*1.5)*exp(min(rg,0.)*.16)*smoothstep(4.,0.,rg)*.34; }
  vec3 N=normalize(vec3(n.x,1.,n.y));
  float cosv=max(v.y,.02);
  float fres=mix(DEEP(i).a,1.,pow(max(1.-cosv,0.),3.2));
  vec2 uv=gl_FragCoord.xy/uRes; float sc=1./(1.+dist*.05);
  float steep=smoothstep(.3,.75,cosv); vec2 off=vec2(n.x*.10,n.y*.13)*(sc*.9+.10)*(1.-.6*steep); // looked down on, it is all but a mirror
  // Lights on water are drawn out towards you.
  vec3 m=vec3(0.); float st=(.012+.03*sc)*AIR(i).w*(1.-.8*steep), tw=0., bare=0.; // bare: how much of it is only sky
  for(int k=0;k<5;k++){ float t=float(k)-2.; float ww=exp(-t*t*.22); vec4 h=textureLod(uMirror,clamp(uv+off+vec2(n.x*.006*t,t*st*.55),vec2(.002),vec2(.998)),0.); m+=min(sound(h.rgb),vec3(14.))*ww; bare+=(1.-clamp(h.a,0.,1.))*ww; tw+=ww; }
  m/=tw; bare/=tw;
  if(ran) m=mix(m,hazeOf(i,vec3(-v.x,v.y,-v.z)),bare);
  vec3 deep=DEEP(i).rgb;
  vec3 L=SUN(i).xyz;
  // The moon doesn't lie on the water as a plate. Each ripple is a small mirror of its own, tilted towards us or away: whether it
  // shows the moon or the evening beside it goes by where that mirror looks. They are of one size on the screen, whatever their distance.
  if(SUN(i).a>0.&&bare>0.){
    float r=SUN(i).a, big=smoothstep(.05,.2,r), lo=asin(L.y), up=asin(clamp(v.y,-1.,1.)), ah=(atan(-v.x,v.z)-atan(L.x,-L.z))*cos(lo), near=length(vec2(ah,(up-lo)*mix(.26,.42,big)))/r;
    if(near<3.2){ float ld=log2(max(dist*uZoom*uZoom,3.)/3.), l0=floor(ld), lf=ld-l0, s=0.;
      for(int k=0;k<2;k++){ float l=l0+float(k), f=exp2(-l); vec2 q=p*vec2(3.2*f,20.*f*f*max(1.,uCam.y/9.))*mix(2.6,1.,big)*(uBend>0.?1.:3.4)+l*7.3; s+=(k==0?1.-lf:lf)*((vn(q+vec2(uT*.35,uT*1.6))-.5)+.7*(vn(q*vec2(2.3,2.9)+vec2(-uT*.6,uT*3.))-.5)); }
      s/=sqrt(lf*lf+(1.-lf)*(1.-lf));
      // Further from its place only the steepest still show it: strokes that get shorter and fewer.
      float e=length(vec2((ah+n.x*.12)*mix(.8,1.,big),max(abs(up-lo)-s*mix(.55,.66,big),0.)))/r;
      m=mix(m,mix(hazeOf(i,vec3(-v.x,v.y*.7+.1,-v.z))*mix(.8,.62,big),DISC(i).rgb*(.95+.5*s)*mix(.4,1.,uZoom),1.-smoothstep(.6,1.2,e)),bare*(1.-smoothstep(2.2,3.2,near))); } }
  if(sky>0.) deep=mix(DEEP(0).rgb,starry(i,vec2(vW.x-w,vW.z),v,n,dist,sky),in1);
  vec3 c=mix(deep*(.55+.45*N.y),m,sky>0.?fres*mix(.8,1.,sky>.75?0.:1.):fres);
  // Glitter where the light comes from.
  vec2 n3=n+(texture(uWaves,p*.71+vec2(-uT*.05,uT*.07)).xy-.5)*AIR(i).w*.8; vec3 H=normalize(L+v); vec3 N2=normalize(vec3(n3.x*1.5,1.,n3.y*1.5)); float sp=pow(max(dot(N2,H),0.),420.); c+=DISC(i).rgb*sp*.17*step(.001,SUN(i).a)*exp(-dist*.004)*smoothstep(4.,16.,dist);
  vec3 e=uStar.xyz-vW; float d2=dot(e,e); c+=uStarC.rgb*uStar.w*.055/(1.+d2*.16)*(1.+n.x*2.);
  e=uBurst.xyz-vW; d2=dot(e,e); c+=uBurstC.rgb*uBurst.w*.02/(1.+d2*.012)*max(0.,1.+(n.x+n.y)*3.);
  c+=foam*(ASKY(i).rgb*2.+DISC(i).rgb*.12+.02)+held; c+=rim*(vec3(1.,.93,.8)*.2+KEY(i).rgb*.15);
  // Its banks are cloud: mist lies over the shore.
  if(sky>0.){ float sd=abs(vW.x-w), f=vn(vec2(vW.x*.23+uT*.05,vW.z*.13))*3.2+vn(vec2(vW.x*.7,vW.z*.45-uT*.1))*1.1; float ed=sd+f-2.1; // under them it is dark, so that it is they that lie over the river, and not the river that lies on them
    c*=mix(1.,.42,smoothstep(4.6,8.2,ed)*in1); c=mix(c,(ASKY(i).rgb*.62+KEY(i).rgb*.20+GLOW(i).rgb*.15)*.55,smoothstep(7.4,10.4,ed)*.96*in1); }
  float a=airOf(i,vec3(vW.x,.0,vW.z),dist);
  c=mix(c,hazeOf(i,-v),a*.96);
  o=vec4(c,blurry(dist));
}`;

// ---- What drifts in the air: petals, fireflies, leaves, snow ----
export const DRIFT_VERT = /* glsl */ `
in vec4 seed; uniform vec3 uCam, uBox, uVel; uniform vec4 uKind; uniform float uSize; out vec2 vQ; out vec4 vC; out vec3 vW; out float vF;
void main(){
  vec3 b=uBox; vec3 p=seed.xyz*b+uVel*uT*(.6+seed.w*.8);
  p+=vec3(sin(uT*(.5+seed.w)+seed.x*30.),sin(uT*(.4+seed.y*.6)+seed.z*20.)*.4,cos(uT*(.6+seed.z)+seed.y*30.))*(uKind.x>.5&&uKind.x<1.5?2.2:1.1);
  vec3 c=uCam+vec3(0.,0.,-b.z*.42); p=mod(p-c+b*.5,b)-b*.5+c; vW=p;
  vec4 v=viewMatrix*vec4(p,1.); float d=-v.z; float sz=uSize*(.6+seed.w*.8); vQ=position.xy;
  float near=smoothstep(1.6,4.6,d);
  if(uKind.x<.5||(uKind.x>1.5&&uKind.x<2.5)){ // petals and leaves turn over as they fall
    float a=uT*(1.2+seed.x*2.)+seed.y*40.,e=uT*(.9+seed.z*1.6)+seed.x*40.; float ca=cos(a),sa=sin(a),ce=cos(e),se=sin(e);
    vec3 q=vec3(position.x*sz,position.y*sz*1.25,0.); q=vec3(q.x*ca,q.y,q.x*sa); q=vec3(q.x,q.y*ce-q.z*se,q.y*se+q.z*ce); v.xyz+=q; vF=abs(ce*ca)*.7+.3; vC=vec4(1.);
  } else { v.xy+=position.xy*sz; vF=1.; vC=vec4(uKind.x<1.5?smoothstep(.1,.9,sin(uT*(.8+seed.w*1.4)+seed.x*60.)):1.); }
  vC.a*=near*smoothstep(b.z*.9,b.z*.55,d)*step(.0,p.y); gl_Position=projectionMatrix*v; }`;
export const DRIFT_FRAG = /* glsl */ `
in vec2 vQ; in vec4 vC; in vec3 vW; in float vF; out vec4 o; uniform vec4 uKind; uniform vec3 uTint; uniform vec4 uStar, uStarC; uniform float uAmt;
void main(){
  int i=side(vW); vec2 q=vQ; float a; vec3 c; float add=0.;
  float d=distance(vW,uCam);
  vec3 e=uStar.xyz-vW; vec3 lt=ASKY(i).rgb*1.1+KEY(i).rgb*.6+LAMP(i).rgb*.10+uStarC.rgb*uStar.w/(1.+dot(e,e)*.06);
  if(uKind.x<.5){ // sakura: a notch at the tip
    float t=clamp(q.y*.5+.5,0.,1.), w=.7*pow(max(sin(3.1416*pow(t+.001,.62)),0.),.75), m=min(w-abs(q.x),.94-.34*max(1.-abs(q.x)*3.4,0.)-q.y); a=smoothstep(0.,max(fwidth(m)*1.4,.02),m);
    c=mix(uTint*vec3(1.,.72,.8),uTint,smoothstep(-.9,.1,q.y))*(.94+.06*cos(q.x*38.))*vF*lt; }
  else if(uKind.x<1.5){ float r=length(q); a=pow(max(1.-r,0.),2.2); c=uTint*(a*1.4+pow(max(1.-r*3.,0.),2.)*5.)*vC.r; add=1.; }
  else if(uKind.x<2.5){ // maple, five points
    float m=min(.035-abs(q.x),min(q.y+.95,.05-q.y)); // its stem, and five lobes that come to a point
    for(int k=-2;k<3;k++){ float f=float(k), g=f*.92, L=1.-abs(f)*abs(f)*.11; vec2 dr=vec2(sin(g),cos(g)); vec2 z=q+vec2(0.,.12); float u=clamp(dot(z,dr)/L,0.,1.); m=max(m,min(.56*L*sqrt(u)*(1.-u),dot(z,dr)+.02)-abs(z.x*dr.y-z.y*dr.x)); }
    a=smoothstep(0.,max(fwidth(m)*1.4,.02),m); c=uTint*(.8+.3*q.y)*vF*lt; }
  else { float r=length(q); a=smoothstep(1.,.1,r)*.85; c=uTint*lt; }
  a*=vC.a*uAmt; if(a<.01) discard; c=mix(c,hazeOf(i,normalize(vW-uCam)),airOf(i,vW,d)*(1.-add));
  o=vec4(c*a,a*(1.-add)); }`;

// ---- The lens ----
export const FULL = /* glsl */ `out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
export const DOWN = /* glsl */ `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uFirst; ${SOUND}
vec3 s(vec2 d){ vec3 c=sound(textureLod(uTex,vUv+d*uPx,0.).rgb); if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c=min(c,vec3(24.)); c*=smoothstep(.55,1.5,l)*.9+.1; c/=1.+l*.06; } return c; }
void main(){ vec3 c=s(vec2(0))*.25; c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125; c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; o=vec4(c,1.); }`;
export const UP = /* glsl */ `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uK;
void main(){ vec3 c=texture(uTex,vUv).rgb*4.; vec2 d=uPx; c+=(texture(uTex,vUv+vec2(-d.x,0)).rgb+texture(uTex,vUv+vec2(d.x,0)).rgb+texture(uTex,vUv+vec2(0,-d.y)).rgb+texture(uTex,vUv+vec2(0,d.y)).rgb)*2.; c+=texture(uTex,vUv+vec2(-d.x,-d.y)).rgb+texture(uTex,vUv+d).rgb+texture(uTex,vUv+vec2(d.x,-d.y)).rgb+texture(uTex,vUv+vec2(-d.x,d.y)).rgb; o=vec4(c/16.*uK,1.); }`;
export const RAYS = /* glsl */ `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec3 uAt; uniform float uAsp;
void main(){ vec2 d=(uAt.xy-vUv)*.72/32.; float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec2 p=vUv+d*j; vec3 c=vec3(0.); float w=1.; for(int k=0;k<32;k++){ vec2 g=(p-uAt.xy)*vec2(uAsp,1.); c+=texture(uTex,p).rgb*w*smoothstep(.13,.03,length(g)); w*=.9716; p+=d; } vec2 q=(vUv-uAt.xy)*vec2(uAsp,1.); o=vec4(c*.0281*uAt.z*exp(-dot(q,q)*1.6),1.); }`;
// What is out of focus, spread over a disc. Alpha says how much of a point is; what is sharp must not run into what is not.
export const SOFT = /* glsl */ `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; ${SOUND}
void main(){ vec4 s=vec4(0.); for(int k=0;k<26;k++){ float r=sqrt((float(k)+.5)/26.), a=float(k)*2.39996; vec4 t=texture(uTex,vUv+vec2(cos(a),sin(a))*r*uPx); vec3 c=min(sound(t.rgb),vec3(5.)); float w=(t.a*t.a+.0015)*(1.+max(c.r,max(c.g,c.b))*.8); s+=vec4(c*w,w); } o=vec4(s.rgb/s.a,1.); }`;
export const LENS = /* glsl */ `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uTex,uBloom,uRays,uSoftT; uniform float uSoft, uNight, uLit; uniform vec4 uGrade; uniform float uTime,uBoost,uFade,uDull; uniform vec3 uFadeC; uniform vec2 uCentre; uniform float uAsp; ${SOUND}
vec3 film(vec3 x){ x*=.62; vec3 a=x*(x*2.51+.03), b=x*(x*2.43+.59)+.14; return clamp(a/b,0.,1.); }
float hs(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float puff(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y); }
// Round heads of cloud, one before the other: how thick it is there, and how far from an edge.
float heads(vec2 p){ vec2 i=floor(p), f=p-i; float m=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(float(x),float(y)); float h=hs(i+g), r=.62+.36*h; vec2 q=g+vec2(h,fract(h*57.3))*.8+.1-f; float k=max(1.-dot(q,q)/(r*r),0.); m=m+k-m*k; } return m; }
void main(){
  vec2 uv=vUv; vec2 d=uv-uCentre; float r2=dot(d*vec2(uAsp,1.),d*vec2(uAsp,1.));
  vec3 c; float away=0.;
  if(uBoost>.01){ // speed smears the edges
    c=vec3(0.); float w=0.; float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float k=uBoost*min(r2*1.8,.5)*.12;
    for(int i=0;i<7;i++){ float t=(float(i)+j)/7.; vec2 q=uv-d*k*t; float ca=k*.12*(t-.5); c+=vec3(texture(uTex,q+d*ca).r,texture(uTex,q).g,texture(uTex,q-d*ca).b); w+=1.; } c/=w;
  } else { vec4 t=texture(uTex,uv); c=t.rgb; if(uSoft>0.){ away=smoothstep(.04,.7,t.a)*uNight; vec3 b=texture(uSoftT,uv).rgb; float g=dot(b,vec3(.3,.59,.11)); c=mix(c,mix(vec3(g),b,.84)*(.86-.26*max(0.,uSoft-1.)),smoothstep(.04,.7,t.a)*min(uSoft,1.));
    // Night behind the stage, and lamplight on it: the more lanterns burn, the warmer.
    c*=mix(vec3(1.),vec3(.17,.21,.42),away)*mix(vec3(1.),mix(vec3(.42,.48,.80),vec3(1.14,.98,.84),uLit),uNight);
    // The sun is a small pale thing then; the letters on the lantern before it are to be read.
    float hot=max(c.r,max(c.g,c.b))-.3; if(hot>0.) c*=mix(1.,1./(1.+3.*hot),away); } }
  c=sound(c);
  c+=texture(uBloom,uv).rgb*uGrade.z*(1.-.86*away); vec2 rp=1.25/vec2(textureSize(uRays,0)); c+=(texture(uRays,uv+rp*vec2(-1.,-.4)).rgb+texture(uRays,uv+rp*vec2(.4,-1.)).rgb+texture(uRays,uv+rp*vec2(1.,.4)).rgb+texture(uRays,uv+rp*vec2(-.4,1.)).rgb)*(.25-.24*uNight);
  c*=uGrade.x;
  c=film(c);
  float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l),c,uGrade.y*(1.-uDull*.75));
  c=mix(c,c*c*(3.-2.*c),.30);
  c*=1.-min(r2*.42,.42)*(1.+uDull*.6);
  if(uFade>.001){ // right through a cloud: it comes at us and passes
    vec2 p=d*vec2(uAsp,1.); float n=0.; for(int k=0;k<2;k++){ float t=fract(uTime*1.5+float(k)*.5); vec2 q=p*mix(7.5,2.,t)+float(k)*17.+floor(uTime*1.5+float(k)*.5)*5.3; q+=(vec2(puff(q*1.7),puff(q*1.7+9.))-.5)*.5; n+=(heads(q)*.62+heads(q*2.3+3.)*.26+puff(q*5.)*.12)*(1.-abs(2.*t-1.)); }
    // Thin at the edge it lets the light through, and is the brighter for it.
    float a=smoothstep(0.,1.,uFade*2.3-(1.-n)*1.3); c=mix(c,mix(uFadeC*vec3(.86,.80,.90),min(uFadeC*1.14+.05,1.),smoothstep(.1,.9,n)),a); c+=uFadeC*a*(1.-a)*.42; }
  c=pow(max(c,0.),vec3(1./2.2));
  float g=fract(52.9829189*fract(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(.06711056,.00583715))))-.5; c+=g*(1.3/255.)+g*.012*(1.-l);
  o=vec4(c,1.);
}`;

// ---- Falling water ----
export const FALL_VERT = /* glsl */ `
in vec3 at; in vec4 how; uniform float uOff, uFront, uSpan; out vec2 vQ; out vec3 vW; out vec3 vS;
void main(){ vec3 q=at; q.z+=uOff; float s=-q.z; float on=smoothstep(0.,uSpan*.8,uFront-s-6.)*(1.-gone(s));
  float H=how.x*on, u=position.x, v=position.y; vec2 f=vec2(sin(how.z),cos(how.z)), r=vec2(f.y,-f.x);
  // It leaves the lip level and leans out as it drops.
  float out1=1.3*(1.-pow(v,3.)); vec3 p=vec3(0.,v*H,0.); p.xz+=r*u*how.y*.5*(1.+.12*(1.-v))+f*(out1+position.z*.35+sin(u*9.+uT*3.+v*6.)*.05);
  float m=wayD(q.z), l=inversesqrt(1.+m*m); vec3 w=vec3(q.x+wayX(q.z),q.y*on+p.y,q.z); w.xz+=vec2(1.,-m)*l*p.x+vec2(m,1.)*l*p.z;
  vQ=vec2(u,v); vS=vec3(how.xyw); vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
export const FALL_FRAG = /* glsl */ `
in vec2 vQ; in vec3 vW; in vec3 vS; out vec4 o; uniform float uClip;
void main(){ if(uClip>.5&&vW.y<0.) discard; int i=side(vW); float H=vS.x, W=vS.y*.5, s0=fract(vS.z)*17.;
  // Threads of it: each hangs from the lip, is drawn out the longer the farther it has fallen, and has a pace of its own.
  float y=(1.-vQ.y)*H, t=uT, f=sqrt(max(y+.35,0.))*2.6;
  float x=vQ.x*W+(vn(vec2(vQ.x*1.6+s0,y*.16-t*.35))-.5)*.10*min(y,6.);
  float fw=fwidth(x), n=vn(vec2(x*2.6+s0,f*.42-t*1.5))*.44+vn(vec2(x*7.3+s0*3.,f*.62-t*2.3))*mix(.32,.16,smoothstep(.05,.16,fw))+vn(vec2(x*19.+s0*5.,f*.95-t*3.4))*.24*smoothstep(.06,.02,fw);
  n/=.44+mix(.32,.16,smoothstep(.05,.16,fw))+.24*smoothstep(.06,.02,fw);
  float white=smoothstep(.40,.74,n), foam=smoothstep(3.6,0.,H-y+vn(vec2(x*1.3,t*1.1))*1.6-.8);
  // Where stones stand in the lip it is parted, and closes again under them.
  float part=0.; if(vS.z>=1.) for(int k=0;k<3;k++){ float c=(k==0?-.52:k==1?.10:.62)*W, r=(k==1?.52:.40)*(1.-.55*smoothstep(0.,3.4,y)); part=max(part,smoothstep(r,r*.45,abs(x-c))*smoothstep(3.8,.8,y)); }
  float edge=abs(vQ.x)+(.5-vn(vec2(vQ.x*5.+s0,f*.8-t*1.6)))*.34;
  float a=smoothstep(1.02,.80,edge)*(.40+.60*smoothstep(.24,.52,n+.22*smoothstep(1.4,0.,y)))*smoothstep(0.,.04,y+.2)*(1.-.92*part);
  a=max(a,foam*smoothstep(1.,.45,abs(vQ.x))*.85);
  // Clear and dark at the lip, where it only bends; white where it breaks.
  vec3 lit=ASKY(i).rgb*1.35+KEY(i).rgb*.95+DISC(i).rgb*.02, low=mix(ASKY(i).rgb*.62,DEEP(i).rgb,.25);
  vec3 c=mix(low,lit*1.18,clamp(white*smoothstep(-.3,1.6,y)*.92+.5*foam+.30*part*smoothstep(1.2,.2,y),0.,1.));
  float d=distance(vW,uCam); c=mix(c,hazeOf(i,normalize(vW-uCam)),airOf(i,vW,d)); o=vec4(c*a,a); }`;
// Mist: a soft ball of it, uneven. What was thrown up never closes in on the glass.
export const MIST_VERT = /* glsl */ `
in vec4 at; in vec4 how; uniform float uOff, uFront, uSpan, uFreeM; out vec2 vQ; out vec4 vH; out vec3 vW; out float vF;
void main(){ vec3 q=at.xyz; q.z+=uOff; float s=-q.z; float on=uFreeM>.5?1.:smoothstep(uSpan,uSpan*1.6,uFront-s); if(uFreeM<.5) q.x+=wayX(q.z);
  float br=1.+.12*sin(uT*.8+how.y*20.); vQ=position.xy; vH=how; vW=q; vec4 v=viewMatrix*vec4(q,1.); float d=-v.z; vF=on*smoothstep(2.,14.,d); if(uFreeM>.5){ vF*=1.-smoothstep(.34,.8,at.w*1.25*projectionMatrix[0][0]/max(d,1.)); vW.y+=position.y*at.w*br*.85; } v.xy+=position.xy*at.w*br*vec2(1.25,.85); gl_Position=projectionMatrix*v; }`;
export const MIST_FRAG = /* glsl */ `
in vec2 vQ; in vec4 vH; in vec3 vW; in float vF; out vec4 o; uniform float uClip, uFreeM;
void main(){ if(uClip>.5&&vW.y<0.) discard; int i=side(vW); float r=length(vQ); if(r>1.) discard;
  float n=fbm(vQ*1.7+vec2(vH.y*30.,uT*.12+vH.y*10.)); float a=smoothstep(1.,.15,r+(n-.5)*.9)*vH.x*vF; if(uFreeM>.5) a*=smoothstep(0.,1.8,vW.y);
  vec3 c=ASKY(i).rgb*1.7+KEY(i).rgb*(.5+.4*vQ.y)+LOW(i).rgb*.35; c=mix(c,hazeOf(i,normalize(vW-uCam)),.35); o=vec4(c*a,a); }`;

// ---- The sea of clouds ----
export const CLOUD_ROW = 5.4;
export const CLOUD_VERT = /* glsl */ `
// Clouds as they are on a stage: row behind row of cut paper, each edge a run of rounds. position: along, 0 foot 1 knee 2 edge, row.
uniform vec3 uCam; uniform vec4 uHole, uClear[4], uEye[4], uSill[4]; uniform float uShut, uWool; out vec3 vW; out vec2 vE;
float rounds(float x,float w,float s){ float i=floor(x/w),y=0.; for(int k=-1;k<=1;k++){ float j=i+float(k),h=h11(j*1.73+s*13.1),r=w*(.60+.34*h11(j*3.1+s*7.7)),d=x-(j+.5+(h-.5)*.55)*w; y=max(y,r*r-d*d); } return sqrt(y); }
void main(){ float k=position.z, D=${CLOUD_ROW.toFixed(1)}; float row=floor(-uCam.z/D)-1.+k, m=1.;
  // Far off they stand in ever wider rows, out to where they meet the sky.
  if(k>27.5){ m=k<35.5?3.:9.; float r3=floor((row-k+27.)/3.)+1.; row=k<35.5?(r3+k-28.)*3.:(floor((r3+7.)*3./9.)+k-35.)*9.; }
  float dx=(.34+k*.075)*(k<27.5?1.:k<35.5?3.-54./k:9.-264./k); float x=(position.x+floor(uCam.x/dx))*dx; float z=-row*D;
  float s=h11(row*.731)*91.; float q=x-wayX(z)*.6+uT*(.5+.5*h11(row*2.3))*(h11(row*5.1)>.5?1.:-1.);
  float side=abs(x-wayX(z))+max(smoothstep(uShut,uShut+26.,-z),uWool)*22.; float swell=vn(vec2(q*.021,row*.21)); float big=h11(row*7.9+3.); float a=rounds(q,mix(4.6,10.5,big*big),s), b=rounds(q+3.,mix(1.9,3.2,big),s+40.);
  // A valley runs through them where we fly, so that nothing on the way stands in cloud.
  float top=mix(-2.6, -1.9+a*.44+b*.40+swell*2.1, smoothstep(4.6,9.4,side+(vn(vec2(q*.09,row*.31))-.5)*2.4))+smoothstep(12.,60.,side)*2.4;
  // Heaps of a middling size nearer by, standing alone.
  float hp=vn(vec2(q*.043+31.,row*.17+5.)); top+=smoothstep(13.,21.,side)*smoothstep(.56,.86,hp)*(2.4+rounds(q,8.,s+17.)*.62);
  // Far out to the sides they pile up into towers.
  float tw=vn(vec2(q*.012+7.,row*.045)); top+=smoothstep(26.,80.,side)*smoothstep(.48,.88,tw)*(17.+rounds(q,17.,s+9.)*1.1)*(uClear[3].x<-1e5?.4:1.); // on a page of its own they leave the mountain free
  // They bank up softly at both sides of a tower. The river before it stays open, and has the tower standing in it upside down.
  float shore=smoothstep(10.,14.,side);
  for(int n=0;n<4;n++){ vec4 c=uClear[n]; c.w*=shore; float ds=-z-c.z; float bank=(-1.05+rounds(q,5.2,s+3.)*.52+b*.30)*1.; top=mix(top,max(top,bank),c.w*smoothstep(-15.,-8.,ds)*smoothstep(9.,2.,ds)*smoothstep(24.,13.,side));
    // But never up to the lowest windows. What stands nearer than the tower is seen beside it.
    float lid=.35+a*.10+b*.08; top=mix(top,min(top,lid),c.w*smoothstep(-11.,-7.,ds)*smoothstep(3.,.5,ds)*smoothstep(18.,14.,side)); }
  // And no cloud crosses the line from the eye to the lowest of the windows, neither where they are read from nor a little before.
  for(int n=0;n<4;n++){ vec4 c=uSill[n]; if(c.w<=0.) continue; for(int j=0;j<2;j++){ vec3 E=uEye[n].xyz; float l=uEye[n].w, g=float(j)*.42*l; E.x+=(wayX(E.z+g)-wayX(E.z)); E.z+=g; float f=(E.z-z)/(l+g); if(f<.04) continue;
    float in1=smoothstep(-3.*f,-.4*f,x-mix(E.x,c.x,f))*smoothstep(3.*f,.4*f,x-mix(E.x,c.y,f))*smoothstep(c.w+.1,c.w,f); top=mix(top,min(top,mix(E.y,c.z,f)-.95*f+b*.24*f),in1*uClear[n].w); } }
  vec2 d=vec2(x,z)-uHole.xy; top+=uHole.w*exp(-dot(d,d)/(uHole.z*uHole.z));
  // Seen from high above each lies down towards the next, so that no gap shows between them, and its rounds are laid out
  // flat: bank behind bank, as clouds are drawn on a folding screen.
  float lean=max(smoothstep(11.,24.,uCam.y),step(uShut,1e8)*step(0.,uCam.y)), y=position.y; float W=mix(9.,16.,big), puffed=uWool*(max(rounds(q,W*(.7+.3*m),s+5.),W*.36)*.66+b*.22);
  top=mix(top,top*.55+puffed*.34,uWool); top=mix(top,-3.4,gone(-z)); vec3 p=vec3(x,y<.5?-9.5:y<1.5?mix(mix(-9.5,top,.5),min(top-.5,-.25),lean):top,z-y*.25-(y>1.5?puffed:0.)+(y<1.5?lean*mix(6.6,m*D*1.1,step(1.5,m)):0.)); vW=p; vE=vec2(mix(top-p.y,(y<1.5?6.6+puffed:0.)*.62,uWool),h11(row*3.3)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const CLOUD_FRAG = /* glsl */ `
in vec3 vW; in vec2 vE; out vec4 o; uniform sampler2D uPaper; uniform vec4 uStar, uStarC, uBurst, uBurstC; uniform float uClip, uWool;
void main(){ if((uSplit>.5&&uSplit<1.5&&-vW.z<uDoor)||(uSplit>1.5&&-vW.z>uDoor)||(uClip>.5&&vW.y<0.)) discard; int i=side(vW); vec3 v=uCam-vW; float dist=length(v); v/=dist; float e=max(vE.x,0.);
  vec3 L=SUN(i).xyz; float s=max(dot(-v,L),0.); float body=exp(-e*.46), rim=exp(-e*3.2);
  vec3 lit=ASKY(i).rgb*1.12+KEY(i).rgb*(.72+.30*L.y)+GLOW(i).rgb*.25, shade=mix(AGND(i).rgb*.5+ASKY(i).rgb*.30,DEEP(i).rgb,.35);
  vec3 c=mix(shade,lit,body*(.80+.20*vE.y)); c*=.90+.20*texture(uPaper,vW.xy*.11).r;
  // The light behind them comes through at the edge.
  c+=(KEY(i).rgb*.55+GLOW(i).rgb*.35)*rim*(.35+2.2*pow(s,5.)); c+=GLOW(i).rgb*pow(s,9.)*body*.7;
  // From above: white where the light lies on the rounds, cool in the folds between them.
  float over=uWool; if(over>0.){ float w=dot(lit,vec3(.33)); vec3 hi=mix(lit,vec3(w)*mix(vec3(1.),KEY(i).rgb/max(dot(KEY(i).rgb,vec3(.33)),.01),.35),.5)*1.12, lo=mix(ASKY(i).rgb,DEEP(i).rgb,.25)*.95+hi*.12;
    float m=vn(vW.xz*vec2(.045,.06)+vE.y*3.), f=smoothstep(4.6,0.,e+(m-.5)*1.6); c=mix(c,mix(lo,hi,f*f*(3.-2.*f)*(.72+.38*m))+KEY(i).rgb*rim*.22,over); }
  float ln=fwidth(e)+1e-4; float l1=1.-smoothstep(0.,1.4,abs(e-.55)/ln), l2=1.-smoothstep(0.,1.4,abs(e-1.05)/ln); c*=1.-(.13*l1+.08*l2)*exp(-dist*.02)*(1.-over);
  vec3 q=uStar.xyz-vW; float d2=dot(q,q); c+=uStarC.rgb*uStar.w*.07*body/(1.+d2*.06); q=uBurst.xyz-vW; d2=dot(q,q); c+=lit*uBurstC.rgb*uBurst.w*.11*body/(1.+d2*.004);
  float a=airOf(i,vec3(vW.x,0.,vW.z),dist); c=mix(c,hazeOf(i,-v),a); o=vec4(c,1.); }`;

// ---- The whale: folded out of the night itself ----
export const WHALE_VERT = /* glsl */ `
in vec4 nor; in vec4 aux; in vec4 col; uniform mat4 uPose; uniform vec3 uSwim; out vec3 vW; out vec3 vN; out vec3 vL; out vec4 vA; out vec4 vC;
void main(){ vec3 p=position; float z=p.z/34.; float k=z*z*(z>0.?1.:.18); float a=sin(uSwim.x-z*2.2)*uSwim.y;
  p.y+=a*k*13.; float sl=a*(z>0.?1.:.18)*z*.55; vec3 n=nor.xyz; n.yz=mat2(1.,-sl,sl,1.)*n.yz;
  // The fins beat slowly.
  if(aux.z>.02){ float f=sin(uSwim.x*.8+1.)*.32*uSwim.z; float x=abs(position.x)-4.; p.y+=x*f*.8; }
  vL=position; vA=aux; vC=col; vec4 w=uPose*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(uPose)*n); gl_Position=projectionMatrix*viewMatrix*w; }`;
export const WHALE_FRAG = /* glsl */ `
in vec3 vW; in vec3 vN; in vec3 vL; in vec4 vA; in vec4 vC; out vec4 o; uniform float uLit, uClip; uniform vec4 uBurst, uBurstC;
void main(){ int i=side(vW); vec3 v=uCam-vW; float dist=length(v); v/=dist; vec3 n=normalize(vN); if(dot(n,v)<0.) n=-n;
  // Looking into it is looking into space: the stars lie deeper than its skin.
  vec3 q=vL*.045-v*.55; vec2 p=vec2(q.z*1.1+q.x*.4,q.y*1.3-q.x*.3); float a=fbm(p*1.6+2.), b=fbm(p*3.4+a*2.6+uT*.01);
  vec3 g=mix(vec3(.010,.014,.07),vec3(.06,.10,.42),smoothstep(.3,.7,a)); g+=vec3(.75,.20,.62)*pow(smoothstep(.42,.85,b),2.)*.95; g+=vec3(.12,.62,.86)*pow(smoothstep(.5,.9,fbm(p*2.3+9.)),2.)*.9; g+=vec3(1.,.72,.42)*pow(smoothstep(.55,.9,a*b*2.1),3.)*1.3;
  float st=0.; for(int k=0;k<3;k++){ float f=9.+float(k)*11.; vec2 u=p*f+float(k)*7.; vec2 id=floor(u); vec2 r=h22(id); if(r.x<.55){ vec2 e=fract(u)-(.2+.6*h22(id+3.)); float m=pow(r.y,4.)*.13+.02; st+=smoothstep(m,0.,length(e))*(1.+3.*r.y*r.y)*(.6+.4*sin(uT*(1.+r.y*4.)+r.x*30.)); } }
  g+=vec3(.85,.92,1.2)*st*1.5;
  float belly=smoothstep(.1,.9,vC.r); vec3 pale=vec3(.62,.70,1.05)*(.20+.55*max(dot(n,SUN(i).xyz),0.)+.18*n.y); g=mix(g,pale+g*.35,belly*.62);
  float lt=max(dot(n,SUN(i).xyz),0.); g*=.75+lt*.6; g+=KEY(i).rgb*lt*.05;
  float ed; vec2 e=vA.xy*255.; if(e.x<127.){ vec2 u=e/110.; vec2 fw=fwidth(u)+1e-5; vec2 m=min(u,1.-u)/fw; ed=min(m.x,m.y);} else { vec2 u=(e-145.)/110.; float w=1.-u.x-u.y; ed=min(min(u.x/(fwidth(u.x)+1e-5),u.y/(fwidth(u.y)+1e-5)),w/(fwidth(w)+1e-5)); }
  float line=1.-smoothstep(.2,1.4,ed); g+=vec3(.40,.55,1.25)*line*(.10+uLit*.32)*exp(-dist*.006);
  float fr=pow(max(1.-abs(dot(n,v)),0.),3.); g+=vec3(.35,.5,1.25)*fr*(.8+uLit);
  g+=vC.a*vec3(3.,2.3,1.2)*(.4+uLit);
  vec3 r=uBurst.xyz-vW; float d2=dot(r,r); g+=uBurstC.rgb*uBurst.w*.02/(1.+d2*.002);
  float air=airOf(i,vW,dist*.55); o=vec4(mix(g,hazeOf(i,-v),air),1.); }`;

// ---- Paper cranes ----
// Each corner of the sheet knows where it is on the flat square, halfway folded, and on the bird.
export const CRANE_VERT = /* glsl */ `
in vec3 flat0; in vec3 mid; in vec4 edge; in vec4 iPos; in vec4 iRot; in vec4 iHow; in vec4 iTint; out vec3 vW; out vec3 vL; out vec2 vU; out vec4 vE; out vec4 vH; out vec4 vT;
mat3 rot(vec3 a){ float cy=cos(a.x),sy=sin(a.x),cx=cos(a.y),sx=sin(a.y),cz=cos(a.z),sz=sin(a.z);
  return mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy)*mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx)*mat3(cz,sz,0.,-sz,cz,0.,0.,0.,1.); }
void main(){
  vec3 b=position; float f=iRot.w, x=abs(b.x);
  // The wing bends as it beats: the tip is always a little late.
  float wing=smoothstep(.06,.2,x); float a=(sin(f)*.55+.14)*x+sin(f-1.1)*.25*x*x; vec3 w=vec3(sign(b.x)*(mix(x,x*cos(a),wing)),b.y+x*sin(a)*wing,b.z+.05*x*cos(f)); 
  w.y+=(1.-wing)*(-sin(f)*.05);
  float m=iHow.x; vec3 p=mix(mix(flat0,mid,m),mix(mid,w,m),m); float tq=.7854*(1.-smoothstep(0.,.7,m)); p.xz=vec2(p.x*cos(tq)-p.z*sin(tq),p.x*sin(tq)+p.z*cos(tq));
  vec3 q=rot(iRot.xyz)*p*iPos.w+iPos.xyz; vW=q; vL=p; vU=vec2(flat0.x-flat0.z,-flat0.x-flat0.z)*.5+.5; vE=edge; vH=iHow; vT=iTint; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`;
export const CRANE_FRAG = /* glsl */ `
in vec3 vW; in vec3 vL; in vec2 vU; in vec4 vE; in vec4 vH; in vec4 vT; out vec4 o; uniform sampler2D uSheets, uPaper; uniform float uClip, uCells, uMir;
void main(){ if(uClip>.5&&vW.y<0.) discard; int i=side(vW); vec3 v=uCam-vW; float dist=length(v); v/=dist;
  vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); bool face=gl_FrontFacing; if(uMir>.5) face=!face; if(dot(n,v)<0.) n=-n;
  float cell=vH.y; vec2 u=vec2(face||vH.x<.4?vU.x:1.-vU.x,vU.y); vec2 c0=vec2(mod(cell,uCells),floor(cell/uCells)); vec2 uv=(c0+clamp(u,.006,.994))/uCells;
  vec3 t=textureGrad(uSheets,uv,dFdx(vU)/uCells,dFdy(vU)/uCells).rgb; vec3 pat=t*t; vec3 pale=vec3(.93,.90,.84)*mix(vec3(1.),pat,.16);
  vec3 base=mix(face?pat:pale,face?pale:pat,step(.5,vH.w)); base=mix(pat,base,smoothstep(.28,.5,vH.x)); base*=.84+.32*texture(uPaper,vU*1.7).r;
  vec3 L=SUN(i).xyz; float nl=dot(n,L); vec3 amb=mix(AGND(i).rgb,ASKY(i).rgb,n.y*.5+.5);
  // Thin paper: what falls on the far side shines through.
  vec3 c=base*(amb*1.25+KEY(i).rgb*(smoothstep(-.2,1.,nl)+.55*smoothstep(.0,1.,-nl))+LAMP(i).rgb*.05);
  c+=base*vT.rgb*vH.z*(.55+.45*abs(dot(n,v)));
  vec2 fw=fwidth(vE.xy)+1e-5; vec2 g=vE.xy/fw; float w=1.-vE.x-vE.y; float ed=min(min(g.x,g.y),w/(fwidth(w)+1e-5)); ed+=vE.z*0.; float e=1.-smoothstep(.2,1.4,ed); c+=(base*.14+vT.rgb*.05*vH.z)*e*exp(-dist*.03)*min(vT.w,1.);
  float fr=pow(max(1.-abs(dot(n,v)),0.),3.); c+=hazeOf(i,reflect(-v,n))*fr*.35;
  // Against the first sun white paper is lost, so there it is seen from its shaded side.
  c*=mix(vec3(1.),vec3(.62,.42,.66),smoothstep(.8,1.05,KEY(i).r)*step(.001,uBend));
  float sg=step(1.5,vT.w); c=mix(c,(vec3(1.,.93,.80)*(.85+.5*abs(dot(n,v)))+pat*.2)*1.6,sg*.85); c=mix(c,hazeOf(i,-v),airOf(i,vW,dist)*(1.-sg)); o=vec4(c,blurry(dist)); }`;

// ---- Paper in pieces, light in drops ----
export const BITS_VERT = /* glsl */ `
in vec4 p0; in vec4 v0; in vec4 tint; in vec4 how; out vec2 vQ; out vec4 vC; out vec3 vW; flat out float vK; flat out float vR; out float vN1;
// how: born, life, size, kind (0 torn paper, or a feather where tint.w is over 4, 1 light, 2 drop of water, 3 star)
void main(){ float t=uT-how.x, l=t/how.y; vQ=position.xy; vK=how.w; vR=p0.w; vC=vec4(0.); vW=vec3(0.); vN1=1.; if(t<0.||l>=1.){ gl_Position=vec4(9.,9.,9.,1.); return; }
  float dr=how.w<.5?2.1:how.w<1.5?1.7:.1; float gv=how.w<.5?-1.7:how.w<1.5?-1.1:how.w<2.5?-9.8:0.; float e=(1.-exp(-dr*t))/dr;
  vec3 p=p0.xyz+v0.xyz*e+vec3(0.,gv,0.)*(how.w>1.5?.5*t*t:(t-e)/dr*1.6); if(how.w<.5) p+=vec3(sin(t*2.+p0.w*50.),0.,cos(t*1.7+p0.w*30.))*.35*min(t,1.); if(how.w<2.5&&how.w>1.5) p.y=max(p.y,-.2);
  vW=p; vec4 v=viewMatrix*vec4(p,1.); float s=how.z;
  if(how.w<.5){ float a=t*(3.+p0.w*9.)+p0.w*40.,b=t*(2.+v0.w*8.)+v0.w*40.; vec3 q=vec3(position.x*(.5+p0.w),position.y,0.)*s*smoothstep(1.,.75,l); q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),0.); q=vec3(q.x,q.y*cos(b),q.y*sin(b)); v.xyz+=q; vN1=.55+.45*abs(cos(b)); vC=vec4(tint.rgb,tint.w); if(-v.z<2.6){ gl_Position=vec4(9.,9.,9.,1.); return; } }
  else { float f=how.w>2.5?sin(l*3.1416):pow(max(1.-l,0.),1.4)*(.75+.25*sin(t*(20.+p0.w*30.))); vec2 q=position.xy*s*(how.w>1.5?1.:(.5+.5*(1.-l))); v.xy+=q; vC=vec4(tint.rgb*tint.w*f,0.); }
  gl_Position=projectionMatrix*v; }`;
export const BITS_FRAG = /* glsl */ `
in vec2 vQ; in vec4 vC; in vec3 vW; flat in float vK; flat in float vR; in float vN1; out vec4 o;
void main(){ int i=side(vW); float r=length(vQ);
  if(vK<.5&&vC.w>4.){ float y=vQ.y*.5+.5, w=.46*sqrt(max(y*(1.-y),0.))*2.*(.55+.6*y)*(.88+.12*step(.35,fract(y*13.-abs(vQ.x)*2.5))), x=abs(vQ.x); if(x>max(w,.045)) discard; vec3 c=mix(vC.rgb,vec3(1.,.72,.24),smoothstep(.35,1.,x/max(w,.05))*.7+.3*y); c=mix(vec3(1.,.9,.66),c,smoothstep(.03,.07,x)); c*=ASKY(i).rgb*1.1+KEY(i).rgb*.7+vec3(1.,.66,.34)*.35; o=vec4(mix(c*vN1,hazeOf(i,normalize(vW-uCam)),airOf(i,vW,distance(vW,uCam))),1.); return; }
  if(vK<.5){ // a scrap: straight cuts all round, one side torn; a few of them with ink on
    float a=vR*40., e=1.; for(int k=0;k<4;k++){ float t=a+float(k)*1.5708+(h11(a+float(k)*3.7)-.5)*1.1; e=min(e,.42+.36*h11(a*1.7+float(k))-dot(vQ,vec2(cos(t),sin(t)))-(k==0?.10*vn(vQ*7.+a):0.)); }
    if(e<0.) discard; float w=1.-smoothstep(0.,.10+fwidth(e),e); vec3 b=vC.rgb*vC.rgb*(h11(a+.3)<.2?.10:1.);
    vec3 c=b*(ASKY(i).rgb*1.2+KEY(i).rgb*.7+vec3(1.,.62,.30)*.55)*vN1+vC.rgb*w*vec3(.55,.36,.17)*vN1; o=vec4(mix(c,hazeOf(i,normalize(vW-uCam)),airOf(i,vW,distance(vW,uCam))),1.); return; }
  if(r>1.) discard; float a=pow(max(1.-r,0.),2.4)*.8+pow(max(1.-r*2.6,0.),2.)*2.2; if(vK>2.5){ vec2 q=abs(vQ); a=pow(max(1.-(q.x*q.y*30.+max(q.x,q.y)),0.),1.6)*1.6+pow(max(1.-r,0.),4.); } o=vec4(vC.rgb*a,0.); }`;

// ---- The ribbon of light behind the crane ----
export const TRAIL_VERT = /* glsl */ `in vec4 p; uniform vec4 uTint; out vec2 vQ; out float vA2; out vec3 vW; void main(){ vQ=position.xy; vA2=p.w; vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(p.xyz,1.); }`;
export const TRAIL_FRAG = /* glsl */ `in vec2 vQ; in float vA2; in vec3 vW; out vec4 o; uniform vec4 uTint; void main(){ float e=max(1.-abs(vQ.x),0.); float a=(pow(e,2.)*.5+pow(e,12.)*1.2)*vA2*smoothstep(1.2,5.,distance(vW,uCam)); o=vec4(uTint.rgb*uTint.w*a,0.); }`;

// ---- The towers ----
// A tower stands up storey after storey, like a lantern pulled open. piv: its axis, the storey's foot, the storey's number.
const STAND = /* glsl */ `
uniform vec4 uRack; uniform vec2 uTurn; uniform float uRise; uniform vec4 uFloor[14];
mat2 facing(){ return mat2(uTurn.x,-uTurn.y,uTurn.y,uTurn.x); }
vec3 stand(vec3 p, float ax, float az, float y0, int n, out float t){
  t=clamp(uRise*1.9-y0*.034,0.,1.); float b=t-1., e=max(1.+2.5*b*b*b+1.5*b*b,0.); float a=(1.-e)*1.1, c=cos(a), s=sin(a);
  p.xz=mat2(c,s,-s,c)*p.xz*mix(.25,1.,e)*step(.001,t); p.y*=e; float up=clamp(uRise*1.75,0.,1.); up=up*up*(3.-2.*up);
  vec4 f=uFloor[n]; p.x+=sin(uT*61.)*f.w*.16; p.z+=sin(uT*47.)*f.w*.1;
  vec3 l=vec3(ax+p.x,y0*up+p.y,az+p.z); l.xz=facing()*l.xz; l.y*=1.+uRack.w; return l+uRack.xyz; }
`;
export const TOWER_VERT = /* glsl */ `
in vec3 piv; in vec4 nor; in vec4 col; in vec4 aux; out vec3 vW; out vec3 vN; out vec4 vC; out vec4 vA; out vec3 vL; out float vK; out float vS;
// uAt: where its own tower stands this time, against where it was built; the number of its lowest storey; how far it has sunk.
uniform vec4 uAt;
${STAND}
void main(){ int k=int(piv.z*100.+.5+uAt.z); float t; vec3 w=stand(position,piv.x+uAt.x,uAt.y,piv.y,k,t); w.y-=uAt.w; vec3 n=nor.xyz; n.xz=facing()*n.xz/length(uTurn); vec4 f=uFloor[k];
  vW=w; vN=n; vC=vec4(col.rgb,col.a*mix(1.,sqrt(max(f.x,0.)),.6)); vA=vec4(aux.xyz,aux.w*sqrt(max(f.x,0.))); vL=position+piv; vK=t; vS=999.; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
// Its windows: paper with the light on behind it and one great kana.
export const DEEP = 38; // how far down a tower goes that sinks
export const WINDOW_VERT = /* glsl */ `
in vec4 iAt; in vec4 iSize; in vec4 iHow; out vec2 vQ; out vec2 vM; out vec3 vW; out vec4 vH; out float vT; flat out vec4 vF;
${STAND}
void main(){ int k=int(iSize.z+.5); vec3 p=vec3(position.xy*iSize.xy*(1.-.055*iHow.z),iAt.w); p.y+=iAt.z; vec3 w=stand(p,iAt.x,iSize.w,iAt.y,k,vT); w.y-=max(iHow.y-1.,0.)*float(${DEEP}); vQ=position.xy; vM=position.xy*iSize.xy; vW=w; vH=iHow; vF=vec4(uFloor[k].xyz,iSize.x); gl_Position=projectionMatrix*viewMatrix*vec4(iHow.y>.5?w:vec3(0.,-99.,0.),1.); }`;
export const WINDOW_FRAG = /* glsl */ `
in vec2 vQ; in vec2 vM; in vec3 vW; in vec4 vH; in float vT; flat in vec4 vF; out vec4 o; uniform sampler2D uSigns, uPaper; uniform float uClip, uDim;
void main(){ if((uClip>.5&&vW.y<0.)||vT<.02) discard; int i=side(vW); float d=distance(vW,uCam), br=vH.w;
  // The sheet with the kana on it is off at once, whole; what is left goes from there outwards.
  if(br>0.){ if(max(abs(vM.x),abs(vM.y)-.0)<1.36+.13*vn(vM*2.3)) discard; float a=atan(vM.y,vM.x), l=length(vM/vec2(vF.w,1.51)); float tear=.45+.45*vn(vec2(a*2.6+3.,2.))+.2*vn(vec2(a*9.,7.)); if(l<2.*smoothstep(0.,.5,br)*tear) discard; }
  float ci=floor(vH.x+.5); vec2 cell=vec2(mod(ci,4.),floor(ci/4.)); vec2 u=vM/3.02+.5; float inq=step(abs(vM.x),1.5); vec2 sign=texture(uSigns,(cell+clamp(u,.01,.99))/4.).rg*inq; float ink=sign.x;
  float fib=texture(uPaper,vM*.23+vH.x*.13).r, fib2=texture(uPaper,vM*.07+vH.x*.31).r;
  // A lamp stands inside, low in the middle.
  float lamp=exp(-dot(vM*vec2(.30,.42)+vec2(0.,.22),vM*vec2(.30,.42)+vec2(0.,.22))); float fl=.96+.04*sin(uT*5.+ci*2.)*sin(uT*3.1+ci);
  vec3 pap=mix(vec3(.80,.27,.06),vec3(1.,.66,.30),lamp)*(.34+.86*lamp)*(.74+.34*fib+.18*fib2)*fl;
  pap*=vF.x; pap=mix(pap,vec3(.85,.10,.05)*(.8+.6*lamp),vF.y); float pu=.5+.5*sin(uT*6.); pap=mix(pap,vec3(.20,1.05,.36)*(.7+.9*lamp)*(.95+.5*pu),vF.z);
  pap=mix(pap,vec3(2.3,1.95,1.35),vH.z*vH.z*.9);
  // The lattice to both sides of it, and the frame.
  vec2 g=vec2((abs(vM.x)-1.55)/.56,(vM.y+1.51)/.755), fw=fwidth(g)+1e-4; vec2 ln=abs(fract(g+.5)-.5)/fw; float w2=max(1.,.07/.56/fw.x*.5); float bar=step(1.5,abs(vM.x))*(1.-smoothstep(w2-.5,w2+.5,min(ln.x,ln.y*1.)));
  vec2 ed=vec2(vF.w,1.51)-abs(vM); float fr=1.-smoothstep(.10,.13,min(ed.x,ed.y)); float side=1.-smoothstep(.05,.09,abs(abs(vM.x)-1.55));
  vec3 wood=vec3(.05,.02,.02)+pap*.05; vec3 c=mix(pap,wood,max(bar*.72,max(fr,side))); c=mix(c,vec3(.006,.002,.004),ink); c=mix(c,vec3(.62,.012,.02),sign.y);
  c*=mix(1.,.42,uDim); c=mix(c,hazeOf(i,normalize(vW-uCam)),airOf(i,vW,d)*.35*(1.-ink*.8)); o=vec4(c,1.); }`;

// ---- The great doors between the seasons ----
// pan: where its middle is, which it is, how wide and high. Those in the middle slide; from 50 on it is the clouds of gold that
// stand on the beam, so that the wall doesn't end in a line; 99 is the beam.
export const DOOR_VERT = /* glsl */ `in vec4 pan; uniform vec4 uAtD; uniform vec2 uTurn; uniform float uOpen, uRise; out vec2 vP; out vec3 vW; flat out vec4 vI; out float vS2; out float vX;
void main(){ vec3 p=position; float side=pan.x<0.?-1.:1.; float idx=pan.y; float W=pan.z,H=pan.w, down=56.*(1.-uRise); float slide=idx<.5?uOpen:0.; float x=pan.x+p.x*W*.5+side*slide*W*.96; float z=(idx<.5?.35:0.)+p.z*.12; vec3 l=vec3(x,p.y*H-down,z); if(idx>98.) l=vec3(p.x*W*.5,p.y*H+33.2-down,p.z*.62+.1); else if(idx>49.) l=vec3(x,p.y*H+34.4-down,.1); vX=l.x;
  l.xz=mat2(uTurn.x,-uTurn.y,uTurn.y,uTurn.x)*l.xz; vec3 w=l+uAtD.xyz; vP=vec2(p.x*.5+.5,p.y); vI=vec4(side,idx,W,H); vS2=p.z; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
export const DOOR_FRAG = /* glsl */ `in vec2 vP; in vec3 vW; flat in vec4 vI; in float vS2; in float vX; out vec4 o; uniform sampler2D uArt, uPaper; uniform float uClip, uOpen; uniform vec3 uCamD;
float hs(float a){ return fract(sin(a*12.9898)*43758.5453); }
void main(){ if(uClip>.5&&vW.y<0.) discard; int i=0; vec3 v=uCam-vW; float dist=length(v); vec2 m=vec2(vP.x*vI.z,vP.y*vI.w); bool cloud=vI.y>49.&&vI.y<98.;
  float e=min(min(m.x,vI.z-m.x),min(m.y,vI.w-m.y)); vec3 c; float glow=0.,mist=0.;
  if(cloud){ // Long bands with round ends, one row over the other, fewer and shorter the higher they are.
    float d=m.y-1.2, rim=9., top=0.; for(int r=0;r<5;r++){ float R=float(r), cell=23.-R*1.5, q=vX/cell+R*.43+.2, id=floor(q)+R*17., h=hs(id+3.), k=hs(id*1.7+9.); if(h<.06+R*.15) continue; float f=(fract(q)-.5)*cell+(k-.5)*5., half_=(cell*.5-2.4)*(.45+.55*k), y=2.3+R*2.9; float s=length(vec2(max(abs(f)-half_,0.),m.y-y))-1.75; if(s<d){ d=s; top=clamp((m.y-y)/1.75*.5+.5,0.,1.); } }
    if(d>0.) discard; vec3 t=texture(uPaper,vec2(vX,m.y)*.02).rgb; c=mix(vec3(.62,.36,.10),vec3(.98,.74,.32),top)*(.7+.5*t.r); c=mix(c,vec3(1.,.86,.52),smoothstep(-.34,-.12,d)*.7); mist=smoothstep(3.,15.,m.y)*.85; }
  else if(vI.y>98.){ c=vec3(.035,.018,.022)*(1.+vP.y*1.4); c+=vec3(.9,.6,.2)*.22*(step(.78,vP.y)+step(vP.y,.1)); }
  else if(e<.9){ c=vec3(.035,.018,.022)*(1.+smoothstep(.9,.7,e)*smoothstep(.55,.7,e)*3.); c+=vec3(.9,.6,.2)*.25*smoothstep(.80,.84,e)*smoothstep(.9,.86,e); }
  else { vec2 a=vec2(((vI.x<0.?0.:1.)+vP.x)*.5,.08+vP.y*.66); if(vI.y>.5) a.x=vI.x<0.?.02+.3*vP.x:.68+.3*vP.x; vec3 t=texture(uArt,a).rgb; c=t*t*(.75+.5*texture(uPaper,m*.02).r); }
  vec3 lit=ASKY(i).rgb*1.2+KEY(i).rgb*.6+LAMP(i).rgb*.42*exp(-(cloud?30.:m.y)*.05); c*=lit*1.25;
  // Hand holds of gold.
  if(vI.y<.5){ vec2 h=vec2(vI.x<0.?vI.z-m.x:m.x,m.y)-vec2(3.2,9.); float r=length(h); if(r<1.) c=mix(vec3(.55,.36,.1)*lit*1.6,vec3(.05),smoothstep(.62,.5,r)); }
  float seam=(vI.x<0.?1.-vP.x:vP.x)*vI.z; if(vI.y<.5) c+=vec3(1.,.82,.5)*exp(-seam*1.4)*uOpen*2.*(1.-uOpen);
  c=mix(c,hazeOf(i,normalize(vW-uCam)),max(mist,airOf(i,vW,dist)*.8)); o=vec4(c,1.); }`;

// ---- Lights to catch: small folded stars ----
export const ORB_VERT = /* glsl */ `in vec4 at; out vec2 vQ; out float vK; out vec3 vW; void main(){ vQ=position.xy; vK=at.w; vW=at.xyz+vec3(0.,sin(uT*2.+at.z*.3)*.12,0.); vec4 v=viewMatrix*vec4(vW,1.); v.xy+=position.xy*.46*(.4+.6*at.w); gl_Position=projectionMatrix*v; }`;
export const ORB_FRAG = /* glsl */ `in vec2 vQ; in float vK; in vec3 vW; out vec4 o; void main(){ float r=length(vQ); if(r>1.||vK<=0.) discard; float in1=smoothstep(.36,.28,r); vec3 c=vec3(1.,.60,.20)*(in1*1.7+pow(max(1.-r,0.),3.)*.55)+vec3(1.,.9,.7)*smoothstep(.2,.05,length(vQ-vec2(-.08,.1)))*.7; float d=distance(vW,uCam); o=vec4(c*vK*smoothstep(1.5,5.,d)*exp(-d*.006),in1*vK*.9); }`;
