export function SourceArt({ type }: { type: "video" | "camera" | "wall" }) {
  return (
    <svg
      className="sourceArt"
      viewBox="0 0 240 120"
      aria-hidden="true"
      fill="none"
      stroke="#174987"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="M18 60h204M120 6v108" stroke="#b7cff8" strokeDasharray="3 5" />
      <path
        d="M21 23V12h13m172 0h13v11M21 97v11h13m172 0h13V97"
        stroke="#95a9ca"
      />
      {type === "video" ? (
        <g>
          <rect
            x="60"
            y="26"
            width="101"
            height="67"
            rx="5"
            fill="#d2e4ff"
            transform="rotate(-10 110 60)"
          />
          <rect x="73" y="26" width="101" height="67" rx="4" fill="#fafdff" />
          <path d="M73 37h101M73 81h101" />
          <path d="M78 32h92M78 87h92" strokeDasharray="6 6" strokeWidth="4" />
          <path d="M114 47v24l21-12Z" stroke="#225ce4" fill="#225ce4" />
        </g>
      ) : type === "camera" ? (
        <g>
          <path d="M101 79l-6 13-14 5v4h78v-4l-14-5-6-13" fill="#d2e4ff" />
          <rect x="55" y="28" width="130" height="53" rx="26" fill="#fafdff" />
          <circle cx="120" cy="54.5" r="26" fill="#d2e4ff" />
          <circle cx="120" cy="54.5" r="19" fill="#101318" />
          <circle cx="120" cy="54.5" r="12" stroke="#225ce4" />
          <circle cx="115" cy="50" r="4" fill="white" />
          <circle cx="167" cy="54.5" r="3" stroke="none" fill="#225ce4" />
        </g>
      ) : (
        <g>
          <rect x="60" y="18" width="120" height="76" rx="5" fill="#fafdff" />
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
                fill={i === 1 ? "#3680fa" : "#d2e4ff"}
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
