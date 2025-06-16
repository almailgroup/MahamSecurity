"use client"

import React, { useState, useEffect } from "react"
import { X } from "lucide-react"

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

interface LocationEntry {
    id: string
    type: 'checkin' | 'checkout'
    time: string
    address: string
    coordinates: [number, number]
    attendanceId: string
}

const MapViewModal: React.FC<MapViewModalProps> = ({ attendances, guardName, date, onClose }) => {
    const [selectedLocation, setSelectedLocation] = useState<LocationEntry | null>(null)
    const [allLocations, setAllLocations] = useState<LocationEntry[]>([])
    
    // Process all locations from attendances
    useEffect(() => {
        const locations: LocationEntry[] = []
        
        attendances.forEach(attendance => {
            // Add check-in location
            if (attendance?.checkInLocation?.location?.coordinates?.length === 2) {
                locations.push({
                    id: `checkin-${attendance?._id}`,
                    type: 'checkin',
                    time: new Date(attendance?.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    address: attendance?.checkInLocation?.address?.fullAddress,
                    coordinates: [
                        attendance?.checkInLocation?.location?.coordinates[0],
                        attendance?.checkInLocation?.location?.coordinates[1]
                    ],
                    attendanceId: attendance?._id
                })
            }
            
            // Add check-out location
            if (attendance?.checkOut && 
                attendance?.checkOutLocation?.location?.coordinates?.length === 2 &&
                attendance?.checkOutLocation?.location?.coordinates[0] !== 0 &&
                attendance?.checkOutLocation?.location?.coordinates[1] !== 0) {
                locations.push({
                    id: `checkout-${attendance?._id}`,
                    type: 'checkout',
                    time: new Date(attendance?.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    address: attendance?.checkOutLocation?.address?.fullAddress,
                    coordinates: [
                        attendance?.checkOutLocation?.location?.coordinates[0],
                        attendance?.checkOutLocation?.location?.coordinates[1]
                    ],
                    attendanceId: attendance?._id
                })
            }
        })
        
        setAllLocations(locations)
        if (locations?.length > 0) {
            setSelectedLocation(locations[0])
        }
    }, [attendances])

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        })
    }

    const handleLocationSelect = (location: LocationEntry) => {
        setSelectedLocation(location)
    }

    // Generate Google Maps embed URL
    const getGoogleMapsUrl = (location: LocationEntry) => {
        const lat = location.coordinates[1]
        const lng = location.coordinates[0]
        const zoom = 16
        
        // Using Google Maps embed URL format that doesn't require API key
        return `https://maps.google.com/maps?width=100%&height=100%&hl=en&q=${lat},${lng}&t=&z=${zoom}&ie=UTF8&iwloc=B&output=embed`
    }

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
            <div className="bg-white w-full max-w-6xl h-[80vh] rounded-lg overflow-hidden flex flex-col">
                {/* Header */}
                <div className="bg-gray-800 text-white px-4 py-3 flex justify-between items-center">
                    <h2 className="text-lg font-medium">
                        MAP VIEW - {formatDate(date)} - {guardName}
                    </h2>
                    <button onClick={onClose} className="text-white hover:text-gray-300">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="flex flex-1 overflow-hidden">
                    {/* Left sidebar with locations */}
                    <div className="w-64 bg-gray-900 text-white overflow-y-auto">
                        <div className="p-4 border-b border-gray-700">
                            <h3 className="text-sm font-medium text-gray-300">WEB CLOCK IN</h3>
                        </div>
                        
                        {allLocations.map((location) => (
                            <div
                                key={location.id}
                                className={`cursor-pointer transition-colors p-4 border-b border-gray-700 flex items-center gap-3 ${
                                    selectedLocation?.id === location.id ? "bg-gray-700" : "hover:bg-gray-800"
                                }`}
                                onClick={() => handleLocationSelect(location)}
                            >
                                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                                    location.type === 'checkin' ? 'bg-green-500' : 'bg-red-500'
                                }`}>
                                    {location.type === 'checkin' ? '↓' : '↑'}
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center gap-1">
                                        <span className={`text-xs ${
                                            location.type === 'checkin' ? 'text-green-400' : 'text-red-400'
                                        }`}>✓</span>
                                        <span className="font-medium">{location.time}</span>
                                    </div>
                                    <div className="text-xs text-gray-400 truncate">
                                        {location?.address?.length > 25
                                            ? `${location?.address?.substring(0, 25)}...`
                                            : location?.address}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Map container */}
                    <div className="flex-1 bg-gray-100 relative overflow-hidden">
                        {selectedLocation ? (
                            <div className="w-full h-full relative">
                                {/* Google Maps iframe */}
                                <iframe
                                    src={getGoogleMapsUrl(selectedLocation)}
                                    width="100%"
                                    height="100%"
                                    frameBorder="0"
                                    style={{ border: 0 }}
                                    allowFullScreen
                                    loading="lazy"
                                    referrerPolicy="no-referrer-when-downgrade"
                                    title="Google Maps Location"
                                />
                                
                                {/* Location info overlay */}
                                <div className="absolute top-4 left-4 bg-white rounded-lg shadow-lg p-4 max-w-sm">
                                    <div className="flex items-center gap-2 mb-2">
                                        <div className={`w-4 h-4 rounded-full ${
                                            selectedLocation.type === 'checkin' ? 'bg-green-500' : 'bg-red-500'
                                        }`}></div>
                                        <span className="font-medium text-gray-900">
                                            {selectedLocation.type === 'checkin' ? 'Check-in' : 'Check-out'}: {selectedLocation.time}
                                        </span>
                                    </div>
                                    <p className="text-sm text-gray-600">
                                        {selectedLocation.address}
                                    </p>
                                    <div className="mt-2 text-xs text-gray-500">
                                        Coordinates: {selectedLocation.coordinates[1].toFixed(6)}, {selectedLocation.coordinates[0].toFixed(6)}
                                    </div>
                                </div>

                                {/* View in Google Maps link */}
                                <div className="absolute bottom-4 right-4">
                                    <a
                                        href={`https://www.google.com/maps?q=${selectedLocation.coordinates[1]},${selectedLocation.coordinates[0]}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-2 rounded-lg text-sm font-medium shadow-lg transition-colors"
                                    >
                                        View in Google Maps
                                    </a>
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center justify-center h-full">
                                <p className="text-gray-500 text-lg">No location data available</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default MapViewModal