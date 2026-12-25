"use client";

import { useEffect, useRef } from "react";

/** A live line of the voice being recorded, so the teller can see that the phone hears them. */
export function VoiceLine({ sound }: { sound: AnalyserNode | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const pen = element?.getContext("2d");
    if (!element || !pen || !sound) return;

    const scale = window.devicePixelRatio || 1;
    element.width = element.clientWidth * scale;
    element.height = element.clientHeight * scale;
    const samples = new Uint8Array(sound.fftSize);
    const gap = 6 * scale;
    const levels: number[] = new Array(Math.floor(element.width / gap)).fill(0);
    pen.strokeStyle = getComputedStyle(element).color;
    pen.lineWidth = 3 * scale;
    pen.lineCap = "round";

    let frame = 0;
    let shift = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      if (shift++ % 3) return;
      sound.getByteTimeDomainData(samples);
      const loudest = samples.reduce((top, value) => Math.max(top, Math.abs(value - 128)), 0) / 128;
      levels.push(loudest);
      levels.shift();
      pen.clearRect(0, 0, element.width, element.height);
      pen.beginPath();
      levels.forEach((level, i) => {
        const half = Math.max(1, Math.sqrt(level) * element.height * 0.45);
        const x = i * gap + gap / 2;
        pen.moveTo(x, element.height / 2 - half);
        pen.lineTo(x, element.height / 2 + half);
      });
      pen.stroke();
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [sound]);

  return <canvas ref={canvas} aria-hidden="true" className="h-20 w-full text-lamp" />;
}
