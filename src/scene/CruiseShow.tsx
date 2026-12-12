import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Pause, Play, Shuffle } from "lucide-react";
import type { Scene } from "../scenes";
import type { CharacterId } from "../characters";
import { choreograph } from "./choreography";
import { activities, nextActivity } from "./program";
import { StageArtwork } from "./StageArtwork";

export function CruiseShow({
  venue,
  cast,
  playing,
  paused,
  onPause,
}: {
  venue: Scene["id"];
  cast: CharacterId[];
  playing: boolean;
  paused: boolean;
  onPause: (pause: boolean) => void;
}) {
  const [cue, setCue] = useState(() => ({
    activity: nextActivity(venue),
    lead: 0,
  }));
  const { activity, lead } = cue;
  const stage = useRef<SVGSVGElement>(null);
  const tracks = useRef<Animation[]>([]);
  const advance = useCallback(() => {
    const draw = Math.random();
    setCue((current) => ({
      activity: nextActivity(venue, current.activity, draw),
      lead: (current.lead + 1) % cast.length,
    }));
  }, [cast.length, venue]);

  useLayoutEffect(() => {
    const svg = stage.current!;
    const rest = 8000 + Math.random() * 14000;
    let clock: Animation | undefined;
    let width = 0,
      height = 0;
    const clear = () => {
      if (clock) clock.onfinish = null;
      tracks.current.forEach((animation) => animation.cancel());
      tracks.current = [];
    };
    function layout() {
      if (width === svg.clientWidth && height === svg.clientHeight) return;
      width = svg.clientWidth;
      height = svg.clientHeight;
      const elapsed = Number(clock?.currentTime ?? 0);
      const paused = clock?.playState === "paused";
      clear();
      tracks.current = choreograph(svg, activity, lead);
      // The silent beat at the end lets the crew settle before the next act.
      const end = Math.max(
        ...tracks.current.map(
          (track) => track.effect!.getComputedTiming().endTime as number,
        ),
      );
      clock = svg.animate([{}, {}], end + rest);
      clock.onfinish = advance;
      tracks.current.push(clock);
      for (const track of tracks.current) {
        track.currentTime = elapsed;
        if (paused) track.pause();
      }
    }
    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(svg);
    return () => {
      observer.disconnect();
      clear();
    };
  }, [activity, lead, advance]);

  useLayoutEffect(() => {
    for (const track of tracks.current) {
      if (track.playState === "finished") continue;
      if (playing) track.play();
      else track.pause();
    }
  }, [playing, cue]);

  const toggle = paused ? "Play scene" : "Pause scene";
  return (
    <>
      <svg
        ref={stage}
        className="cruise-show"
        data-activity={activity}
        role="img"
        aria-label={activities[activity]}
      >
        <StageArtwork activity={activity} character={cast[lead]} />
      </svg>
      <div className="scene-controls">
        <button
          type="button"
          aria-label={toggle}
          title={toggle}
          onClick={() => onPause(!paused)}
        >
          {paused ? (
            <Play size={16} fill="currentColor" />
          ) : (
            <Pause size={16} fill="currentColor" />
          )}
        </button>
        <button
          type="button"
          aria-label="Next activity"
          title="Next activity"
          onClick={advance}
          disabled={paused}
        >
          <Shuffle size={17} />
        </button>
      </div>
    </>
  );
}
