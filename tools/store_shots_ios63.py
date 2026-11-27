# Ảnh chụp màn hình cho CH Play (1080x1920) và App Store 6,7 inch (1290x2796)
import sys, subprocess, time
from playwright.sync_api import sync_playwright
www="/home/claude/gplx-app/www"; out="/tmp/ios63"
srv=subprocess.Popen([sys.executable,"-I","-m","http.server","8841","--bind","127.0.0.1","--directory",www],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
errs=[]
try:
  with sync_playwright() as p:
    br=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    for tag,vw,vh in (('ios63',402,874),):
      ctx=br.new_context(viewport={"width":vw,"height":vh}, device_scale_factor=3); pg=ctx.new_page(); pg.on("pageerror",lambda e:errs.append(str(e)))
      n=[0]
      def shot(name):
          n[0]+=1; pg.screenshot(path=f"{out}/{tag}-{n[0]}-{name}.png")
      pg.goto("http://127.0.0.1:8841/index.html");pg.wait_for_selector(".welcome"); pg.click('.welcome .hang-opt[data-id="B"]');pg.wait_for_selector(".home-header")
      # tạo chút tiến độ cho đẹp
      pg.evaluate("""() => { const ids=pool().map(q=>q.id); ids.slice(0,140).forEach((id,i)=>{ S.stat[id]={n:1,ok:i%9?1:0,last:Date.now()}; }); const d=new Date().toISOString().slice(0,10); S.days=S.days||{}; S.days[d]=22; save(); render(); }""")
      pg.wait_for_function("[...document.querySelectorAll('canvas')].some(c=>getComputedStyle(c).opacity==='1')",timeout=60000); pg.wait_for_timeout(1500); shot('trang-chinh')
      pg.evaluate("document.querySelector('#view').scrollTop=430"); pg.wait_for_timeout(300); shot('cac-muc')
      pg.evaluate("location.hash='hoc'"); pg.wait_for_timeout(300); pg.click('[data-act="chapter"][data-id="5"]'); pg.wait_for_timeout(500)
      c=pg.evaluate("qById(U.practice.ids[U.practice.i]).c"); pg.click(f'.answer[data-i="{c}"]'); pg.wait_for_timeout(400); shot('cau-hoi')
      pg.click('[data-act="back"]'); pg.evaluate("location.hash='thi-thu'"); pg.wait_for_timeout(300); pg.click('[data-act="exam-start"]'); pg.wait_for_timeout(200)
      pg.evaluate("() => { const ex=U.exam; ex.ids.forEach((id,i)=>{ if(i!==7) ex.ans[id]=qById(id).c; }); ex.end -= (12*60+47)*1000; }"); pg.click('[data-act="submit-ask"]'); pg.click('#scrim [data-act="submit"]'); pg.wait_for_timeout(400); shot('ket-qua')
      pg.evaluate("location.hash=''"); pg.wait_for_timeout(300)
      pg.click('.func-card[data-act="sim-open"]'); pg.wait_for_selector(".sim .ov .go", timeout=30000); pg.click('.ov .go'); pg.wait_for_timeout(1500)
      pg.evaluate("() => { const S=__sim; S.begin('auto'); }"); pg.wait_for_timeout(9000); shot('sa-hinh')
      print(tag,'done',n[0]); ctx.close()
    br.close()
finally: srv.terminate()
print('errs',errs)
