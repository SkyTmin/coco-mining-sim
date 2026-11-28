"""Assemble the three PNGs from disposable directories using the unchanged viewer."""
from argparse import ArgumentParser
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from sys import executable
import shutil
p=ArgumentParser()
p.add_argument('--repo',type=Path,required=True)
p.add_argument('--out',type=Path,required=True)
p.add_argument('--node',default='node')
p.add_argument('--attempts',default=6,type=int)
a=p.parse_args()
src=Path(__file__).resolve().parent
root=a.repo.resolve()
a.out.mkdir(parents=True,exist_ok=True)
with TemporaryDirectory(prefix='b25-boundary-') as temp:
    scratch=Path(temp)
    for program in ('named.mjs','controls.mjs'):
        with (scratch/(program+'.json')).open('w') as out:
            run([a.node,'--import','tsx',str(src/program),str(scratch)],cwd=root/'tools/creatures',stdout=out,check=True)
    done=set()
    for attempt in range(a.attempts):
        run([executable,str(src/'browser.py'),'--repo',str(root),'--out',str(scratch/'browser.json'),'--images',str(scratch),'--mode','dove'],check=True)
        sheets=scratch/str(attempt)
        run([executable,str(src/'sheets.py'),'--browser',str(scratch/'browser.json'),'--images',str(scratch),'--out',str(sheets)],check=True)
        for file in sheets.glob('*.png'):
            if file.name not in done:shutil.copyfile(file,a.out/file.name)
            done.add(file.name)
        if {'gallery.png','artifact.png','controls.png'}<=done:break
    else:raise SystemExit('Presentation skipped requested frames across all attempts; acquired '+str(sorted(done)))
