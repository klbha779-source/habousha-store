#include "engine/saql.hpp"
using saql::V;
static constexpr double PI=3.14159265358979323846;

static double sp(double x,double p){return (x<0?-1:1)*pow(fabs(x),p);}
static V superellipsoid(double cx,double cy,double cz,double rx,double ry,double rz,
                        double u,double v,double power=.72){
  const double a=u*saql::tau, b=.036+v*(PI-.071);
  const double cb=sp(cos(b),power), sb=sp(sin(b),power);
  return V{cx+rx*sb*sp(cos(a),power),cy+ry*cb,cz+rz*sb*sp(sin(a),power)};
}
static V halfShell(double cx,double cy,double cz,double rx,double ry,double rz,
                   double u,double v,bool upper=false){
  const double a=u*saql::tau, t=.025+v*(PI*.5-.05);
  const double h=pow(cos(t),.55), q=pow(sin(t),.72);
  const double x=sp(cos(a),.72), z=sp(sin(a),.72);
  return V{cx+rx*h*x,cy+(upper?1:-1)*ry*q,cz+rz*h*z};
}
static void orb(saql::Scene& s,const char* id,unsigned color,double rough,double metal,
                V c,V r,int nu=44,int nv=26){
  s.patch(id,nu,nv,color,rough,metal,V{0,0,0},V{0,0,0},V{1,0,0},0,
    [=](double u,double v){return superellipsoid(c.x,c.y,c.z,r.x,r.y,r.z,u,v);});
}
static void tube(saql::Scene& s,const char* id,unsigned color,double rough,double metal,
                 V a,V b,double r0,double r1){
  V axis=(b-a).unit();
  V ref=fabs(axis.y)<.9?V{0,1,0}:V{1,0,0};
  V side=axis.cross(ref).unit(), other=axis.cross(side).unit();
  s.patch(id,44,12,color,rough,metal,V{0,0,0},V{0,0,0},V{1,0,0},0,
    [=](double u,double v){
      double ang=u*saql::tau, rr=r0*(1-v)+r1*v;
      V c=a*(1-v)+b*v;
      return c+side*(rr*cos(ang))+other*(rr*sin(ang));
    });
}

void product(saql::Scene& s){
  // A single refined wireless set: soft rounded charging case, deep wells,
  // two seated earbuds and a hinged lid. Color changes affect the outer shell.
  s.patch("case-shell",84,38,0xE8B9AB,.25,.035,V{0,0,0},V{0,0,0},V{1,0,0},0,
    [](double u,double v){return halfShell(0,-.16,0,.83,.37,.46,u,v,false);});
  // Polished lip around the open case, with a dark recessed inner basin.
  s.patch("case-lip",84,5,0xF5DED4,.22,.025,V{0,0,0},V{0,0,0},V{1,0,0},0,
    [](double u,double v){
      double a=u*saql::tau, k=1-v*.12;
      return V{.81*k*sp(cos(a),.72),-.155,.445*k*sp(sin(a),.72)};
    });
  s.patch("case-basin",72,24,0x695B70,.45,.06,V{0,0,0},V{0,0,0},V{1,0,0},0,
    [](double u,double v){return halfShell(0,-.152,0,.69,.245,.345,u,v,false);});
  orb(s,"well-left",0x302A3B,.5,.05,V{-.34,-.205,.02},V{.235,.045,.205});
  orb(s,"well-right",0x302A3B,.5,.05,V{.34,-.205,.02},V{.235,.045,.205});
  // Case front seam and a small illuminated charge indicator.
  s.patch("case-seam",80,3,0xB28C83,.34,.02,V{0,0,0},V{0,0,0},V{1,0,0},0,
    [](double u,double v){double a=u*saql::tau,k=.994+v*.012;
      return V{.827*k*sp(cos(a),.72),-.167+(v-.5)*.018,.458*k*sp(sin(a),.72)};});
  orb(s,"charge-light",0x48D9C4,.22,.03,V{0,-.414,.444},V{.052,.012,.009},28,12);
  // Open lid: both outer shell and inset lining share the true hinge transform.
  s.patch("case-lid",84,34,0xF4DCD1,.22,.025,V{0,-.13,-.39},V{0,0,0},V{1,0,0},-1.16,
    [](double u,double v){return halfShell(0,-.10,-.02,.82,.34,.43,u,v,true);});
  s.patch("lid-inner",72,22,0xBFB1C4,.48,.035,V{0,-.13,-.39},V{0,0,0},V{1,0,0},-1.16,
    [](double u,double v){return halfShell(0,-.102,-.018,.675,.245,.333,u,v,true);});
  tube(s,"hinge",0xB79D92,.32,.05,V{-.20,-.145,-.40},V{.20,-.145,-.40},.045,.045);

  // Stemmed earbuds with rounded housings, angled stems, silicone tips,
  // speaker rims and small microphones; enough landmarks to read as real hardware.
  for(int i=0;i<2;i++){
    const double sign=i?1:-1;
    const char* head=i?"bud-right-shell":"bud-left-shell";
    const char* stem=i?"bud-right-stem":"bud-left-stem";
    const char* tip=i?"bud-right-tip":"bud-left-tip";
    const char* rim=i?"bud-right-rim":"bud-left-rim";
    const char* mic=i?"bud-right-mic":"bud-left-mic";
    const double x=sign*.38;
    orb(s,head,0xFBF6EE,.19,.025,V{x,.43,.08},V{.185,.205,.165},56,32);
    tube(s,stem,0xF1E8DD,.24,.018,V{x-sign*.018,.30,.12},V{x+sign*.045,-.13,.19},.068,.048);
    orb(s,tip,0x8D8295,.4,.035,V{x+sign*.084,-.145,.185},V{.085,.068,.072},36,20);
    orb(s,rim,0xD5C7BA,.24,.04,V{x-sign*.09,.425,.214},V{.061,.052,.018},32,16);
    orb(s,mic,0x292636,.33,.015,V{x+sign*.07,.50,.224},V{.025,.016,.009},24,12);
  }
}
