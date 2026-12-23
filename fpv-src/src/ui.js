export const CSS = `
#fpvRoot{position:fixed;inset:0;z-index:100000;display:none;background:#0b0f16;color:#e8f1ff;font-family:"Segoe UI",Roboto,Arial,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none;overflow:hidden}
#fpvRoot *{box-sizing:border-box}
#fpvView,#fpvView canvas,#fpvOSD{position:absolute;inset:0;width:100%;height:100%;display:block}
#fpvOSD{pointer-events:none}
#fpvRoot:not(.flying) #fpvOSD{display:none}
#fpvRoot .fpvScr{position:absolute;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;padding:4vmin;overflow:auto}
#fpvRoot .fpvScr.on{display:flex}
#fpvRoot .fpvScr[data-s=fly]{pointer-events:none}
#fpvRoot .fpvScr:not([data-s=fly]):not([data-s=menu]):not([data-s=hangar]){background:radial-gradient(ellipse at 50% 30%,rgba(18,28,44,.88),rgba(5,8,12,.95))}
#fpvRoot .fpvScr[data-s=pause]{background:rgba(5,8,12,.72);backdrop-filter:blur(4px)}
#fpvRoot h1{font-size:min(11vw,84px);margin:0;letter-spacing:.04em;font-weight:900;font-style:italic;line-height:.95;text-align:center;background:linear-gradient(180deg,#fff,#9fdcff 55%,#3aa0ff);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 4px 0 #0a2540) drop-shadow(0 0 24px rgba(60,170,255,.45))}
#fpvRoot h1 small{display:block;font-size:.28em;letter-spacing:.5em;font-style:normal;color:#ff3355;-webkit-text-fill-color:#ff3355;margin-top:.4em}
#fpvRoot h2{margin:0 0 2vmin;font-size:min(6vw,34px);font-weight:900;font-style:italic;letter-spacing:.05em}
#fpvRoot .col{display:flex;flex-direction:column;gap:12px;width:min(92vw,420px);margin-top:3vmin}
#fpvRoot .menuBottom{position:absolute;bottom:0;left:0;right:0;display:flex;flex-direction:column;align-items:center;padding:3vmin;background:linear-gradient(transparent,rgba(5,8,12,.9) 30%)}
#fpvRoot .menuTop{position:absolute;top:5vmin;left:0;right:0;display:flex;justify-content:center}
#fpvRoot button{font:inherit;color:inherit;cursor:pointer;border:0}
#fpvRoot .b{background:linear-gradient(180deg,#1d2a3c,#131c29);border:2px solid #2b3d55;border-radius:12px;padding:14px 18px;font-weight:800;font-size:18px;letter-spacing:.06em;text-align:left;display:flex;align-items:center;gap:12px;transition:transform .08s,border-color .15s}
#fpvRoot .b:hover{border-color:#3aa0ff;transform:translateY(-1px)}
#fpvRoot .b:active{transform:scale(.98)}
#fpvRoot .b.p{background:linear-gradient(180deg,#ff4767,#d01d42);border-color:#ff8da1;color:#fff;font-size:22px}
#fpvRoot .b small{display:block;font-weight:500;font-size:12px;opacity:.7;letter-spacing:0}
#fpvRoot .b .ic{font-size:24px;width:30px;text-align:center}
#fpvRoot .row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
#fpvRoot .sm{padding:10px 14px;font-size:14px}
#fpvRoot .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;width:min(96vw,1100px)}
#fpvRoot .fpvMap{text-align:left;border-radius:14px;padding:16px;min-height:150px;background:linear-gradient(160deg,var(--a),var(--b));border:2px solid rgba(255,255,255,.25);position:relative;overflow:hidden;color:#fff;text-shadow:0 2px 3px rgba(0,0,0,.7)}
#fpvRoot .fpvMap:hover{border-color:#fff;transform:translateY(-2px)}
#fpvRoot .fpvMap .mname{font-weight:900;font-style:italic;font-size:22px}
#fpvRoot .fpvMap .mdesc{font-size:13px;margin-top:6px;opacity:.95;max-width:95%}
#fpvRoot .fpvMap .mbest{position:absolute;bottom:10px;right:12px;font:bold 12px monospace;background:rgba(0,0,0,.45);padding:3px 7px;border-radius:6px}
#fpvRoot .panel{background:rgba(14,21,32,.92);border:2px solid #24344a;border-radius:16px;padding:18px;width:min(96vw,640px)}
#fpvRoot .srow{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #1d2a3a;flex-wrap:wrap}
#fpvRoot .srow label{width:150px;font-weight:700;font-size:14px;opacity:.85}
#fpvRoot .srow input[type=range]{flex:1;min-width:120px;accent-color:#ff3355}
#fpvRoot .srow span{width:64px;text-align:right;font:bold 13px monospace}
#fpvRoot .seg{display:flex;gap:4px;flex-wrap:wrap}
#fpvRoot .seg button{background:#162131;border:1px solid #2b3d55;border-radius:8px;padding:7px 11px;font-weight:700;font-size:13px}
#fpvRoot .seg button.on{background:#ff3355;border-color:#ff8da1;color:#fff}
#fpvRoot input[type=text]{font:inherit;background:#0e1622;border:2px solid #2b3d55;color:#fff;border-radius:10px;padding:10px 12px;font-weight:700;font-size:16px;text-transform:uppercase;width:100%}
#fpvRoot select{font:inherit;background:#0e1622;border:2px solid #2b3d55;color:#fff;border-radius:10px;padding:10px;font-weight:700}
#fpvRoot .sw{width:34px;height:34px;border-radius:50%;border:3px solid rgba(255,255,255,.2)}
#fpvRoot .sw.on{border-color:#fff;box-shadow:0 0 0 3px #ff3355}
#fpvRoot .note{font-size:13px;opacity:.75;line-height:1.45}
#fpvRoot .note b{color:#9fdcff}
#fpvRoot kbd{background:#1d2a3c;border:1px solid #3a4f6a;border-bottom-width:3px;border-radius:5px;padding:1px 6px;font:bold 12px monospace}
#fpvLoading{position:absolute;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;background:#0b0f16;z-index:5;font-weight:900;letter-spacing:.2em;gap:10px}
#fpvLoading b{font-style:italic;font-size:28px;letter-spacing:.06em}
#fpvLoading i{width:180px;height:4px;background:#1d2a3c;border-radius:4px;overflow:hidden;position:relative}
#fpvLoading i:after{content:"";position:absolute;left:-40%;width:40%;height:100%;background:#ff3355;animation:fpvL 1s linear infinite}
@keyframes fpvL{to{left:100%}}
#fpvToast{position:absolute;left:50%;top:18%;transform:translateX(-50%);background:rgba(0,0,0,.65);padding:9px 16px;border-radius:10px;font-weight:800;font-size:15px;opacity:0;pointer-events:none;text-align:center;max-width:90vw;z-index:4}
#fpvToast.on{animation:fpvT 3.2s forwards}
@keyframes fpvT{0%{opacity:0;transform:translate(-50%,8px)}8%{opacity:1;transform:translate(-50%,0)}80%{opacity:1}100%{opacity:0}}
#fpvPlayers{position:absolute;right:10px;top:50%;transform:translateY(-50%);background:rgba(0,0,0,.45);border-radius:10px;padding:8px 10px;font:bold 12px monospace;min-width:170px;display:none;pointer-events:none}
#fpvPlayers .ph{opacity:.7;margin-bottom:4px}
#fpvPlayers div{display:flex;gap:6px;align-items:center;padding:2px 0}
#fpvPlayers i{width:9px;height:9px;border-radius:50%}
#fpvPlayers b{margin-left:auto;color:#7fffd4}
#fpvRoot:not(.flying) #fpvPlayers{display:none!important}
#fpvTouch{position:absolute;inset:0;display:none;pointer-events:none}
#fpvSwipe{position:absolute;inset:0;pointer-events:auto;touch-action:none;display:none}
#fpvRoot.lookmode #fpvSwipe{display:block}#fpvRoot.lookmode .fpvPad.L{display:none}
#fpvRoot .fpvPad{position:absolute;bottom:4vmin;width:min(40vmin,210px);height:min(40vmin,210px);pointer-events:none}
#fpvRoot .fpvPad.L{left:4vmin}#fpvRoot .fpvPad.R{right:4vmin}
#fpvRoot .fpvPad .pb{position:absolute;width:34%;height:34%;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;border-radius:14px;background:rgba(0,0,0,.42);border:2px solid rgba(255,255,255,.45);color:#fff;font-size:22px;font-weight:900;line-height:1;display:flex;flex-direction:column;align-items:center;justify-content:center}
#fpvRoot .fpvPad .pb small{font-size:9px;letter-spacing:.05em;opacity:.8;margin-top:2px}
#fpvRoot .fpvPad .pb.on{background:rgba(255,51,85,.65);border-color:#fff;transform:scale(.94)}
#fpvRoot .fpvPad .u{left:33%;top:0}#fpvRoot .fpvPad .d{left:33%;bottom:0}#fpvRoot .fpvPad .l{left:0;top:33%}#fpvRoot .fpvPad .r{right:0;top:33%}
#fpvRoot .tb.boost,#fpvRoot .tb.slow{display:none;left:4vmin;padding:18px 22px;font-size:15px;touch-action:none;user-select:none;-webkit-user-select:none}
#fpvRoot.lookmode .tb.boost,#fpvRoot.lookmode .tb.slow{display:block}
#fpvRoot .tb.boost{bottom:calc(4vmin + 70px);background:rgba(40,200,120,.45)}#fpvRoot .tb.slow{bottom:4vmin;background:rgba(255,80,80,.4)}
#fpvRoot .tb.on{filter:brightness(1.6);transform:scale(.96)}
#fpvRoot .tb{position:absolute;pointer-events:auto;background:rgba(0,0,0,.45);border:2px solid rgba(255,255,255,.35);border-radius:12px;padding:10px 12px;font-weight:900;font-size:13px;letter-spacing:.06em;color:#fff}
#fpvRoot .tb.arm{left:50%;transform:translateX(-50%);bottom:4vmin;padding:12px 22px;background:rgba(255,51,85,.55)}
#fpvRoot .tb.menu{left:12px;top:12px}#fpvRoot .tb.cam{right:12px;top:12px}#fpvRoot .tb.rst{right:12px;top:62px}
#fpvRoot .fly-top{position:absolute;left:12px;top:12px;display:flex;gap:8px;pointer-events:auto}
#fpvRoot .fpvScr[data-s=hangar]{justify-content:flex-end;align-items:flex-start;padding:2vmin}
#fpvRoot .hang{background:rgba(10,15,24,.9);border:2px solid #24344a;border-radius:16px;padding:14px;width:min(96vw,460px);max-height:94vh;overflow:auto}
#fpvRoot .types{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#fpvRoot .types button{background:#162131;border:2px solid #2b3d55;border-radius:10px;padding:8px;text-align:left;font-weight:900;font-size:14px}
#fpvRoot .types button small{display:block;font-weight:600;font-size:11px;opacity:.7}
#fpvRoot .types button.on{border-color:#ff3355;background:#2a1520}
#fpvRoot .stat{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;margin:5px 0}
#fpvRoot .stat span{width:92px;opacity:.8}#fpvRoot .stat i{flex:1;height:8px;background:#1d2a3a;border-radius:4px;overflow:hidden;display:block}
#fpvRoot .stat i b{display:block;height:100%;background:linear-gradient(90deg,#3aa0ff,#ff3355)}#fpvRoot .stat em{width:76px;text-align:right;font-style:normal;font-family:monospace}
#fpvRoot .skins{display:flex;flex-wrap:wrap;gap:6px}
#fpvRoot .skins button{width:62px;padding:4px 0 3px;border-radius:9px;border:2px solid #2b3d55;font-size:9px;font-weight:800;color:#fff;text-shadow:0 1px 2px #000}
#fpvRoot .skins button.on{border-color:#fff;box-shadow:0 0 0 2px #ff3355}
#fpvNet{position:absolute;left:50%;top:6px;transform:translateX(-50%);font:bold 11px monospace;opacity:.7;pointer-events:none}
`;

