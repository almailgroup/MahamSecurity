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
import 'package:security_saas/src/presentation/ui/attendance/widgets/widgets.dart';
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

class HomeAttendanceCard extends StatelessWidget {
  const HomeAttendanceCard({
    super.key,
    required this.state,
    required this.userData,
    required this.showCheckInAction,
  });

  final HomeState state;
  final UserData userData;
  final bool showCheckInAction;

  @override
  Widget build(BuildContext context) {
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    final l10n = context.localizations;

    return CommonCard(
      padding: PaddingValue.large,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Row(
            children: [
              Icon(Icons.calendar_month, color: colorScheme.onSurface),
              const Gap(Spacing.xSmall),
              Expanded(
                child: Text(
                  DateFormat(
                    'EEEE d, MMM y',
                    commonRepository.getLanguageCode() ?? '',
                  ).format(getTimezoneCurrentDate(commonRepository.getCompanyTimeZone())),
                  style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w500),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              if (state.attendanceId.isNotEmpty)
                Material(
                  borderRadius: ShapeBorderRadius.xxxLarge,
                  type: MaterialType.transparency,
                  child: InkWell(
                    borderRadius: ShapeBorderRadius.xxxLarge,
                    splashColor: colorScheme.primary.applyOpacity(0.5),
                    splashFactory: InkSplash.splashFactory,
                    highlightColor: colorScheme.primary.applyOpacity(0.5),
                    onTap: () => context.push(
                      '${context.currentPath}/attendance-info',
                      extra: AttendanceArgs(attendanceId: state.guardAttendanceList?.first.id),
                    ),
                    child: SizedBox(
                      height: 25,
                      width: 25,
                      child: SvgImageFromAsset(
                        SvgIcons.icnArrowRight,
                        color: colorScheme.onPrimaryContainer,
                        height: 18,
                        fit: BoxFit.scaleDown,
                        matchTextDirection: true,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const Gap(Spacing.medium),
          Container(
            padding: PaddingValue.large,
            decoration: BoxDecoration(
              border: Border.all(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.5)),
              borderRadius: ShapeBorderRadius.medium,
            ),
            child: const Center(child: LiveClock()),
          ),
          const Gap(Spacing.medium),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            spacing: Spacing.small,
            children: [
              Text(l10n.totalHours, style: textTheme.bodyMedium),
              const CheckInTimeDurationView(),
            ],
          ),
          const Gap(Spacing.medium),
          if (showCheckInAction)
            ElevatedButton(
              onPressed: () {
                if (!state.isCheckIn && userData.userType != UserType.siteSupervisor.value) {
                  final profileImage = userData.profileImage ?? userData.guardDetails?.profileImage;
                  if (profileImage.isNullOrEmpty) {
                    return showErrorMessage(
                      context: context,
                      content: l10n.pleaseUploadProfileImageFirstToCheckIn,
                    );
                  }
                }
                if (state.runningScheduleData?.id.isNullOrEmpty ?? false) {
                  return showErrorMessage(
                    context: context,
                    content: l10n.youDoNotHaveAnActiveScheduleAtTheMoment,
                  );
                }
                if (!(state.isLocationService ?? false)) {
                  return showErrorMessage(
                    context: context,
                    content: l10n.pleaseEnableLocationServicesInSettings,
                  );
                }
                locationPermission(
                  context,
                  () => showCheckInDialog(
                    outerContext: context,
                    isCheckIn: state.isCheckIn,
                    onTap: () {
                      context.pop();
                      context.push('${context.currentPath}/qr-scan', extra: context.read<HomeBloc>());
                    },
                  ),
                );
              },
              style: ElevatedButtonPrimaryStyle(
                context,
                buttonColor: state.isCheckIn ? colorScheme.error : null,
              ),
              child: Row(
                spacing: Spacing.medium,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.access_time_outlined),
                  Text(state.isCheckIn ? l10n.checkout : l10n.checkin),
                ],
              ),
            ),
        ],
      ),
    );
  }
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
  Timer? _timer;
  final ValueNotifier<int> _totalDuration = ValueNotifier<int>(0);
  String _timezone = '';

  @override
  void initState() {
    super.initState();
    // Read initial bloc state after the first frame — cannot access
    // InheritedWidgets (RepositoryProvider, BlocProvider) inside initState.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
      final homeState = context.read<HomeBloc>().state;
      _updateTimer(homeState.guardAttendanceList ?? [], homeState.isCheckIn);
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _totalDuration.dispose();
    super.dispose();
  }


  DateTime _safeParseUtc(dynamic raw) {
    final str = raw.toString();
    if (str.endsWith('Z') || str.contains('+')) {
      return DateTime.parse(str).toUtc();
    }
    // No timezone info → assume UTC
    return DateTime.parse('${str}Z').toUtc();
  }


  List<Attendance> _findOngoingAttendances(List<GuardAttendanceData> list) {
    for (final data in list) {
      final attendances = data.attendances ?? [];
      final hasOpen = attendances.any((a) => a.checkIn != null && a.checkOut == null);
      if (hasOpen) return attendances;
    }
    // Fallback: first record's attendances if no open check-in found
    return list.isNotEmpty ? (list.first.attendances ?? []) : [];
  }

  Duration _calculateTotalWorkingDuration(List<Attendance>? attendances, String timezone) {
    Duration total = Duration.zero;
    for (final Attendance item in attendances ?? []) {
      if (item.checkIn == null) continue;
      final checkIn = _safeParseUtc(item.checkIn!).toCompanyTimeZone(timezone);
      final checkOut = item.checkOut != null
          ? _safeParseUtc(item.checkOut!).toCompanyTimeZone(timezone)
          : getTimezoneCurrentDate(timezone);
      final segment = checkOut.difference(checkIn);
      // Skip negative segments — caused by bad/mismatched timestamps from backend
      if (segment.isNegative) continue;
      total += segment;
    }
    return total;
  }


  void _updateTimer(List<GuardAttendanceData> list, bool isCheckIn) {
    _timer?.cancel();
    if (isCheckIn) {
      final attendances = _findOngoingAttendances(list);
      _totalDuration.value = _calculateTotalWorkingDuration(attendances, _timezone).inSeconds;
      _timer = Timer.periodic(const Duration(seconds: 1), (_) {
        _totalDuration.value = _calculateTotalWorkingDuration(attendances, _timezone).inSeconds;
      });
    } else {
      _totalDuration.value = 0;
    }
  }

  @override
  Widget build(BuildContext context) {
    _timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    return BlocListener<HomeBloc, HomeState>(
      // Only react when check-in state or attendance list actually changes
      listenWhen: (previous, current) =>
          previous.isCheckIn != current.isCheckIn ||
          previous.guardAttendanceList != current.guardAttendanceList,
      listener: (context, state) {
        _updateTimer(state.guardAttendanceList ?? [], state.isCheckIn);
      },
      child: ValueListenableBuilder<int>(
        valueListenable: _totalDuration,
        builder: (context, liveDurationInSeconds, _) {
          return Text(
            formatDuration(liveDurationInSeconds.clamp(0, double.maxFinite.toInt())),
            style: context.theme.textTheme.titleSmall,
          );
        },
      ),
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

class DashboardCardShimmer extends StatelessWidget {
  const DashboardCardShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return Container(
      padding: PaddingValue.medium,
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: colorScheme.outline.applyOpacity(0.12)),
      ),
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            spacing: Spacing.small,
            children: [
              IconShimmer(size: 49, radius: 8),
              Column(
                spacing: Spacing.xSmall,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  TextShimmer(width: 60),
                  TextShimmer(width: 100),
                ],
              ),
            ],
          ),
          Gap(Spacing.large),
          TextShimmer(width: 140),
        ],
      ),
    );
  }
}

