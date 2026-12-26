cd /tmp/claude-0/s/470786727703/scratchpad/rr
cat a_head.html b_core.js b2_assets.js c_maps.js c2_liminal.js c3_props.js d_world.js d2_feats.js d3_v8.js d4_v10.js d5_killcam.js d6_cos.js d8_wounds.js d7_shop.js d7b_more.js e_render.js e2_render.js e3_art.js e4_blood.js e5_cine.js e14_fin.js e16_fin2.js e6_punch.js e7_gore.js e9_melee.js e8_touch.js e10_blood.js e11_tear.js e12_perf.js e13_polish.js e17_real.js e18_coin.js e19_shade.js f_game.js f2_more.js i_sandbox.js g_net.js g2_relay.js g3_rooms.js h_boot.js e15_load.js z_end.html > /home/user/ragdoll-rumble.html
python3 -c "
import re;s=open('/home/user/ragdoll-rumble.html').read();m=re.findall(r'<script>(.*?)</script>',s,re.S);open('/tmp/claude-0/s/470786727703/scratchpad/chk.js','w').write('\n'.join(m))"
node --check /tmp/claude-0/s/470786727703/scratchpad/chk.js && echo SYNTAX OK