export const HTML = `
<div id="fpvView"></div>
<canvas id="fpvOSD"></canvas>
<div class="fpvScr" data-s="menu">
  <div class="menuTop"><h1>FPV DRONES<small>FREESTYLE · RACE · MULTIPLAYER</small></h1></div>
  <div class="menuBottom"><div class="col">
    <button class="b p" data-act="free"><span class="ic">✈</span><div>FREE FLY<small>19 huge maps, no rules</small></div></button>
    <button class="b" data-act="race"><span class="ic">⏱</span><div>RACE<small>Gate courses with lap timing and best laps</small></div></button>
    <button class="b" data-go="hangar"><span class="ic">🛠</span><div>HANGAR<small>Drone type, skin and camera view</small></div></button>
    <button class="b" data-go="multi"><span class="ic">🌐</span><div>MULTIPLAYER<small>Fly and race with friends online</small></div></button>
    <div class="row"><button class="b sm" style="flex:1" data-go="settings">⚙ SETTINGS</button><button class="b sm" style="flex:1" data-go="controls">🎮 CONTROLS</button></div>
    <button class="b sm" data-act="exit">◀ BACK TO GAMES</button>
  </div></div>
</div>
<div class="fpvScr" data-s="hangar">
  <div class="hang">
    <h2 style="margin-bottom:8px">HANGAR</h2>
    <div class="types" id="fpvTypes"></div>
    <div id="fpvTypeInfo" style="margin:10px 0"></div>
    <div style="font-weight:900;margin:8px 0 6px">SKIN</div><div class="skins" id="fpvSkins"></div>
    <div style="font-weight:900;margin:12px 0 6px">CAMERA</div><div class="seg" id="fpvCamSeg"></div>
    <div class="row" style="margin-top:14px"><button class="b sm" data-go="menu">◀ DONE</button></div>
  </div>
</div>
<div class="fpvScr" data-s="maps">
  <h2 id="fpvMapTitle">PICK A MAP</h2>
  <div class="grid" id="fpvMapGrid"></div>
  <div class="row" style="margin-top:16px"><button class="b sm" data-go="menu">◀ BACK</button></div>
</div>
<div class="fpvScr" data-s="multi">
  <h2>MULTIPLAYER</h2>
  <div class="panel">
    <div class="srow"><label>Pilot name</label><div style="flex:1"><input type="text" id="fpvName" maxlength="14"></div></div>
    <div class="srow"><label>Drone skin</label><div class="row" id="fpvColors"></div></div>
    <div class="srow"><label>Public lobby</label><select id="fpvLobby"><option value="1">PUBLIC 1</option><option value="2">PUBLIC 2</option><option value="3">PUBLIC 3</option><option value="4">PUBLIC 4</option></select><button class="b sm p" data-act="quick" style="font-size:15px">QUICK JOIN</button></div>
    <div class="srow"><label>Private room</label><button class="b sm" data-act="host">HOST NEW ROOM</button></div>
    <div class="srow"><label>Join with code</label><div style="flex:1"><input type="text" id="fpvCode" maxlength="8" placeholder="CODE"></div><button class="b sm" data-act="joincode">JOIN</button></div>
    <p class="note">If nobody is in the lobby you become the host and pick the map. Everyone in the room races the same gates, and best laps show on the leaderboard. Multiplayer uses a peer-to-peer connection.</p>
  </div>
  <div class="row" style="margin-top:14px"><button class="b sm" data-go="menu">◀ BACK</button><span id="fpvRoomCode" style="display:none"></span></div>
</div>
<div class="fpvScr" data-s="settings">
  <h2>SETTINGS</h2>
  <div class="panel" id="fpvSet"></div>
  <div class="row" style="margin-top:14px"><button class="b sm" data-act="settingsBack">◀ DONE</button></div>
</div>
<div class="fpvScr" data-s="controls">
  <h2>CONTROLS</h2>
  <div class="panel">
    <p class="note"><b>ARCADE:</b> <kbd>W</kbd>/<kbd>S</kbd> up/down · <kbd>↑↓←→</kbd> move · <kbd>A</kbd>/<kbd>D</kbd> turn. Let go and the drone stops and hovers. Touch: left buttons = up/down + turn, right buttons = move.</p>
    <p class="note"><b>LOOK-TO-FLY (default):</b> the drone always flies toward the <b>+</b> in the middle. Look around with the <b>mouse</b> (click the screen to lock it) or <kbd>↑↓←→</kbd> · <kbd>W</kbd> boost · <kbd>S</kbd> slow down · <kbd>A</kbd>/<kbd>D</kbd> slide. On a phone: <b>swipe anywhere</b> or hold the arrow buttons to look, hold BOOST / SLOW. Turn up <b>Look sensitivity</b> in Settings if turning feels slow. After a crash you respawn automatically.</p>
    <p class="note"><b>Everywhere:</b> <kbd>C</kbd> 1st / 3rd person · <kbd>R</kbd> reset · <kbd>M</kbd> switch controls · <kbd>ESC</kbd> pause.</p>
    <p class="note"><b>Gamepad / RC transmitter (Mode 2):</b> <kbd>B</kbd> reset · <kbd>Y</kbd> camera · <kbd>START</kbd> pause. Plug in your radio over USB in joystick mode, pick RC TRANSMITTER and calibrate.</p>
    <div class="srow"><label>Controller</label><div class="note" id="fpvPadInfo" style="flex:1"></div></div>
    <div class="srow"><label>Type</label><div class="seg" id="fpvPadType"></div></div>
    <div class="srow"><label>Mapping</label><div class="note" id="fpvMapInfo" style="flex:1"></div></div>
    <div class="srow"><button class="b sm p" data-act="cal" style="font-size:14px">CALIBRATE STICKS</button><div id="fpvCalMsg" style="font-weight:800"></div></div>
    <p class="note"><b>ACRO</b> is real FPV flying for experts (throttle + full manual attitude). Change controls in Settings or with <kbd>M</kbd>.</p>
  </div>
  <div class="row" style="margin-top:14px"><button class="b sm" data-go="menu">◀ BACK</button></div>
</div>
<div class="fpvScr" data-s="fly"></div>
<div class="fpvScr" data-s="pause">
  <h2>PAUSED</h2>
  <div class="col">
    <button class="b p" data-act="resume">▶ RESUME</button>
    <button class="b" data-act="reset">⟲ RESET DRONE</button>
    <button class="b" data-act="pmaps">🗺 CHANGE MAP</button>
    <button class="b" data-act="psettings">⚙ SETTINGS</button>
    <button class="b sm" data-act="quit">◀ EXIT TO FPV MENU</button>
  </div>
</div>
<div id="fpvTouch">
  <div id="fpvSwipe"></div>
  <button class="tb boost" data-hold="1">BOOST ▲</button>
  <button class="tb slow" data-hold="-1">SLOW ▼</button>
  <button class="tb menu" data-act="tmenu">☰</button>
  <button class="tb cam" data-act="tcam">CAM</button>
  <button class="tb rst" data-act="treset">RESET</button>
</div>
<div id="fpvPlayers"></div>
<div id="fpvNet"></div>
<div id="fpvToast"></div>
<div id="fpvLoading"><div>LOADING</div><b>MAP</b><i></i></div>
`;
