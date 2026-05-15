import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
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
import 'package:security_saas/src/utils/permission_delegate.dart';

String formatDuration(int totalSeconds) {
  final duration = Duration(seconds: totalSeconds);
  final hours = duration.inHours.toString().padLeft(2, '0');
  final minutes = (duration.inMinutes % 60).toString().padLeft(2, '0');
  final seconds = (duration.inSeconds % 60).toString().padLeft(2, '0');
  return '$hours:$minutes:$seconds';
}

Future<void> showCheckInDialog({
  required BuildContext outerContext,
  required VoidCallback onTap,
  required bool isCheckIn,
}) async {
  final localizations = outerContext.localizations;

  await showDialog<void>(
    context: outerContext,
    builder: (dialogContext) {
      return BlocBuilder<HomeBloc, HomeState>(
        bloc: BlocProvider.of<HomeBloc>(outerContext),
        builder: (context, state) {
          final canCheckIn =
              (state.isLocationPermission ?? false) &&
              state.fullAddress.isNotEmpty &&
              (state.runningScheduleData?.id?.isNotEmpty ?? false);

          return CustomAlertDialog(
            title: !isCheckIn ? localizations.checkin : localizations.checkout,
            description: !isCheckIn ? localizations.areYouSureWantToCheckin : localizations.areYouSureWantToCheckout,
            action: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              spacing: Spacing.small,
              children: [
                Flexible(
                  child: ElevatedButton(
                    onPressed: () => dialogContext.pop(),
                    style: ElevatedButtonSecondaryStyle(outerContext),
                    child: Text(localizations.cancel),
                  ),
                ),
                Flexible(
                  child: canCheckIn
                      ? ElevatedButton(
                          style: ElevatedButtonPrimaryStyle(outerContext),
                          onPressed: onTap,
                          child: Text(!isCheckIn ? localizations.checkin : localizations.checkout),
                        )
                      : Container(
                          height: 40,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: outerContext.colorScheme.onPrimary,
                            borderRadius: ShapeBorderRadius.small,
                            border: Border.all(color: outerContext.colorScheme.outline),
                          ),
                          child: const LoadingIndicator(size: 30),
                        ),
                ),
              ],
            ),
          );
        },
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
  if (hasPermission && context.mounted) await location(context);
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
      if (mounted) {
        setState(() {
          _currentTime = _formattedTime();
        });
      }
    });
  }

  String _formattedTime() {
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    return DateFormat('hh:mm:ss a').format(getTimezoneCurrentDate(timezone));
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

  void calculateAndStartTimer({List<Attendance>? attendances, bool isCheckIn = false, required String timezone}) {
    timer?.cancel();
    if (isCheckIn) {
      _totalDuration.value = calculateTotalWorkingDuration(attendances, timezone).inSeconds;
      timer = Timer.periodic(const Duration(seconds: 1), (_) {
        _totalDuration.value = calculateTotalWorkingDuration(attendances, timezone).inSeconds;
      });
    } else {
      _totalDuration.value = 0;
    }
  }

  Duration calculateTotalWorkingDuration(List<Attendance>? attendances, String timezone) {
    Duration total = Duration.zero;

    for (final Attendance item in attendances ?? []) {
      final checkInStr = item.checkIn;
      final checkOutStr = item.checkOut;

      if (checkInStr == null) continue;

      final checkIn = DateTime.parse(checkInStr.toString()).toCompanyTimeZone(timezone);
      final checkOut = checkOutStr != null ? DateTime.parse(checkOutStr.toString()).toCompanyTimeZone(timezone) : getTimezoneCurrentDate(timezone);

      total += checkOut.difference(checkIn);
    }
    return total;
  }

  @override
  Widget build(BuildContext context) {
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    return BlocSelector<
      HomeBloc,
      HomeState,
      ({bool isCheckIn, DateTime? lastCheckInTime, List<GuardAttendanceData> list})
    >(
      selector: (state) =>
          (isCheckIn: state.isCheckIn, lastCheckInTime: state.lastCheckInTime, list: state.guardAttendanceList ?? []),
      builder: (context, state) {
        calculateAndStartTimer(
          attendances: !state.list.isNullOrEmpty ? state.list.first.attendances : [],
          isCheckIn: state.isCheckIn,
          timezone: timezone,
        );

        return ValueListenableBuilder<int>(
          valueListenable: _totalDuration,
          builder: (context, liveDurationInSeconds, _) {
            int totalDuration = calculateTotalWorkingDuration(
              !state.list.isNullOrEmpty ? state.list.first.attendances : [],
              timezone,
            ).inSeconds;
            return Text(formatDuration(totalDuration), style: context.theme.textTheme.titleSmall);
          },
        );
      },
    );
  }
}

Future<void> location(BuildContext context) async {
  final userData = context.read<UserProfileBloc>().state.data;
  final position = context.read<MainNavigationBloc>().state.position;
  UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
  context.read<HomeBloc>().add(CurrentLocation(userType == UserType.guard, position, true));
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
    required this.title,
    required this.todayTitle,
    required this.totalCount,
    required this.todayCount,
    required this.image,
  });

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
      padding: PaddingValue.medium,
      decoration: BoxDecoration(color: colorScheme.surfaceContainerHighest, borderRadius: BorderRadius.circular(12)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            spacing: Spacing.small,
            children: [
              Container(
                padding: PaddingValue.small,
                height: 59,
                width: 59,
                decoration: BoxDecoration(borderRadius: ShapeBorderRadius.small, color: colorScheme.surface),
                child: SvgImageFromAsset.square(image, size: 30, color: colorScheme.primary),
              ),
              Column(
                spacing: Spacing.xSmall,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('$totalCount', style: textTheme.headlineLarge?.copyWith(color: context.colorScheme.primary)),
                  Text(title, style: textTheme.titleMedium),
                ],
              ),
            ],
          ),
          const Gap(Spacing.large),
          LinkText(
            spans: [
              TextSpan(
                text: '$todayCount',
                style: context.textTheme.titleLarge?.copyWith(color: colorScheme.error),
              ),
              TextSpan(
                text: ' / $todayTitle',
                style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w500),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class WrapContainersView extends StatelessWidget {
  const WrapContainersView({
    super.key,
    required this.rolePermissionList,
    required this.userType,
    required this.cardItems,
  });

  final List<String> rolePermissionList;
  final UserType? userType;
  final List<CardData> cardItems;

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
        _onCardTap(context, cardData.text, index);
      },
      child: Container(
        width: itemWidth,
        constraints: const BoxConstraints(minHeight: 95, maxHeight: 95),
        padding: const EdgeInsets.all(Spacing.medium),
        decoration: BoxDecoration(color: colorScheme.surfaceContainerHighest, borderRadius: BorderRadius.circular(12)),
        child: Center(
          child: Column(
            spacing: Spacing.xMedium,
            mainAxisSize: MainAxisSize.min,
            children: [
              // SVG Asset
              SvgImageFromAsset(cardData.svgAsset, height: 26, width: 40, color: colorScheme.primary),
              // Title
              Text(
                cardData.title,
                style: context.textTheme.titleMedium?.copyWith(fontSize: 12),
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

class CardData {
  final String svgAsset;
  final String title;
  final String text;

  const CardData({required this.svgAsset, required this.title, required this.text});
}
