import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';
import 'package:security_saas/src/utils/quill_read_more_view.dart';

Widget iconTextRow({required IconData icon, required String text, required Color color, required Color textColor}) {
  return Padding(
    padding: const EdgeInsets.only(top: 4),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Icon(icon, size: 16, color: color),
        const Gap(Spacing.small),
        Expanded(
          child: Text(text, style: TextStyle(color: textColor)),
        ),
      ],
    ),
  );
}

class ScheduleItemView extends StatefulWidget {
  const ScheduleItemView({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapDelete,
    required this.onTapCancel,
    this.onTapChangePeriod,
    this.showEditButton = true,
    this.showDeleteButton = true,
    this.showCancelButton = true,
    this.showChangePeriodButton = false,
  });

  final ScheduleResponseData data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapDelete;
  final VoidCallback onTapCancel;
  final VoidCallback? onTapChangePeriod;
  final bool showEditButton;
  final bool showDeleteButton;
  final bool showCancelButton;
  final bool showChangePeriodButton;

  @override
  State<ScheduleItemView> createState() => _ScheduleItemViewState();
}

class _ScheduleItemViewState extends State<ScheduleItemView> {
  DateTime? startDateTime;
  DateTime? endDateTime;
  String startTime = '';
  String endTime = '';

  @override
  void initState() {
    getConvertedDateTime(widget.data);
    super.initState();
  }

