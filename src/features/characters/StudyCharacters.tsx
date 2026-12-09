import type { CSSProperties, ReactNode } from "react";
import { characterFor, type CharacterId, type CharacterMood } from "./character-data";

interface CharacterAvatarProps {
  character: CharacterId;
  mood?: CharacterMood;
  size?: number;
  className?: string;
  title?: string;
}

interface FaceProps {
  mood: CharacterMood;
  pixel?: boolean;
}

function Face({ mood, pixel = false }: FaceProps) {
  const happyEyes = mood === "happy" || mood === "celebrate";
  const wink = mood === "wave";
  return (
    <g fill="none" stroke="var(--character-ink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {happyEyes ? (
        <>
          <path d="M10 15 Q15 9 20 15" />
          <path d="M28 15 Q33 9 38 15" />
        </>
      ) : wink ? (
        <>
          <path d="M10 15 Q15 10 20 15" />
          {pixel ? <rect x="30" y="10" width="6" height="7" rx="1" fill="var(--character-ink)" stroke="none" /> : <circle cx="33" cy="14" r="3.2" fill="var(--character-ink)" stroke="none" />}
        </>
      ) : (
        <>
          {pixel ? (
            <>
              <rect x="12" y="10" width="6" height="7" rx="1" fill="var(--character-ink)" stroke="none" />
              <rect x="30" y="10" width="6" height="7" rx="1" fill="var(--character-ink)" stroke="none" />
            </>
          ) : (
            <>
              <circle cx="15" cy="14" r="3.2" fill="var(--character-ink)" stroke="none" />
              <circle cx="33" cy="14" r="3.2" fill="var(--character-ink)" stroke="none" />
            </>
          )}
        </>
      )}
      {mood === "thinking" && <path d="M28 6 L37 5" />}
      {mood === "focused" && (
        <>
          <path d="M10 7 L19 8" />
          <path d="M29 8 L38 7" />
        </>
      )}
      {mood === "happy" || mood === "celebrate" || mood === "wave" ? (
        <path d="M16 24 Q24 33 32 24 Q24 28 16 24Z" fill="var(--character-ink)" stroke="none" />
      ) : mood === "thinking" ? (
        <path d="M19 27 Q24 23 29 27" />
      ) : mood === "focused" ? (
        <path d="M19 27 H29" />
      ) : (
        <path d="M18 25 Q24 30 30 25" />
      )}
    </g>
  );
}

function Arms({ mood, variant }: { mood: CharacterMood; variant: CharacterId }) {
  if (mood === "celebrate") {
    return (
      <g fill="none" stroke="var(--character-ink)" strokeWidth="7" strokeLinecap="round">
        <path d="M38 74 Q20 59 25 40" />
        <path d="M102 74 Q120 59 115 40" />
        <circle cx="25" cy="36" r="5" fill="var(--character-paper)" />
        <circle cx="115" cy="36" r="5" fill="var(--character-paper)" />
      </g>
    );
  }
  if (mood === "wave") {
    return (
      <g fill="none" stroke="var(--character-ink)" strokeWidth="7" strokeLinecap="round">
        <path d="M38 76 Q21 82 20 96" />
        <path d="M102 75 Q120 66 116 49" />
        <circle cx="116" cy="45" r="5" fill="var(--character-paper)" />
      </g>
    );
  }
  if (mood === "thinking") {
    return (
      <g fill="none" stroke="var(--character-ink)" strokeWidth="7" strokeLinecap="round">
        <path d="M38 76 Q21 84 22 98" />
        <path d={variant === "bit" ? "M102 78 Q118 89 97 91" : "M102 77 Q117 88 96 90"} />
      </g>
    );
  }
  return (
    <g fill="none" stroke="var(--character-ink)" strokeWidth="7" strokeLinecap="round">
      <path d="M38 75 Q22 82 22 96" />
      <path d="M102 75 Q118 82 118 96" />
    </g>
  );
}

function Milo({ mood }: { mood: CharacterMood }) {
  return (
    <g className="character-art">
      <ellipse cx="70" cy="127" rx="34" ry="5" fill="var(--character-ink)" opacity="0.12" stroke="none" />
      <path d="M70 22 V12" stroke="var(--character-ink)" strokeWidth="4" strokeLinecap="round" />
      <path d="m70 5 2.4 4.4 4.6.8-3.3 3.3.7 4.7-4.4-2.2-4.4 2.2.7-4.7L63 10.2l4.6-.8Z" fill="var(--character-primary)" />
      <Arms mood={mood} variant="milo" />
      <path d="M53 108 L50 121 M87 108 L90 121" stroke="var(--character-ink)" strokeWidth="8" strokeLinecap="round" />
      <path d="M43 122 H57 M83 122 H97" stroke="var(--character-ink)" strokeWidth="7" strokeLinecap="round" />
      <path d="M36 38 Q36 24 51 22 H89 Q104 24 104 39 V84 Q104 106 84 110 H56 Q36 106 36 84Z" fill="var(--character-soft)" stroke="var(--character-ink)" strokeWidth="4" />
      <rect x="46" y="35" width="48" height="36" rx="16" fill="var(--character-paper)" />
      <g transform="translate(46 35)"><Face mood={mood} /></g>
      <circle cx="70" cy="88" r="11" fill="none" stroke="var(--character-ink)" strokeWidth="2.5" />
      <path d="M70 81 L72.4 86.2 78 86.8 73.8 90.4 70 94 66.2 90.4 62 86.8 67.6 86.2Z" fill="var(--character-primary)" />
    </g>
  );
}

