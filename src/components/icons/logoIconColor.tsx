
type logoIconColorProps = {
    className?: string
}

function LogoIconColor({ ...props }: logoIconColorProps) {
    return (
        <svg {...props} viewBox="0 0 1177 712" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M705 0V712H817V422.022H1012.5V712H1177V0H1012V298.781H817V0H705Z" fill="#3CA7FC" />
            <path d="M0 0V712H165L159.5 207L339 712H469L656 207L647 712H811V0H564L406 449.5L247 0H0Z" fill="#3CA7FC" />
            <path d="M342.5 708L204 321H356.5L406 463L567.5 4H726.5L466 708H342.5Z" fill="#006DBC" />
        </svg>
    )
}

export default LogoIconColor