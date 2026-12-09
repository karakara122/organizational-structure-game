export const STYLE = `
:root{--bg:#f4f1ea;--card:#fff;--ink:#23262b;--sub:#6b7078;--line:#e2ddd2;--accent:#2f5fb3;--bad:#d64545;--warn:#e0a020;--good:#2e9e5b;
--sales:#e8913a;--make:#3b82c4;--check:#3aa66b}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;overflow-x:hidden;background:var(--bg);color:var(--ink);font-family:system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif;font-size:15px}
button{font:inherit;color:inherit;cursor:pointer}
#app{max-width:520px;margin:0 auto;padding-bottom:120px}
.hdr{position:sticky;top:0;z-index:20;background:rgba(244,241,234,.96);backdrop-filter:blur(6px);padding:8px 10px 6px;border-bottom:1px solid var(--line)}
.hrow{display:flex;align-items:center;gap:8px}
.wk{font-weight:800;font-size:17px;white-space:nowrap}
.wk small{font-weight:500;color:var(--sub);font-size:12px;margin-left:2px}
.hearts{font-size:15px;white-space:nowrap}.hearts small{color:var(--sub);font-size:11px}
.money{font-weight:800;white-space:nowrap;margin-left:auto}
.spd{display:flex;gap:4px}
.spd button{border:1px solid var(--line);background:#fff;border-radius:10px;width:38px;height:34px;font-size:15px;padding:0}
.spd button.on{background:var(--accent);color:#fff;border-color:var(--accent)}
.bar{height:5px;background:#e5e0d5;border-radius:3px;margin-top:6px;overflow:hidden}
.bar i{display:block;height:100%;background:var(--accent);transition:width .3s}
.news{font-size:12px;color:#8a5a00;margin-top:4px}
.flow{display:flex;align-items:stretch;gap:4px;padding:10px 10px 4px}
.fstep{flex:1;background:#fff;border:2px solid var(--line);border-radius:12px;padding:6px 6px 5px;text-align:center;position:relative;min-width:0}
.fstep.hot{border-color:var(--bad);animation:pulse 1.2s infinite}
@keyframes pulse{50%{box-shadow:0 0 0 4px rgba(214,69,69,.18)}}
.fstep .nm{font-weight:800;font-size:14px}
.fstep .q{font-size:12px;color:var(--sub)}
.fstep .dots{display:flex;flex-wrap:wrap;gap:2px;justify-content:center;min-height:10px;margin-top:3px}
.dot{width:8px;height:8px;border-radius:50%;background:var(--good)}
.dot.y{background:var(--warn)}.dot.r{background:var(--bad)}.dot.a{background:#8b6fd0}
.arrow{align-self:center;color:var(--sub);font-size:12px}
.tag{display:inline-block;font-size:11px;border-radius:6px;padding:0 5px;margin:1px;color:#fff;font-weight:700}
.hint{margin:6px 10px;background:#fff8e1;border:1px solid #f0dc9a;border-radius:10px;padding:8px 10px;font-size:13.5px;line-height:1.5}
.sel{margin:6px 10px;background:#e8f0ff;border:1px solid #b7cdf3;border-radius:10px;padding:8px 10px;font-size:13.5px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.sel b{font-weight:800}
.sel .btns{margin-left:auto;display:flex;gap:6px}
.btn{border:1px solid var(--line);background:#fff;border-radius:10px;padding:8px 12px;font-weight:700}
.btn.pri{background:var(--accent);border-color:var(--accent);color:#fff}
.btn.bad{color:var(--bad)}
.btn.sm{padding:5px 9px;font-size:13px}
.tree{padding:4px 10px}
.dept{background:var(--card);border:2px solid var(--line);border-radius:14px;margin:8px 0;padding:8px 9px;position:relative}
.dept{cursor:pointer}
.moveto{display:block;width:100%;margin:0 0 6px;border:none;border-radius:10px;background:var(--accent);color:#fff;font-weight:800;padding:9px;font-size:15px}
.dept.flash{animation:flash 1.2s ease-out 2}
@keyframes flash{0%{background:#dff3e6;border-color:var(--good)}100%{background:#fff}}
.av.moved{animation:mv .6s ease-in-out 4}
@keyframes mv{50%{transform:scale(1.25);box-shadow:0 0 0 4px rgba(46,158,91,.5)}}
.dept.target{border-color:var(--accent);border-style:dashed;background:#f3f7ff}
.dept.warn{border-color:#f0b4b4}
.kids{margin-left:14px;padding-left:8px;border-left:2px solid #d6d0c3}
.dh{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.dh .name{font-weight:800;font-size:15.5px;border:none;background:none;padding:0;text-decoration:underline dotted #aaa;text-underline-offset:3px}
.dh .meta{margin-left:auto;font-size:12px;color:var(--sub);white-space:nowrap}
.badge{font-size:11.5px;border-radius:7px;padding:1px 6px;font-weight:700}
.badge.bad{background:#fde2e2;color:#b02a2a}.badge.ok{background:#e1f4e8;color:#1f7a45}.badge.warn{background:#fff0cc;color:#8a5a00}
.people{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}
.av{position:relative;width:40px;height:40px;border-radius:50%;border:2px solid #fff;background:var(--c);color:#fff;font-weight:800;font-size:15px;box-shadow:0 1px 2px rgba(0,0,0,.25);padding:0}
.av .lv{position:absolute;right:-5px;bottom:-4px;background:#fff;color:var(--ink);border-radius:8px;font-size:10.5px;padding:0 3px;border:1px solid var(--line);font-weight:800}
.av .cr{position:absolute;left:-6px;top:-9px;font-size:15px}
.av.ramp{opacity:.55}
.av.on{outline:3px solid var(--ink);outline-offset:1px}
.av.boss{width:44px;height:44px}
.av.pres{background:#444}
.empty{font-size:12.5px;color:var(--bad);font-weight:700}
.legend{font-size:11.5px;color:var(--sub);padding:2px 12px 0;display:flex;gap:10px;flex-wrap:wrap}
.legend i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:3px;vertical-align:-1px}
.foot{display:flex;gap:8px;justify-content:center;padding:16px;flex-wrap:wrap}
.toasts{position:fixed;left:0;right:0;top:64px;z-index:40;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:4px}
.toast{background:rgba(35,38,43,.9);color:#fff;border-radius:18px;padding:5px 12px;font-size:13px;font-weight:700;animation:tin .25s ease-out, tout .4s ease-in 1.8s forwards}
.toast.late{background:rgba(214,69,69,.95)}.toast.good{background:rgba(46,158,91,.95)}
@keyframes tin{from{transform:translateY(-8px);opacity:0}}
@keyframes tout{to{opacity:0;transform:translateY(-6px)}}
.pop{position:fixed;z-index:30;pointer-events:none;font-weight:800;color:var(--good);animation:pop 1s ease-out forwards}
@keyframes pop{to{transform:translateY(-30px);opacity:0}}
.shade{position:fixed;inset:0;background:rgba(20,22,26,.45);z-index:50;display:flex;align-items:flex-end;justify-content:center}
.shade.center{align-items:center}
.sheet{background:#fff;width:100%;max-width:520px;border-radius:18px 18px 0 0;max-height:82vh;overflow:auto;padding:14px 14px 28px;animation:up .2s ease-out}
@keyframes up{from{transform:translateY(40px);opacity:.4}}
.sheet h2{margin:0 0 4px;font-size:19px}
.sheet h3{margin:16px 0 6px;font-size:14px;color:var(--sub)}
.sheet .x{float:right;position:sticky;top:0;border:none;background:#eee;border-radius:50%;width:32px;height:32px;font-size:16px}
.row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.seg{display:flex;border:1px solid var(--line);border-radius:10px;overflow:hidden}
.seg button{border:none;background:#fff;padding:7px 10px;font-size:13px;border-right:1px solid var(--line)}
.seg button:last-child{border-right:none}
.seg button.on{background:var(--accent);color:#fff;font-weight:700}
.note{font-size:12.5px;color:var(--sub);line-height:1.55;margin:4px 0}
.plist{display:flex;flex-direction:column;gap:6px}
.pitem{display:flex;align-items:center;gap:8px;border:1px solid var(--line);border-radius:10px;padding:6px 8px;background:#fff;text-align:left;width:100%}
.pitem.on{border-color:var(--accent);background:#eef3ff}
.pitem .sk{font-size:12px;color:var(--sub)}
.modal{background:#fff;width:calc(100% - 24px);max-width:480px;border-radius:18px;padding:18px 16px;max-height:90vh;overflow:auto;animation:up .25s ease-out}
.modal h2{margin:0 0 6px;font-size:21px}
.cards{display:flex;flex-direction:column;gap:10px;margin-top:12px}
.card{display:flex;gap:12px;align-items:center;text-align:left;border:2px solid var(--line);border-radius:14px;padding:12px;background:#fffdf8;width:100%}
.card:active{transform:scale(.98)}
.card .ic{font-size:30px;width:40px;text-align:center}
.card .t{font-weight:800;font-size:16px}
.card .d{font-size:13px;color:var(--sub);margin-top:2px;line-height:1.45}
.card .k{font-size:11px;font-weight:700;color:#fff;border-radius:6px;padding:0 5px;margin-left:4px;vertical-align:2px}
.k.hire{background:#3b82c4}.k.perk{background:#8b6fd0}.k.train{background:#3aa66b}.k.trust{background:#d64545}
.newsbox{background:#fff3d6;border-radius:10px;padding:8px 10px;font-size:13.5px;margin-top:6px}
.title{padding:40px 18px 20px;text-align:center}
.title h1{font-size:30px;margin:10px 0 4px}
.title .lead{color:var(--sub);margin:0 0 18px}
.how{text-align:left;background:#fff;border-radius:14px;padding:12px 14px;margin:14px 0;line-height:1.7;font-size:14px}
.how b{color:var(--accent)}
.big{font-size:18px;padding:13px 28px;border-radius:14px}
.stats{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:12px 0}
.stats div{background:#f6f4ef;border-radius:10px;padding:8px;text-align:center;font-size:12.5px;color:var(--sub)}
.stats b{display:block;font-size:19px;color:var(--ink)}
.rank{font-size:56px;font-weight:900;text-align:center;line-height:1;margin:6px 0}
.chart{width:100%;height:70px;display:block;margin-top:6px}
`;
