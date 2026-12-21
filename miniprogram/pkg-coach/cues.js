// Only foreground timer transitions produce cues. Never queue missed sounds.
function createCues() {
  const clips = {};
  function stop() {
    for (const clip of Object.values(clips)) {
      try { clip.stop(); } catch (e) { /* Audio can be unavailable during a call. */ }
    }
  }

  function play(name) {
    if (!wx.createInnerAudioContext) return;
    try {
      if (!clips[name]) {
        const clip = wx.createInnerAudioContext();
        clips[name] = clip;
        clip.volume = 0.65;
        clip.obeyMuteSwitch = true;
        clip.src = '/pkg-coach/sounds/' + name + '.mp3';
      }
      clips[name].play();
    } catch (e) {
      // Keep the timer and visual prompts available without audio.
    }
  }

  function destroy() {
    for (const clip of Object.values(clips)) {
      try { clip.destroy(); } catch (e) { /* Already released. */ }
    }
  }
  return { play, stop, destroy };
}

module.exports = { createCues };