  Future<void> getConvertedDateTime(ScheduleResponseData data) async {
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    DateTimeResult shiftDateTime = await convertCompanyTimeZoneToLocalTimeZone(
      timezone,
      timezone,
      data.fromDate ?? DateTime.now(),
      data.toDate ?? DateTime.now(),
      data.shift?.startTime ?? '',
      data.shift?.endTime ?? '',
    );

    startDateTime = shiftDateTime.startDateTime;
    endDateTime = shiftDateTime.endDateTime;
    startTime = shiftDateTime.startTime;
    endTime = shiftDateTime.endTime;
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    final localizations = context.localizations;
    // Web shows Active only for isCancel == 1. Every other value is Cancelled.
    final isActive = widget.data.isCancel == CancelStatus.active.value;
    final status = isActive ? CancelStatus.active : CancelStatus.cancel;
    final statusColor = isActive ? StatusColor.of(context).success : colorScheme.error;
    bool isEditOrCancelSchedule =
        !(widget.data.site?.isDeleted == 1 || widget.data.guard?.isDeleted == 1 || widget.data.shift?.isDeleted == 1);
    bool isEditSchedule =
        widget.data.isCancel == CancelStatus.active.value &&
        !(widget.data.site?.isActive == ActiveStatus.inactive.value ||
            widget.data.guard?.isActive == ActiveStatus.inactive.value ||
            widget.data.shift?.isActive == ActiveStatus.inactive.value);
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  mainAxisAlignment: MainAxisAlignment.center,
                  spacing: Spacing.normal,
                  children: [
                    const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.start,
                        children: [
                          Text(widget.data.guard?.name ?? '', style: context.textTheme.titleMedium),
                          Text(
                            widget.data.assigneeUserType == UserType.siteSupervisor.value
                                ? localizations.siteSupervisor
                                : localizations.employee,
                            style: context.textTheme.labelSmall?.copyWith(color: colorScheme.onSurfaceVariant),
                          ),
                          iconTextRow(
                            icon: Icons.phone,
                            text: widget.data.guard?.mobile ?? '',
                            color: colorScheme.onPrimaryContainer,
                            textColor: colorScheme.onSurface,
                          ),
                        ],
                      ),
                    ),
                    const Gap(Spacing.small),
                    Container(
                      decoration: BoxDecoration(
                        borderRadius: ShapeBorderRadius.small,
                        color: statusColor.applyOpacity(0.2),
                      ),
                      padding: PaddingValue.xSmall,
                      child: Text(
                        status.getLocalizedValue(),
                        style: context.textTheme.labelSmall?.copyWith(color: statusColor),
                      ),
                    ),
                  ],
                ),
              ),
              const CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(localizations.siteDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                    iconTextRow(
                      icon: Icons.place,
                      text: widget.data.site?.name ?? '',
                      color: colorScheme.onPrimaryContainer,
                      textColor: colorScheme.onSurface,
                    ),
                    iconTextRow(
                      icon: Icons.phone,
                      text: widget.data.site?.mobile ?? '',
                      color: colorScheme.onPrimaryContainer,
                      textColor: colorScheme.onSurface,
                    ),
                  ],
                ),
              ),
              const CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(localizations.shiftDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                    iconTextRow(
                      icon: Icons.sunny,
                      text: widget.data.shift?.shiftName ?? '',
                      color: colorScheme.onPrimaryContainer,
                      textColor: colorScheme.onSurface,
                    ),
                    if (startDateTime != null && endDateTime != null) ...[
                      iconTextRow(
                        icon: Icons.access_time_outlined,
                        text: '$startTime-$endTime',
                        color: colorScheme.onPrimaryContainer,
                        textColor: colorScheme.onSurface,
                      ),
                      iconTextRow(
                        icon: Icons.calendar_month_outlined,
                        text:
                            '${DateFormat('yyyy-MM-dd').format(startDateTime!)} To ${DateFormat('yyyy-MM-dd').format(endDateTime!)}',
                        color: colorScheme.onPrimaryContainer,
                        textColor: colorScheme.onSurface,
                      ),
                    ],
                  ],
                ),
              ),
              if (widget.data.instructions?.isNotEmpty ?? false) ...[
                const CommonDivider(paddingSize: Spacing.none),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(localizations.instruction, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                      const Gap(Spacing.small),
                      CommonCard(
                        padding: PaddingValue.medium,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: List.generate(widget.data.instructions?.length ?? 0, (index) {
                            final instruction = widget.data.instructions![index];
                            return Padding(
                              padding: const EdgeInsets.only(bottom: Spacing.medium),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Padding(
                                    padding: const EdgeInsets.only(bottom: Spacing.xSmall),
                                    child: Text(
                                      '${index + 1}. ${instruction.title ?? ''}',
                                      style: context.textTheme.titleSmall,
                                    ),
                                  ),
                                  IgnorePointer(
                                    ignoring: true,
                                    child: QuillReadMoreViewer(rawDescription: instruction.description ?? ''),
                                  ),
                                ],
                              ),
                            );
                          }),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              Builder(
                builder: (context) {
                  final List<Widget> actionButtons = [];

                  if (widget.showEditButton && isEditOrCancelSchedule && isEditSchedule) {
                    actionButtons.add(
                      Expanded(
                        child: TextButton(
                          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                          onPressed: widget.onTapEdit,
                          child: Text(
                            localizations.edit,
                            style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.onPrimaryContainer),
                          ),
                        ),
                      ),
                    );
                  }

                  if (widget.showChangePeriodButton &&
                      widget.onTapChangePeriod != null &&
                      isActive &&
                      isEditOrCancelSchedule) {
                    actionButtons.add(
                      Expanded(
                        child: TextButton(
                          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                          onPressed: widget.onTapChangePeriod,
                          child: Text(
                            localizations.changePeriod,
                            maxLines: 2,
                            textAlign: TextAlign.center,
                            style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.onPrimaryContainer),
                          ),
                        ),
                      ),
                    );
                  }

                  if (widget.showDeleteButton) {
                    actionButtons.add(
                      Expanded(
                        child: TextButton(
                          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                          onPressed: widget.onTapDelete,
                          child: Text(
                            localizations.delete,
                            style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.error),
                          ),
                        ),
                      ),
                    );
                  }

                  if (widget.showCancelButton && isEditOrCancelSchedule) {
                    actionButtons.add(
                      Expanded(
                        child: TextButton(
                          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                          onPressed: widget.onTapCancel,
                          child: Text(
                            status == CancelStatus.cancel ? localizations.active : localizations.cancel,
                            style: context.textTheme.bodyMedium?.copyWith(
                              color: status == CancelStatus.cancel
                                  ? StatusColor.of(context).success
                                  : colorScheme.error,
                            ),
                          ),
                        ),
                      ),
                    );
                  }

                  if (actionButtons.isEmpty) return const SizedBox.shrink();

                  return Column(
                    children: [
                      const CommonDivider(paddingSize: Spacing.none),
                      Row(
                        children: [
                          for (int i = 0; i < actionButtons.length; i++) ...[
                            if (i > 0)
                              CommonVerticalDivider(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.5)),
                            actionButtons[i],
                          ],
                        ],
                      ),
                    ],
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class ScheduleItemShimmer extends StatelessWidget {
  const ScheduleItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              /// Guard Section Shimmer
              Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    IconShimmer(),
                    // CircleAvatar shimmer (radius 30 = 60px diameter)
                    Gap(Spacing.medium),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          TextShimmer(width: 140), // Guard name
                          Gap(Spacing.xSmall),
                          _IconTextRowShimmer(), // Guard mobile
                        ],
                      ),
                    ),
                    // Optional cancel status shimmer
                    Gap(Spacing.small),
                    _CancelStatusShimmer(),
                  ],
                ),
              ),

              /// Site Details Section Shimmer
              CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 80), // "Site Details" title
                    Gap(Spacing.small),
                    _IconTextRowShimmer(), // Site name
                    _IconTextRowShimmer(), // Site mobile
                    _IconTextRowShimmer(), // Site time
                  ],
                ),
              ),

              /// Shift Details Section Shimmer
              CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 85), // "Shift Details" title
                    Gap(Spacing.small),
                    _IconTextRowShimmer(), // Shift name
                    _IconTextRowShimmer(), // Shift time
                  ],
                ),
              ),

              /// Action Buttons Shimmer
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: 12),
                      child: Center(child: TextShimmer(width: 40)), // Edit button
                    ),
                  ),
                  CommonVerticalDivider(),
                  Expanded(
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: 12),
                      child: Center(child: TextShimmer(width: 50)), // Delete button
                    ),
                  ),
                  CommonVerticalDivider(),
                  Expanded(
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: 12),
                      child: Center(child: TextShimmer(width: 50)), // Cancel/Active button
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Helper widget for icon + text row shimmer
class _IconTextRowShimmer extends StatelessWidget {
  const _IconTextRowShimmer();

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.only(bottom: Spacing.xSmall),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconShimmer(size: 20), // Icon shimmer
          Gap(Spacing.xSmall),
          TextShimmer(width: 100), // Text shimmer
        ],
      ),
    );
  }
}

