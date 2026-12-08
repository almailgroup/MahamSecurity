package solutions.maham.platform

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Address
import android.location.Geocoder
import android.location.Location
import android.location.LocationManager
import android.os.Build
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import com.google.android.gms.location.CurrentLocationRequest
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import dagger.hilt.android.qualifiers.ApplicationContext
import java.io.IOException
import java.util.Locale
import javax.inject.Inject
import javax.inject.Singleton
import kotlin.coroutines.cancellation.CancellationException
import kotlin.coroutines.resume
import kotlin.time.Duration
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import solutions.maham.core.location.DeviceLocator
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.location.FoundPlace
import solutions.maham.core.location.PlaceAddress
import solutions.maham.core.location.PlaceFinder
import solutions.maham.core.location.PlaceNamer
import solutions.maham.di.IoDispatcher

/**
 * The phone's position from the fused location provider, named by the platform geocoder, which
 * also names stored positions and finds places by name. The geocoder needs no key of the app's
 * own; a phone without one finds nothing.
 *
 * A position is tried three ways, as the Flutter app does: precise within fifteen seconds,
 * then balanced within eight, then the last one the phone remembers.
 */
@Singleton
class FusedDeviceLocator @Inject constructor(
    @ApplicationContext private val context: Context,
    @IoDispatcher private val io: CoroutineDispatcher,
) : DeviceLocator, PlaceNamer, PlaceFinder {

    private val client by lazy { LocationServices.getFusedLocationProviderClient(context) }

    override fun hasPermission(): Boolean = LOCATION_PERMISSIONS.any { permission ->
        ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED
    }

    override fun isLocationServiceOn(): Boolean {
        val manager = ContextCompat.getSystemService(context, LocationManager::class.java) ?: return false
        return LocationManagerCompat.isLocationEnabled(manager)
    }

    override suspend fun currentPlace(): DevicePlace? {
        val location = locate() ?: return null
        return DevicePlace(
            latitude = location.latitude,
            longitude = location.longitude,
            address = addressOf(DevicePosition(location.latitude, location.longitude)),
            accuracyMeters = if (location.hasAccuracy()) location.accuracy.toDouble() else null,
        )
    }

    override suspend fun addressOf(position: DevicePosition): PlaceAddress? = withContext(io) { geocode(position) }

    override suspend fun search(query: String, limit: Int): List<FoundPlace> {
        val text = query.trim()
        if (text.isEmpty() || limit <= 0) return emptyList()
        return withContext(io) { lookUp(text, limit) }.mapNotNull { address ->
            if (!address.hasLatitude() || !address.hasLongitude()) return@mapNotNull null
            FoundPlace(DevicePosition(address.latitude, address.longitude), address.toPlaceAddress())
        }
    }

    override suspend fun currentPosition(): DevicePosition? =
        locate()?.let { DevicePosition(it.latitude, it.longitude) }

    private suspend fun locate(): Location? {
        if (!hasPermission() || !isLocationServiceOn()) return null
        return fresh(Priority.PRIORITY_HIGH_ACCURACY, PRECISE_LIMIT)
            ?: fresh(Priority.PRIORITY_BALANCED_POWER_ACCURACY, BALANCED_LIMIT)
            ?: remembered()
    }

    // The permission is checked by the caller, and a revocation in between is caught here.
    @SuppressLint("MissingPermission")
    private suspend fun fresh(priority: Int, limit: Duration): Location? {
        val cancellation = CancellationTokenSource()
        val request = CurrentLocationRequest.Builder()
            .setPriority(priority)
            .setDurationMillis(limit.inWholeMilliseconds)
            .build()
        return try {
            // The provider gives up by itself at the limit; the timeout covers a provider that does not.
            withTimeoutOrNull(limit + GRACE) {
                try {
                    client.getCurrentLocation(request, cancellation.token).await()
                } finally {
                    // Stops the provider when the wait was cut short; does nothing after an answer.
                    cancellation.cancel()
                }
            }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            null
        }
    }

    @SuppressLint("MissingPermission")
    private suspend fun remembered(): Location? = try {
        client.lastLocation.await()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (_: Exception) {
        null
    }

    private suspend fun geocode(position: DevicePosition): PlaceAddress? {
        if (!Geocoder.isPresent()) return null
        val geocoder = Geocoder(context, Locale.getDefault())
        val found = try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                suspendCancellableCoroutine { continuation ->
                    geocoder.getFromLocation(
                        position.latitude,
                        position.longitude,
                        1,
                        object : Geocoder.GeocodeListener {
                            override fun onGeocode(addresses: MutableList<Address>) {
                                if (continuation.isActive) continuation.resume(addresses.firstOrNull())
                            }

                            override fun onError(errorMessage: String?) {
                                if (continuation.isActive) continuation.resume(null)
                            }
                        },
                    )
                }
            } else {
                @Suppress("DEPRECATION")
                geocoder.getFromLocation(position.latitude, position.longitude, 1)?.firstOrNull()
            }
        } catch (_: IOException) {
            null
        } catch (_: IllegalArgumentException) {
            null
        }
        return found?.toPlaceAddress()
    }

    private suspend fun lookUp(text: String, limit: Int): List<Address> {
        if (!Geocoder.isPresent()) return emptyList()
        val geocoder = Geocoder(context, Locale.getDefault())
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                suspendCancellableCoroutine { continuation ->
                    geocoder.getFromLocationName(
                        text,
                        limit,
                        object : Geocoder.GeocodeListener {
                            override fun onGeocode(addresses: MutableList<Address>) {
                                if (continuation.isActive) continuation.resume(addresses.toList())
                            }

                            override fun onError(errorMessage: String?) {
                                if (continuation.isActive) continuation.resume(emptyList())
                            }
                        },
                    )
                }
            } else {
                @Suppress("DEPRECATION")
                geocoder.getFromLocationName(text, limit).orEmpty()
            }
        } catch (_: IOException) {
            emptyList()
        } catch (_: IllegalArgumentException) {
            emptyList()
        }
    }

    companion object {
        /** What to ask the user for; either one is enough to place the phone. */
        val LOCATION_PERMISSIONS = arrayOf(
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION,
        )

        private val PRECISE_LIMIT = 15.seconds
        private val BALANCED_LIMIT = 8.seconds
        private val GRACE = 2.seconds
    }
}

/** The parts the Flutter geocoding plugin reads from an Android address, under the same names. */
private fun Address.toPlaceAddress(): PlaceAddress = PlaceAddress.of(
    name = featureName,
    // The plugin's "street" is the first comma-separated part of the first address line.
    street = (if (maxAddressLineIndex >= 0) getAddressLine(0) else null)?.substringBefore(',')?.trim(),
    district = subLocality,
    city = locality,
    state = adminArea,
    postalCode = postalCode,
    country = countryName,
    countryCode = countryCode,
)
