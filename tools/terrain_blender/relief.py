"""설봉·쌍봉·빙설 능선·톱날 능선·판암의 돌출과 침식. 제작용 수치만 다룬다."""
import numpy as np

def ramp(x, a, b):
    u = np.clip((x-a)/(b-a), 0, 1)
    return u*u*(3-2*u)

def relief(row, col, side=177, strength=.10):
    rng = np.random.default_rng(20261218+row*53+col*7)
    y,x = np.mgrid[-1:1:complex(side), -1:1:complex(side)]
    def noise(x,y,f):
        table=rng.normal(size=(128,128))
        u,v=x*f+60,y*f+60
        i,j=np.floor(u).astype(int),np.floor(v).astype(int)
        s,t=ramp(u-i,0,1),ramp(v-j,0,1)
        a,b=table[j%128,i%128],table[j%128,(i+1)%128]
        c,d=table[(j+1)%128,i%128],table[(j+1)%128,(i+1)%128]
        return (a+(b-a)*s)*(1-t)+(c+(d-c)*s)*t
    # 중심 봉우리에서 갈라지는 지맥을 잡고, 가로로 벌어진 갈래를 낮춘다.
    u=x+noise(x,y,2.1)*.047+noise(x,y,6.1)*.015
    v=y+noise(x,y,2.6)*.082+noise(x,y,6.5)*.027
    peaks=[[(0,1,.88),(-.40,.47,.53),(.38,.53,.52)],
           [(-.23,.94,.72),(.24,.89,.68),(.53,.46,.44)],
           [(-.34,.72,.60),(.02,.86,.71),(.33,.77,.62)],
           [(-.53,.52,.43),(-.21,.73,.64),(.17,1,.79),(.48,.54,.42)],
           [[(-.43,.58,.49),(-.18,.94,.63),(.28,.48,.57)],
            [(-.50,.38,.45),(.19,.78,.79),(.44,.56,.44)],
            [(-.34,.78,.58),(.31,.78,.62)],
            [(-.5,.45,.41),(-.27,.64,.46),(.12,.95,.69),(.51,.45,.45)],
            [(-.42,.68,.51),(.04,.69,.73),(.47,.52,.43)]][col]][row]
    h=np.zeros_like(x)
    for px,pz,r in peaks:
        dx=u-px-((col-2)*.086 if row in (0,3) else 0)-rng.uniform(-.105,.105)
        dy=v-rng.uniform(-.09,.22)
        a=np.arctan2(dy,dx)
        rib=.126*np.cos(a*rng.integers(4,8)+rng.random()*6)+.062*np.cos(11*a+dy*3)
        dist=np.hypot(dx+dy*rng.uniform(-.28,.28),dy*.88)
        h=np.maximum(h,pz*rng.uniform(.88,1.12)*(1.-dist/(r*(1+rib))))
    # 물길이 깊은 골을 내고 작은 갈래는 흙과 잔돌에 묻힌다.
    ridge=0
    for f,k in [(5,1),(10,.55),(20,.29),(40,.14),(80,.064)]:
        n=noise(u+.23*v,v*.56,f)
        ridge+=k*(.6-np.abs(n))
    grain=noise(u,v,66)
    # 같은 산줄기에서도 뾰족한 봉과 넓은 안부가 번갈아 나타난다.
    h=h**[1.32,.94,.91,1.17,.79][col]
    slit=u+(.37 if col%2 else -.29)*v+[.11,.02,.08,-.18,.28][col]
    h*=1.-(.27+.11*(col%2))*np.exp(-135*slit*slit)*ramp(-v,-.18,.49)
    h+=strength*ridge*ramp(h,0,.26)+grain*.006
    h*=1-ramp(x*x+.85*y*y,.54,.96)
    h=np.maximum(0,h)
    return x,y,h/h.max(),grain

