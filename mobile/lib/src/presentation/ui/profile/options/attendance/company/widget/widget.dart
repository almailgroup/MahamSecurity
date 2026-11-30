import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/environment/environment.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/widget/attendance_approval_pending_helper.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/widget/attendance_map_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/widgets/widgets.dart';

import 'selfie_reminder_helpers.dart';

export 'attendance_approval_pending_helper.dart';
export 'attendance_map_dialog.dart';

class AttendanceItemShimmer extends StatelessWidget {
  const AttendanceItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Column(
            children: [
              Padding(
                padding: EdgeInsets.all(Spacing.normal),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(child: TextShimmer(width: 120)),
                        Gap(Spacing.small),
                        TextShimmer(width: 60),
                      ],
                    ),
                    Gap(Spacing.medium),
                    TextShimmer(width: 140),
                    TextShimmer(width: 180),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: Padding(padding: EdgeInsets.all(Spacing.medium), child: TextShimmer(width: 100)),
                    ),
                  ),
                  Expanded(
                    child: Align(
                      alignment: Alignment.centerRight,
                      child: Padding(padding: EdgeInsets.all(Spacing.medium), child: TextShimmer(width: 100)),
                    ),
                  ),
                ],
              ),
              CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: EdgeInsets.symmetric(vertical: Spacing.medium),
                child: TextShimmer(width: 100),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class SliverAttendanceList extends StatelessWidget {
  const SliverAttendanceList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.all(Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class AttendanceDayAction {
  const AttendanceDayAction({required this.title, required this.color, this.source});

  final String title;
  final String? source;
  final Color color;
}

String formatAttendanceAmount(num amount) {
  return amount % 1 == 0 ? amount.toInt().toString() : amount.toString();
}

int? resolveAttendanceBadgeStatus(AttendanceResponse data, String timezone) {
  const present = 1;
  const absent = 2;
  const leave = 3;
  const holiday = 4;
  const weekOff = 5;
  const scheduled = 6;
  final status = data.status;
  final auto = data.autoAttendanceStatus;
  final hasSessions = data.attendances?.isNotEmpty ?? false;

  if (status == present) return null;
  if (status == absent) return hasSessions ? null : absent;
  if (status == leave) return leave;
  if (status == holiday) return holiday;
  if (status == weekOff || auto == weekOff) return weekOff;
  if (status == scheduled && !hasSessions) {
    final date = data.date;
    if (date == null) return absent;
    final zoned = date.toCompanyTimeZone(timezone);
    final now = getTimezoneCurrentDate(timezone);
    final sameDay = zoned.year == now.year && zoned.month == now.month && zoned.day == now.day;
    if (sameDay) return null;
    final start = data.shifting?.startTime;
    if (start == null || !start.contains(':')) return absent;
    final parts = start.split(':');
    final hour = int.tryParse(parts[0]) ?? 0;
    final minute = int.tryParse(parts[1]) ?? 0;
    final shiftStart = DateTime(zoned.year, zoned.month, zoned.day, hour, minute);
    final nowWall = DateTime(now.year, now.month, now.day, now.hour, now.minute);
    if (!nowWall.isBefore(shiftStart)) return absent;
    return null;
  }
  if (status != scheduled && auto != null && const {absent, leave, holiday, weekOff}.contains(auto)) {
    return auto;
  }
  return null;
}

AttendanceDayAction? resolveAttendanceDayAction(
  AttendanceResponse data,
  AppLocalizations l10n,
  ColorScheme colorScheme,
) {
  if (data.hasManualEntryAction == true) {
    final action = _manualDayAction(data, l10n, colorScheme);
    if (action == null) return null;
    return AttendanceDayAction(title: action.title, color: action.color, source: l10n.attendanceFromManualEntry);
  }

  final actionType = data.dayFinalActionType ?? (data.hasApprovalRejection == true ? data.approvalRejectionActionType : null);
  if (actionType == null) return null;

  String? title;
  var color = colorScheme.error;
  if (actionType == 3) {
    title = l10n.attendanceDeductPenalty;
    var amount = data.dayFinalActionPenaltyAmount;
    if (amount == null) {
      num? maxPenalty;
      for (final attendance in data.attendances ?? const <Attendance>[]) {
        for (final penalty in [attendance.checkInPenaltyAmount, attendance.checkOutPenaltyAmount]) {
          if (penalty != null && (maxPenalty == null || penalty > maxPenalty)) {
            maxPenalty = penalty;
          }
        }
      }
      amount = maxPenalty;
    }
    if (amount != null) title = '$title (KWD ${formatAttendanceAmount(amount)})';
  } else if (actionType == 2) {
    title = l10n.attendanceApprovalHalfDay;
    color = Colors.orange.shade800;
  } else if (actionType == 1) {
    title = l10n.attendanceApprovalAbsent;
  }
  if (title == null) return null;

  String? source;
  if (data.dayFinalActionSource == 2) {
    source = l10n.attendanceFromMissedSelfie;
  } else if (data.dayFinalActionSource == 1 || data.hasApprovalRejection == true) {
    source = data.dayFinalActionApprovalType == 2 ? l10n.attendanceFromEarlyCheckOut : l10n.attendanceFromLateCheckIn;
  }
  return AttendanceDayAction(title: title, color: color, source: source);
}

AttendanceDayAction? _manualDayAction(AttendanceResponse data, AppLocalizations l10n, ColorScheme colorScheme) {
  final type = data.manualEntryActionType;
  if (type == 1) {
    final amount = data.manualEntryPenaltyAmount;
    final title = amount == null
        ? l10n.attendanceDeductPenalty
        : '${l10n.attendanceDeductPenalty} (KWD ${formatAttendanceAmount(amount)})';
    return AttendanceDayAction(title: title, color: colorScheme.error);
  }
  if (type == 2) {
    return AttendanceDayAction(title: l10n.attendanceApprovalHalfDay, color: Colors.orange.shade800);
  }
  if (type == 3) {
    return AttendanceDayAction(title: l10n.attendanceApprovalAbsent, color: colorScheme.error);
  }
  return null;
}

class AttendanceOverviewCard extends StatelessWidget {
  final AttendanceResponse data;
  final VoidCallback? viewInfoOnTap;
  final bool isDetailView;

  const AttendanceOverviewCard({super.key, required this.data, required this.viewInfoOnTap, this.isDetailView = false});

  Widget _buildAvatar(BuildContext context, ColorScheme colorScheme) {
    final profileImage = data.guard?.profileImage;
    if (profileImage.isNullOrEmpty) {
      return CircleAvatar(
        backgroundColor: colorScheme.primary.applyOpacity(0.1),
        radius: 22,
        child: Icon(Icons.person_outline, size: 22, color: colorScheme.primary),
      );
    }

    return Container(
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: colorScheme.outline.applyOpacity(0.2)),
      ),
      child: ClipOval(
        child: NetworkImageBuilder(
          imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$profileImage',
          fit: BoxFit.cover,
          height: 44,
          width: 44,
          placeholderBuilder: (context) => const UserAvatar(),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final typeToUse = (data.status == 3 || data.status == 4 || data.status == 5)
        ? data.status
        : data.autoAttendanceStatus;
    final attendanceStatus = AutoAttendanceStatus.values.firstWhereOrNull((element) => element.type == typeToUse);

    final mutedColor = colorScheme.onSurface.applyOpacity(0.55);

    String? finalActionText;
    num? amount;
    Color? finalActionColor;

    if (data.hasManualEntryAction == true && data.manualEntryActionType != null) {
      if (data.manualEntryActionType == 1) {
        finalActionText = l10n.attendanceApprovalPenaltyDeduction;
        amount = data.manualEntryPenaltyAmount;
        finalActionColor = colorScheme.error;
      } else if (data.manualEntryActionType == 2) {
        finalActionText = l10n.attendanceApprovalHalfDay;
        finalActionColor = Colors.orange.shade800;
      } else if (data.manualEntryActionType == 3) {
        finalActionText = l10n.attendanceApprovalAbsent;
        finalActionColor = colorScheme.error;
      }
    } else if (data.hasApprovalRejection == true && data.approvalRejectionActionType != null) {
      if (data.approvalRejectionActionType == 3) {
        finalActionText = l10n.attendanceApprovalPenaltyDeduction;
        num? maxPenalty;
        for (final attendance in data.attendances ?? []) {
          for (final penalty in [attendance.checkInPenaltyAmount, attendance.checkOutPenaltyAmount]) {
            if (penalty != null && (maxPenalty == null || (penalty as num) > maxPenalty)) {
              maxPenalty = penalty as num;
            }
          }
        }
        amount = maxPenalty;
        finalActionColor = colorScheme.error;
      } else if (data.approvalRejectionActionType == 2) {
        finalActionText = l10n.attendanceApprovalHalfDay;
        finalActionColor = Colors.orange.shade800;
      } else if (data.approvalRejectionActionType == 1) {
        finalActionText = l10n.attendanceApprovalAbsent;
        finalActionColor = colorScheme.error;
      }
    }

    if (finalActionText != null && amount != null) {
      finalActionText = '$finalActionText (KWD $amount)';
    }

    final approvalPendingSummary = AttendanceApprovalPendingHelper.summarize(data);

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: viewInfoOnTap,
              borderRadius: ShapeBorderRadius.medium,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // HEADER
                  Padding(
                    padding: const EdgeInsets.all(Spacing.normal),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        _buildAvatar(context, colorScheme),
                        const Gap(Spacing.normal),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                data.guard?.name?.capitalize ?? '—',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                              ),
                              if (!(data.site?.name.isNullOrEmpty ?? true)) ...[
                                const Gap(2),
                                Text(
                                  data.site?.name ?? '',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: textTheme.bodySmall?.copyWith(color: mutedColor),
                                ),
                              ],
                            ],
                          ),
                        ),
                        if (data.selfieReminders?.isNotEmpty == true)
                          GestureDetector(
                            onTap: () => showSelfieRemindersBottomSheet(context, data.selfieReminders!),
                            child: Padding(
                              padding: const EdgeInsets.only(left: Spacing.small),
                              child: Badge(
                                label: Text('${data.selfieReminders!.length}'),
                                backgroundColor: Colors.orange.shade800,
                                offset: const Offset(4, -4),
                                child: Container(
                                  padding: const EdgeInsets.all(4),
                                  decoration: BoxDecoration(
                                    color: Colors.orange.withValues(alpha: 0.1),
                                    borderRadius: BorderRadius.circular(4),
                                  ),
                                  child: SvgImageFromAsset.square(
                                    SvgIcons.icnGallery,
                                    color: Colors.orange.shade800,
                                    size: 20,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        if (!data.attendances.isNullOrEmpty)
                          GestureDetector(
                            onTap: () =>
                                showAttendanceMapDialog(context, data.attendances, guardName: data.guard?.name ?? ''),
                            child: Padding(
                              padding: const EdgeInsets.only(left: Spacing.small),
                              child: SvgImageFromAsset.square(
                                SvgIcons.icnLocation,
                                color: colorScheme.onSurfaceVariant,
                                size: 24,
                              ),
                            ),
                          ),
                        if (data.pendingManualEntryRequests?.isNotEmpty == true && !isDetailView)
                          Padding(
                            padding: const EdgeInsets.only(left: Spacing.small),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                              decoration: BoxDecoration(
                                color: Colors.orange.withValues(alpha: 0.1),
                                borderRadius: BorderRadius.circular(4),
                                border: Border.all(color: Colors.orange.withValues(alpha: 0.3)),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(Icons.visibility, size: 14, color: Colors.orange.shade800),
                                  const Gap(4),
                                  Text(
                                    '${data.pendingManualEntryRequests!.length} Pending',
                                    style: context.textTheme.labelSmall?.copyWith(
                                      color: Colors.orange.shade800,
                                      fontSize: 11,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                  const CommonDivider(paddingSize: Spacing.none),

                  // DATE & STATUS
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            Text(
                              data.date?.convertUtcToZone(timezone, 'MMM, dd, yyyy') ?? '—',
                              style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                            ),
                            if (attendanceStatus != null &&
                                [
                                  AutoAttendanceStatus.absent.type,
                                  AutoAttendanceStatus.leave.type,
                                  AutoAttendanceStatus.holiday.type,
                                  AutoAttendanceStatus.cmpNotAvailable.type,
                                ].contains(attendanceStatus.type))
                              Padding(
                                padding: const EdgeInsets.only(left: Spacing.small),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(4),
                                    color:
                                        attendanceStatus.color?.applyOpacity(0.15) ??
                                        colorScheme.surfaceContainerHighest,
                                  ),
                                  child: Text(
                                    attendanceStatus.value?.toUpperCase() ?? '',
                                    style: textTheme.labelSmall?.copyWith(
                                      color: attendanceStatus.color ?? colorScheme.onSurface,
                                      fontWeight: FontWeight.bold,
                                      fontSize: 10,
                                      letterSpacing: 0.5,
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const CommonDivider(paddingSize: Spacing.none),

                  // HOURS
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                    child: IntrinsicHeight(
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  l10n.effectiveHours.toUpperCase(),
                                  style: textTheme.labelSmall?.copyWith(
                                    color: mutedColor,
                                    fontSize: 10,
                                    fontWeight: FontWeight.w600,
                                    letterSpacing: 0.5,
                                  ),
                                ),
                                const Gap(4),
                                Text(
                                  formatHourMin(data.effectiveMinutes),
                                  style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                                ),
                                if (finalActionText != null && !isDetailView) ...[
                                  const Gap(4),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                    decoration: BoxDecoration(
                                      color:
                                          finalActionColor?.applyOpacity(0.15) ?? colorScheme.surfaceContainerHighest,
                                      border: Border.all(
                                        color: finalActionColor?.applyOpacity(0.3) ?? colorScheme.outlineVariant,
                                      ),
                                      borderRadius: BorderRadius.circular(4),
                                    ),
                                    child: Text(
                                      finalActionText.toUpperCase(),
                                      style: textTheme.labelSmall?.copyWith(
                                        color: finalActionColor ?? colorScheme.onSurface,
                                        fontWeight: FontWeight.bold,
                                        fontSize: 10,
                                      ),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.symmetric(horizontal: Spacing.small),
                            child: VerticalDivider(
                              width: 1,
                              thickness: 1,
                              color: colorScheme.outline.applyOpacity(0.3),
                            ),
                          ),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                Text(
                                  l10n.grossHours.toUpperCase(),
                                  style: textTheme.labelSmall?.copyWith(
                                    color: mutedColor,
                                    fontSize: 10,
                                    fontWeight: FontWeight.w600,
                                    letterSpacing: 0.5,
                                  ),
                                ),
                                const Gap(4),
                                Text(
                                  formatHourMin(data.grossMinutes),
                                  style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                                ),
                                if (approvalPendingSummary.hasPending) ...[
                                  const Gap(4),
                                  AttendanceApprovalPendingChips(summary: approvalPendingSummary),
                                ],
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Filter Attendance result model
// ---------------------------------------------------------------------------

class FilterAttendanceResult {
  const FilterAttendanceResult({
    this.selectSite,
    this.selectGuard,
    this.selectSupervisor,
    this.selectStatus,
    this.fromDate,
    this.toDate,
    this.reset = false,
  });

  final SiteData? selectSite;
  final GuardResponseData? selectGuard;
  final SiteSupervisorListItem? selectSupervisor;
  final String? selectStatus;
  final String? fromDate;
  final String? toDate;
  final bool reset;
}

// ---------------------------------------------------------------------------
// Public helper to open the Attendance filter dialog
// ---------------------------------------------------------------------------

Future<FilterAttendanceResult?> showFilterAttendanceDialog({
  required BuildContext context,
  required List<SiteData> siteList,
  required List<GuardResponseData> guardList,
  required SiteData? selectSite,
  required GuardResponseData? selectGuard,
  required String? selectStatus,
  required String? fromDate,
  required String? toDate,
  required DateTime joinDate,
  bool showSiteFilter = true,
  bool hasAppliedFilters = false,
  bool selectingSiteSupervisor = false,
  List<SiteSupervisorListItem> supervisorList = const [],
  SiteSupervisorListItem? selectSupervisor,
}) {
  return showModalBottomSheet<FilterAttendanceResult>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) => FilterAttendanceDialog(
      siteList: siteList,
      guardList: guardList,
      selectSite: selectSite,
      selectGuard: selectGuard,
      selectStatus: selectStatus,
      fromDate: fromDate,
      toDate: toDate,
      joinDate: joinDate,
      showSiteFilter: showSiteFilter,
      hasAppliedFilters: hasAppliedFilters,
      selectingSiteSupervisor: selectingSiteSupervisor,
      supervisorList: supervisorList,
      selectSupervisor: selectSupervisor,
    ),
  );
}

// ---------------------------------------------------------------------------
// FilterAttendanceDialog – StatefulWidget with ValueNotifier-based state
// ---------------------------------------------------------------------------

class FilterAttendanceDialog extends StatefulWidget {
  const FilterAttendanceDialog({
    super.key,
    required this.siteList,
    required this.guardList,
    required this.selectSite,
    required this.selectGuard,
    required this.selectStatus,
    required this.fromDate,
    required this.toDate,
    required this.joinDate,
    this.showSiteFilter = true,
    this.hasAppliedFilters = false,
    this.selectingSiteSupervisor = false,
    this.supervisorList = const [],
    this.selectSupervisor,
  });

  final List<SiteData> siteList;
  final List<GuardResponseData> guardList;
  final SiteData? selectSite;
  final GuardResponseData? selectGuard;
  final String? selectStatus;
  final String? fromDate;
  final String? toDate;
  final DateTime joinDate;
  final bool showSiteFilter;
  final bool hasAppliedFilters;
  final bool selectingSiteSupervisor;
  final List<SiteSupervisorListItem> supervisorList;
  final SiteSupervisorListItem? selectSupervisor;

  @override
  State<FilterAttendanceDialog> createState() => _FilterAttendanceDialogState();
}

class _FilterAttendanceDialogState extends State<FilterAttendanceDialog> {
  late final ValueNotifier<SiteData?> _siteNotifier;
  late final ValueNotifier<GuardResponseData?> _guardNotifier;
  late final ValueNotifier<SiteSupervisorListItem?> _supervisorNotifier;
  late final ValueNotifier<String?> _statusNotifier;
  late final ValueNotifier<List<GuardResponseData>> _filteredGuardsNotifier;
  late final ValueNotifier<List<SiteSupervisorListItem>> _filteredSupervisorsNotifier;

  late final TextEditingController _fromDateController;
  late final TextEditingController _toDateController;

  late final CommonRepository _commonRepo;
  late final String _timezone;
  late DateTime _now;

  @override
  void initState() {
    super.initState();
    _commonRepo = RepositoryProvider.of<CommonRepository>(context);
    _timezone = _commonRepo.getCompanyTimeZone();
    _now = getTimezoneCurrentDate(_timezone);

    _siteNotifier = ValueNotifier(widget.selectSite);
    _guardNotifier = ValueNotifier(widget.selectGuard);
    _supervisorNotifier = ValueNotifier(widget.selectSupervisor);
    _statusNotifier = ValueNotifier(widget.selectStatus);
    _filteredGuardsNotifier = ValueNotifier(_guardsForSite(widget.selectSite));
    _filteredSupervisorsNotifier = ValueNotifier(_supervisorsForSite(widget.selectSite));

    _fromDateController = TextEditingController(text: CommonDateFilterField.toDisplayDate(widget.fromDate));
    _toDateController = TextEditingController(text: CommonDateFilterField.toDisplayDate(widget.toDate));
  }

  @override
  void dispose() {
    _siteNotifier.dispose();
    _guardNotifier.dispose();
    _supervisorNotifier.dispose();
    _statusNotifier.dispose();
    _filteredGuardsNotifier.dispose();
    _filteredSupervisorsNotifier.dispose();
    _fromDateController.dispose();
    _toDateController.dispose();
    super.dispose();
  }

  List<GuardResponseData> _guardsForSite(SiteData? site) {
    if (site == null) return widget.guardList;
    return widget.guardList.where((g) => g.effectiveSiteId == site.id).toList();
  }

  List<SiteSupervisorListItem> _supervisorsForSite(SiteData? site) {
    final all = widget.supervisorList;
    if (site == null || !all.any((item) => item.sites.isNotEmpty)) return all;
    return all.where((item) => item.sites.any((ref) => ref.id == site.id)).toList();
  }

  String _supervisorLabel(SiteSupervisorListItem? item) {
    final name = item?.name?.trim() ?? '';
    final email = item?.email?.trim() ?? '';
    if (name.isNotEmpty && email.isNotEmpty) return '$name ($email)';
    if (name.isNotEmpty) return name;
    return email;
  }

  void _onSiteSelected(SiteData? site) {
    _siteNotifier.value = site;
    final filtered = _guardsForSite(site);
    _filteredGuardsNotifier.value = filtered;
    final filteredSupervisors = _supervisorsForSite(site);
    _filteredSupervisorsNotifier.value = filteredSupervisors;
    if (site != null) {
      final currentGuard = _guardNotifier.value;
      if (currentGuard != null && currentGuard.effectiveSiteId != site.id) {
        _guardNotifier.value = null;
      }
      final currentSupervisor = _supervisorNotifier.value;
      if (currentSupervisor != null && !filteredSupervisors.any((item) => item.id == currentSupervisor.id)) {
        _supervisorNotifier.value = null;
      }
    }
  }

  void _onGuardSelected(GuardResponseData? guard) {
    _guardNotifier.value = guard;
    if (guard != null && widget.showSiteFilter) {
      final guardSiteId = guard.effectiveSiteId;
      final matchingSite = widget.siteList.firstWhereOrNull((s) => s.id == guardSiteId);
      if (matchingSite != null && matchingSite != _siteNotifier.value) {
        _siteNotifier.value = matchingSite;
        _filteredGuardsNotifier.value = _guardsForSite(matchingSite);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final statusList = [l10n.all, l10n.onTimeGuards, l10n.lateCheckins, l10n.attendanceApprovalAbsent, l10n.leave];

    return CommonFilterBottomSheet(
      title: l10n.filter,
      subtitle: '${l10n.attendance} ${l10n.filter}',
      onClear: widget.hasAppliedFilters
          ? () {
              if (context.mounted) {
                context.pop(const FilterAttendanceResult(reset: true));
              }
            }
          : null,
      onApply: () {
        if (context.mounted) {
          context.pop(
            FilterAttendanceResult(
              selectSite: _siteNotifier.value,
              selectGuard: widget.selectingSiteSupervisor ? null : _guardNotifier.value,
              selectSupervisor: widget.selectingSiteSupervisor ? _supervisorNotifier.value : null,
              selectStatus: _statusNotifier.value,
              fromDate: CommonDateFilterField.toApiDate(_fromDateController.text),
              toDate: CommonDateFilterField.toApiDate(_toDateController.text),
            ),
          );
        }
      },
      child: Column(
        spacing: Spacing.medium,
        mainAxisSize: MainAxisSize.min,
        children: [
          if (widget.showSiteFilter)
            InputFieldDecoration(
              labelText: l10n.selectSite,
              child: ValueListenableBuilder<SiteData?>(
                valueListenable: _siteNotifier,
                builder: (_, site, _) => CustomDropDown<SiteData>(
                  dropDownPadding: false,
                  enableSearch: true,
                  items: widget.siteList,
                  value: site,
                  noDataText: l10n.noSiteAvailable,
                  itemModel: (s) => s?.nameWithEmail ?? '',
                  onChanged: _onSiteSelected,
                  hintText: l10n.selectSite,
                ),
              ),
            ),
          if (widget.selectingSiteSupervisor)
            InputFieldDecoration(
              labelText: l10n.selectSiteSupervisor,
              child: ValueListenableBuilder<List<SiteSupervisorListItem>>(
                valueListenable: _filteredSupervisorsNotifier,
                builder: (_, supervisors, _) => ValueListenableBuilder<SiteSupervisorListItem?>(
                  valueListenable: _supervisorNotifier,
                  builder: (_, supervisor, _) => CustomDropDown<SiteSupervisorListItem>(
                    dropDownPadding: false,
                    enableSearch: true,
                    items: supervisors,
                    value: supervisor,
                    noDataText: l10n.noSiteSupervisorListFound,
                    itemModel: _supervisorLabel,
                    onChanged: (value) => _supervisorNotifier.value = value,
                    hintText: l10n.selectSiteSupervisor,
                  ),
                ),
              ),
            )
          else
            InputFieldDecoration(
              labelText: l10n.selectEmployee,
              child: ValueListenableBuilder<List<GuardResponseData>>(
                valueListenable: _filteredGuardsNotifier,
                builder: (_, guards, _) => ValueListenableBuilder<GuardResponseData?>(
                  valueListenable: _guardNotifier,
                  builder: (_, guard, _) => CustomDropDown<GuardResponseData>(
                    dropDownPadding: false,
                    enableSearch: true,
                    items: guards,
                    value: guard,
                    noDataText: l10n.noEmployeeAvailable,
                    itemModel: (g) => g?.nameWithEmail ?? '',
                    onChanged: _onGuardSelected,
                    hintText: l10n.selectEmployee,
                  ),
                ),
              ),
            ),
          InputFieldDecoration(
            labelText: l10n.attendanceFilterStatus,
            child: ValueListenableBuilder<String?>(
              valueListenable: _statusNotifier,
              builder: (_, status, _) => CustomDropDown<String>(
                dropDownPadding: false,
                items: statusList,
                value: status ?? l10n.all,
                onChanged: (value) => _statusNotifier.value = value == l10n.all ? null : value,
                hintText: l10n.attendanceFilterStatus,
              ),
            ),
          ),
          CommonDateRangeRow(
            fromDateController: _fromDateController,
            toDateController: _toDateController,
            firstDate: widget.joinDate,
            lastDate: _now,
          ),
        ],
      ),
    );
  }
}

Future<void> pickDate({
  required BuildContext context,
  required TextEditingController controller,
  required void Function(String formattedDate) onChanged,
  DateTime? initialDate,
  required DateTime firstDate,
  required DateTime lastDate,
}) async {
  final DateTime? dateTime = await showDatePicker(
    context: context,
    initialDate: initialDate,
    firstDate: firstDate,
    lastDate: lastDate,
    initialEntryMode: DatePickerEntryMode.calendarOnly,
  );

  if (dateTime != null) {
    final formattedDate = dateTime.dateFormat('yyyy-MM-dd');
    controller.text = formattedDate;
    if (context.mounted) {
      onChanged(formattedDate);
    }
  }
}
