import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:geocoding/geocoding.dart' as geocoding;
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_bloc.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_event.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/log.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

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

class LiveClock extends StatefulWidget {
  const LiveClock({super.key});

  @override
  State<LiveClock> createState() => _LiveClockState();
}

class _LiveClockState extends State<LiveClock> {
  late String _currentTime;
  late Timer _timer;

  @override
  void initState() {
    super.initState();
    _currentTime = _formattedTime();
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      setState(() {
        _currentTime = _formattedTime();
      });
    });
  }

  String _formattedTime() {
    return DateFormat('hh:mm:ss a').format(DateTime.now());
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Text(_currentTime, style: context.theme.textTheme.displaySmall);
  }
}

class CheckInTimeDurationView extends StatefulWidget {
  const CheckInTimeDurationView({super.key});

  @override
  State<CheckInTimeDurationView> createState() => _CheckInTimeDurationViewState();
}

class _CheckInTimeDurationViewState extends State<CheckInTimeDurationView> {
  Timer? timer;
  final ValueNotifier<int> _totalDuration = ValueNotifier<int>(-1);
  Duration totalDuration = Duration.zero;

  @override
  void dispose() {
    timer?.cancel();
    _totalDuration.dispose();
    super.dispose();
  }

  void calculateAndStartTimer({List<Attendance>? attendances, bool isCheckIn = false}) {
    timer?.cancel();
    if (isCheckIn) {
      _totalDuration.value = calculateTotalWorkingDuration(attendances).inSeconds;
      timer = Timer.periodic(const Duration(seconds: 1), (_) {
        _totalDuration.value = calculateTotalWorkingDuration(attendances).inSeconds;
      });
    } else {
      _totalDuration.value = 0;
    }
  }

  Duration calculateTotalWorkingDuration(List<Attendance>? attendances) {
    Duration total = Duration.zero;

    for (final Attendance item in attendances ?? []) {
      final checkInStr = item.checkIn;
      final checkOutStr = item.checkOut;

      if (checkInStr == null) continue;

      final checkIn = DateTime.parse(checkInStr.toString()).toLocal();
      final checkOut = checkOutStr != null ? DateTime.parse(checkOutStr.toString()).toLocal() : DateTime.now();

      total += checkOut.difference(checkIn);
    }
    Log.debug('total=====>$total');
    return total;
  }

  @override
  Widget build(BuildContext context) {
    return BlocSelector<
      HomeBloc,
      HomeState,
      ({bool isCheckIn, DateTime? lastCheckInTime, List<GuardAttendanceData> list})
    >(
      selector:
          (state) => (
            isCheckIn: state.isCheckIn,
            lastCheckInTime: state.lastCheckInTime,
            list: state.guardAttendanceList ?? [],
          ),
      builder: (context, state) {
        calculateAndStartTimer(
          attendances: !state.list.isNullOrEmpty ? state.list.first.attendances : [],
          isCheckIn: state.isCheckIn,
        );

        return ValueListenableBuilder<int>(
          valueListenable: _totalDuration,
          builder: (context, liveDurationInSeconds, _) {
            int totalDuration =
                calculateTotalWorkingDuration(!state.list.isNullOrEmpty ? state.list.first.attendances : []).inSeconds;
            Log.debug('locationPermission called====>$totalDuration');
            return Text(formatDuration(totalDuration), style: context.theme.textTheme.titleSmall);
          },
        );
      },
    );
  }
}

void location(BuildContext context) {
  final userData = context.read<UserProfileBloc>().state.data;
  UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
  context.read<HomeBloc>().add(CurrentLocation(userType == UserType.guard));
}