/// Helper widget for cancel status badge shimmer
class _CancelStatusShimmer extends StatelessWidget {
  const _CancelStatusShimmer();

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(borderRadius: ShapeBorderRadius.small, color: Colors.grey.applyOpacity(0.2)),
      padding: PaddingValue.xSmall,
      child: const TextShimmer(width: 60), // Cancel status text
    );
  }
}

Future<void> onCancelSchedule(BuildContext context, {required VoidCallback onTap, required CancelStatus status}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(
          status == CancelStatus.cancel ? LottieFiles.success : LottieFiles.cancel,
          fit: BoxFit.cover,
        ),
        title: localizations.areYouSure,
        description: status == CancelStatus.cancel
            ? localizations.cancelScheduleDesc(localizations.active.toLowerCase())
            : '${localizations.cancelScheduleConfirmText}\n${localizations.deleteScheduleTasksInactive}',
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.noLabel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.yesLabel),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> onDeleteSchedule(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.areYouSure,
        description: '${localizations.deleteScheduleConfirmText}\n${localizations.deleteScheduleTasksInactive}',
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
                child: Text(localizations.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
}

// ---------------------------------------------------------------------------
// Filter Schedule Dialog result model
// ---------------------------------------------------------------------------

class FilterScheduleResult {
  const FilterScheduleResult({
    this.selectStatus,
    this.selectSite,
    this.selectGuard,
    this.fromDate,
    this.toDate,
    this.reset = false,
  });

  final String? selectStatus;
  final SiteData? selectSite;
  final GuardResponseData? selectGuard;
  final String? fromDate;
  final String? toDate;
  final bool reset;
}

// ---------------------------------------------------------------------------
// Public helper to open the filter dialog
// ---------------------------------------------------------------------------

Future<FilterScheduleResult?> showFilterScheduleDialog({
  required BuildContext context,
  required String? selectStatus,
  required List<SiteData> siteList,
  required List<GuardResponseData> guardList,
  required SiteData? selectSite,
  required GuardResponseData? selectGuard,
  required String? fromDate,
  required String? toDate,
  required DateTime joinDate,
  required bool hasAppliedFilters,
  bool showSiteFilter = true,
  bool filterSiteSupervisors = false,
  Map<String, List<String>> supervisorSiteIds = const {},
}) {
  return showModalBottomSheet<FilterScheduleResult>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) => FilterScheduleDialog(
      selectStatus: selectStatus,
      siteList: siteList,
      guardList: guardList,
      selectSite: selectSite,
      selectGuard: selectGuard,
      fromDate: fromDate,
      toDate: toDate,
      joinDate: joinDate,
      hasAppliedFilters: hasAppliedFilters,
      showSiteFilter: showSiteFilter,
      filterSiteSupervisors: filterSiteSupervisors,
      supervisorSiteIds: supervisorSiteIds,
    ),
  );
}

