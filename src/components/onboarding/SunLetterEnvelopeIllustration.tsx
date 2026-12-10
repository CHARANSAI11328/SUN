"use client";

export function SunLetterEnvelopeIllustration() {
  return (
    <svg
      width="248"
      height="138"
      viewBox="0 0 248 138"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="ob1-illustration"
      aria-hidden="true"
    >
      {/* Soft ground shadow */}
      <ellipse cx="124" cy="126" rx="68" ry="7" fill="#E8DDF2" opacity="0.65" />

      {/* Left botanical leaves & lavender sprigs */}
      <g opacity="0.95">
        <path
          d="M78 118C66 108 52 96 42 84"
          stroke="#8AA77B"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <ellipse
          cx="54"
          cy="104"
          rx="14"
          ry="6"
          transform="rotate(-18 54 104)"
          fill="#ADC5A3"
        />
        <ellipse
          cx="46"
          cy="90"
          rx="12"
          ry="5"
          transform="rotate(-38 46 90)"
          fill="#BDD2B3"
        />
        <ellipse
          cx="66"
          cy="112"
          rx="13"
          ry="5.5"
          transform="rotate(8 66 112)"
          fill="#9EB992"
        />
        {/* Left lavender stems */}
        <path
          d="M66 106C62 90 58 74 56 58"
          stroke="#89A47C"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="56" cy="57" r="3.4" fill="#A58BCB" />
        <circle cx="53" cy="63" r="3" fill="#B69ED8" />
        <circle cx="59" cy="65" r="3" fill="#9B7EC4" />
        <circle cx="55" cy="71" r="3.2" fill="#B69ED8" />
        <circle cx="61" cy="73" r="2.8" fill="#A58BCB" />
        <path
          d="M72 108C70 94 69 80 69 68"
          stroke="#89A47C"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="69" cy="67" r="3" fill="#B69ED8" />
        <circle cx="66" cy="73" r="2.8" fill="#A58BCB" />
        <circle cx="72" cy="75" r="2.8" fill="#C4B0E2" />
      </g>

      {/* Right botanical leaves & lavender sprigs */}
      <g opacity="0.95">
        <path
          d="M170 118C182 108 196 96 206 84"
          stroke="#8AA77B"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <ellipse
          cx="194"
          cy="104"
          rx="14"
          ry="6"
          transform="rotate(18 194 104)"
          fill="#ADC5A3"
        />
        <ellipse
          cx="202"
          cy="90"
          rx="12"
          ry="5"
          transform="rotate(38 202 90)"
          fill="#BDD2B3"
        />
        <ellipse
          cx="182"
          cy="112"
          rx="13"
          ry="5.5"
          transform="rotate(-8 182 112)"
          fill="#9EB992"
        />
        <path
          d="M182 106C186 90 190 74 192 58"
          stroke="#89A47C"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="192" cy="57" r="3.4" fill="#A58BCB" />
        <circle cx="195" cy="63" r="3" fill="#B69ED8" />
        <circle cx="189" cy="65" r="3" fill="#9B7EC4" />
        <circle cx="193" cy="71" r="3.2" fill="#B69ED8" />
        <circle cx="187" cy="73" r="2.8" fill="#A58BCB" />
      </g>

      {/* Top-left warm golden sparkles */}
      <path
        d="M66 36L73 41M62 46L70 48M75 29L79 36"
        stroke="#EAB965"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Envelope back & open top flap */}
      <path
        d="M80 56L118 27C121.5 24.3 126.5 24.3 130 27L168 56V116C168 120.4 164.4 124 160 124H88C83.6 124 80 120.4 80 116V56Z"
        fill="#D6C2EC"
        stroke="#A488C9"
        strokeWidth="1.8"
      />
      <path
        d="M82 56L120 29C122.4 27.3 125.6 27.3 128 29L166 56L124 84L82 56Z"
        fill="#C9B0E5"
      />

      {/* Cream letter card peeking out */}
      <g transform="rotate(-3 124 62)">
        <rect
          x="90"
          y="34"
          width="68"
          height="58"
          rx="6"
          fill="#FFF7EB"
          stroke="#EBD8C3"
          strokeWidth="1.5"
        />
        {/* Rising sun on letter */}
        <path
          d="M113 58C113 52 117.8 47 124 47C130.2 47 135 52 135 58H113Z"
          fill="#F5C469"
        />
        <path
          d="M124 40V43M113 44L115 46M135 44L133 46M108 53L111 54M140 53L137 54"
          stroke="#E9B456"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Wavy letter lines */}
        <path
          d="M104 65C111 63 118 67 125 65C132 63 139 66 144 65"
          stroke="#C5B3D9"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M106 73C113 71 120 75 127 73C133 71 138 74 142 73"
          stroke="#C5B3D9"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Tiny pink heart top-right of card */}
        <path
          d="M148 41.5C146.7 40.2 144.6 40.5 143.9 42C143.2 43.5 144.2 45.5 148 48C151.8 45.5 152.8 43.5 152.1 42C151.4 40.5 149.3 40.2 148 41.5Z"
          fill="#F8D2DC"
          stroke="#E58EA6"
          strokeWidth="1.4"
        />
      </g>

      {/* Envelope front pocket */}
      <path
        d="M80 57L124 89L168 57V116C168 120.4 164.4 124 160 124H88C83.6 124 80 120.4 80 116V57Z"
        fill="url(#envFrontGrad)"
        stroke="#B398D4"
        strokeWidth="1.6"
      />
      <path
        d="M82 122L115 92M166 122L133 92"
        stroke="#C5ADE2"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Pink heart wax seal */}
      <circle
        cx="124"
        cy="93"
        r="10.5"
        fill="#F6D5DF"
        stroke="#E4A4B8"
        strokeWidth="1.5"
      />
      <path
        d="M124 90.2C122.4 88.6 119.8 89 119 90.8C118.2 92.6 119.5 95 124 98C128.5 95 129.8 92.6 129 90.8C128.2 89 125.6 88.6 124 90.2Z"
        fill="#E97B97"
      />

      {/* Left pink blossom */}
      <g transform="translate(74, 112)">
        <circle cx="0" cy="-6" r="4.5" fill="#FADCE5" />
        <circle cx="5.7" cy="-1.8" r="4.5" fill="#FADCE5" />
        <circle cx="3.5" cy="4.8" r="4.5" fill="#FADCE5" />
        <circle cx="-3.5" cy="4.8" r="4.5" fill="#FADCE5" />
        <circle cx="-5.7" cy="-1.8" r="4.5" fill="#FADCE5" />
        <circle cx="0" cy="0" r="3" fill="#F5C979" />
      </g>

      {/* Right small pink blossom */}
      <g transform="translate(194, 108) scale(0.75)">
        <circle cx="0" cy="-6" r="4.5" fill="#FADCE5" />
        <circle cx="5.7" cy="-1.8" r="4.5" fill="#FADCE5" />
        <circle cx="3.5" cy="4.8" r="4.5" fill="#FADCE5" />
        <circle cx="-3.5" cy="4.8" r="4.5" fill="#FADCE5" />
        <circle cx="-5.7" cy="-1.8" r="4.5" fill="#FADCE5" />
        <circle cx="0" cy="0" r="3" fill="#F5C979" />
      </g>

      <defs>
        <linearGradient
          id="envFrontGrad"
          x1="124"
          y1="57"
          x2="124"
          y2="124"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#E5D5F5" />
          <stop offset="1" stopColor="#D3BBE9" />
        </linearGradient>
      </defs>
    </svg>
  );
}
