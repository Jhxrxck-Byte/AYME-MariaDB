"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState } from "react";
import { withBasePath } from "@/lib/base-path";

type FrameSequenceProps = {
  frames: string[];
  title: string;
  eyebrow: string;
  description: string;
  sectionId: string;
  tone?: "light" | "dark";
  showCopy?: boolean;
  fit?: "cover" | "contain";
  animationViewports?: number;
  holdViewports?: number;
};

export function FrameSequence({
  frames,
  title,
  eyebrow,
  description,
  sectionId,
  tone = "dark",
  showCopy = true,
  fit = "cover",
  animationViewports = 2.5,
  holdViewports = 0.5,
}: FrameSequenceProps) {
  const runRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [frameReady, setFrameReady] = useState(false);

  useEffect(() => {
    const run = runRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { alpha: false });
    if (!run || !stage || !canvas || !context || frames.length === 0) return;

    let active = true;
    let started = false;
    let currentFrame = 0;
    const loaded = new Map<number, HTMLImageElement>();
    const pending = new Map<number, HTMLImageElement>();

    const draw = (image: HTMLImageElement) => {
      if (!active || !canvas || !context) return;
      const bounds = canvas.getBoundingClientRect();
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(bounds.width * pixelRatio));
      const height = Math.max(1, Math.round(bounds.height * pixelRatio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      const scaleX = bounds.width / image.naturalWidth;
      const scaleY = bounds.height / image.naturalHeight;
      const coverScale = Math.max(scaleX, scaleY);
      const scale = fit === "contain" ? Math.min(scaleX, scaleY) : coverScale;
      const drawWidth = image.naturalWidth * scale;
      const drawHeight = image.naturalHeight * scale;
      context.fillStyle = "#1b100c";
      context.fillRect(0, 0, bounds.width, bounds.height);
      if (fit === "contain") {
        context.save();
        context.filter = `blur(${Math.min(bounds.height * 0.035, 34)}px) brightness(0.38)`;
        const backgroundWidth = image.naturalWidth * coverScale;
        const backgroundHeight = image.naturalHeight * coverScale;
        context.drawImage(
          image,
          (bounds.width - backgroundWidth) / 2,
          (bounds.height - backgroundHeight) / 2,
          backgroundWidth,
          backgroundHeight,
        );
        context.restore();
        context.fillStyle = "rgba(24, 8, 10, .42)";
        context.fillRect(0, 0, bounds.width, bounds.height);
      }
      context.drawImage(
        image,
        (bounds.width - drawWidth) / 2,
        (bounds.height - drawHeight) / 2,
        drawWidth,
        drawHeight,
      );
      setFrameReady(true);
    };

    const trimCache = (center: number) => {
      if (loaded.size <= 14) return;
      const farthest = [...loaded.keys()].sort(
        (a, b) => Math.abs(b - center) - Math.abs(a - center),
      );
      while (loaded.size > 14) loaded.delete(farthest.shift()!);
    };

    const load = (index: number) => {
      if (
        !active ||
        index < 0 ||
        index >= frames.length ||
        loaded.has(index) ||
        pending.has(index)
      ) {
        return;
      }
      const image = new window.Image();
      pending.set(index, image);
      image.decoding = "async";
      image.onload = () => {
        pending.delete(index);
        if (!active) return;
        loaded.set(index, image);
        trimCache(currentFrame);
        if (index === currentFrame) draw(image);
      };
      image.onerror = () => pending.delete(index);
      image.src = withBasePath(frames[index]);
    };

    const showFrame = (value: number) => {
      currentFrame = Math.round(value);
      const image = loaded.get(currentFrame);
      if (image) draw(image);
      else load(currentFrame);
      for (let offset = 1; offset <= 5; offset += 1) {
        load(currentFrame + offset);
        if (offset <= 2) load(currentFrame - offset);
      }
      trimCache(currentFrame);
    };

    const beginLoading = () => {
      if (started) return;
      started = true;
      load(0);
      for (let index = 1; index <= 5; index += 1) load(index);
    };

    const resizeObserver = new ResizeObserver(() => {
      const image = loaded.get(currentFrame);
      if (image) draw(image);
    });
    resizeObserver.observe(canvas);

    const visibilityObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) beginLoading();
      },
      { rootMargin: "100% 0px" },
    );
    visibilityObserver.observe(run);

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    gsap.registerPlugin(ScrollTrigger);
    const totalViewports = animationViewports + holdViewports;
    const animationProgress = animationViewports / totalViewports;
    const playhead = { progress: 0 };

    const tween = gsap.to(playhead, {
      progress: 1,
      ease: "none",
      onUpdate: () =>
        showFrame(
          Math.min(playhead.progress / animationProgress, 1) *
            (frames.length - 1),
        ),
      scrollTrigger: {
        trigger: run,
        pin: stage,
        pinSpacing: true,
        start: "top top",
        end: () => `+=${window.innerHeight * totalViewports}`,
        scrub: reducedMotion ? true : 0.45,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onEnter: beginLoading,
        onEnterBack: beginLoading,
      },
    });

    return () => {
      active = false;
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      tween.scrollTrigger?.kill();
      tween.kill();
      pending.forEach((image) => {
        image.onload = null;
        image.onerror = null;
        image.src = "";
      });
      loaded.clear();
      pending.clear();
    };
  }, [animationViewports, fit, frames, holdViewports]);

  return (
    <div className={`sequence-run sequence-${tone}`} ref={runRef}>
      <div className="sequence-stage" ref={stageRef}>
        <div className="sequence-fallback" aria-hidden="true">
          <span>AYME · {eyebrow}</span>
          <strong>
            Una carta hecha
            <br />
            para disfrutar.
          </strong>
        </div>
        <canvas
          ref={canvasRef}
          className={`sequence-canvas${frameReady ? " is-ready" : ""}`}
          aria-label={`${title}: secuencia visual de ${frames.length} imágenes`}
          role="img"
        />
        <div className="sequence-shade" />
        {showCopy && (
          <div className="sequence-copy">
            <span className="eyebrow sequence-eyebrow">{eyebrow}</span>
            <h1>{title}</h1>
            <p>{description}</p>
            <a href={`#${sectionId}-carta`} className="text-link">
              Descubre la carta <span aria-hidden="true">↓</span>
            </a>
          </div>
        )}
        <div className="sequence-counter" aria-hidden="true">
          <span>SCROLL PARA DESCUBRIR</span>
          <i />
        </div>
      </div>
    </div>
  );
}