class HomeShiftingItemShimmer extends StatelessWidget {
  const HomeShiftingItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return const Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TextShimmer(width: 140),
        Gap(Spacing.large),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            IconShimmer(size: 30),
            Gap(Spacing.normal),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [TextShimmer(width: 120), TextShimmer(width: 150)],
              ),
            ),
          ],
        ),
        Gap(Spacing.medium),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            IconShimmer(size: 30),
            Gap(Spacing.normal),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [TextShimmer(width: 120), TextShimmer(width: 190)],
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class DashboardCardView extends StatelessWidget {
  const DashboardCardView({
    super.key,
    required this.color,
    required this.title,
    required this.todayTitle,
    required this.totalCount,
    required this.todayCount,
    required this.image,
  });

  final Color color;
  final String title;
  final String todayTitle;
  final int totalCount;
  final int todayCount;
  final String image;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    return Container(
      padding: PaddingValue.large,
      decoration: BoxDecoration(
        color: colorScheme.surface,
        borderRadius: BorderRadius.circular(12),
        boxShadow: [
          BoxShadow(
            color: colorScheme.onSecondaryContainer, // shadow color
            spreadRadius: 2,
            blurRadius: 5,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(title, style: textTheme.titleMedium),
              Container(
                padding: PaddingValue.small,
                decoration: BoxDecoration(borderRadius: ShapeBorderRadius.small, color: color.applyOpacity(0.2)),
                child: SvgImageFromAsset.square(image, size: 30),
              ),
            ],
          ),
          const Gap(Spacing.small),
          Text('$totalCount', style: textTheme.headlineLarge),
          const Gap(Spacing.small),
          LinkText(
            spans: [
              TextSpan(text: '$todayCount', style: TextStyle(color: color, fontSize: 18, fontWeight: FontWeight.w600)),
              TextSpan(text: ' / $todayTitle', style: TextStyle(color: colorScheme.surfaceContainerHigh, fontSize: 16)),
            ],
          ),
        ],
      ),
    );
  }
}

class WrapContainersView extends StatelessWidget {
  WrapContainersView({super.key});

  final List<CardData> cardItems = [
    CardData(svgAsset: DrawerOptionEnum.guardType.icon, title: DrawerOptionEnum.guard.title),
    CardData(svgAsset: DrawerOptionEnum.site.icon, title: DrawerOptionEnum.site.title),
    CardData(svgAsset: DrawerOptionEnum.shifting.icon, title: DrawerOptionEnum.shifting.title),
    CardData(svgAsset: DrawerOptionEnum.guardType.icon, title: DrawerOptionEnum.assignGuard.title),
    CardData(svgAsset: DrawerOptionEnum.task.icon, title: DrawerOptionEnum.task.title),
    CardData(svgAsset: DrawerOptionEnum.leave.icon, title: DrawerOptionEnum.leave.title),
  ];

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;

    return Wrap(
      spacing: Spacing.medium,
      runSpacing: Spacing.medium,
      children: List.generate(
        cardItems.length,
        (index) => _buildCardContainer(context, colorScheme, cardItems[index], index),
      ),
    );
  }

  Widget _buildCardContainer(BuildContext context, ColorScheme colorScheme, CardData cardData, int index) {
    final screenWidth = MediaQuery.of(context).size.width;
    final totalHorizontalPadding = Spacing.large * 2;
    final totalSpacing = Spacing.medium * 2;
    final itemWidth = (screenWidth - totalHorizontalPadding - totalSpacing) / 3;

    return GestureDetector(
      onTap: () {
        // Handle tap for each card
        _onCardTap(context, cardData.title, index);
      },
      child: Container(
        width: itemWidth,
        constraints: const BoxConstraints(minHeight: 125,maxHeight: 125),
        padding: const EdgeInsets.all(Spacing.medium),
        decoration: BoxDecoration(
          color: colorScheme.surface,
          borderRadius: BorderRadius.circular(12),
          boxShadow: [
            BoxShadow(
              color: colorScheme.onSecondaryContainer,
              spreadRadius: 2,
              blurRadius: 5,
              offset: const Offset(0, 3),
            ),
          ],
        ),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // SVG Asset
              SvgImageFromAsset(cardData.svgAsset, height: 40, width: 40, color: colorScheme.primary),
              const Gap(Spacing.small),
              // Title
              Text(
                cardData.title,
                style: context.textTheme.bodyMedium?.copyWith(
                  fontWeight: FontWeight.w500,
                  color: colorScheme.onSurface,
                  fontSize: 12,
                ),
                textAlign: TextAlign.center,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _onCardTap(BuildContext context, String title, int index) {
    switch (title) {
      case 'Guard':
        context.push('${context.currentPath}/guard-list');
        break;
      case 'Site':
        context.push('${context.currentPath}/create-site-list');
        break;
      case 'Shifting':
        context.push('${context.currentPath}/shifting-list');
        break;
      case 'Assign Guard (Scheduling)':
        context.push('${context.currentPath}/schedule-list');
        break;
      case 'Task':
        context.push('${context.currentPath}/task-list');
        break;
      case 'Leave':
        context.push('${context.currentPath}/leave');
        break;
    }
  }
}

// Data model for card items
class CardData {
  final String svgAsset;
  final String title;

  const CardData({required this.svgAsset, required this.title});
}
