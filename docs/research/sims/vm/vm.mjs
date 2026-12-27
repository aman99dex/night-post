// spike: Lezer CST -> bytecode -> explicit-frame VM. Subset only.
import {parser} from "@lezer/python";
const kids=n=>{const r=[];for(let c=n.firstChild;c;c=c.nextSibling)if(c.name!=="Comment")r.push(c);return r};
function compile(src){
  const line=p=>{let l=1;for(let i=0;i<p;i++)if(src[i]=="\n")l++;return l};
  const T=n=>src.slice(n.from,n.to);
  const mk=()=>({code:[],lines:[],gen:false,params:[]});
  function fn(body,params){const F=mk();F.params=params;let ln=0;
    const e=(...a)=>{F.code.push(a);F.lines.push(ln);return F.code.length-1};
    const X=n=>{const k=kids(n);switch(n.name){
      case"Number":return e("K",+T(n));case"Boolean":return e("K",T(n)=="True");case"String":return e("K",T(n).slice(1,-1));
      case"VariableName":return e("L",T(n));case"ParenthesizedExpression":return X(k[1]);
      case"BinaryExpression":X(k[0]);X(k[2]);return e("B",T(k[1]));
      case"ArrayExpression":{const a=k.filter(c=>!"[],".includes(c.name));a.forEach(X);return e("LIST",a.length)}
      case"MemberExpression":X(k[0]);X(kids(k[1])[1]);return e("IDX");
      case"CallExpression":{X(k[0]);const a=kids(k[1]).filter(c=>!"(),".includes(c.name));a.forEach(X);return e("CALL",a.length)}
      default:throw SyntaxError(`line ${line(n.from)}: ${n.name} not supported`)}};
    const S=n=>{const k=kids(n);ln=line(n.from);switch(n.name){
      case"AssignStatement":X(k[2]);return k[0].name=="MemberExpression"?(X(kids(k[0])[0]),X(kids(kids(k[0])[1])[1]),e("SETIDX")):e("S",T(k[0]));
      case"UpdateStatement":X(k[0]);X(k[2]);e("B",T(k[1]).slice(0,-1));return e("S",T(k[0]));
      case"ExpressionStatement":X(k[0]);return e("POP");
      case"WhileStatement":{const a=F.code.length;X(k[1]);const j=e("JF",0);B(k[2]);ln=line(n.from);e("J",a);F.code[j][1]=F.code.length;return}
      case"IfStatement":{X(k[1]);const j=e("JF",0);B(k[2]);if(k[3]){const q=e("J",0);F.code[j][1]=F.code.length;B(k[4]);F.code[q][1]=F.code.length}else F.code[j][1]=F.code.length;return}
      case"ReturnStatement":k[1]?X(k[1]):e("K",null);return e("RET");
      case"YieldStatement":F.gen=true;X(k[1]);e("YIELD");return;
      case"PassStatement":return;
      case"FunctionDefinition":{const p=kids(k[2]).filter(c=>c.name=="VariableName").map(T);e("FN",fn(k[3],p));return e("S",T(k[1]))}
      default:throw SyntaxError(`line ${line(n.from)}: ${n.name} not supported`)}};
    const B=b=>kids(b).filter(c=>c.name!=":").forEach(S);
    B(body);e("K",null);e("RET");return F}
  const t=parser.parse(src);t.iterate({enter(n){if(n.type.isError)throw SyntaxError("line "+line(n.from))}});
  return fn(t.topNode,[])}
class VM{constructor(src,b={}){this.g=new Map(Object.entries(b));this.fr=[{F:compile(src),pc:0,st:[],v:null}];this.cost=0;this.done=false}
  get line(){const f=this.fr.at(-1);return f&&f.F.lines[f.pc]}
  run(budget){const end=this.cost+budget;let f=this.fr.at(-1);
    while(this.cost<end){if(!f){this.done=true;return}
      const i=f.F.code[f.pc++],s=f.st;this.cost++;
      switch(i[0]){case"K":s.push(i[1]);break;
        case"L":{let x=f.v?.get(i[1]);if(x===undefined)x=this.g.get(i[1]);if(x===undefined)throw Error("NameError "+i[1]);s.push(x);break}
        case"S":(f.v||this.g).set(i[1],s.pop());break;
        case"B":{const b=s.pop(),a=s.pop();let r;switch(i[1]){case"+":r=a+b;break;case"-":r=a-b;break;case"*":r=a*b;break;case"%":r=((a%b)+b)%b;break;case"//":r=Math.floor(a/b);break;case"<":r=a<b;break;case">":r=a>b;break;case"==":r=a===b;break;case"<=":r=a<=b;break;default:throw Error(i[1])}s.push(r);break}
        case"JF":if(!s.pop())f.pc=i[1];break;case"J":f.pc=i[1];break;case"POP":s.pop();break;
        case"LIST":s.push(s.splice(s.length-i[1]));break;
        case"IDX":{const b=s.pop();s.push(s.pop()[b]);break}
        case"SETIDX":{const k=s.pop(),o=s.pop();o[k]=s.pop();break}
        case"FN":s.push({F:i[1]});break;
        case"CALL":{const a=s.splice(s.length-i[1]),c=s.pop();
          if(typeof c=="function"){const r=c(this,...a);if(r!==VM.SW)s.push(r);f=this.fr.at(-1);break}
          const n={F:c.F,pc:0,st:[],v:new Map(c.F.params.map((p,j)=>[p,a[j]]))};
          if(c.F.gen)s.push({gen:n});else{this.fr.push(n);f=n;if(this.fr.length>1000)throw Error("RecursionError")}break}
        case"YIELD":case"RET":{const r=s.pop();this.fr.pop();f=this.fr.at(-1);if(f)f.st.push(r);break}}}
    }}
VM.SW=Symbol();
const builtins=out=>({print:(vm,...a)=>{out.push(a.join(" "));return null},len:(vm,a)=>a.length,next:(vm,g)=>{vm.fr.push(g.gen);return VM.SW},
  sorted:(vm,a)=>{vm.cost+=Math.ceil(a.length*Math.log2(a.length+1));return [...a].sort((x,y)=>x-y)}});
const SRC=`def fib(n):
    if n < 2:
        return n
    return fib(n-1) + fib(n-2)
def g():
    i = 0
    while True:
        yield i
        i += 1
it = g()
next(it)
next(it)
print(next(it), fib(15))
a = [3,1,2]
a[0] = 9
print(sorted(a)[2])
`;
const go=chunk=>{const o=[],v=new VM(SRC,builtins(o)),L=new Set();while(!v.done){v.run(chunk);L.add(v.line)}return JSON.stringify([o,v.cost])};
console.log("chunk 1 :",go(1));console.log("chunk 1e6:",go(1e6),"same:",go(1)===go(1e6),go(7)===go(1e6));
const inf=new VM("while True:\n    pass\n");inf.run(1e6);console.log("infinite loop stopped, done=",inf.done,"line",inf.line);
const W=`def work(n):\n    s = 0\n    i = 0\n    while i < n:\n        s += i*2\n        i += 1\n    return s\nwork(N)\n`;
for(const n of [200000,2000000]){const v=new VM(W,{N:n});const t=performance.now();while(!v.done)v.run(1e7);const ms=performance.now()-t;console.log("N",n,"ops",v.cost,"ms",ms.toFixed(1),"Mops/s",(v.cost/ms/1000).toFixed(1))}
