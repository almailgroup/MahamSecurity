
type logoIconProps = {
    className?: string
}

function LogoIcon({ ...props }: logoIconProps) {
    return (
        <svg {...props} viewBox="0 0 126 82" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M75.25 0V82H88.5569V48.7507H111.784V82H125.032V0H111.725V34.6197H88.5569V0H75.25Z" fill="#C0C0C0"/>
            <path d="M0 0V82H19.013L18.3792 23.8399L39.063 82H54.0429L75.591 23.8399L74.5539 82H84.4516V0H64.9898L46.7834 51.7683L28.4618 0H0Z" fill="#C0C0C0"/>
            <path d="M39.4662 81.5394L23.5068 36.9691H41.0794L46.7833 53.3231L65.393 0.460693H83.7146L53.6971 81.5394H39.4662Z" fill="#3D3D3D"/>
        </svg>
    )
}

export default LogoIcon