"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

import type {
  GameControls,
  GameKey,
  GamePhase,
} from "@/components/game-contract";
import type { GameEntry, TouchButton } from "@/components/game-registry";

// On screen buttons for touch devices. CSS decides whether they show, with
// `pointer: coarse`. They know no game: the registry says which buttons to draw.

/** ms a `repeat` button is held before it repeats, and between repetitions */
const REPEAT_DELAY = 170;
const REPEAT_INTERVAL = 50;

/** Spoken name of the buttons whose label is only an arrow */
const ARROW_NAMES: Partial<Record<GameKey, string>> = {
  ArrowLeft: "Izquierda",
  ArrowRight: "Derecha",
  ArrowUp: "Arriba",
  ArrowDown: "Abajo",
};

/** A button under a finger */
type Held = { pointerId: number; timer?: number };

type Props = {
  touch: GameEntry["touch"];
  controlsRef: React.RefObject<GameControls | null>;
  phase: GamePhase;
  /** The game over modal is open */
  over: boolean;
};

export function TouchControls({ touch, controlsRef, phase, over }: Props) {
  const heldRef = useRef(new Map<GameKey, Held>());

  const release = useCallback(
    (key: GameKey) => {
      const held = heldRef.current.get(key);
      if (!held) return;
      // Also clears the interval: both kinds of timer share their ids
      window.clearTimeout(held.timer);
      heldRef.current.delete(key);
      controlsRef.current?.release(key);
    },
    [controlsRef],
  );

  const releaseAll = useCallback(() => {
    for (const key of [...heldRef.current.keys()]) release(key);
  }, [release]);

  // Hiding the route or unmounting leaves nothing held
  useLayoutEffect(() => releaseAll, [releaseAll]);

  // An inert button may never get its pointerup
  useEffect(() => {
    if (over) releaseAll();
  }, [over, releaseAll]);

  const press = (
    { key, repeat }: TouchButton,
    event: React.PointerEvent<HTMLButtonElement>,
  ) => {
    // No focus, and no mouse events emulated after the touch
    event.preventDefault();
    if (heldRef.current.has(key)) return;
    // The release arrives here even when the finger leaves the button
    event.currentTarget.setPointerCapture(event.pointerId);

    const held: Held = { pointerId: event.pointerId };
    heldRef.current.set(key, held);
    controlsRef.current?.press(key);
    if (!repeat) return;
    held.timer = window.setTimeout(() => {
      held.timer = window.setInterval(
        () => controlsRef.current?.press(key, true),
        REPEAT_INTERVAL,
      );
    }, REPEAT_DELAY);
  };

  const lift = (key: GameKey, pointerId: number) => {
    if (heldRef.current.get(key)?.pointerId === pointerId) release(key);
  };

  const renderButton = (button: TouchButton) => {
    const { key, label, startOnly } = button;
    // `aria-disabled` rather than `disabled`, which would swallow the pointerup
    const inactive = startOnly && phase !== "idle";
    return (
      <button
        key={key}
        type="button"
        className="touch-btn"
        data-key={key}
        aria-label={label.length <= 2 ? ARROW_NAMES[key] : undefined}
        aria-disabled={inactive}
        onPointerDown={(event) => {
          if (!inactive) press(button, event);
        }}
        onPointerUp={(event) => lift(key, event.pointerId)}
        onPointerCancel={(event) => lift(key, event.pointerId)}
        onLostPointerCapture={(event) => lift(key, event.pointerId)}
        onContextMenu={(event) => event.preventDefault()}
      >
        {label}
      </button>
    );
  };

  const keys = touch.directions.map(({ key }) => key);
  const cross = keys.includes("ArrowUp") && keys.includes("ArrowDown");

  return (
    <div className="touch-controls" inert={over}>
      <div className={cross ? "touch-directions cross" : "touch-directions"}>
        {touch.directions.map(renderButton)}
      </div>
      <div className="touch-actions">{touch.actions.map(renderButton)}</div>
    </div>
  );
}
