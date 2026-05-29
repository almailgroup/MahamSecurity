
type mainLogoColorProps = {
  className?: string
}

const mainLogoColor = ({ ...props }: mainLogoColorProps) => {
  return (
    <svg {...props} viewBox="0 0 3237 712" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g clipPath="url(#clip0_3913_2)">
        <path d="M1190 22L1369 710H1247L1218 591H1019L988 710H869.5L1052 22H1190ZM1047 472H1189L1118.5 200L1047 472Z" fill="#3CA7FC" />
        <path d="M2212.5 22L2391.5 710H2269.5L2240.5 591H2041.5L2010.5 710H1892L2074.5 22H2212.5ZM2069.5 472H2211.5L2141 200L2069.5 472Z" fill="#3CA7FC" />
        <path d="M1421 22.5V710H1533V430H1728.5V710H1840V22.5H1728V311H1533V22.5H1421Z" fill="#3CA7FC" />
        <path d="M0 0V712H165L159.5 207L339 712H469L656 207L647 712H811V0H564L406 449.5L247 0H0Z" fill="#3CA7FC" />
        <path d="M342.5 708L204 321H356.5L406 463L567.5 4H726.5L466 708H342.5Z" fill="#006DBC" />
        <path d="M2426 0V712H2591L2585.5 207L2765 712H2895L3082 207L3073 712H3237V0H2990L2832 449.5L2673 0H2426Z" fill="#3CA7FC" />
        <path d="M2768.5 708L2630 321H2782.5L2832 463L2993.5 4H3152.5L2892 708H2768.5Z" fill="#006DBC" />
      </g>
      <defs>
        <clipPath id="clip0_3913_2">
          <rect width={3237} height={712} fill="white" />
        </clipPath>
      </defs>
    </svg>
  )
}

export default mainLogoColor