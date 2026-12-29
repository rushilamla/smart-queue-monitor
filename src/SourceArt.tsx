export function SourceArt({ type }: { type: "video" | "camera" | "wall" }) {
  return (
    <svg
      className="sourceArt"
      viewBox="0 0 240 120"
      aria-hidden="true"
      fill="none"
      stroke="#373b31"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="M18 60h204M120 6v108" stroke="#d9d7ce" strokeDasharray="3 5" />
      <path
        d="M21 23V12h13m172 0h13v11M21 97v11h13m172 0h13V97"
        stroke="#c9c7be"
      />
      {type === "video" ? (
        <g>
          <rect
            x="60"
            y="26"
            width="101"
            height="67"
            rx="5"
            fill="#e6e4d8"
            transform="rotate(-10 110 60)"
          />
          <rect x="73" y="26" width="101" height="67" rx="4" fill="#fffdf7" />
          <path d="M73 37h101M73 81h101" />
          <path d="M78 32h92M78 87h92" strokeDasharray="6 6" strokeWidth="4" />
          <path d="M114 47v24l21-12Z" stroke="#c34a21" fill="#ee7043" />
        </g>
      ) : type === "camera" ? (
        <g>
          <path d="M101 79l-6 13-14 5v4h78v-4l-14-5-6-13" fill="#d5d6c8" />
          <rect x="55" y="28" width="130" height="53" rx="26" fill="#fffdf7" />
          <circle cx="120" cy="54.5" r="26" fill="#dedfd4" />
          <circle cx="120" cy="54.5" r="19" fill="#363a32" />
          <circle cx="120" cy="54.5" r="12" stroke="#ed7246" />
          <circle cx="115" cy="50" r="4" fill="white" />
          <circle cx="167" cy="54.5" r="3" stroke="none" fill="#e65a22" />
        </g>
      ) : (
        <g>
          <rect x="60" y="18" width="120" height="76" rx="5" fill="#fffdf7" />
          {[
            [66, 24],
            [123, 24],
            [66, 59],
            [123, 59],
          ].map(([x, y], i) => (
            <g key={i} transform={"translate(" + x + " " + y + ")"}>
              <rect
                width="51"
                height="29"
                rx="1"
                fill={i === 1 ? "#ffb08c" : "#e4e4d9"}
              />
              <path d="M6 7h9M37 22h8" />
              <path d={"M" + (17 + i * 3) + " 6v17h11V6z"} strokeWidth="1.1" />
            </g>
          ))}
          <path d="M120 94v9m-25 0h50" />
        </g>
      )}
    </svg>
  );
}
