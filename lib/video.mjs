export function videoId(value) {
  try {
    const u = new URL(value);
    if (u.protocol !== "https:") return null;
    const id =
      u.hostname === "youtu.be"
        ? u.pathname.slice(1)
        : [
              "youtube.com",
              "www.youtube.com",
              "m.youtube.com",
              "music.youtube.com",
            ].includes(u.hostname)
          ? u.searchParams.get("v") ||
            u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1]
          : null;
    return /^[\w-]{11}$/.test(id || "") ? id : null;
  } catch {
    return null;
  }
}

export function positionAt(state,now){
if(!state)return 0
return state.seconds+(state.playing?Math.max(0,now-state.at)*state.rate/1000:0)
}
export function playbackUpdate(world,who,d,now){
if(!world.seats[who]||!d.video||videoId(world.song)!==d.video||
typeof d.playing!=="boolean"||!Number.isFinite(d.seconds)||d.seconds<0||d.seconds>604800||
!Number.isFinite(d.rate)||d.rate<.25||d.rate>4)return null
return {video:d.video,playing:d.playing,seconds:d.seconds,rate:d.rate,who,
seq:(world.playback?.seq||0)+1,
at:Number.isFinite(d.at)?Math.max(now-1500,Math.min(now,d.at)):now}
}
