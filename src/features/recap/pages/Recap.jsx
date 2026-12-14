import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Heart,
  MessageSquare,
  Pause,
  Play,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useRecapLogic } from "@features/recap/hooks/useRecapLogic";
import { useRecapSoundtrack } from "@features/recap/hooks/useRecapSoundtrack";
import { useToast } from "@shared/context/useToast";
import "./Recap.css";

const SCENE_DURATION = 6800;
const TOTAL_SCENES = 6;
const MONTH_INITIALS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

function imageUrl(path, size = "w500") {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

function itemPosterPath(item) {
  const value = item?.posterPath || item?.poster_path || item?.details?.poster_path || null;
  if (!value || typeof value !== "string") return null;
  if (!/^https?:\/\//.test(value)) return value.startsWith("/") ? value : null;

  try {
    const match = new URL(value).pathname.match(/\/t\/p\/[^/]+(\/.+)$/);
    return match?.[1] || null;
  } catch {
    return null;
  }
}

function itemPoster(item) {
  return imageUrl(itemPosterPath(item));
}

function itemPosterForExport(item) {
  const path = itemPosterPath(item);
  return path ? `/api/recap-image?path=${encodeURIComponent(path)}` : null;
}

function itemBackdrop(item) {
  return imageUrl(item?.backdropPath || item?.backdrop_path || item?.details?.backdrop_path, "w1280");
}

function SceneLabel({ children }) {
  return (
    <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-violet-200/80 sm:text-xs">
      <Sparkles size={13} /> {children}
    </span>
  );
}

function PosterCloud({ items, subtle = false }) {
  const posters = items.map((item) => itemPoster(item)).filter(Boolean).slice(0, 7);
  if (posters.length === 0) return null;

  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${subtle ? "opacity-25" : "opacity-45"}`} aria-hidden="true">
      {posters.map((poster, index) => {
        const positions = [
          "-left-10 top-[18%] w-28 sm:left-[4%] sm:w-36",
          "right-[-2rem] top-[12%] w-24 sm:right-[7%] sm:w-32",
          "left-[8%] bottom-[8%] w-24 sm:left-[17%] sm:w-28",
          "right-[5%] bottom-[4%] w-28 sm:right-[17%] sm:w-36",
          "left-[42%] -top-14 w-20 sm:w-28",
          "-right-10 top-[48%] w-24 sm:w-32",
          "-left-8 top-[52%] w-20 sm:w-28",
        ];
        const rotations = ["-9deg", "8deg", "6deg", "-7deg", "4deg", "10deg", "-5deg"];
        return (
          <div
            key={`${poster}-${index}`}
            className={`recap-float absolute ${positions[index]}`}
            style={{ "--recap-rotate": rotations[index], "--recap-speed": `${4.8 + index * 0.55}s` }}
          >
            <img src={poster} alt="" className="aspect-[2/3] w-full rounded-xl border border-white/10 object-cover shadow-2xl" />
          </div>
        );
      })}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_5%,#111216_76%)]" />
    </div>
  );
}

function IntroScene({ recap }) {
  return (
    <section className="recap-scene-enter relative z-10 flex h-full flex-col items-center justify-center px-6 text-center">
      <PosterCloud items={recap.artwork} subtle />
      <div className="relative z-10 flex max-w-3xl flex-col items-center">
        <div className="mb-7 grid h-20 w-20 place-items-center overflow-hidden rounded-2xl border border-white/10 bg-[#181a20] shadow-[0_20px_70px_rgba(124,58,237,0.28)] sm:h-24 sm:w-24">
          {recap.profile.photoURL ? (
            <img src={recap.profile.photoURL} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="text-3xl font-semibold text-violet-200">{recap.profile.name.charAt(0).toUpperCase()}</span>
          )}
        </div>
        <SceneLabel>CineSorte Recap</SceneLabel>
        <p className="mt-6 text-sm text-zinc-400 sm:text-base">{recap.profile.name}, este foi</p>
        <h1 className="mt-2 text-5xl font-semibold leading-[0.9] tracking-[-0.06em] text-white sm:text-7xl md:text-8xl">
          seu ano<br /><span className="text-violet-300">em cena.</span>
        </h1>
        <span className="mt-7 rounded-xl border border-white/[0.08] bg-white/[0.035] px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-zinc-300">
          {recap.year}
        </span>
      </div>
    </section>
  );
}

function WatchedScene({ recap }) {
  const stats = [
    { label: "curtidas", value: recap.likesCount, icon: Heart, tone: "text-rose-300", iconClass: "fill-current" },
    { label: "já assisti", value: recap.totalWatched, icon: Check, tone: "text-emerald-300", iconClass: "" },
    { label: "reviews", value: recap.reviewsCount, icon: MessageSquare, tone: "text-violet-300", iconClass: "" },
  ];

  return (
    <section className="recap-scene-enter relative z-10 flex h-full items-center justify-center overflow-hidden px-6 py-24 text-center">
      <PosterCloud items={recap.artwork} />
      <div className="relative z-10 w-full max-w-4xl">
        <SceneLabel>Sua atividade</SceneLabel>
        <h2 className="mt-5 text-4xl font-semibold tracking-[-0.05em] text-white sm:text-6xl">Você deixou sua marca.</h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-zinc-400 sm:text-base">Seus números no CineSorte em {recap.year}.</p>
        <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {stats.map((stat, index) => (
            <div key={stat.label} className="recap-number-enter rounded-xl border border-white/[0.08] bg-[#181a20]/90 p-5 backdrop-blur-xl sm:p-7" style={{ animationDelay: `${120 + index * 100}ms` }}>
              <stat.icon className={`mx-auto ${stat.tone} ${stat.iconClass}`} size={24} />
              <strong className="mt-4 block text-5xl font-semibold tracking-[-0.06em] text-white sm:text-6xl">{stat.value}</strong>
              <span className="mt-2 block text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">{stat.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function GenreScene({ recap }) {
  const backdrop = itemBackdrop(recap.topGenreArtwork[0] || recap.artwork[0]);
  return (
    <section className="recap-scene-enter relative z-10 flex h-full items-end overflow-hidden px-6 pb-28 pt-24 sm:items-center sm:justify-center sm:pb-24 sm:text-center">
      {backdrop && <img src={backdrop} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
      <div className="absolute inset-0 bg-[linear-gradient(0deg,#111216_8%,rgba(17,18,22,0.68)_58%,rgba(17,18,22,0.82)_100%)] sm:bg-[radial-gradient(circle_at_center,rgba(17,18,22,0.2),#111216_78%)]" />
      <div className="recap-glow-drift absolute left-1/4 top-1/4 h-72 w-72 rounded-full bg-violet-600/30 blur-[100px]" />
      <div className="relative z-10 max-w-4xl">
        <SceneLabel>Sua frequência favorita</SceneLabel>
        <p className="mt-6 text-sm text-zinc-300 sm:text-base">Em {recap.year}, você sempre voltava para</p>
        <h2 className="recap-number-enter mt-2 text-5xl font-semibold leading-[0.92] tracking-[-0.055em] text-white sm:text-7xl md:text-8xl">
          {recap.topGenre.name}.
        </h2>
        <p className="mt-6 max-w-xl text-sm leading-6 text-zinc-400 sm:mx-auto sm:text-base">
          {recap.topGenre.count > 0
            ? `${recap.topGenre.count} dos títulos analisados carregam esse gênero no DNA.`
            : "Continue explorando para descobrir qual gênero vai dominar o seu próximo recap."}
        </p>
      </div>
    </section>
  );
}

function RhythmScene({ recap }) {
  const maxMonth = Math.max(1, ...recap.monthCounts);
  return (
    <section className="recap-scene-enter relative z-10 flex h-full items-center justify-center px-6 py-24">
      <div className="w-full max-w-4xl">
        <div className="text-center">
          <SceneLabel>Seu ritmo</SceneLabel>
          <h2 className="mt-5 text-4xl font-semibold leading-tight tracking-[-0.045em] text-white sm:text-6xl">
            <span className="capitalize text-violet-300">{recap.topMonthName}</span> foi seu mês de protagonista.
          </h2>
          <p className="mt-4 text-sm text-zinc-400 sm:text-base">
            {recap.monthCounts[recap.topMonthIndex]} {recap.monthCounts[recap.topMonthIndex] === 1 ? "título assistido" : "títulos assistidos"} no período.
          </p>
        </div>

        <div className="mt-12 flex h-48 items-end justify-center gap-2 sm:h-56 sm:gap-4" aria-label="Atividade por mês">
          {recap.monthCounts.map((count, index) => {
            const active = index === recap.topMonthIndex;
            const height = count > 0 ? Math.max(12, (count / maxMonth) * 100) : 4;
            return (
              <div key={`${MONTH_INITIALS[index]}-${index}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                <span className={`text-[10px] font-semibold ${active ? "text-violet-200" : "text-zinc-600"}`}>{count || ""}</span>
                <span
                  className={`w-full max-w-8 rounded-t-lg transition-all duration-1000 ${active ? "bg-violet-400 shadow-[0_0_24px_rgba(167,139,250,0.42)]" : "bg-white/[0.09]"}`}
                  style={{ height: `${height}%`, transitionDelay: `${index * 55}ms` }}
                />
                <span className={`text-[9px] font-semibold ${active ? "text-white" : "text-zinc-600"}`}>{MONTH_INITIALS[index]}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ConnectionScene({ recap }) {
  const partner = recap.topInteractedUser;
  return (
    <section className="recap-scene-enter relative z-10 flex h-full items-center justify-center overflow-hidden px-6 py-24 text-center">
      <div className="recap-glow-drift absolute left-1/2 top-1/3 h-80 w-80 -translate-x-1/2 rounded-full bg-violet-500/20 blur-[110px]" />
      <div className="relative z-10 w-full max-w-3xl">
        <SceneLabel>Sua dupla de cinema</SceneLabel>
        <div className="recap-number-enter mx-auto mt-8 grid h-32 w-32 place-items-center overflow-hidden rounded-full border border-violet-300/25 bg-[#181a20] shadow-[0_20px_80px_rgba(124,58,237,0.3)] sm:h-40 sm:w-40">
          {partner?.photoURL ? (
            <img src={partner.photoURL} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="text-5xl font-semibold text-violet-200">{(partner?.name || "?").charAt(0).toUpperCase()}</span>
          )}
        </div>
        <p className="mt-7 text-sm text-zinc-400">A pessoa com quem você mais trocou ideias por aqui foi</p>
        <h2 className="mt-2 text-4xl font-semibold tracking-[-0.05em] text-white sm:text-6xl">
          {partner?.name || "Sua próxima companhia"}
        </h2>
        {partner?.username && <p className="mt-2 text-sm font-medium text-violet-300">@{partner.username}</p>}
        <p className="mx-auto mt-5 max-w-lg text-sm leading-6 text-zinc-400 sm:text-base">
          {partner
            ? `${partner.interactionCount || partner.totalRecentMessages} mensagens recentes ajudaram a construir essa parceria cinéfila.`
            : "Comece uma conversa sobre filmes e séries para descobrir sua dupla no próximo recap."}
        </p>
      </div>
    </section>
  );
}

function FinaleScene({ recap, onShare, onDownload }) {
  const posters = recap.artwork.map((item) => itemPoster(item)).filter(Boolean).slice(0, 3);

  return (
    <section className="recap-scene-enter relative z-10 flex h-full items-center justify-center overflow-y-auto px-5 py-20">
      <div className="relative z-10 flex w-full max-w-3xl flex-col items-center justify-center gap-5 md:flex-row md:gap-8">
        <div className="recap-shine relative h-[min(58vh,620px)] max-h-[620px] min-h-[430px] aspect-[9/16] overflow-hidden rounded-2xl border border-violet-300/20 bg-[#111216] text-left shadow-[0_34px_110px_rgba(124,58,237,0.3)]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_18%,rgba(139,92,246,0.36),transparent_34%),radial-gradient(circle_at_8%_70%,rgba(217,70,239,0.16),transparent_38%),linear-gradient(155deg,#181126_0%,#111216_48%,#08090c_100%)]" />
          <div className="absolute inset-x-5 top-5 z-20 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[8px] font-semibold uppercase tracking-[0.17em] text-violet-200">
              <Sparkles size={10} /> CineSorte Recap
            </span>
            <span className="rounded-lg border border-white/10 bg-black/20 px-2 py-1 text-[8px] font-semibold tracking-[0.14em] text-zinc-300">{recap.year}</span>
          </div>

          <div className="absolute inset-x-5 top-[12%] z-20">
            <p className="text-[8px] font-medium uppercase tracking-[0.16em] text-zinc-500">O ano de @{recap.profile.username}</p>
            <p className="mt-1 text-2xl font-semibold leading-[0.92] tracking-[-0.055em] text-white">Seu ano<br /><span className="text-violet-300">em cena.</span></p>
          </div>

          <div className="absolute inset-x-0 top-[28%] h-[34%]">
            {posters.length > 0 ? posters.map((poster, index) => {
              const positions = [
                "left-[8%] top-[8%] -rotate-6",
                "left-1/2 top-0 z-10 -translate-x-1/2 rotate-2",
                "right-[7%] top-[10%] rotate-7",
              ];
              return <img key={poster} src={poster} alt="" className={`absolute aspect-[2/3] h-[88%] rounded-lg border border-white/15 object-cover shadow-2xl ${positions[index]}`} />;
            }) : (
              <div className="mx-auto grid h-full w-[62%] place-items-center rounded-xl border border-white/10 bg-white/[0.035] text-violet-300"><Sparkles size={34} /></div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#0c0d11] to-transparent" />
          </div>

          <div className="absolute inset-x-5 bottom-[17%] z-20">
            <span className="text-[7px] font-semibold uppercase tracking-[0.18em] text-violet-300">Sua personalidade cinéfila</span>
            <h2 className="mt-1.5 text-xl font-semibold leading-none tracking-[-0.045em] text-white">{recap.personality.title}</h2>
            <p className="mt-2 line-clamp-2 text-[8px] leading-3.5 text-zinc-400">{recap.personality.description}</p>
          </div>

          <div className="absolute inset-x-4 bottom-5 z-20 grid grid-cols-3 gap-1.5">
            {[
              [recap.likesCount, "curtidas", "text-rose-200"],
              [recap.totalWatched, "assistidos", "text-emerald-200"],
              [recap.reviewsCount, "reviews", "text-white"],
            ].map(([value, label, color]) => (
              <div key={label} className="rounded-lg border border-white/[0.07] bg-white/[0.035] px-1 py-2.5 text-center backdrop-blur-md">
                <strong className={`block text-base font-semibold leading-none ${color}`}>{value}</strong>
                <span className="mt-1 block text-[6px] font-semibold uppercase tracking-[0.11em] text-zinc-500">{label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid w-full max-w-sm grid-cols-2 gap-3 md:w-52 md:grid-cols-1">
          <button type="button" onClick={onShare} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 text-sm font-semibold text-white shadow-[0_14px_36px_rgba(124,58,237,0.3)] transition-colors hover:bg-violet-400">
            <Share2 size={17} /> Compartilhar
          </button>
          <button type="button" onClick={onDownload} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-sm font-semibold text-zinc-200 transition-colors hover:bg-white/[0.08]">
            <Download size={17} /> Baixar card
          </button>
          <p className="hidden text-xs leading-5 text-zinc-500 md:block">Formato 9:16 pronto para Stories e Status.</p>
        </div>
      </div>
    </section>
  );
}

function renderScene(index, recap, actions) {
  const scenes = [
    <IntroScene key="intro" recap={recap} />,
    <WatchedScene key="watched" recap={recap} />,
    <GenreScene key="genre" recap={recap} />,
    <RhythmScene key="rhythm" recap={recap} />,
    <ConnectionScene key="connection" recap={recap} />,
    <FinaleScene key="finale" recap={recap} onShare={actions.share} onDownload={actions.download} />,
  ];
  return scenes[index];
}

function roundedRectangle(context, x, y, width, height, radius) {
  const safeRadius = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + safeRadius, y);
  context.arcTo(x + width, y, x + width, y + height, safeRadius);
  context.arcTo(x + width, y + height, x, y + height, safeRadius);
  context.arcTo(x, y + height, x, y, safeRadius);
  context.arcTo(x, y, x + width, y, safeRadius);
  context.closePath();
}

function wrapCanvasText(context, text, maxWidth) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let currentLine = "";
  words.forEach((word) => {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (currentLine && context.measureText(candidate).width > maxWidth) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = candidate;
    }
  });
  if (currentLine) lines.push(currentLine);
  return lines;
}

function loadCanvasImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    if (/^https?:\/\//.test(source)) image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source;
  });
}

function drawImageCover(context, image, x, y, width, height) {
  const imageRatio = image.width / image.height;
  const targetRatio = width / height;
  let sourceWidth = image.width;
  let sourceHeight = image.height;
  let sourceX = 0;
  let sourceY = 0;

  if (imageRatio > targetRatio) {
    sourceWidth = image.height * targetRatio;
    sourceX = (image.width - sourceWidth) / 2;
  } else {
    sourceHeight = image.width / targetRatio;
    sourceY = (image.height - sourceHeight) / 2;
  }

  context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
}

function drawPosterCard(context, image, centerX, centerY, width, height, rotation) {
  context.save();
  context.translate(centerX, centerY);
  context.rotate(rotation);
  context.shadowColor = "rgba(0,0,0,0.55)";
  context.shadowBlur = 42;
  context.shadowOffsetY = 22;
  roundedRectangle(context, -width / 2, -height / 2, width, height, 26);
  context.fillStyle = "#24262d";
  context.fill();
  context.clip();
  context.shadowColor = "transparent";
  drawImageCover(context, image, -width / 2, -height / 2, width, height);
  context.restore();

  context.save();
  context.translate(centerX, centerY);
  context.rotate(rotation);
  roundedRectangle(context, -width / 2, -height / 2, width, height, 26);
  context.strokeStyle = "rgba(255,255,255,0.18)";
  context.lineWidth = 3;
  context.stroke();
  context.restore();
}

async function createRecapCardPng(recap) {
  if (document.fonts?.ready) await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas indisponível.");

  const background = context.createLinearGradient(80, 0, 1000, 1920);
  background.addColorStop(0, "#20122f");
  background.addColorStop(0.38, "#111216");
  background.addColorStop(1, "#07080b");
  context.fillStyle = background;
  context.fillRect(0, 0, 1080, 1920);

  const topGlow = context.createRadialGradient(870, 190, 20, 870, 190, 510);
  topGlow.addColorStop(0, "rgba(139,92,246,0.42)");
  topGlow.addColorStop(1, "rgba(139,92,246,0)");
  context.fillStyle = topGlow;
  context.fillRect(300, 0, 780, 760);
  const sideGlow = context.createRadialGradient(60, 1350, 10, 60, 1350, 470);
  sideGlow.addColorStop(0, "rgba(217,70,239,0.18)");
  sideGlow.addColorStop(1, "rgba(217,70,239,0)");
  context.fillStyle = sideGlow;
  context.fillRect(0, 850, 620, 900);

  context.fillStyle = "rgba(255,255,255,0.025)";
  for (let y = 0; y < 1920; y += 90) context.fillRect(0, y, 1080, 1);

  context.fillStyle = "#c4b5fd";
  context.font = "600 28px Arial, sans-serif";
  context.fillText("✦  CINESORTE RECAP", 72, 105);
  try {
    const logo = await loadCanvasImage("/icons/cinesorte-transparent.png");
    context.drawImage(logo, 918, 56, 92, 92);
  } catch {
    // The text branding above remains available if the local logo cannot load.
  }

  roundedRectangle(context, 814, 166, 194, 66, 20);
  context.fillStyle = "rgba(255,255,255,0.055)";
  context.fill();
  context.strokeStyle = "rgba(255,255,255,0.12)";
  context.lineWidth = 2;
  context.stroke();
  context.fillStyle = "#e4e4e7";
  context.font = "600 28px Arial, sans-serif";
  context.textAlign = "center";
  context.fillText(String(recap.year), 911, 209);
  context.textAlign = "left";

  context.fillStyle = "#71717a";
  context.font = "600 25px Arial, sans-serif";
  context.fillText(`O ANO DE @${recap.profile.username.toUpperCase()}`, 72, 202);
  context.fillStyle = "#ffffff";
  context.font = "600 92px Arial, sans-serif";
  context.fillText("Seu ano", 72, 302);
  context.fillStyle = "#c4b5fd";
  context.fillText("em cena.", 72, 394);

  const posterUrls = recap.artwork.map((item) => itemPosterForExport(item)).filter(Boolean).slice(0, 3);
  const posterResults = await Promise.allSettled(posterUrls.map(loadCanvasImage));
  const posters = posterResults.filter((result) => result.status === "fulfilled").map((result) => result.value);
  const posterSlots = [
    { x: 250, y: 690, rotation: -0.12 },
    { x: 830, y: 700, rotation: 0.12 },
    { x: 540, y: 650, rotation: 0.035 },
  ];

  if (posters.length > 0) {
    const posterCards = posters.length === 1
      ? [{ poster: posters[0], slot: posterSlots[2] }]
      : posters.length === 2
        ? [{ poster: posters[0], slot: posterSlots[0] }, { poster: posters[1], slot: posterSlots[1] }]
        : [{ poster: posters[0], slot: posterSlots[0] }, { poster: posters[2], slot: posterSlots[1] }, { poster: posters[1], slot: posterSlots[2] }];
    posterCards.forEach(({ poster, slot }) => {
      drawPosterCard(context, poster, slot.x, slot.y, 300, 450, slot.rotation);
    });
  } else {
    posterSlots.forEach((slot, index) => {
      context.save();
      context.translate(slot.x, slot.y);
      context.rotate(slot.rotation);
      roundedRectangle(context, -150, -225, 300, 450, 26);
      const placeholder = context.createLinearGradient(-150, -225, 150, 225);
      placeholder.addColorStop(0, index === 1 ? "#4c1d95" : "#27272a");
      placeholder.addColorStop(1, "#111216");
      context.fillStyle = placeholder;
      context.fill();
      context.restore();
    });
  }

  const fade = context.createLinearGradient(0, 780, 0, 1030);
  fade.addColorStop(0, "rgba(8,9,12,0)");
  fade.addColorStop(1, "#0b0c10");
  context.fillStyle = fade;
  context.fillRect(0, 780, 1080, 270);

  context.fillStyle = "#a78bfa";
  context.font = "600 24px Arial, sans-serif";
  context.fillText("SUA PERSONALIDADE CINÉFILA", 72, 1052);
  context.fillStyle = "#ffffff";
  context.font = "600 74px Arial, sans-serif";
  const titleLines = wrapCanvasText(context, recap.personality.title, 936);
  titleLines.slice(0, 2).forEach((line, index) => context.fillText(line, 72, 1140 + index * 82));
  const titleBottom = 1140 + (Math.min(titleLines.length, 2) - 1) * 82;

  context.fillStyle = "#a1a1aa";
  context.font = "400 31px Arial, sans-serif";
  const descriptionLines = wrapCanvasText(context, recap.personality.description, 910);
  const visibleDescriptionLines = descriptionLines.slice(0, 3);
  const descriptionStart = titleBottom + 62;
  visibleDescriptionLines.forEach((line, index) => context.fillText(line, 72, descriptionStart + index * 44));
  const descriptionBottom = descriptionStart + Math.max(0, visibleDescriptionLines.length - 1) * 44;
  const statsTop = Math.min(1450, Math.max(1320, descriptionBottom + 55));

  const stats = [
    { value: recap.likesCount, label: "CURTIDAS", color: "#fecdd3" },
    { value: recap.totalWatched, label: "ASSISTIDOS", color: "#a7f3d0" },
    { value: recap.reviewsCount, label: "REVIEWS", color: "#ffffff" },
  ];
  stats.forEach((stat, index) => {
    const x = 55 + index * 340;
    roundedRectangle(context, x, statsTop, 290, 230, 30);
    context.fillStyle = "rgba(255,255,255,0.045)";
    context.fill();
    context.strokeStyle = "rgba(255,255,255,0.09)";
    context.lineWidth = 2;
    context.stroke();
    context.textAlign = "center";
    context.fillStyle = stat.color;
    context.font = "600 68px Arial, sans-serif";
    context.fillText(String(stat.value), x + 145, statsTop + 110);
    context.fillStyle = "#71717a";
    context.font = "600 22px Arial, sans-serif";
    context.fillText(stat.label, x + 145, statsTop + 162);
  });
  context.textAlign = "left";

  context.fillStyle = "#ffffff";
  context.font = "600 34px Arial, sans-serif";
  context.fillText("Cine", 72, 1760);
  context.fillStyle = "#a78bfa";
  context.fillText("Sorte", 146, 1760);
  context.fillStyle = "#52525b";
  context.font = "500 24px Arial, sans-serif";
  context.textAlign = "right";
  context.fillText("Meu ano. Minhas histórias.", 1008, 1760);
  context.textAlign = "left";

  return await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Não foi possível gerar o PNG.")), "image/png", 1);
  });
}

export default function Recap() {
  const navigate = useNavigate();
  const toast = useToast();
  const { recap } = useRecapLogic();
  const soundtrack = useRecapSoundtrack();
  const [activeScene, setActiveScene] = useState(0);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);
  const swipeStartRef = useRef(null);

  const goToScene = useCallback((next) => {
    const resolved = Math.max(0, Math.min(TOTAL_SCENES - 1, next));
    progressRef.current = 0;
    setProgress(0);
    setActiveScene(resolved);
    if (resolved < TOTAL_SCENES - 1 && started) setPlaying(true);
  }, [started]);

  const closeRecap = useCallback(() => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/");
  }, [navigate]);

  const startRecap = useCallback(async () => {
    await soundtrack.start();
    setStarted(true);
    setPlaying(true);
  }, [soundtrack]);

  const handleShare = useCallback(async () => {
    const text = `Meu CineSorte Recap ${recap.year}: ${recap.likesCount} curtidas, ${recap.totalWatched} títulos assistidos e ${recap.reviewsCount} reviews.`;
    try {
      if (navigator.share) {
        const blob = await createRecapCardPng(recap);
        const file = new File(
          [blob],
          `cinesorte-recap-${recap.year}-${recap.profile.username}.png`,
          { type: "image/png" },
        );
        const fileShare = { files: [file], title: `Meu CineSorte Recap ${recap.year}`, text };
        if (navigator.canShare?.(fileShare)) await navigator.share(fileShare);
        else await navigator.share({ title: `Meu CineSorte Recap ${recap.year}`, text, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(`${text} ${window.location.href}`);
        toast.success("Resumo copiado", "Agora é só compartilhar com seus amigos.");
      }
    } catch (shareError) {
      if (shareError?.name !== "AbortError") toast.error("Não foi possível compartilhar", "Tente baixar o card do seu recap.");
    }
  }, [recap, toast]);

  const handleDownload = useCallback(async () => {
    try {
      const blob = await createRecapCardPng(recap);
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = `cinesorte-recap-${recap.year}-${recap.profile.username}.png`;
      link.href = downloadUrl;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      toast.success("Card baixado", "O arquivo agora corresponde ao card exibido no Recap.");
    } catch {
      toast.error("Não foi possível baixar", "Tente novamente em alguns instantes.");
    }
  }, [recap, toast]);

  useEffect(() => {
    if (!playing || activeScene === TOTAL_SCENES - 1) return undefined;
    let animationFrame;
    let previousTime = performance.now();

    const tick = (currentTime) => {
      const elapsed = currentTime - previousTime;
      previousTime = currentTime;
      const nextProgress = progressRef.current + elapsed / SCENE_DURATION;

      if (nextProgress >= 1) {
        goToScene(activeScene + 1);
        return;
      }

      progressRef.current = nextProgress;
      setProgress(nextProgress);
      animationFrame = requestAnimationFrame(tick);
    };

    animationFrame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationFrame);
  }, [activeScene, goToScene, playing]);

  useEffect(() => {
    if (activeScene === TOTAL_SCENES - 1) setPlaying(false);
  }, [activeScene]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "ArrowRight") goToScene(activeScene + 1);
      if (event.key === "ArrowLeft") goToScene(activeScene - 1);
      if (event.key === "Escape") closeRecap();
      if (event.code === "Space") {
        event.preventDefault();
        setPlaying((current) => !current);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeScene, closeRecap, goToScene]);

  return (
    <div
      className="fixed inset-0 z-[80] overflow-hidden bg-[#111216] text-white selection:bg-violet-500/30"
      onPointerDown={(event) => { swipeStartRef.current = event.clientX; }}
      onPointerUp={(event) => {
        if (swipeStartRef.current == null) return;
        const distance = event.clientX - swipeStartRef.current;
        swipeStartRef.current = null;
        if (Math.abs(distance) < 55) return;
        goToScene(activeScene + (distance < 0 ? 1 : -1));
      }}
    >
      <Helmet>
        <title>{`Meu CineSorte Recap ${recap.year}`}</title>
        <meta name="description" content={`${recap.likesCount} curtidas, ${recap.totalWatched} títulos assistidos e ${recap.reviewsCount} reviews no CineSorte.`} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={`Meu CineSorte Recap ${recap.year}`} />
        <meta property="og:description" content={`${recap.profile.name} viveu um ano inteiro em cena no CineSorte.`} />
        <meta property="og:image" content={`${window.location.origin}/logo.png`} />
        <meta property="og:url" content={window.location.href} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={`Meu CineSorte Recap ${recap.year}`} />
        <meta name="twitter:description" content={`${recap.likesCount} curtidas, ${recap.totalWatched} assistidos e ${recap.reviewsCount} reviews.`} />
        <meta name="twitter:image" content={`${window.location.origin}/logo.png`} />
      </Helmet>
      <div className="recap-glow-drift pointer-events-none absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-violet-700/20 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-48 -right-40 h-[32rem] w-[32rem] rounded-full bg-fuchsia-700/10 blur-[140px]" />

      <header className="absolute inset-x-0 top-0 z-30 px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-7 sm:pt-6">
        <div className="mx-auto flex max-w-5xl gap-1.5">
          {Array.from({ length: TOTAL_SCENES }, (_, index) => (
            <button key={index} type="button" onClick={() => goToScene(index)} className="h-1 flex-1 overflow-hidden rounded-full bg-white/15" aria-label={`Ir para cena ${index + 1}`}>
              <span
                className="block h-full origin-left rounded-full bg-white transition-[transform] duration-75"
                style={{ transform: `scaleX(${index < activeScene ? 1 : index === activeScene ? progress : 0})` }}
              />
            </button>
          ))}
        </div>
        <div className="mx-auto mt-4 flex max-w-5xl items-center justify-between">
          <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-[-0.02em] text-white/80">
            <img src="/icons/cinesorte-transparent.png" alt="" className="h-7 w-7 object-contain" /> CineSorte Recap
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={soundtrack.toggle} className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-black/20 text-zinc-300 backdrop-blur-xl transition-colors hover:bg-white/10 hover:text-white" aria-label={soundtrack.enabled ? "Desativar música" : "Ativar música"}>
              {soundtrack.enabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
            <button type="button" onClick={closeRecap} className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-black/20 text-zinc-300 backdrop-blur-xl transition-colors hover:bg-white/10 hover:text-white" aria-label="Fechar recap">
              <X size={19} />
            </button>
          </div>
        </div>
      </header>

      <main key={activeScene} className="relative h-full">
        {renderScene(activeScene, recap, { share: handleShare, download: handleDownload })}
      </main>

      {!started && (
        <div className="absolute inset-x-0 bottom-6 z-40 flex justify-center px-5 sm:bottom-10">
          <button type="button" onClick={startRecap} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-zinc-950 shadow-[0_16px_45px_rgba(255,255,255,0.18)] transition-transform hover:-translate-y-0.5 hover:bg-violet-100">
            <Play size={17} fill="currentColor" /> Começar com música
          </button>
        </div>
      )}

      <footer className={`absolute inset-x-0 bottom-0 z-30 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] transition-opacity sm:px-7 sm:pb-6 ${started && activeScene < TOTAL_SCENES - 1 ? "opacity-100" : "pointer-events-none opacity-0"}`}>
        <div className="mx-auto flex max-w-5xl items-center justify-center gap-2">
          <button type="button" onClick={() => goToScene(activeScene - 1)} disabled={activeScene === 0} className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-black/25 text-white backdrop-blur-xl transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30" aria-label="Cena anterior">
            <ArrowLeft size={18} />
          </button>
          <button type="button" onClick={() => setPlaying((current) => !current)} disabled={activeScene === TOTAL_SCENES - 1} className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-black/25 text-white backdrop-blur-xl transition-colors hover:bg-white/10 disabled:opacity-30" aria-label={playing ? "Pausar" : "Continuar"}>
            {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
          </button>
          <button type="button" onClick={() => goToScene(activeScene + 1)} disabled={activeScene === TOTAL_SCENES - 1} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-30" aria-label="Próxima cena">
            Próximo <ArrowRight size={16} />
          </button>
        </div>
      </footer>
    </div>
  );
}