function Nori({ mood }: { mood: CharacterMood }) {
  return (
    <g className="character-art">
      <ellipse cx="70" cy="127" rx="34" ry="5" fill="var(--character-ink)" opacity="0.12" stroke="none" />
      <Arms mood={mood} variant="nori" />
      <path d="M52 110 L49 121 M88 110 L91 121" stroke="var(--character-ink)" strokeWidth="8" strokeLinecap="round" />
      <path d="M41 122 H56 M84 122 H99" stroke="var(--character-ink)" strokeWidth="7" strokeLinecap="round" />
      <rect x="31" y="22" width="78" height="91" rx="17" fill="var(--character-soft)" stroke="var(--character-ink)" strokeWidth="4" />
      <rect x="41" y="33" width="58" height="33" rx="8" fill="var(--character-paper)" stroke="var(--character-ink)" strokeWidth="2.5" />
      <svg x="44" y="33" width="52" height="33" viewBox="0 0 48 36"><Face mood={mood} /></svg>
      <g fill="var(--character-primary)">
        <rect x="45" y="75" width="10" height="8" rx="2" />
        <rect x="65" y="75" width="10" height="8" rx="2" />
        <rect x="85" y="75" width="10" height="8" rx="2" />
        <rect x="45" y="90" width="10" height="8" rx="2" />
        <rect x="65" y="90" width="10" height="8" rx="2" />
        <rect x="85" y="90" width="10" height="8" rx="2" opacity="0.55" />
      </g>
      <path d="M47 79 H53 M87 94 H93 M89 90 V98" stroke="var(--character-paper)" strokeWidth="1.5" strokeLinecap="round" />
    </g>
  );
}

function Bit({ mood }: { mood: CharacterMood }) {
  return (
    <g className="character-art">
      <ellipse cx="70" cy="127" rx="32" ry="5" fill="var(--character-ink)" opacity="0.12" stroke="none" />
      <path d="M47 28 L41 17 M93 28 L99 17" stroke="var(--character-ink)" strokeWidth="4" strokeLinecap="round" />
      <rect x="36" y="11" width="10" height="10" rx="2" fill="var(--character-primary)" />
      <rect x="94" y="11" width="10" height="10" rx="2" fill="var(--character-primary)" />
      <Arms mood={mood} variant="bit" />
      <path d="M53 108 L49 121 M87 108 L91 121" stroke="var(--character-ink)" strokeWidth="8" strokeLinecap="round" />
      <path d="M41 122 H56 M84 122 H99" stroke="var(--character-ink)" strokeWidth="7" strokeLinecap="round" />
      <path d="M45 82 H95 L104 105 Q105 111 98 111 H42 Q35 111 36 105Z" fill="var(--character-soft)" stroke="var(--character-ink)" strokeWidth="4" strokeLinejoin="round" />
      <rect x="29" y="25" width="82" height="62" rx="15" fill="var(--character-soft)" stroke="var(--character-ink)" strokeWidth="4" />
      <rect x="38" y="34" width="64" height="42" rx="8" fill="var(--character-paper)" />
      <svg x="40" y="35" width="60" height="40" viewBox="0 0 48 36"><Face mood={mood} pixel /></svg>
      <path d="m62 94 8 7-8 7 M77 108 H87" fill="none" stroke="var(--character-ink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

const MOOD_BADGES: Record<CharacterMood, string> = {
  idle: "",
  wave: "HI",
  thinking: "?",
  focused: "...",
  happy: "OK",
  celebrate: "UP",
};

export function CharacterAvatar({
  character,
  mood = "idle",
  size = 96,
  className = "",
  title,
}: CharacterAvatarProps) {
  const definition = characterFor(character);
  const art: Record<CharacterId, ReactNode> = {
    milo: <Milo mood={mood} />,
    nori: <Nori mood={mood} />,
    bit: <Bit mood={mood} />,
  };
  const palette = definition.palette;
  const style = {
    width: size,
    height: size,
    "--character-ink": palette.ink,
    "--character-primary": palette.primary,
    "--character-soft": palette.soft,
    "--character-paper": palette.paper,
  } as CSSProperties;

  return (
    <span className={`character-avatar character-avatar-${mood} ${className}`} style={style}>
      <svg
        className="character-illustration"
        viewBox="0 0 140 140"
        fill="none"
        role={title ? "img" : undefined}
        aria-label={title}
        aria-hidden={title ? undefined : true}
      >
        {art[definition.id]}
      </svg>
      {mood !== "idle" && (
        <span className="character-badge" aria-hidden="true">{MOOD_BADGES[mood]}</span>
      )}
    </span>
  );
}
