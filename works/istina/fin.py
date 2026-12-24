# fin.py имя "Название" "подпись" стена "куски" обложка_сек prev [wide|long] цвет : готовую картину в раму, на страницу и в запись
import sys,subprocess,json,re
n,name,sub,wall,parts,at,prev,shape,col=sys.argv[1:10]; R='/home/user/coco-mining-sim'; I=R+'/works/istina'
b=open(I+'/build.sh').read()
if f' {n})' not in b:
    b=re.sub(r'COMMON="([^"]*)"',lambda m:f'COMMON="{m[1]} {n}"',b); b=re.sub(rf'( {prev}\) at=[\d.]+;;)',lambda m:f'{m[1]} {n}) at={at};;',b); b=re.sub(rf'(  {prev}\) parts [^\n]*\n)',lambda m:f'{m[1]}  {n}) parts {n} {parts};;\n',b); open(I+'/build.sh','w').write(b)
assert f'  {n}) parts' in b and f' {n}) at=' in b
sh=lambda c,**k:subprocess.run(c,shell=True,check=True,cwd=I,capture_output=True,text=True,**k).stdout
page=json.loads(sh(f'./build.sh frames {n}').strip().splitlines()[-1])[n]['page']; print(page)
s=open(I+'/index.html').read()
if f' {n}:{{name' not in s:
    i=s.index(f' {prev}:{{name'); j=s.index('\n',i); s=s[:j+1]+f" {n}:{{name:'{name}',sub:'{sub}',art:{json.dumps(page).replace(' ','')},wall:'{wall}',t:0,tip:8{','+shape+':1' if shape!='-' else ''}}},\n"+s[j+1:]
    assert f' {prev} ogurets' in s; s=s.replace(f' {prev} ogurets',f' {prev} {n} ogurets'); open(I+'/index.html','w').write(s)
print(sh(f'./build.sh commons {n}')); print(sh(f'(./build.sh covers {n}; ./build.sh live {n}) & ./framed.sh {n} {col} out/show_{n}.mp4 & wait; ls -la a/{n}* live/{n}.html out/show_{n}.mp4'))
