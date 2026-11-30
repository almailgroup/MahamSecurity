import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:geocoding/geocoding.dart';
import 'package:geolocator/geolocator.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_models.dart';

class ChatLocationPicker extends StatefulWidget {
  const ChatLocationPicker({super.key});

  static Future<ChatPendingLocation?> open(BuildContext context) {
    return Navigator.of(context).push<ChatPendingLocation>(MaterialPageRoute(builder: (_) => const ChatLocationPicker()));
  }

  @override
  State<ChatLocationPicker> createState() => _ChatLocationPickerState();
}

class _ChatLocationPickerState extends State<ChatLocationPicker> {
  Position? _position;
  String _address = '';
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) {
        throw StateError('denied');
      }
      if (!await Geolocator.isLocationServiceEnabled()) throw StateError('disabled');
      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 15)),
      );
      final marks = await placemarkFromCoordinates(position.latitude, position.longitude);
      final place = marks.isEmpty ? null : marks.first;
      final address = [
        place?.name,
        place?.street,
        place?.subLocality,
        place?.locality,
        place?.administrativeArea,
        place?.postalCode,
        place?.country,
      ].where((part) => part != null && part.trim().isNotEmpty).join(', ');
      if (!mounted) return;
      setState(() {
        _position = position;
        _address = address;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'location_required';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final position = _position;
    return Scaffold(
      appBar: CustomAppBar(title: l10n.selectLocation),
      body: Stack(
        children: [
          if (position != null)
            GoogleMap(
              initialCameraPosition: CameraPosition(target: LatLng(position.latitude, position.longitude), zoom: 16),
              myLocationEnabled: true,
              myLocationButtonEnabled: false,
              zoomControlsEnabled: false,
              markers: {
                Marker(markerId: const MarkerId('current'), position: LatLng(position.latitude, position.longitude)),
              },
            )
          else
            const Center(child: CircularProgressIndicator()),
          if (_error != null)
            Center(child: Text(l10n.locationRequired, style: context.textTheme.bodyMedium, textAlign: TextAlign.center)),
          if (position != null)
            Positioned(
              left: Spacing.normal,
              right: Spacing.normal,
              bottom: Spacing.large + MediaQuery.viewPaddingOf(context).bottom,
              child: Material(
                color: colorScheme.primary,
                borderRadius: ShapeBorderRadius.medium,
                child: InkWell(
                  onTap: _loading
                      ? null
                      : () => Navigator.pop(
                          context,
                          ChatPendingLocation(
                            latitude: position.latitude,
                            longitude: position.longitude,
                            address: _address,
                            accuracy: position.accuracy,
                          ),
                        ),
                  borderRadius: ShapeBorderRadius.medium,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                l10n.chatSendCurrentLocation,
                                style: context.textTheme.titleSmall?.copyWith(color: colorScheme.onPrimary),
                              ),
                              Text(
                                l10n.chatAccurateTo(position.accuracy.toStringAsFixed(2)),
                                style: context.textTheme.bodySmall?.copyWith(color: colorScheme.onPrimary.applyOpacity(0.8)),
                              ),
                            ],
                          ),
                        ),
                        Icon(Icons.chevron_right, color: colorScheme.onPrimary),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class ChatLocationMapView extends StatelessWidget {
  const ChatLocationMapView({super.key, required this.latitude, required this.longitude, this.address = ''});

  final double latitude;
  final double longitude;
  final String address;

  static Future<void> open(BuildContext context, {required double latitude, required double longitude, String address = ''}) {
    return Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => ChatLocationMapView(latitude: latitude, longitude: longitude, address: address),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final target = LatLng(latitude, longitude);
    return Scaffold(
      appBar: CustomAppBar(title: context.localizations.location),
      body: GoogleMap(
        initialCameraPosition: CameraPosition(target: target, zoom: 16),
        myLocationButtonEnabled: false,
        zoomControlsEnabled: false,
        markers: {Marker(markerId: const MarkerId('shared'), position: target)},
      ),
    );
  }
}

class ChatLocationPreview extends StatelessWidget {
  const ChatLocationPreview({super.key, required this.latitude, required this.longitude, this.height = 140, this.onTap});

  final double latitude;
  final double longitude;
  final double height;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final target = LatLng(latitude, longitude);
    return ClipRRect(
      borderRadius: ShapeBorderRadius.small,
      child: SizedBox(
        height: height,
        width: double.infinity,
        child: Stack(
          children: [
            GoogleMap(
              initialCameraPosition: CameraPosition(target: target, zoom: 15),
              liteModeEnabled: true,
              zoomControlsEnabled: false,
              myLocationButtonEnabled: false,
              mapToolbarEnabled: false,
              compassEnabled: false,
              markers: {Marker(markerId: MarkerId('preview-$latitude-$longitude'), position: target)},
            ),
            Positioned.fill(
              child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: onTap),
            ),
          ],
        ),
      ),
    );
  }
}