// ---------------------------------------------------------------------------
// FilterScheduleDialog – StatefulWidget with ValueNotifier-based state
// No setState is used; all reactive updates go through ValueNotifiers.
// ---------------------------------------------------------------------------

class FilterScheduleDialog extends StatefulWidget {
  const FilterScheduleDialog({
    super.key,
    required this.selectStatus,
    required this.siteList,
    required this.guardList,
    required this.selectSite,
    required this.selectGuard,
    required this.fromDate,
    required this.toDate,
    required this.joinDate,
    required this.hasAppliedFilters,
    this.showSiteFilter = true,
    this.filterSiteSupervisors = false,
    this.supervisorSiteIds = const {},
  });

  final String? selectStatus;
  final List<SiteData> siteList;
  final List<GuardResponseData> guardList;
  final SiteData? selectSite;
  final GuardResponseData? selectGuard;
  final String? fromDate;
  final String? toDate;
  final DateTime joinDate;
  final bool hasAppliedFilters;
  final bool showSiteFilter;
  final bool filterSiteSupervisors;
  final Map<String, List<String>> supervisorSiteIds;

  @override
  State<FilterScheduleDialog> createState() => _FilterScheduleDialogState();
}

class _FilterScheduleDialogState extends State<FilterScheduleDialog> {
  // ── ValueNotifiers (no setState needed) ──────────────────────────────────
  late final ValueNotifier<String?> _statusNotifier;
  late final ValueNotifier<SiteData?> _siteNotifier;
  late final ValueNotifier<GuardResponseData?> _guardNotifier;

  /// Derived: guards filtered by currently selected site
  late final ValueNotifier<List<GuardResponseData>> _filteredGuardsNotifier;

  // Date controllers kept as TextEditingControllers (they are already
  // ValueListenables, so no extra notifier needed).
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

    _statusNotifier = ValueNotifier(widget.selectStatus);
    _siteNotifier = ValueNotifier(widget.selectSite);
    _guardNotifier = ValueNotifier(widget.selectGuard);
    _filteredGuardsNotifier = ValueNotifier(_guardsForSite(widget.selectSite));

