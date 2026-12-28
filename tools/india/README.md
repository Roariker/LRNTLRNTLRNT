Pictures for india.html. You only need these to change the pictures; the page itself does not use them.

- sketch.py: the pen drawings of the tree, the Taj, the Beatles and the hole (writes doodles.json, pasted into india.html).
- render_table.py: the table, tea cup, pen, wall and mirror frame. Run `python render_table.py cup 1 48` (needs `pip install bpy`).
- hand_rig.py, render_hand.py, pinch.json: the hand turning a page, 14 frames. The hand model is `generic-hand/right.glb` from the npm package @webxr-input-profiles/assets (MIT license, copyright Amazon).
- ticket.html, render_ticket.js: the train ticket on the table. Edit the words in ticket.html, run `node render_ticket.js`, then save ticket.png as img/india/ticket.webp. The two fonts named at the top of ticket.html go in a folder called f.
- pack.py: turns the renders into the .webp files in img/india/.

The paths at the top of the scripts point at the folder they were made in, so change them first. Lighting comes from the CC0 studio lights that ship with Blender.
