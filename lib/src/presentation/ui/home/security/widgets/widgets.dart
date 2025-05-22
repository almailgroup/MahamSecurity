import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:geocoding/geocoding.dart' as geocoding;
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

import '../../../../../utils/log.dart';

class CommonContainer extends StatelessWidget {
  final Widget child;
  final String? title;
  final void Function()? onTap;
  final Color? backGroundColor;

  const CommonContainer({super.key, required this.child, this.title, this.onTap, this.backGroundColor});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (title != null) ...[
          Text(title ?? '', style: textTheme.bodyLarge?.copyWith(color: colorScheme.onPrimaryContainer)),
          const Gap(Spacing.small),
        ],
        Flexible(
          child: Container(
            width: context.width,
            padding: PaddingValue.large,
            decoration: BoxDecoration(
              boxShadow: [
                BoxShadow(
                  blurRadius: 6,
                  color: colorScheme.outline.applyOpacity(0.1),
                  spreadRadius: 1,
                  blurStyle: BlurStyle.normal,
                ),
              ],
              color: backGroundColor ?? colorScheme.onPrimary,
              borderRadius: BorderRadius.circular(8),
            ),
            child: child,
          ),
        ),
      ],
    );
  }
}

void showLocationDialog(BuildContext context) {
  showDialog<void>(
    context: context,
    builder:
        (context) => AlertDialog(
          title: const Text('Location Required'),
          content: const Text('Please enable location services or grant permission in app settings.'),
          actions: [
            TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Cancel')),
            TextButton(
              onPressed: () {
                Geolocator.openAppSettings();
                Navigator.of(context).pop();
              },
              child: const Text('Open Settings'),
            ),
          ],
        ),
  );
}

String formatDuration(int totalSeconds) {
  final duration = Duration(seconds: totalSeconds);
  final hours = duration.inHours.toString().padLeft(2, '0');
  final minutes = (duration.inMinutes % 60).toString().padLeft(2, '0');
  final seconds = (duration.inSeconds % 60).toString().padLeft(2, '0');
  return '$hours:$minutes:$seconds';
}

Future<void> getCurrentLocation({bool isManuallyHandel = false, required BuildContext context}) async {
  await getLocation(
    isManuallyHandel: isManuallyHandel,
    onSuccess: (position) {
      getLocationToAddress(
        longitude: (position?.longitude ?? 0),
        latitude: (position?.latitude ?? 0),
        context: context,
      );
    },
    onError: (errorMessage) {
      showErrorMessage(context: context, content: 'Please enable location service from setting for smooth experience');
      Log.error('ERROR 1111:: $errorMessage');
    },
  );
}

Future<void> getLocation({
  required void Function(Position?) onSuccess,
  required void Function(String) onError,
  required bool isManuallyHandel,
}) async {
  try {
    // Check if Location Services are enabled
    bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) {
      onError('Location services are disabled. Please enable them in settings.');
      return;
    }

    // Check & Request Permission
    LocationPermission permission = await Geolocator.checkPermission();

    if (!isManuallyHandel && permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }

    if (!isManuallyHandel && permission == LocationPermission.deniedForever) {
      if (isManuallyHandel) {
        bool isPermissionAllowed = await openAppSettings();
        Log.debug('isPermissionAllowed===>$isPermissionAllowed');
      }
      onError('Location permissions are permanently denied. Enable them in settings.');
      return;
    }

    if (permission == LocationPermission.denied) {
      onError('Location permissions are denied. Please grant permission.');
      return;
    }

    // Fetch Current Position
    Position? position;
    try {
      position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.best, distanceFilter: 10),
      );
    } catch (e) {
      Log.error('Error fetching current position: $e');
    }

    // Fallback to Last Known Position
    position ??= await Geolocator.getLastKnownPosition();

    if (position == null) {
      onError('Unable to retrieve location. Please try again.');
      return;
    }

    // Successfully retrieved location
    onSuccess(position);
  } catch (e) {
    onError('Unexpected error: $e');
  }
}

Future<geocoding.Placemark?> getLocationToAddress({
  required double latitude,
  required double longitude,
  required BuildContext context,
}) async {
  try {
    List<geocoding.Placemark> placeMarks = await geocoding.placemarkFromCoordinates(latitude, longitude);
    geocoding.Placemark place = placeMarks[0];
    return place;
  } catch (e) {
    Log.debug('ERROR ::$e');
    if (context.mounted) {
      showErrorMessage(context: context, content: 'Please enable location service from setting for smooth experience');
    }

    return null;
  }
}

Future<void> showCheckInDialog(BuildContext context, {required VoidCallback onTap, required bool isCheckIn}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        title: !isCheckIn ? 'Check-in' : 'Check-out',
        description: !isCheckIn ? 'Are you sure want to check-in?' : 'Are you sure want to check-out?',
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(!isCheckIn ? 'Check-in' : 'Check-out'),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> locationPermission(BuildContext context, VoidCallback onTap) async {
  final permissionDelegate = LocationPermissionDelegate(context);
  bool hasPermission = await permissionDelegate.hasPermission;
  if (!hasPermission) {
    permissionDelegate.showPermissionDeniedAlert();
    return;
  }
  if (hasPermission) onTap.call();
}