class WrapContainersShimmer extends StatelessWidget {
  const WrapContainersShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.sizeOf(context).width;
    final totalHorizontalPadding = Spacing.large * 2;
    final totalSpacing = Spacing.medium * 2;
    final itemWidth = (screenWidth - totalHorizontalPadding - totalSpacing) / 3;

    return Wrap(
      spacing: Spacing.medium,
      runSpacing: Spacing.medium,
      children: List.generate(
        6,
        (index) => Container(
          width: itemWidth,
          constraints: const BoxConstraints(minHeight: 95, maxHeight: 95),
          padding: const EdgeInsets.all(Spacing.medium),
          decoration: BoxDecoration(
            color: context.colorScheme.surfaceContainerHighest,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: context.colorScheme.outline.applyOpacity(0.12)),
          ),
          child: const Center(
            child: Column(
              spacing: Spacing.xMedium,
              mainAxisSize: MainAxisSize.min,
              children: [
                IconShimmer(size: 26, radius: 4),
                TextShimmer(width: 60),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class DashboardHomeShimmer extends StatelessWidget {
  const DashboardHomeShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: PaddingValue.large,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      children: [
        const DashboardCardShimmer(),
        const Gap(Spacing.large),
        const DashboardCardShimmer(),
        const Gap(Spacing.normal),
        const TextShimmer(width: 120),
        const Gap(Spacing.normal),
        const WrapContainersShimmer(),
        const Gap(Spacing.xxLarge),
        BoxShimmer(width: MediaQuery.sizeOf(context).width, height: 180, radius: 12),
      ],
    );
  }
}

class GuardHomeShimmer extends StatelessWidget {
  const GuardHomeShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: PaddingValue.large,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      children: [
        const CommonCard(
          padding: PaddingValue.large,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  TextShimmer(width: 180),
                ],
              ),
              Gap(Spacing.medium),
              BoxShimmer(width: double.infinity, height: 50, radius: 8),
              Gap(Spacing.medium),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  TextShimmer(width: 120),
                ],
              ),
              Gap(Spacing.medium),
              BoxShimmer(width: double.infinity, height: 48, radius: 24),
            ],
          ),
        ),
        const Gap(Spacing.large),
        Row(
          spacing: Spacing.small,
          children: List.generate(
            3,
            (_) => Expanded(
              child: Container(
                decoration: BoxDecoration(
                  color: context.colorScheme.surfaceContainerHighest,
                  borderRadius: ShapeBorderRadius.medium,
                  border: Border.all(color: context.colorScheme.outline.applyOpacity(0.12)),
                ),
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 10),
                child: const Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  spacing: Spacing.small,
                  children: [
                    IconShimmer(size: 26, radius: 4),
                    TextShimmer(width: 60),
                  ],
                ),
              ),
            ),
          ),
        ),
        const Gap(Spacing.large),
        const CommonCard(
          padding: PaddingValue.large,
          child: HomeShiftingItemShimmer(),
        ),
      ],
    );
  }
}

