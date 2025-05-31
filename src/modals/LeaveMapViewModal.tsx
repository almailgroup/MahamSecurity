"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { X } from "lucide-react"
import moment from "moment"
import { GoogleMap, Marker, useJsApiLoader } from "@react-google-maps/api"
import type { Libraries } from "@react-google-maps/api/dist/utils/make-load-script-url"

interface Attendance {
    _id: string
    checkIn: string
    checkOut: string
    manualCheckIn: boolean
    manualCheckOut: boolean
    checkInLocation: {
        address: {
            fullAddress: string
            country: string
            state: string
            city: string
            street: string
            zipCode: string
        }
        countryId: string | null
        stateId: string | null
        cityId: string | null
        location: {
            type: string
            coordinates: number[]
        }
    }
    checkOutLocation: {
        address: {
            fullAddress: string
            country: string
            state: string
            city: string
            street: string
            zipCode: string
        }
        countryId: string | null
        stateId: string | null
        cityId: string | null
        location: {
            type: string
            coordinates: number[]
        }
    }
}

interface MapViewModalProps {
    attendances: Attendance[]
    guardName: string
    date: string
    onClose: () => void
}

const libraries: Libraries = ["places"]

const MapViewModal: React.FC<MapViewModalProps> = ({ attendances, guardName, date, onClose }) => {
    const [selectedAttendance, setSelectedAttendance] = useState<Attendance | null>(
        attendances.length > 0 ? attendances[0] : null,
    )
    const [map, setMap] = useState<google.maps.Map | null>(null)
    const [mapCenter, setMapCenter] = useState<google.maps.LatLngLiteral>({ lat: 20.5937, lng: 78.9629 })

    const containerStyle = {
        width: "100%",
        height: "100%",
    }

    const { isLoaded } = useJsApiLoader({
        id: "google-map-script",
        googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!,
        libraries,
    })

    // Set initial map center based on first attendance
    useEffect(() => {
        if (attendances.length > 0 && attendances[0].checkInLocation.location.coordinates.length === 2) {
            setMapCenter({
                lat: attendances[0].checkInLocation.location.coordinates[1],
                lng: attendances[0].checkInLocation.location.coordinates[0],
            })
        }
    }, [attendances])

    // Update map center when selected attendance changes
    useEffect(() => {
        if (selectedAttendance && map) {
            const checkInCoords = selectedAttendance.checkInLocation.location.coordinates
            if (checkInCoords.length === 2) {
                const newCenter = {
                    lat: checkInCoords[1],
                    lng: checkInCoords[0],
                }
                map.panTo(newCenter)
                setMapCenter(newCenter)

                // If we have both check-in and check-out locations, fit bounds to show both
                const checkOutCoords = selectedAttendance.checkOutLocation.location.coordinates
                if (
                    checkOutCoords.length === 2 &&
                    checkOutCoords[0] !== 0 &&
                    checkOutCoords[1] !== 0 &&
                    (checkOutCoords[0] !== checkInCoords[0] || checkOutCoords[1] !== checkInCoords[1])
                ) {
                    const bounds = new google.maps.LatLngBounds()
                    bounds.extend(new google.maps.LatLng(checkInCoords[1], checkInCoords[0]))
                    bounds.extend(new google.maps.LatLng(checkOutCoords[1], checkOutCoords[0]))
                    map.fitBounds(bounds)
                }
            }
        }
    }, [selectedAttendance, map])

    const onLoad = (mapInstance: google.maps.Map) => {
        setMap(mapInstance)
    }

    const onUnmount = () => {
        setMap(null)
    }

    // Handle attendance selection
    const handleAttendanceSelect = (attendance: Attendance) => {
        setSelectedAttendance(attendance)
    }

    // Get markers for the selected attendance
    const getMarkersForAttendance = (attendance: Attendance) => {
        const markers = []

        // Check-in marker
        if (attendance.checkInLocation.location.coordinates.length === 2) {
            markers.push({
                id: `checkin-${attendance._id}`,
                position: {
                    lat: attendance.checkInLocation.location.coordinates[1],
                    lng: attendance.checkInLocation.location.coordinates[0],
                },
                type: "checkin",
                title: `Check-in: ${moment(attendance.checkIn).format("h:mm A")}`,
                address: attendance.checkInLocation.address.fullAddress,
            })
        }

        // Check-out marker
        if (
            attendance.checkOutLocation.location.coordinates.length === 2 &&
            attendance.checkOutLocation.location.coordinates[0] !== 0 &&
            attendance.checkOutLocation.location.coordinates[1] !== 0
        ) {
            markers.push({
                id: `checkout-${attendance._id}`,
                position: {
                    lat: attendance.checkOutLocation.location.coordinates[1],
                    lng: attendance.checkOutLocation.location.coordinates[0],
                },
                type: "checkout",
                title: `Check-out: ${moment(attendance.checkOut).format("h:mm A")}`,
                address: attendance.checkOutLocation.address.fullAddress,
            })
        }

        return markers
    }

    const mapOptions = {
        mapTypeControl: false,
        streetViewControl: false,
        rotateControl: false,
        fullscreenControl: true,
        disableDefaultUI: false,
        clickableIcons: false,
        gestureHandling: "greedy" as const,
        styles: [
            {
                featureType: "poi.business",
                elementType: "labels",
                stylers: [
                    {
                        visibility: "off",
                    },
                ],
            },
        ],
    }

    if (!isLoaded) {
        return (
            <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
                <div className="bg-white w-full max-w-6xl h-[80vh] rounded-lg overflow-hidden flex flex-col">
                    <div className="bg-gray-800 text-white px-4 py-3 flex justify-between items-center">
                        <h2 className="text-lg font-medium">
                            MAP VIEW - {moment(date).format("DD MMM YYYY")} - {guardName}
                        </h2>
                        <button onClick={onClose} className="text-white hover:text-gray-300">
                            <X className="h-5 w-5" />
                        </button>
                    </div>
                    <div className="flex-1 flex items-center justify-center">
                        <p className="text-gray-500">Loading map...</p>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
            <div className="bg-white w-full max-w-6xl h-[80vh] rounded-lg overflow-hidden flex flex-col">
                {/* Header */}
                <div className="bg-gray-800 text-white px-4 py-3 flex justify-between items-center">
                    <h2 className="text-lg font-medium">
                        MAP VIEW - {moment(date).format("DD MMM YYYY")} - {guardName}
                    </h2>
                    <button onClick={onClose} className="text-white hover:text-gray-300">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="flex flex-1 overflow-hidden">
                    {/* Left sidebar with check-in/check-out times */}
                    <div className="w-64 bg-gray-900 text-white overflow-y-auto">
                        <div className="p-4 border-b border-gray-700">
                            <h3 className="text-sm font-medium text-gray-300">WEB CLOCK IN</h3>
                        </div>
                        {attendances.map((attendance, index) => (
                            <div
                                key={attendance._id}
                                className={`cursor-pointer transition-colors ${selectedAttendance?._id === attendance._id ? "bg-gray-700" : "hover:bg-gray-800"
                                    }`}
                                onClick={() => handleAttendanceSelect(attendance)}
                            >
                                {/* Check-in entry */}
                                <div className="p-4 border-b border-gray-700 flex items-center gap-3">
                                    <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center text-xs font-medium">
                                        ↓
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex items-center gap-1">
                                            <span className="text-green-400 text-xs">✓</span>
                                            <span className="font-medium">{moment(attendance.checkIn).format("h:mm A")}</span>
                                        </div>
                                        <div className="text-xs text-gray-400 truncate">
                                            {attendance.checkInLocation.address.fullAddress.length > 25
                                                ? `${attendance.checkInLocation.address.fullAddress.substring(0, 25)}...`
                                                : attendance.checkInLocation.address.fullAddress}
                                        </div>
                                    </div>
                                </div>

                                {/* Check-out entry */}
                                {attendance.checkOut && (
                                    <div className="p-4 border-b border-gray-700 flex items-center gap-3">
                                        <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center text-xs font-medium">
                                            ↑
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex items-center gap-1">
                                                <span className="text-red-400 text-xs">✓</span>
                                                <span className="font-medium">{moment(attendance.checkOut).format("h:mm A")}</span>
                                            </div>
                                            <div className="text-xs text-gray-400 truncate">
                                                {attendance.checkOutLocation.address.fullAddress.length > 25
                                                    ? `${attendance.checkOutLocation.address.fullAddress.substring(0, 25)}...`
                                                    : attendance.checkOutLocation.address.fullAddress}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* Map container */}
                    <div className="flex-1 relative">
                        <GoogleMap
                            mapContainerStyle={containerStyle}
                            center={mapCenter}
                            zoom={15}
                            onLoad={onLoad}
                            onUnmount={onUnmount}
                            options={mapOptions}
                        >
                            {selectedAttendance &&
                                getMarkersForAttendance(selectedAttendance).map((marker) => (
                                    <Marker
                                        key={marker.id}
                                        position={marker.position}
                                        title={marker.title}
                                        icon={{
                                            url:
                                                marker.type === "checkin"
                                                    ? "http://maps.google.com/mapfiles/ms/icons/green-dot.png"
                                                    : "http://maps.google.com/mapfiles/ms/icons/red-dot.png",
                                            scaledSize: new google.maps.Size(32, 32),
                                        }}
                                    />
                                ))}
                        </GoogleMap>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default MapViewModal