    _fromDateController = TextEditingController(text: CommonDateFilterField.toDisplayDate(widget.fromDate));
    _toDateController = TextEditingController(text: CommonDateFilterField.toDisplayDate(widget.toDate));
  }

  @override
  void dispose() {
    _statusNotifier.dispose();
    _siteNotifier.dispose();
    _guardNotifier.dispose();
    _filteredGuardsNotifier.dispose();
    _fromDateController.dispose();
    _toDateController.dispose();
    super.dispose();
  }

  /// Returns all guards whose siteId matches the given site,
  /// or the full list when site is null.
  List<GuardResponseData> _guardsForSite(SiteData? site) {
    if (site == null) return widget.guardList;
    if (widget.filterSiteSupervisors) {
      return widget.guardList.where((person) {
        final sites = widget.supervisorSiteIds[person.id] ?? const <String>[];
        if (sites.isEmpty) return person.effectiveSiteId == site.id;
        return sites.contains(site.id);
      }).toList();
    }
    return widget.guardList.where((g) => g.effectiveSiteId == site.id).toList();
  }

  // ── Cascading handlers ───────────────────────────────────────────────────

  bool _personBelongsToSite(GuardResponseData person, SiteData site) {
    if (widget.filterSiteSupervisors) {
      final sites = widget.supervisorSiteIds[person.id] ?? const <String>[];
      if (sites.isEmpty) return person.effectiveSiteId == site.id;
      return sites.contains(site.id);
    }
    return person.effectiveSiteId == site.id;
  }

  void _onSiteSelected(SiteData? site) {
    _siteNotifier.value = site;
    final filtered = _guardsForSite(site);
    _filteredGuardsNotifier.value = filtered;
    if (site != null) {
      final currentGuard = _guardNotifier.value;
      if (currentGuard != null && !_personBelongsToSite(currentGuard, site)) {
        _guardNotifier.value = null;
      }
    }
  }

  void _onGuardSelected(GuardResponseData? guard) {
    _guardNotifier.value = guard;
    if (guard != null && widget.showSiteFilter) {
      final currentSite = _siteNotifier.value;
      if (widget.filterSiteSupervisors && currentSite != null && _personBelongsToSite(guard, currentSite)) {
        return;
      }
      final sites = widget.supervisorSiteIds[guard.id] ?? const <String>[];
      final guardSiteId = widget.filterSiteSupervisors && sites.isNotEmpty ? sites.first : guard.effectiveSiteId;
      final matchingSite = widget.siteList.firstWhereOrNull((s) => s.id == guardSiteId);
      if (matchingSite != null && matchingSite != _siteNotifier.value) {
        _siteNotifier.value = matchingSite;
        _filteredGuardsNotifier.value = _guardsForSite(matchingSite);
      }
    }
  }

  // ── Build ─────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final List<String?> statusList = CancelStatus.values.map((e) => e.getLocalizedValue()).toList();
    final personLabel = widget.filterSiteSupervisors ? l10n.selectSiteSupervisor : l10n.selectEmployee;
    final noPersonText = widget.filterSiteSupervisors ? l10n.noSiteSupervisorListFound : l10n.noEmployeeAvailable;

    return CommonFilterBottomSheet(
      title: l10n.filter,
      subtitle: '${l10n.schedule} ${l10n.filter}',
      onClear: widget.hasAppliedFilters
          ? () {
              if (context.mounted) {
                context.pop(const FilterScheduleResult(reset: true));
              }
            }
          : null,
      onApply: () {
        if (context.mounted) {
          context.pop(
            FilterScheduleResult(
              selectStatus: _statusNotifier.value,
              selectSite: _siteNotifier.value,
              selectGuard: _guardNotifier.value,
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
          // ── Status ──────────────────────────────────────────────────
          InputFieldDecoration(
            labelText: l10n.selectStatus,
            child: ValueListenableBuilder<String?>(
              valueListenable: _statusNotifier,
              builder: (_, status, _) => CustomDropDown<String?>(
                items: statusList,
                value: status,
                dropDownPadding: false,
                onChanged: (v) => _statusNotifier.value = v,
                hintText: l10n.selectStatus,
              ),
            ),
          ),

          // ── Site ────────────────────────────────────────────────────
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

          InputFieldDecoration(
            labelText: personLabel,
            child: ValueListenableBuilder<List<GuardResponseData>>(
              valueListenable: _filteredGuardsNotifier,
              builder: (_, guards, _) => ValueListenableBuilder<GuardResponseData?>(
                valueListenable: _guardNotifier,
                builder: (_, guard, _) => CustomDropDown<GuardResponseData>(
                  dropDownPadding: false,
                  enableSearch: true,
                  items: guards,
                  value: guard,
                  noDataText: noPersonText,
                  itemModel: (g) => g?.nameWithEmail ?? '',
                  onChanged: _onGuardSelected,
                  hintText: personLabel,
                ),
              ),
            ),
          ),

          // ── Date range ──────────────────────────────────────────────
          CommonDateRangeRow(
            fromDateController: _fromDateController,
            toDateController: _toDateController,
            firstDate: widget.joinDate,
            lastDate: _now.copyWith(year: _now.year + 5),
          ),
        ],
      ),
    );
  }
}