class CeoRoleAssignmentAlertBanner extends StatelessWidget {
  const CeoRoleAssignmentAlertBanner({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
      decoration: BoxDecoration(
        color: AppColors.backgroundColor,
        borderRadius: ShapeBorderRadius.medium,
        border: Border.all(color: AppColors.borderColor),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: Spacing.small,
        children: [
          const Icon(Icons.warning_amber_rounded, color: AppColors.contentColor, size: 20),
          Expanded(
            child: RichText(
              text: TextSpan(
                style: context.textTheme.bodySmall?.copyWith(color: AppColors.contentColor, height: 1.4),
                children: [
                  TextSpan(
                    text: '${l10n.actionRequired} ',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  TextSpan(text: l10n.ceoRoleAssignmentRequiredMessage),
                ],
              ),
            ),
          ),
        ],
      ),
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
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: colorScheme.outline.applyOpacity(0.12)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            spacing: Spacing.small,
            children: [
              Container(
                padding: PaddingValue.small,
                height: 49,
                width: 49,
                decoration: BoxDecoration(borderRadius: ShapeBorderRadius.small, color: colorScheme.surface),
                child: SvgImageFromAsset.square(image, size: 30, color: colorScheme.onPrimaryContainer),
              ),
              Column(
                spacing: Spacing.xSmall,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '$totalCount',
                    style: textTheme.headlineLarge?.copyWith(color: context.colorScheme.onPrimaryContainer),
                  ),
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
                style: context.textTheme.titleMedium?.copyWith(color: colorScheme.error),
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
  const WrapContainersView({super.key, required this.userType, required this.cardItems});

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
        decoration: BoxDecoration(
          color: colorScheme.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: colorScheme.outline.applyOpacity(0.12)),
        ),
        child: Center(
          child: Column(
            spacing: Spacing.xMedium,
            mainAxisSize: MainAxisSize.min,
            children: [
              // SVG Asset
              SvgImageFromAsset(cardData.svgAsset, height: 26, width: 40, color: colorScheme.onPrimaryContainer),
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
      case 'Site Supervisor':
        context.push('${context.currentPath}/site-supervisor-list');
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
      case 'Task Penalties':
        context.push('${context.currentPath}/task-penalties');
        break;
      case 'Penalties':
        context.push('${context.currentPath}/attendance-hub');
        break;
      case 'Leave':
        context.push('${context.currentPath}/leave');
        break;
      case 'Visitor':
        context.push('${context.currentPath}/visitor-log');
        break;
      case 'Delivery':
        context.push('${context.currentPath}/delivery');
        break;
      case 'Delivery Types':
        context.push('${context.currentPath}/delivery/types');
        break;
      case 'Instruction':
        context.push('${context.currentPath}/instruction');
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
