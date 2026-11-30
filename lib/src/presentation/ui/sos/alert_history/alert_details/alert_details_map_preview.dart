import 'package:flutter/material.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class AlertDetailsMapPreview extends StatelessWidget {
  const AlertDetailsMapPreview({super.key, required this.latitude, required this.longitude});

  final double latitude;
  final double longitude;

  static const MarkerId _markerId = MarkerId('sos_alert_details_location');

  @override
  Widget build(BuildContext context) {
    final target = LatLng(latitude, longitude);
    return ClipRRect(
      borderRadius: BorderRadius.circular(Spacing.small),
      child: SizedBox(
        height: 196,
        width: double.infinity,
        child: GoogleMap(
          initialCameraPosition: CameraPosition(target: target, zoom: 14),
          markers: <Marker>{Marker(markerId: _markerId, position: target)},
          myLocationButtonEnabled: false,
          zoomControlsEnabled: true,
          mapToolbarEnabled: false,
          compassEnabled: false,
        ),
      ),
    );
  }
}
