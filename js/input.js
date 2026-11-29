'use strict';
// Tastatur + gamepad samlet i én tilstand pr. frame.
STB.Input = class {
  constructor() {
    this.keys = new Set(); this.prev = {}; this.state = {}; this.lastDevice = 'keyboard';
    addEventListener('keydown', e => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code); this.lastDevice = 'keyboard';
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }
  pad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) if (p && p.connected) return p;
    return null;
  }
  poll() {
    const k = this.keys, p = this.pad(), s = {};
    const key = (...c) => c.some(x => k.has(x));
    const btn = i => !!(p && p.buttons[i] && p.buttons[i].pressed);
    const val = i => (p && p.buttons[i]) ? p.buttons[i].value : 0;
    let ax = 0, ay = 0;
    if (p) {
      ax = Math.abs(p.axes[0]) > .2 ? p.axes[0] : 0; ay = Math.abs(p.axes[1]) > .2 ? p.axes[1] : 0;
      if (btn(14)) ax = -1; if (btn(15)) ax = 1; if (btn(12)) ay = -1; if (btn(13)) ay = 1;
      if (ax || ay || p.buttons.some(b => b.pressed)) this.lastDevice = 'gamepad';
    }
    s.mx = STB.clamp((key('KeyD', 'ArrowRight') ? 1 : 0) - (key('KeyA', 'ArrowLeft') ? 1 : 0) + ax, -1, 1);
    s.my = STB.clamp((key('KeyS', 'ArrowDown') ? 1 : 0) - (key('KeyW', 'ArrowUp') ? 1 : 0) + ay, -1, 1);
    s.steer = s.mx;
    s.throttle = Math.max(key('KeyW', 'ArrowUp') ? 1 : 0, val(7), ay < -.3 ? -ay : 0);
    s.hop = key('Space') || btn(0);       // på cyklen: hop
    s.attackBike = btn(2);                  // på cyklen: slå (kun gamepad X)
    s.brake = Math.max(key('KeyS', 'ArrowDown') ? 1 : 0, val(6), ay > .3 ? ay : 0);
    s.sprint = key('ShiftLeft', 'ShiftRight') || btn(1);
    s.interact = key('KeyE', 'KeyF') || btn(3);
    s.attack = key('Space') || btn(2);
    s.weapon = key('KeyQ') || btn(4);
    s.pause = key('Escape', 'KeyP') || btn(9);
    s.map = key('KeyM', 'Tab') || btn(11);
    s.phone = btn(8);
    s.confirm = key('Enter', 'NumpadEnter') || btn(0);
    s.radio = key('KeyR') || btn(5);
    s.up = key('ArrowUp', 'KeyW') || btn(12) || ay < -.5; s.down = key('ArrowDown', 'KeyS') || btn(13) || ay > .5;
    for (const n of ['interact', 'attack', 'weapon', 'pause', 'map', 'confirm', 'radio', 'phone', 'hop', 'attackBike', 'up', 'down']) s[n + 'P'] = s[n] && !this.prev[n];
    this.prev = s; this.state = s;
    return s;
  }
};
